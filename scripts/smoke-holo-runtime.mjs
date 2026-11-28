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
    const ready = host.and(page.locator('[open][data-phase="ready"][data-expanded="false"]:not(:modal):not([inert])'));
    await ready.waitFor({ state: "visible" });
    const links = await frame.evaluate(element => {
      window.holoRuntimeFrame = element.contentDocument;
      return JSON.parse(new URL(element.src).searchParams.get("links") ?? "{}");
    });
    const reveal = async () => {
      await pack.locator("#hit").press("Enter");
      await host.and(page.locator(':modal[data-expanded="true"]')).waitFor({ state: "visible" });
      await pack.locator('body[data-phase="spread"]').waitFor({ state: "attached" });
    };
    const assertOffers = async () => {
      const cards = await pack.locator(".card").evaluateAll(elements => elements.map(card => ({
        id: card.dataset.card, link: card.getAttribute("href"), logo: Boolean(card.querySelector('.name img[alt="DiDi"]')),
      })));
      assert.deepEqual(cards.map(card => card.id).sort(), cardIds);
      assert.ok(cards.every(card => card.link === (links[card.id] ?? null) && card.logo), "Each card retains its configured offer and logo");
    };

    await reveal();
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
    await assertOffers();

    await page.keyboard.press("Escape");
    await ready.waitFor({ state: "visible" });
    assert.equal(await frame.evaluate(element => element.contentDocument === window.holoRuntimeFrame && element === document.activeElement), true,
      "Closing restores the same ready iframe and focus");

    const reloadPack = async () => {
      await frame.evaluate(element => {
        window.holoRuntimeFrame = element.contentDocument;
        element.contentWindow.location.reload();
      });
      await page.waitForFunction(() => {
        const element = document.querySelector("[data-ride-coupon] iframe");
        return element.contentDocument !== window.holoRuntimeFrame && element.contentWindow.holoPack;
      });
      await ready.waitFor({ state: "visible" });
      await pack.locator('body[data-phase="idle"]').waitFor({ state: "attached" });
      assert.equal(await pack.locator(".card").count(), 0, "Reload starts with a fresh pack");
      assert.notEqual(await page.locator("html").evaluate(el => getComputedStyle(el).overflow), "hidden", "Reload releases the page scroll lock");
    };
    const theme = page.locator("[data-theme-dial]");
    await theme.focus();
    await reloadPack();
    assert.equal(await theme.evaluate(el => el === document.activeElement), true, "Compact reload preserves Home focus");
    await reveal();
    await assertOffers();

    assert.equal(await host.evaluate(el => el.contains(document.activeElement)), true, "Expanded pack owns focus before reloading");
    await reloadPack();
    assert.equal(await frame.evaluate(el => el === document.activeElement), true, "Expanded reload restores focus to the ready iframe");
    await reveal();
    await assertOffers();
    console.log("Holo: compact and expanded iframe reloads recover a reusable pack and the right focus");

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
