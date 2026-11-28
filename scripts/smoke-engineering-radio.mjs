import assert from "node:assert/strict";
import { renderEngineeringArticles } from "../src/lib/engineering-blogs.mjs";

const articles = [
  ["GitHub Blog", "Faster check runs", "https://github.blog/smoke-check-runs"],
  ["Cloudflare Blog", "Life of a request", "https://blog.cloudflare.com/smoke-request"],
  ["GitHub Blog", "A walk through Actions", "https://github.blog/smoke-actions"],
  ["Cloudflare Blog", "Edge caching notes", "https://blog.cloudflare.com/smoke-cache"],
].map(([source, title, link], index) => ({ source, title, link, date: new Date(Date.UTC(2026, 0, 4 - index)).toISOString() }));

const feed = /(<ol\b[^>]*\sdata-engineering-items\b[^>]*>)[\s\S]*?(<\/ol>)/;

export async function verifyEngineeringRadio({ pageFor, visit, origin }) {
  const page = await pageFor({ viewport: { width: 1366, height: 900 }, reducedMotion: "no-preference" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    let markup = renderEngineeringArticles(articles);
    await page.route(url => url.origin === origin && url.pathname === "/", async route => {
      const response = await route.fetch();
      const html = await response.text();
      assert.match(html, feed, "Home has a server-rendered radio list");
      const headers = response.headers();
      delete headers["content-length"];
      delete headers["content-encoding"];
      // Supply the Worker-rendered list before the real radio controller mounts.
      await route.fulfill({ response, headers, body: html.replace(feed, (_match, open, close) => open + markup + close) });
    });
    await visit(page, "/");

    const trigger = page.locator("[data-engineering-open]");
    const radio = page.getByRole("dialog", { name: "Engineering Radio", includeHidden: true });
    const dial = radio.getByRole("slider", { name: "Radio channel" });
    const input = radio.getByRole("textbox", { name: "Radio command" });
    const status = radio.locator("[data-engineering-status]");
    const lead = radio.locator("[data-engineering-command-output]");
    const links = radio.locator("[data-engineering-article]:not([hidden]) a[href]");
    const tuned = page.locator('[data-engineering-radio][open][data-phase="tuned"]');
    const send = async command => {
      await input.fill(command);
      await input.press("Enter");
      assert.equal(await input.evaluate(element => element === document.activeElement && element.value === ""), true);
    };
    const assertView = async (view, indices) => {
      assert.equal(await radio.getAttribute("data-view"), view);
      assert.deepEqual(await links.evaluateAll(elements => elements.map(link => link.href)), indices.map(index => articles[index].link));
    };

    assert.equal(await radio.isVisible(), false, "The radio opens from the Dock only");
    await radio.evaluate(dialog => {
      new MutationObserver((_, observer) => {
        if (dialog.dataset.phase !== "connecting") return;
        window.smokeRadioConnected = dialog.matches(":modal") && dialog.querySelector("[data-engineering-output]").inert;
        observer.disconnect();
      }).observe(dialog, { attributeFilter: ["data-phase"] });
    });
    await trigger.press("Enter");
    await tuned.waitFor({ state: "visible" });
    assert.equal(await page.evaluate(() => window.smokeRadioConnected), true, "The receiver connects before articles become interactive");
    assert.equal(await status.textContent(), "Signal locked");
    await assertView("guide", [1, 0]);
    assert.equal(await radio.getByRole("link", { name: articles[1].title }).getAttribute("target"), "_blank");

    await radio.getByRole("button", { name: "Tune to channel 04, Cloudflare Blog" }).press("Enter");
    await assertView("station", [1, 3]);
    assert.equal(await dial.getAttribute("aria-valuetext"), "CH 04 · Cloudflare Blog");
    await dial.press("Home");
    await assertView("guide", [1, 0]);
    await dial.press("ArrowRight");
    await assertView("station", []);
    assert.equal(await status.textContent(), "No signal", "A missing feed does not break the other stations");

    await send("tune 07");
    await assertView("station", [0, 2]);
    assert.equal(await lead.textContent(), "tune 07");
    await send("tune 99");
    assert.match(await radio.locator("[data-engineering-command-feedback]:visible").textContent(), /Enter a channel/);
    await assertView("station", [0, 2]);
    await send("recent");
    await assertView("archive", [0, 1, 2, 3]);
    await send("stations");
    await assertView("guide", [1, 0]);

    await page.keyboard.press("Escape");
    await page.locator('[data-engineering-open][aria-expanded="false"]:focus').waitFor({ state: "visible" });
    assert.equal(await radio.isVisible(), false);

    markup = "";
    await visit(page, "/");
    await page.setViewportSize({ width: 1920, height: 900 });
    for (const [opener, surface] of [
      ["[data-home-chat-trigger]:enabled", '#home-chat[data-open="true"][aria-modal="false"]'],
      ["[data-home-moments-trigger]", '#home-moments[data-phase="open"][data-mode="side"]'],
    ]) {
      const panel = page.locator(surface);
      await page.locator(opener).click();
      await panel.waitFor({ state: "visible" });
      await trigger.press("Enter");
      await tuned.waitFor({ state: "visible" });
      assert.equal(await status.textContent(), "No signal");
      await radio.getByText("Articles are temporarily unavailable.").waitFor({ state: "visible" });
      assert.equal(await dial.isVisible(), false);
      await page.keyboard.press("Escape");
      await page.locator('[data-engineering-open][aria-expanded="false"]:focus').waitFor({ state: "visible" });
      assert.equal(await panel.isVisible(), true, `Escape closes the native Radio dialog before ${surface}`);
      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "detached" });
    }
    assert.deepEqual(errors, []);
    console.log("Engineering Radio: Dock connection, guide and archive, dial and command tuning, no-signal fallback");
  } finally {
    await page.context().close();
  }
}
