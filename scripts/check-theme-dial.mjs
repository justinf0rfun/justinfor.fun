import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";
import { setImmediate } from "node:timers/promises";
import test from "node:test";

const source = stripTypeScriptTypes(readFileSync(new URL("../src/scripts/theme-dial.ts", import.meta.url), "utf8"))
  .replace(/^import .*;$/gm, "").replace(/^export /gm, "");
const bootstrap = readFileSync(new URL("../src/scripts/document-theme.js", import.meta.url), "utf8");

function fixture({ mode = "system", dark = false, reduced = false, transitions = false, storageFails = false, policy = "live", dial = true } = {}) {
  const handlers = {}, attrs = new Map(), label = {}, status = {}, writes = [], waves = [], snapshots = [], timers = [];
  let sounds = 0, onSystem;
  const root = { dataset: {},
    setAttribute(name, value) { attrs.set(name, value); }, removeAttribute(name) { attrs.delete(name); },
    animate(frames, settings) { waves.push({ frames, settings }); } };
  const button = { attrs: new Map(), querySelector: () => label,
    setAttribute(name, value) { this.attrs.set(name, value); }, removeAttribute(name) { this.attrs.delete(name); },
    toggleAttribute(name, present) { if (present) this.attrs.set(name, ""); else this.attrs.delete(name); },
    addEventListener(name, callback) { handlers[name] = callback; },
    getBoundingClientRect: () => ({ left: 300, top: 700, width: 44, height: 44 }) };
  const system = { matches: dark, addEventListener(name, callback) { onSystem = callback; } };
  const document = { documentElement: root, currentScript: { dataset: { themeBootstrap: policy } },
    querySelector: selector => selector === "[data-theme-dial]" ? button : status };
  if (transitions) document.startViewTransition = update => {
    let ready, finish;
    const snapshot = { ready: new Promise(resolve => { ready = resolve; }), finished: new Promise(resolve => { finish = resolve; }),
      skipTransition() { this.skipped = true; ready(); finish(); }, update() { update(); ready(); }, finish() { finish(); } };
    snapshots.push(snapshot);return snapshot;
  };
  const timeout = callback => { timers.push(callback);return timers.length; };
  runInNewContext(`${bootstrap}\n${dial ? `${source}\nmountThemeDial()` : ""}`, { document, innerWidth: 390, innerHeight: 844,
    matchMedia: query => query.includes("color-scheme") ? system : { matches: reduced },
    localStorage: {
      getItem(key) { assert.equal(key, "home-theme"); if (storageFails) throw Error("blocked"); return mode; },
      setItem(key, value) { if (storageFails) throw Error("blocked"); writes.push([key, value]); },
    },
    createReturnSound: () => () => { sounds++; }, clearTimeout() {}, window: { setTimeout: timeout } });
  return { root, button, label, status, writes, waves, snapshots, attrs, timers,
    click: (detail = 1, isTrusted = true) => handlers.click({ detail, isTrusted }),
    systemChange(value) { system.matches = value; onSystem?.(); }, sounds: () => sounds };
}

test("one control cycles light, dark and system, persists preference and announces the mode", () => {
  const f = fixture();
  assert.equal(f.label.textContent, "System");
  for (const [mode, effective, next] of [["light", "light", "Dark"], ["dark", "dark", "System"], ["system", "light", "Light"]]) {
    f.click();assert.equal(f.root.dataset.homeMode, mode);assert.equal(f.root.dataset.homeTheme, effective);
    assert.deepEqual(f.writes.at(-1), ["home-theme", mode]);assert.match(f.button.attrs.get("aria-label"), new RegExp(`Switch to ${next}`));
  }
  assert.equal(f.sounds(), 3);assert.equal(f.status.textContent, "System theme");
  f.timers.at(-1)();assert.equal(f.button.attrs.has("data-hint"), false);
});

test("blocked storage starts in system mode and theme changes still work", () => {
  const f = fixture({ mode: "dark", storageFails: true });
  assert.deepEqual(f.root.dataset, { homeMode: "system", homeTheme: "light" });
  f.systemChange(true);assert.equal(f.root.dataset.homeTheme, "dark");
  f.click();assert.equal(f.root.dataset.homeTheme, "light");
  f.systemChange(false);f.systemChange(true);assert.equal(f.root.dataset.homeTheme, "light");
});

test("the head bootstrap follows the system on live pages and snapshots it on Books", () => {
  const live = fixture({ mode: "invalid", dial: false });
  assert.deepEqual(live.root.dataset, { homeMode: "system", homeTheme: "light" });
  live.systemChange(true);
  assert.equal(live.root.dataset.homeTheme, "dark");
  const explicit = fixture({ mode: "dark", dial: false });
  explicit.systemChange(false);
  assert.deepEqual(explicit.root.dataset, { homeMode: "dark", homeTheme: "dark" });

  const books = fixture({ dark: true, policy: "initial", dial: false });
  books.systemChange(false);
  assert.deepEqual(books.root.dataset, { homeTheme: "dark" });
});

test("keyboard, reduced motion and unchanged effective colors avoid page snapshots", () => {
  for (const options of [{}, { reduced: true }, { mode: "dark", dark: true }]) {
    const f = fixture({ ...options, transitions: true });
    f.click(Object.keys(options).length ? 1 : 0);
    assert.equal(f.snapshots.length, 0);
  }
  const f = fixture({ transitions: true });f.click(0, false);
  assert.equal(f.button.attrs.has("data-instant"), true);assert.equal(f.sounds(), 0);
});

test("the page reveal originates at the control and rapid clicks cannot restore stale state", async () => {
  const f = fixture({ transitions: true });
  f.click();assert.equal(f.snapshots.length, 0, "system light → explicit light needs only the icon morph");
  f.click();const old = f.snapshots[0];old.update();await setImmediate();
  assert.match(f.waves[0].frames.clipPath[0], /at 322px 722px/);
  assert.equal(f.waves[0].settings.pseudoElement, "::view-transition-new(root)");
  f.click();assert.equal(old.skipped, true);
  const latest = f.snapshots.at(-1);latest.update();await setImmediate();old.finish();await setImmediate();
  assert.equal(f.attrs.has("data-theme-transition"), true);
  assert.equal(f.root.dataset.homeMode, "system");assert.equal(f.root.dataset.homeTheme, "light");
  latest.finish();await setImmediate();assert.equal(f.attrs.has("data-theme-transition"), false);
});

test("an OS change during a pending reveal respects the selected mode", async () => {
  const f = fixture({ dark: true, transitions: true });
  f.click();
  assert.deepEqual(f.writes, [["home-theme", "light"]]);
  const snapshot = f.snapshots[0];
  f.systemChange(false);
  assert.deepEqual(f.root.dataset, { homeMode: "system", homeTheme: "dark" });
  snapshot.update();
  assert.deepEqual(f.root.dataset, { homeMode: "light", homeTheme: "light" });
  snapshot.finish();
  await setImmediate();
});

test("only the opted-in built routes emit the classic bootstrap in their head", () => {
  const dist = new URL("../dist/", import.meta.url);
  const live = new Set(["index.html", "music/index.html", "what-i-use/index.html"]);
  const pages = readdirSync(dist, { recursive: true }).filter(path => path.endsWith("index.html"));
  for (const path of live) assert.ok(pages.includes(path), path);
  assert.ok(pages.some(path => /^books\/.+\/index\.html$/.test(path)), "the build includes direct book pages");

  for (const path of pages) {
    const html = readFileSync(new URL(path, dist), "utf8");
    const matches = [...html.matchAll(/<script\b([^>]*\bdata-theme-bootstrap="([^"]+)"[^>]*)>([\s\S]*?)<\/script>/g)];
    const expected = live.has(path) ? "live" : path.startsWith("books/") ? "initial" : undefined;
    assert.equal(matches.length, expected ? 1 : 0, path);
    if (!expected) continue;
    const [match, attributes, policy, body] = matches[0];
    assert.equal(policy, expected, path);
    assert.doesNotMatch(attributes, /\s(?:type|defer|async|src)(?=[\s=]|$)/, path);
    assert.ok(html.indexOf(match) < html.indexOf("</head>"), path);
    assert.equal(body, bootstrap, path);
  }
});
