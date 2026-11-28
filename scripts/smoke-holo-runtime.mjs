import assert from "node:assert/strict";

const cardIds = ["blip", "cubit", "facet", "nova", "ringo"];

export async function verifyHoloRuntime({ pageFor, visit }) {
  const page = await pageFor({ viewport: { width: 1366, height: 900 }, reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await visit(page, "/");
    const host = page.locator("[data-ride-coupon]");
    const frame = host.locator("iframe");
    const pack = page.frameLocator("[data-ride-coupon] iframe");
    await host.and(page.locator('[data-phase="ready"]:not([inert])')).waitFor({ state: "visible" });
    const links = await frame.evaluate(element => {
      window.holoRuntimeFrame = element.contentDocument;
      return JSON.parse(new URL(element.src).searchParams.get("links") ?? "{}");
    });

    await pack.locator("#hit").press("Enter");
    await host.and(page.locator(':modal[data-expanded="true"]')).waitFor({ state: "visible" });
    await pack.locator('body[data-phase="spread"]').waitFor({ state: "attached" });
    const foreground = await host.evaluate(dialog => {
      const bounds = dialog.getBoundingClientRect();
      const frame = dialog.querySelector("iframe");
      return {
        fillsViewport: Math.abs(bounds.width - innerWidth) < 1 && Math.abs(bounds.height - innerHeight) < 1 &&
          frame.contentWindow.innerWidth === innerWidth && frame.contentWindow.innerHeight === innerHeight,
        unclipped: getComputedStyle(frame.parentElement).clipPath === "none",
        scrollLocked: getComputedStyle(document.documentElement).overflow === "hidden",
        closeFocusVisible: dialog.querySelector("[data-ride-close]").matches(":focus-visible"),
      };
    });
    assert.deepEqual(foreground, { fillsViewport: true, unclipped: true, scrollLocked: true, closeFocusVisible: false });
    const cards = await pack.locator(".card").evaluateAll(elements => elements.map(card => ({
      id: card.dataset.card, link: card.getAttribute("href"), logo: Boolean(card.querySelector('.name img[alt="DiDi"]')),
    })));
    assert.deepEqual(cards.map(card => card.id).sort(), cardIds);
    assert.ok(cards.every(card => card.link === (links[card.id] ?? null) && card.logo), "Each card retains its configured offer and logo");

    await page.keyboard.press("Escape");
    await host.and(page.locator('[data-phase="ready"][data-expanded="false"]:not(:modal)')).waitFor({ state: "visible" });
    assert.equal(await frame.evaluate(element => element.contentDocument === window.holoRuntimeFrame && element === document.activeElement), true,
      "Closing restores the same ready iframe and focus");

    await visit(page, "/holo/ride-pack.html");
    await page.locator('body[data-phase="idle"]').waitFor({ state: "attached" });
    const bounds = await page.locator("#hit").boundingBox();
    assert.ok(bounds);
    const width = await page.locator("#pack").evaluate(element => element.offsetWidth);
    const x = bounds.x + bounds.width * .18;
    const y = bounds.y + bounds.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + width, y, { steps: 8 });
    await page.locator("#pack:is(.tug, .held)").waitFor({ state: "attached" });
    await page.mouse.up();
    await page.locator('body[data-phase="spread"]').waitFor({ state: "attached" });
    assert.deepEqual(await page.locator(".card").evaluateAll(elements => elements.map(card => card.dataset.card).sort()), cardIds);
    await page.locator("#again").click();
    await page.locator('body[data-phase="idle"]').waitFor({ state: "attached" });
    assert.equal(await page.locator(".card").count(), 0);
    assert.deepEqual(errors, []);
    console.log("Holo: real embedded keyboard reveal and reset, standalone pointer tear and reset");
  } finally {
    await page.context().close();
  }
}
