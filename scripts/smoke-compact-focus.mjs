import assert from "node:assert/strict";

const waitFocus = (page, selector) => page.locator(`${selector}:focus`).waitFor({ state: "attached" });

async function wrapFocus(page, first, last, modifier = "") {
  await page.locator(last).focus();
  await page.keyboard.press(`${modifier}Tab`);
  await waitFocus(page, first);
  await page.keyboard.press(`${modifier}Shift+Tab`);
  await waitFocus(page, last);
}

export async function verifyCompactFocus({ pageFor, visit }) {
  const mobile = await pageFor({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    await mobile.clock.install();
    await visit(mobile, "/");
    await mobile.locator("[data-home-chat-trigger]:enabled").press("Enter");
    const chat = mobile.locator('#home-chat[data-open="true"][aria-modal="true"]');
    await chat.waitFor({ state: "visible" });
    await waitFocus(mobile, "#home-chat .home-chat-close");
    const handle = "#home-chat .home-chat-handle";
    const voice = "#home-chat .home-chat-voice-entry";
    const send = chat.locator(".home-chat-send");
    await wrapFocus(mobile, handle, voice);

    // Keep each reply pending until its real keypress has been checked.
    await mobile.clock.pauseAt(await mobile.evaluate(() => Date.now() + 5000));
    for (const key of ["Tab", "Shift+Tab"]) {
      await send.and(mobile.locator(":enabled")).press("Enter");
      await send.and(mobile.locator(":disabled")).waitFor({ state: "attached" });
      await mobile.keyboard.press(key);
      const state = await chat.evaluate(panel => ({
        replying: panel.querySelector(".home-chat-send").disabled && panel.querySelector(".home-chat-voice-entry").disabled,
        focused: panel.contains(document.activeElement),
      }));
      assert.deepEqual(state, { replying: true, focused: true }, `${key} keeps focus in Chat during the reply`);
      await mobile.clock.runFor(1000);
      await send.and(mobile.locator(":enabled")).waitFor({ state: "attached" });
    }
    await mobile.clock.resume();

    await mobile.locator(voice).press("Enter");
    const returnToText = "#home-chat .home-chat-return";
    await waitFocus(mobile, returnToText);
    await wrapFocus(mobile, handle, returnToText);
    await mobile.keyboard.press("Escape");
    await waitFocus(mobile, voice);
    await mobile.keyboard.press("Tab");
    await waitFocus(mobile, handle);
    console.log("Compact Chat: text and voice boundaries, and Tab/Shift+Tab during a reply");
  } finally {
    await mobile.context().close();
  }

  const tablet = await pageFor({ viewport: { width: 900, height: 900 } });
  try {
    await visit(tablet, "/");
    const trigger = "[data-inspired-trigger]";
    await tablet.locator(trigger).press("Enter");
    const panel = '#inspired-credits:popover-open[data-view="list"] .inspired-panel[aria-modal="true"]';
    await tablet.locator(panel).waitFor({ state: "visible" });
    await tablet.locator(`${panel} [data-inspired-pick="dots"]`).press("Enter");
    const details = `${panel} #inspired-dots:not([hidden])`;
    const phoneOnly = tablet.locator(`${details} [data-phone-only]`);
    assert.equal(await phoneOnly.getAttribute("aria-disabled"), "true");
    assert.equal(await phoneOnly.evaluate(link => link.tabIndex), -1);

    const moments = `${details} [data-inspired-feature]:not([data-phone-only])`;
    const original = `${details} .inspired-links a`;
    // macOS WebKit uses Option+Tab for native link traversal.
    const macWebKit = process.platform === "darwin" && tablet.context().browser().browserType().name() === "webkit";
    const tab = macWebKit ? "Alt+Tab" : "Tab";
    await tablet.locator(moments).focus();
    await tablet.keyboard.press(tab);
    await waitFocus(tablet, original);
    await tablet.keyboard.press(`Shift+${tab}`);
    await waitFocus(tablet, moments);
    const first = `${panel} .inspired-header button`;
    const last = `${panel} [data-inspired-pick="segmented-navigation"]`;
    await wrapFocus(tablet, first, last);
    await wrapFocus(tablet, first, last, "Alt+");
    await tablet.keyboard.press("Escape");
    await waitFocus(tablet, trigger);
    console.log("Compact Inspired: Tab and Alt+Tab wrap in both directions and skip the disabled phone link");
  } finally {
    await tablet.context().close();
  }

  const desktop = await pageFor({ viewport: { width: 1440, height: 900 } });
  try {
    await visit(desktop, "/");
    const credits = "#inspired-credits:popover-open";
    await desktop.locator("[data-inspired-trigger]").press("Enter");
    await desktop.locator(`${credits} [data-inspired-pick="noe"]`).press("Enter");
    const article = desktop.locator(`${credits} #inspired-noe`).getByRole("link", { name: /Article navigation/ });
    const articlePath = await article.evaluate(link => new URL(link.href).pathname);
    await article.press("Enter");
    await desktop.waitForURL(url => url.pathname === articlePath && !url.searchParams.has("inspired"));
    await desktop.locator(credits).waitFor({ state: "visible" });

    const share = "[data-article-share-open]";
    const dialog = desktop.locator("dialog[data-article-share]:modal");
    await desktop.locator(share).press("Enter");
    await dialog.waitFor({ state: "visible" });
    await desktop.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    await waitFocus(desktop, share);
    assert.equal(await desktop.locator(credits).count(), 1, "the first Escape closes Share and keeps Inspired open");
    await desktop.keyboard.press("Escape");
    await desktop.locator(credits).waitFor({ state: "detached" });
    console.log("Article Share: native dialog owns Escape before Inspired");
  } finally {
    await desktop.context().close();
  }
}
