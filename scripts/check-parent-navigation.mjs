import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const dist = new URL("../dist/", import.meta.url);
const read = path => readFileSync(new URL(path, dist), "utf8");
const parents = html => [...html.matchAll(/<a\b[^>]*\sdata-parent-navigation(?=[\s=>])[^>]*>[\s\S]*?<\/a>/g)].map(match => match[0]);
const collectionPages = [
  ["what-i-use", "uses", "uses-stage"],
  ["projects", "projects", "projects-stage"],
  ["music", "music", "music-page"],
  ["memory", "memory", "memory-page"],
  ["thoughts", "writing", "writing-stage"],
  ["x-threads", "x-bookmarks", "x-bookmarks-stage"],
];

function routeStyles(path) {
  const html = read(path);
  const route = new URL(path, "https://build.test/");
  const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(([, css]) => css);
  for (const [link] of html.matchAll(/<link\b[^>]*>/g)) {
    if (!/\srel="stylesheet"/.test(link)) continue;
    const href = link.match(/\shref="([^"]+)"/)?.[1];
    if (!href) continue;
    const asset = new URL(href, route);
    if (asset.origin === route.origin) styles.push(read(asset.pathname.slice(1)));
  }
  return styles.join("\n");
}

function collectionStage(html, hook, mode) {
  const opening = html.match(new RegExp(`<[^>]+data-${hook}-stage="${mode}"[^>]*>`))?.[0];
  assert.ok(opening, `${hook} ${mode}`);
  const header = html.slice(html.indexOf(opening)).match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0];
  assert.ok(header, `${hook} ${mode} header`);
  return { opening, header };
}

test("selector text in an Inspired link is not a parent navigation control", () => {
  assert.equal(parents('<a href="/thoughts" data-selector="[data-parent-navigation]">Back navigation</a>').length,0);
  assert.equal(parents('<a data-parent-navigation="true" href="/">Home</a>').length,1);
});

test("all standalone pages return to their explicit parent, including direct article visits", () => {
  let checked = 0;
  for (const file of readdirSync(dist, { recursive: true })) {
    if (!file.endsWith("/index.html") || file.startsWith("writing/")) continue;
    const html = read(file);
    if (/http-equiv="refresh"/.test(html)) continue;
    const controls = parents(html);
    const article = file.startsWith("thoughts/") && file !== "thoughts/index.html";
    const book = file.startsWith("books/") && file !== "books/index.html";
    assert.equal(controls.length, article ? 2 : 1, file);
    if (article) {
      assert.equal(controls.filter(control => /class="[^"]*\barticle-parent\b/.test(control)).length, 1);
      assert.equal(controls.filter(control => /class="[^"]*\breading-back\b/.test(control)).length, 1);
    }
    for (const control of controls) {
      assert.ok(control.includes(`href="${article ? "/thoughts" : book ? "/books" : "/"}"`), file);
      assert.ok(control.includes(`aria-label="Back to ${article ? "Thoughts" : book ? "Books" : "Home"}"`), file);
      assert.match(control, /src="\/justin-avatar\.png"/);
      assert.match(control, /width="32" height="32"/);
      assert.doesNotMatch(control, /history\.back/);
    }
    checked++;
  }
  assert.ok(checked >= 10, "six collections and four articles must be covered");
});

test("homepage overlay returns are buttons wired to the existing animation controller", () => {
  const html = read("index.html");
  for (const [, hook] of collectionPages) {
    const { opening, header } = collectionStage(html, hook, "overlay");
    assert.match(opening, /\bdata-collection-overlay(?=[\s=>])/, `${hook} must participate in shared overlay coverage`);
    assert.match(opening, /\brole="dialog"/, hook);
    assert.match(opening, /\baria-modal="true"/, hook);
    const label = opening.match(/\baria-labelledby="([^"]+)"/)?.[1];
    assert.ok(label && header.includes(`id="${label}"`), `${hook} must use its visible heading as the dialog name`);
    assert.match(opening, /\binert\b/, `${hook} must not expose a hidden return control`);
    const button = header.match(/<button\b[^>]*data-parent-navigation\b[^>]*>/)?.[0];
    assert.ok(button, hook);
    assert.ok(button.includes(`data-${hook}-close`), hook);
    assert.match(button, /type="button"/);
    assert.match(button, /aria-label="Back to Home"/);
    assert.doesNotMatch(button, /\bhref=/, "an overlay return must not reload the homepage");
    assert.equal((header.match(/data-parent-navigation\b/g) ?? []).length, 1);
    assert.doesNotMatch(header, /aria-label="Close"/);
  }
});

test("every collection URL renders its explicit standalone showcase and Home control", () => {
  const home = read("index.html");
  const heading = header => header.match(/<h1\b[^>]*>([^<]+)<\/h1>/)?.[1];
  for (const [slug, hook] of collectionPages) {
    const html = read(`${slug}/index.html`);
    const { opening, header } = collectionStage(html, hook, "standalone");
    assert.doesNotMatch(opening, /\bdata-collection-overlay(?=[\s=>])/, `${slug} must remain standalone`);
    assert.doesNotMatch(opening, /\baria-modal=/, slug);
    const title = heading(header);
    assert.ok(title, slug);
    assert.equal(heading(collectionStage(home, hook, "overlay").header), title, slug);
    assert.ok(html.includes(`<title>${title} - Justin</title>`), slug);
    const controls = parents(html);
    assert.equal(controls.length, 1, slug);
    assert.match(controls[0], /href="\/"/, slug);
    assert.match(controls[0], /aria-label="Back to Home"/, slug);
  }
});

test("standalone collection routes load their own showcase CSS without other collection styles", async t => {
  const home = routeStyles("index.html");
  const showcase = marker => new RegExp(`\\.${marker}(?![\\w-])`);
  for (const [slug, , marker] of collectionPages) {
    assert.match(home, showcase(marker), `Home loads the ${slug} overlay styles`);
    await t.test(slug, () => {
      const css = routeStyles(`${slug}/index.html`);
      assert.match(css, showcase(marker), `/${slug} loads its own showcase styles`);
      const unrelated = collectionPages.filter(([other, , name]) => other !== slug && showcase(name).test(css))
        .map(([other]) => other);
      assert.deepEqual(unrelated, [], `/${slug} loads unrelated collection styles`);
    });
  }
});
