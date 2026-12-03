import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { preview } from "astro";
import { chromium } from "playwright";
import { verifyCompactFocus } from "./smoke-compact-focus.mjs";
import { verifyEngineeringRadio } from "./smoke-engineering-radio.mjs";
import { verifyHoloRuntime } from "./smoke-holo-runtime.mjs";
import { revealHomeFolder, verifyHomeFolderRuler } from "./smoke-home-folder-ruler.mjs";

const args = process.argv.slice(2);
if (args[0] === "--") args.shift();
assert.ok(args.length <= 1, "Usage: pnpm verify:browser [loopback-origin]");
let origin;
if (args[0]) {
  const url = new URL(args[0]);
  assert.ok(["http:", "https:"].includes(url.protocol) && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname),
    "Browser verification requires a loopback origin");
  origin = url.origin;
}
const server = origin ? undefined : await preview({
  root: fileURLToPath(new URL("../", import.meta.url)),
  server: { host: "127.0.0.1", port: 0, open: false },
  logLevel: "error",
});
origin ??= `http://127.0.0.1:${server.port}`;
let browser;

async function pageFor(options) {
  const context = await browser.newContext(options);
  await context.route(url => url.origin !== origin, route => route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  return page;
}

async function visit(page, path) {
  const response = await page.goto(origin + path, { waitUntil: "domcontentloaded" });
  assert.equal(response.ok(), true, path);
}

async function homeCovered(page, covered) {
  await page.waitForFunction(covered =>
    getComputedStyle(document.querySelector(".home-dock-wrap")).visibility === (covered ? "hidden" : "visible") &&
    document.querySelector("[data-ride-coupon]").dataset.covered === String(covered), covered);
}

async function verifyRideCouponHost() {
  const page = await pageFor({ viewport: { width: 1366, height: 900 }, reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.route(url => url.origin === origin && url.pathname === "/holo/ride-pack.html", route => route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><script>
        const state = document.documentElement.dataset;
        const calls = [];
        const record = mode => { calls.push(mode); state.calls = calls.join(","); };
        window.holoPack = { full: () => record("full"), compact: () => record("compact") };
        addEventListener("message", ({ source, origin, data }) => {
          if (source !== parent || origin !== location.origin || data?.type !== "ride-pack-command") return;
          if (data.command === "start") state.starts = String(Number(state.starts ?? 0) + 1);
          if (data.command === "pause") state.paused = String(data.paused);
        });
        parent.postMessage({ type: "ride-pack", event: "loaded" }, location.origin);
      </script>`,
    }));
    await visit(page, "/");
    const host = page.locator("[data-ride-coupon]");
    const iframe = host.locator("iframe");
    const child = page.frameLocator("[data-ride-coupon] iframe");
    const signal = event => child.locator("html").evaluate((_element, event) => {
      parent.postMessage({ type: "ride-pack", event }, location.origin);
    }, event);

    await child.locator('html[data-starts="1"]').waitFor({ state: "attached" });
    await host.and(page.locator('[open][inert][data-expanded="false"][data-ready="false"]')).waitFor({ state: "attached" });
    await signal("enter");
    await host.and(page.locator('[data-ready="true"][data-entering="true"]:not([inert])')).waitFor({ state: "attached" });
    await signal("ready");
    await host.and(page.locator('[data-phase="ready"][data-entering="false"]')).waitFor({ state: "attached" });
    await iframe.evaluate(frame => { window.rideFixtureDocument = frame.contentDocument; });

    await page.evaluate(() => new Promise(resolve => {
      const observe = event => {
        if (event.source !== window || event.data?.type !== "ride-pack" || event.data.event !== "released") return;
        removeEventListener("message", observe);
        resolve();
      };
      addEventListener("message", observe);
      window.postMessage({ type: "ride-pack", event: "released" }, location.origin);
    }));
    assert.equal(await host.getAttribute("data-phase"), "ready", "Ignore a valid release sent by a different same-origin window");
    assert.equal(await host.evaluate(dialog => dialog.matches(":modal")), false);

    await signal("released");
    await host.and(page.locator(':modal[data-expanded="true"]')).waitFor({ state: "visible" });
    assert.equal(await host.locator("h2").evaluate(title => title === document.activeElement), true);
    await child.locator('html[data-calls="full"]').waitFor({ state: "attached" });

    await page.keyboard.press("Escape");
    await host.and(page.locator('[open][data-expanded="false"]:not(:modal)')).waitFor({ state: "attached" });
    await child.locator('html[data-calls="full,compact"]').waitFor({ state: "attached" });
    assert.equal(await iframe.evaluate(frame => frame.contentDocument === window.rideFixtureDocument && frame === document.activeElement), true,
      "Escape restores focus to the original compact frame");
    await signal("ready");
    await host.and(page.locator('[data-phase="ready"]')).waitFor({ state: "attached" });

    await (await revealHomeFolder(page, '[data-folder="projects"]')).click();
    await homeCovered(page, true);
    await child.locator('html[data-paused="true"]').waitFor({ state: "attached" });
    await signal("released");
    await host.and(page.locator('[data-phase="released"][data-expanded="false"]:not(:modal)')).waitFor({ state: "attached" });
    await page.locator('[data-projects-stage="overlay"] [data-projects-close]').click();
    await homeCovered(page, false);
    await child.locator('html[data-paused="false"][data-starts="1"][data-calls="full,compact"]').waitFor({ state: "attached" });
    assert.deepEqual(errors, []);
    console.log("Holo: trusted child messages, native dialog and focus, covered release and pause/resume");
  } finally {
    await page.context().close();
  }
}

async function documentLocks(page) {
  return page.evaluate(() => ({
    overflow: document.documentElement.style.overflow,
    homeInert: document.querySelector(".home-content").inert,
  }));
}

async function verifyEmailSheetFocus(page) {
  await page.locator("[data-home-email-trigger]:enabled").press("Enter");
  const panel = page.locator('#home-email[aria-modal="true"][data-open="true"]');
  const close = panel.getByRole("button", { name: "Close email" });
  const send = panel.locator('button[type="submit"]');
  const from = panel.locator('[name="from"]');
  const message = panel.locator('[name="message"]');
  await page.locator('#home-email[aria-modal="true"]:focus').waitFor({ state: "attached" });
  await page.keyboard.press("Tab");
  assert.equal(await close.evaluate(el => el === document.activeElement), true);
  await page.keyboard.press("Shift+Tab");
  assert.equal(await send.evaluate(el => el === document.activeElement), true);
  await from.fill("test@example.com");
  await message.fill("Keyboard focus regression");
  await send.press("Enter");
  await panel.locator('button[type="submit"][aria-disabled="true"]').waitFor({ state: "attached" });
  assert.equal(await send.evaluate(el => el.tabIndex), -1, "Busy Send leaves the sequential focus order");
  await page.keyboard.press("Tab");
  assert.equal(await close.evaluate(el => el === document.activeElement), true, "Email wraps from the busy Send button to Close");
  await page.locator('#home-email-receipt:focus').waitFor({ state: "visible" });
  await page.keyboard.press("Escape");
  await page.locator("[data-home-email-trigger]:focus").waitFor({ state: "attached" });
  console.log("Email: compact keyboard boundaries, busy Send and receipt focus");
}

async function verifyCollectionFocus(page, overlay, parent, name) {
  const stage = page.locator(overlay);
  const home = page.locator(parent);
  assert.equal(await stage.evaluate(el => el.contains(document.activeElement)), true, `${name}: keyboard entry moves focus inside`);
  await home.focus();
  // Home is the first stop on every collection surface.
  for (const [away, back] of [["Shift+Tab", "Tab"], ["Tab", "Shift+Tab"]]) {
    await page.keyboard.press(away);
    assert.equal(await stage.evaluate(el => {
      const active = document.activeElement;
      return el.contains(active) && active.tabIndex >= 0 && !active.hasAttribute("data-parent-navigation");
    }), true, `${name}: ${away} from Home reaches another tab stop inside the collection`);
    await page.keyboard.press(back);
    assert.equal(await home.evaluate(el => el === document.activeElement), true, `${name}: ${back} returns to Home from the adjacent stop`);
  }
}

async function modifiedCollectionLink(page, selector, slug, hook) {
  const link = await revealHomeFolder(page, selector);
  const homeState = () => page.evaluate(() => ({
    url: location.href, scroll: window.scrollY,
    overflow: document.documentElement.style.overflow,
    inert: document.querySelector(".home-content").inert,
    overlays: document.querySelectorAll('[data-collection-overlay][aria-hidden="false"]').length,
  }));
  const before = await homeState();
  const [opened] = await Promise.all([
    page.context().waitForEvent("page"),
    link.click({ modifiers: ["ControlOrMeta"] }),
  ]);
  try {
    await opened.waitForURL(url => url.pathname.replace(/\/$/, "") === `/${slug}`);
    const standalone = opened.locator(`[data-${hook}-stage="standalone"]`);
    await standalone.waitFor({ state: "visible" });
    assert.deepEqual(await homeState(), before, `${slug}: modified activation leaves Home unchanged`);
    if (slug === "music") {
      await standalone.locator('[data-record-rack="full"][data-record-renderer]').waitFor({ state: "attached" });
      await standalone.locator("[data-record-open]").press("Enter");
      const record = standalone.locator("[data-record-panel]:not([hidden])");
      await record.waitFor({ state: "visible" });
      const parent = standalone.locator("a[data-parent-navigation]");
      const musicPath = new URL(opened.url()).pathname;
      const state = await opened.evaluate(() => history.state);
      assert.ok(state?.record);
      assert.equal(await parent.getAttribute("aria-label"), "Back to Music");
      assert.equal(await parent.getAttribute("href"), musicPath);
      const [browse] = await Promise.all([
        opened.context().waitForEvent("page"),
        parent.click({ modifiers: ["ControlOrMeta"] }),
      ]);
      try {
        await browse.waitForURL(url => url.pathname === musicPath);
        await browse.locator('[data-music-stage="standalone"][data-music-view="browse"]').waitFor({ state: "visible" });
        assert.deepEqual(await opened.evaluate(() => history.state), state);
        assert.equal(await record.getAttribute("data-record-panel"), state.record);
      } finally {
        await browse.close();
      }
      await parent.press("Enter");
      await standalone.and(opened.locator('[data-music-view="browse"]')).waitFor({ state: "visible" });
      assert.equal(await parent.getAttribute("href"), "/");
      assert.equal(await opened.evaluate(() => history.state?.record), undefined);
      console.log("Music: modified album parent opens the rack in a new tab and plain activation puts the record back");
    }
  } finally {
    await opened.close();
  }
}

const macBookImage = "/uses/hardware/macbook-pro-m1-max.png";
async function decodeHardware(stage) {
  await stage.locator('[data-uses-ready="true"]').waitFor({ state: "attached" });
  await stage.getByRole("button", { name: /^Hardware/ }).click();
  await stage.locator('.uses-shelf[aria-label="Hardware collection"]').waitFor({ state: "visible" });
  const image = stage.locator(`.uses-photo[src="${macBookImage}"]`);
  await image.scrollIntoViewIfNeeded();
  await image.evaluate(image => image.decode());
  assert.equal(await image.evaluate(image => image.naturalWidth > 0 && image.naturalHeight > 0), true, "Hardware image decodes");
}

async function closeAndTraverse(page, parent, steps) {
  await page.evaluate(steps => {
    const paths = window.folderSmokePaths = [];
    const onPop = () => {
      paths.push(location.pathname);
      const next = steps[paths.length - 1];
      // Traverse while the close animation is running, before it can settle.
      if (next) setTimeout(() => history[next](), 0);
      else removeEventListener("popstate", onPop);
    };
    addEventListener("popstate", onPop);
  }, steps);
  await page.locator(parent).click();
  await page.waitForFunction(count => window.folderSmokePaths.length === count, steps.length + 1);
  return page.evaluate(() => window.folderSmokePaths);
}

const collections = [
  { slug: "what-i-use", hook: "uses", name: "What I Use" },
  { slug: "projects", hook: "projects", name: "Projects" },
  { slug: "memory", hook: "memory", name: "Memory" },
  { slug: "thoughts", hook: "writing", name: "Thoughts" },
  { slug: "x-threads", hook: "x-bookmarks", name: "Finds" },
];

try {
  browser = await chromium.launch({ args: ["--autoplay-policy=document-user-activation-required"] });
  await verifyRideCouponHost();
  await verifyHoloRuntime({ pageFor, visit });
  await verifyHomeFolderRuler({ pageFor, visit });
  const desktop = await pageFor({ viewport: { width: 1366, height: 900 }, reducedMotion: "no-preference" });
  const desktopErrors = [];
  const desktopRequests = new Set();
  desktop.on("pageerror", error => desktopErrors.push(error.message));
  desktop.on("request", request => desktopRequests.add(new URL(request.url()).pathname));
  await visit(desktop, "/");
  await desktop.locator("[data-home-chat-trigger]:enabled").click();
  await desktop.locator('#home-chat[data-open="true"]').waitFor({ state: "visible" });
  await desktop.keyboard.press("Escape");
  await desktop.locator('#home-chat[data-open="false"]').waitFor({ state: "attached" });
  assert.equal(await desktop.locator("[data-collection-overlay]").count(), 6);
  await homeCovered(desktop, false);
  await desktop.evaluate(() => { window.folderSmokeHome = true; });
  assert.equal(await desktop.evaluate(() => matchMedia("(min-width: 48rem) and (pointer: fine)").matches), true);

  const closedUses = desktop.locator('[data-uses-stage="overlay"][aria-hidden="true"][inert]');
  await closedUses.locator('[data-uses-ready="true"]').waitFor({ state: "attached" });
  await desktop.waitForLoadState("load");
  const eagerPreviews = closedUses.locator('[data-use-preview-logo][loading="eager"]');
  assert.equal(await eagerPreviews.count(), await desktop.locator('[data-folder="what-i-use"] [data-folder-item]').count());
  await eagerPreviews.evaluateAll(images => Promise.all(images.map(image => image.decode())));
  await desktop.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const previewBoxes = await closedUses.locator("[data-use-logo-target]").evaluateAll(targets => targets.map(target => {
    const { width, height } = target.getBoundingClientRect();
    return { width, height };
  }));
  assert.ok(previewBoxes.length > 0 && previewBoxes.every(({ width, height }) => width > 0 && height > 0), "Closed Uses retains eager flight target geometry");
  assert.equal(desktopRequests.has(macBookImage), false, "Closed Uses must not download the lazy MacBook image");
  const pristineUsesShelf = await closedUses.locator(".uses-shelf").elementHandle();

  for (const { slug, hook } of [...collections, { slug: "music", hook: "music" }]) {
    await modifiedCollectionLink(desktop, `[data-folder="${slug}"]`, slug, hook);
  }
  console.log("Collection links: Cmd/Ctrl-click opens each standalone page without changing Home or its locks");

  for (const { slug, hook, name } of collections) {
    const folder = `[data-folder="${slug}"]`;
    const overlay = `[data-${hook}-stage="overlay"]`;
    const parent = `${overlay} button[data-parent-navigation][data-${hook}-close]`;
    const opened = async () => {
      await desktop.waitForURL(url => url.pathname === `/${slug}`);
      await desktop.locator(`${overlay}.is-open[aria-hidden="false"]:not([inert])`).waitFor({ state: "visible" });
      await desktop.locator(`${folder}.is-stage.is-landed`).waitFor({ state: "attached" });
      assert.equal(await desktop.evaluate(() => window.folderSmokeHome), true, `${name} is same-document`);
      assert.equal(await desktop.evaluate(() => document.documentElement.style.overflow), "hidden", `${name} locks root overflow`);
      await homeCovered(desktop, true);
    };
    const closed = async () => {
      await desktop.waitForURL(url => url.pathname === "/");
      await desktop.locator(`${overlay}[aria-hidden="true"][inert]:not(.is-open)`).waitFor({ state: "attached" });
      await desktop.locator(`${folder}:not(.is-stage)`).waitFor({ state: "visible" });
      assert.equal(await desktop.evaluate(() => window.folderSmokeHome), true, `${name} restores the same home document`);
      assert.equal(await desktop.evaluate(() => document.documentElement.style.overflow), "", `${name} restores root overflow`);
      await homeCovered(desktop, false);
    };

    await closed();
    await desktop.locator(folder).press("Enter");
    await opened();
    await verifyCollectionFocus(desktop, overlay, parent, name);
    if (slug === "what-i-use") {
      assert.equal(await desktop.locator(`${overlay} .uses-shelf`).evaluate((shelf, pristine) => shelf === pristine, pristineUsesShelf), true,
        "First Uses opening preserves its prepared shelf");
      await decodeHardware(desktop.locator(overlay));
      assert.equal(desktopRequests.has(macBookImage), true, "Opening Hardware requests its MacBook image");
    }
    if (slug === "memory") {
      const memory = desktop.locator(overlay);
      const photo = desktop.locator(`${overlay} [data-memory-photo]`).first();
      const lightbox = `${overlay} [data-memory-lightbox]`;
      const resetIntro = async () => {
        await memory.evaluate(el => el.scrollTo({ top: 0, behavior: "instant" }));
        await memory.locator("[data-memory-at-start]").waitFor({ state: "attached" });
      };
      await resetIntro();
      await desktop.locator(parent).focus();
      await memory.evaluate(el => window.addEventListener("keydown", event => {
        if (event.isTrusted && event.key === "Tab") el.scrollTo({ top: el.clientHeight, behavior: "instant" });
      }, { capture: true, once: true }));
      await desktop.keyboard.press("Tab");
      const chapterBrowse = memory.locator("[data-memory-chapter] [data-memory-browse]");
      assert.equal(await chapterBrowse.evaluate(el => el === document.activeElement), true, "Memory tabs to the chapter link before the scroll event runs");

      await resetIntro();
      await desktop.locator(`${overlay} .memory-intro-copy:not([inert]) [data-memory-browse]:not([inert])`).press("Enter");
      await desktop.locator(`${overlay} .memory-archive:focus`).waitFor({ state: "attached" });
      await desktop.keyboard.press("Tab");
      assert.equal(await photo.evaluate(el => el === document.activeElement), true, "Memory tabs from the archive to its first photo");
      await desktop.keyboard.press("Enter");
      await desktop.locator(`${lightbox}[open] [data-memory-lightbox-close]:focus`).waitFor({ state: "visible" });
      await desktop.keyboard.press("Escape");
      await desktop.locator(`${lightbox}[open]`).waitFor({ state: "detached" });
      await photo.and(desktop.locator(":focus")).waitFor({ state: "attached" });
      await opened();
    }
    if (slug === "x-threads") {
      const card = `${overlay} [data-find-card][aria-pressed="true"]`;
      const reader = `${overlay} [data-finds-reader]`;
      await desktop.locator(`${overlay} [data-finds-ready="true"]`).waitFor({ state: "attached" });
      await desktop.locator(card).press("Enter");
      await desktop.locator(`${reader}:focus`).waitFor({ state: "visible" });
      await desktop.keyboard.press("Escape");
      await desktop.locator(`${reader}:not([inert])`).waitFor({ state: "detached" });
      await desktop.locator(`${card}:focus`).waitFor({ state: "attached" });
      await opened();
    }
    assert.equal(await desktop.locator(parent).getAttribute("aria-label"), "Back to Home", name);
    await desktop.locator(parent).press("Enter");
    await closed();
    await desktop.locator(`${folder}:focus`).waitFor({ state: "attached" });
    await desktop.evaluate(() => history.forward());
    await opened();
    if (slug === "what-i-use") {
      await desktop.locator(`${overlay} .uses-shelf[aria-label="All tools collection"]`).waitFor({ state: "visible" });
      assert.equal(await desktop.locator(overlay).getByRole("button", { name: /^All/ }).getAttribute("aria-pressed"), "true");
      console.log("What I Use: lazy hardware waits for opening, eager flight targets remain, and reopening resets All");
    }
    await desktop.evaluate(() => history.back());
    await closed();
    if (slug === "projects" || slug === "what-i-use") {
      await (await revealHomeFolder(desktop, folder)).click();
      await opened();
      assert.deepEqual(await closeAndTraverse(desktop, parent, ["forward"]), ["/", `/${slug}`]);
      await opened();
      if (slug === "projects") {
        assert.deepEqual(await closeAndTraverse(desktop, parent, ["forward", "back"]), ["/", `/${slug}`, "/"]);
      } else {
        await desktop.evaluate(() => history.back());
      }
      await closed();
      console.log(`${name}: Forward during close respects the final history destination`);
    }
    if (slug === "projects") {
      const from = '#home-email[data-open="true"] input[name="from"]';
      await (await revealHomeFolder(desktop, folder)).click();
      await opened();
      await desktop.locator(parent).click();
      await desktop.locator(`${overlay}[aria-hidden="true"]`).waitFor({ state: "attached" });
      await desktop.locator('[data-home-email-trigger]:enabled').click();
      await desktop.locator(`body:has(${folder}.is-stage) ${from}:focus`).waitFor({ state: "attached" });
      await desktop.locator(`${folder}:not(.is-stage)`).waitFor({ state: "attached" });
      assert.equal(await desktop.locator(from).evaluate(el => el === document.activeElement), true,
        "Projects finishing its return preserves the new Email focus");
      await desktop.keyboard.press("Escape");
      await desktop.locator('#home-email[data-open="false"]').waitFor({ state: "attached" });
      await closed();
      console.log("Projects: a return in flight preserves focus in newly opened Email");
    }
    console.log(`${name}: overlay, keyboard focus cycle and return, same document, browser Back/Forward`);
  }

  const music = '[data-music-stage="overlay"]';
  const musicParent = `${music} button[data-music-close]`;
  const musicOpened = async () => {
    await desktop.waitForURL(url => url.pathname === "/music");
    await desktop.locator(`${music}.is-open[aria-hidden="false"]:not([inert])`).waitFor({ state: "visible" });
    await desktop.locator(`${music} [data-record-camera][data-morph]`).waitFor({ state: "detached" });
    assert.equal(await desktop.evaluate(() => window.folderSmokeVideo?.isConnected &&
      window.folderSmokeVideo.closest("[data-record-rack]").dataset.recordRack === "full"), true, "Music keeps the same video");
    assert.equal(await desktop.evaluate(() => document.querySelector(".home-content").inert &&
      document.documentElement.style.overflow === "hidden"), true, "Music locks the home content and scroll");
    await homeCovered(desktop, true);
  };
  await desktop.locator('[data-record-rack="compact"][data-record-renderer]').waitFor({ state: "attached" });
  await desktop.evaluate(() => { window.folderSmokeVideo = document.querySelector("#music-mini-time video"); });
  const musicEntry = await revealHomeFolder(desktop, "[data-music-entry]");
  await musicEntry.locator(".music-crate-title").click();
  await musicOpened();
  assert.deepEqual(await closeAndTraverse(desktop, musicParent, ["forward"]), ["/", "/music"]);
  await musicOpened();
  await desktop.locator(musicParent).click();
  await desktop.waitForURL(url => url.pathname === "/");
  await desktop.locator(`${music}[aria-hidden="true"][inert]:not(.is-open)`).waitFor({ state: "attached" });
  assert.equal(await desktop.evaluate(() => document.documentElement.style.overflow), "");
  await homeCovered(desktop, false);
  console.log("Music: Forward during the return morph preserves the video and interaction locks");
  await desktop.locator('[data-music-entry]').press("Enter");
  await musicOpened();
  await verifyCollectionFocus(desktop, music, musicParent, "Music");
  await desktop.locator(musicParent).press("Enter");
  await desktop.waitForURL(url => url.pathname === "/");
  await desktop.locator(`${music}[aria-hidden="true"][inert]:not(.is-open)`).waitFor({ state: "attached" });
  assert.deepEqual(await documentLocks(desktop), { overflow: "", homeInert: false });
  await homeCovered(desktop, false);
  await desktop.locator('[data-music-entry]:focus').waitFor({ state: "attached" });
  console.log("Music: ordinary click and keyboard Enter retain the overlay interaction and restore focus");
  assert.deepEqual(desktopErrors, []);

  for (const slug of ["projects", "music"]) {
    const rapidHome = await pageFor({ viewport: { width: 1366, height: 900 }, reducedMotion: "no-preference" });
    try {
      await visit(rapidHome, "/thoughts");
      await visit(rapidHome, "/");
      const homeState = await rapidHome.evaluate(slug => {
        const state = { ...history.state, externalData: { slug } };
        history.replaceState(state, "");
        return state;
      }, slug);
      const folder = `[data-folder="${slug}"]`;
      const overlay = `[data-${slug}-stage="overlay"]`;
      if (slug === "music") await rapidHome.locator(`${folder} [data-record-rack="compact"][data-record-renderer]`).waitFor({ state: "attached" });
      await rapidHome.locator(folder).press("Enter");
      await rapidHome.waitForURL(url => url.pathname === `/${slug}`);
      await rapidHome.locator(`${overlay}.is-open[aria-hidden="false"]`).waitFor({ state: "visible" });
      if (slug === "projects") await rapidHome.locator(`${folder}.is-landed`).waitFor({ state: "attached" });
      else await rapidHome.locator(`${overlay} [data-record-camera][data-morph]`).waitFor({ state: "detached" });

      const paths = [];
      rapidHome.on("framenavigated", frame => {
        if (frame === rapidHome.mainFrame()) paths.push(new URL(frame.url()).pathname);
      });
      await rapidHome.locator(`${overlay} button[data-${slug}-close]`).dblclick({ delay: 0 });
      await rapidHome.waitForURL(url => url.pathname === "/");
      await rapidHome.locator(`${overlay}[aria-hidden="true"][inert]:not(.is-open)`).waitFor({ state: "attached" });
      await rapidHome.locator(`${folder}:not(.is-stage)`).waitFor({ state: "visible" });
      await homeCovered(rapidHome, false);
      assert.deepEqual(await rapidHome.evaluate(() => history.state), homeState, `${slug} preserves the Home history entry`);
      assert.deepEqual(paths, ["/"], `${slug} issues only one history traversal for two rapid closes`);
    } finally {
      await rapidHome.context().close();
    }
  }
  console.log("Projects and Music: rapid double activation returns only to Home");

  const mobile = await pageFor({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mobileErrors = [];
  mobile.on("pageerror", error => mobileErrors.push(error.message));
  await visit(mobile, "/");
  assert.equal(await mobile.evaluate(() => matchMedia("(min-width: 48rem) and (pointer: fine)").matches), false);
  await verifyEmailSheetFocus(mobile);
  await mobile.evaluate(() => { window.folderSmokeHome = true; });
  await (await revealHomeFolder(mobile, '[data-folder="thoughts"]')).tap();
  await mobile.waitForURL(url => /^\/thoughts\/?$/.test(url.pathname));
  const standalone = mobile.locator('[data-writing-stage="standalone"]');
  await standalone.waitFor({ state: "visible" });
  assert.equal(await mobile.evaluate(() => window.folderSmokeHome), undefined);
  await standalone.locator('a[data-parent-navigation][href="/"]').tap();
  await mobile.waitForURL(url => url.pathname === "/");
  await mobile.locator('[data-folder="thoughts"]').waitFor({ state: "visible" });

  for (const { slug, hook, name } of collections) {
    await visit(mobile, `/${slug}`);
    const page = mobile.locator(`[data-${hook}-stage="standalone"]`);
    await page.waitFor({ state: "visible" });
    if (slug === "what-i-use") await decodeHardware(page);
    await page.locator('a[data-parent-navigation][href="/"]').tap();
    await mobile.waitForURL(url => url.pathname === "/");
    await mobile.locator('[data-folder="thoughts"]').waitFor({ state: "visible" });
    console.log(`${name}: direct page and real Home link`);
  }

  for (const slug of ["projects", "music"]) {
    const overlay = `[data-${slug}-stage="overlay"]`;
    const opened = async () => {
      await mobile.waitForURL(url => url.pathname === `/${slug}`);
      await mobile.locator(`${overlay}.is-open[aria-hidden="false"]:not([inert])`).waitFor({ state: "visible" });
      if (slug === "projects") {
        await mobile.locator(`${overlay}[data-project-state="open"]`).waitFor({ state: "visible" });
        await mobile.locator('[data-folder="projects"].is-stage.is-landed').waitFor({ state: "attached" });
      } else {
        await mobile.locator(`${overlay} [data-record-camera][data-morph]`).waitFor({ state: "detached" });
      }
    };
    const closed = async () => {
      await mobile.waitForURL(url => url.pathname === "/");
      await mobile.locator(`${overlay}[aria-hidden="true"][inert]:not(.is-open)`).waitFor({ state: "attached" });
      await mobile.locator(slug === "projects"
        ? '[data-folder="projects"]:not(.is-stage)'
        : '[data-record-rack="compact"]').waitFor({ state: "visible" });
    };

    if (slug === "music") await mobile.locator('[data-record-rack="compact"][data-record-renderer]').waitFor({ state: "attached" });
    const entry = await revealHomeFolder(mobile, `[data-folder="${slug}"]`);
    await (slug === "music" ? entry.locator(".music-crate-title") : entry).tap();
    await opened();
    await mobile.locator(`${overlay} button[data-${slug}-close]`).tap();
    await closed();
    await mobile.locator("[data-home-chat-trigger]:enabled").tap();
    await mobile.locator('#home-chat[data-open="true"][aria-modal="true"]').waitFor({ state: "visible" });
    await mobile.waitForFunction(() => matchMedia("(max-width: 1023px)").matches &&
      document.querySelector(".home-dock").dataset.chatOpen === "true");
    assert.deepEqual(await documentLocks(mobile), { overflow: "hidden", homeInert: true }, "Modal Chat acquires both locks");
    if (slug === "projects") await mobile.locator('#home-chat .home-chat-close').focus();
    await mobile.evaluate(() => history.forward());
    await opened();
    await mobile.locator('#home-chat[data-open="true"][aria-modal="true"]').waitFor({ state: "attached" });
    assert.deepEqual(await documentLocks(mobile), { overflow: "hidden", homeInert: true }, `${slug} and Chat are both active`);

    if (slug === "music") {
      await mobile.setViewportSize({ width: 1366, height: 900 });
      await mobile.waitForFunction(() => !matchMedia("(max-width: 1023px)").matches &&
        document.querySelector("#home-chat").dataset.open === "true" &&
        document.querySelector("#home-chat").getAttribute("aria-modal") === "false" &&
        !document.querySelector(".home-dock").hasAttribute("data-chat-open"));
      await opened();
      assert.deepEqual(await documentLocks(mobile), { overflow: "hidden", homeInert: true }, "Music keeps both locks after Chat becomes nonmodal");
    }

    await mobile.evaluate(() => history.back());
    await closed();
    await mobile.locator(`#home-chat[data-open="true"][aria-modal="${slug === "projects"}"]`).waitFor({ state: "visible" });
    assert.deepEqual(await documentLocks(mobile), slug === "projects"
      ? { overflow: "hidden", homeInert: true }
      : { overflow: "", homeInert: false },
    slug === "projects" ? "Closing Projects preserves modal Chat's locks" : "Closing Music restores Home without stale locks");
    if (slug === "projects") await mobile.locator('#home-chat .home-chat-close:focus').waitFor({ state: "attached" });
    await mobile.locator('#home-chat .home-chat-close').tap();
    await mobile.locator('#home-chat[data-open="false"]').waitFor({ state: "attached" });
    assert.deepEqual(await documentLocks(mobile), { overflow: "", homeInert: false }, "Home is unlocked after the last owner releases");
    console.log(`${slug}: overlapping Chat locks survive until their final owner releases`);

    if (slug === "projects") {
      for (const [name, trigger, surface, closeName] of [
        ["Email", "[data-home-email-trigger]", '#home-email[data-open="true"]', "Close email"],
        ["Moments", "[data-home-moments-trigger]", '#home-moments[data-phase="open"]', "收起碎碎念"],
      ]) {
        const panel = mobile.locator(surface);
        await mobile.locator(`${trigger}:enabled`).tap();
        await panel.waitFor({ state: "visible" });
        await mobile.evaluate(() => history.forward());
        await opened();
        await verifyCollectionFocus(mobile, overlay, `${overlay} button[data-projects-close]`, `Projects over ${name}`);
        await mobile.keyboard.press("Escape");
        await closed();
        await panel.waitFor({ state: "visible" });
        await panel.getByRole("button", { name: closeName }).tap();
        await panel.waitFor({ state: "detached" });
        await mobile.waitForFunction(() => !document.querySelector(".home-content").inert);
        console.log(`Projects: covered ${name} leaves the collection's Tab and Escape in control`);
      }
    }
  }
  assert.deepEqual(mobileErrors, []);
  await verifyCompactFocus({ pageFor, visit });
  await verifyEngineeringRadio({ pageFor, visit, origin });
  console.log(`Browser smoke passed: hydrated Chat, desktop overlays and mobile native navigation. Chromium ${browser.version()}.`);
} finally {
  try {
    await browser?.close();
  } finally {
    await server?.stop();
  }
}
