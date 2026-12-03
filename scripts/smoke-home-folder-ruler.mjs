import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

const readyRuler = "[data-folder-ruler][data-folder-ready]";
const grip = "[data-folder-grip]";
const viewport = "[data-folder-viewport]";

export async function revealHomeFolder(page, selector) {
  const ruler = page.locator(readyRuler);
  // Establish keyboard modality before focusing an anchor outside the clip.
  await ruler.locator(grip).press("Tab");
  const link = ruler.locator(selector);
  await link.focus();
  await link.evaluate(anchor => anchor.scrollIntoView({ block: "center", behavior: "instant" }));
  return link;
}

const navigation = page => page.evaluate(() => ({ url: location.href, length: history.length, state: history.state }));

async function waitPosition(page, target, tolerance) {
  await page.waitForFunction(({ selector, target, tolerance }) => {
    const value = document.querySelector(selector)?.style.getPropertyValue("--folder-position");
    return value && Math.abs(Number(value) - target) < tolerance;
  }, { selector: readyRuler, target, tolerance });
}

async function expectStop(ruler, index, title, path) {
  const slider = ruler.locator(`${grip}[aria-valuenow="${index}"]`);
  await slider.waitFor({ state: "attached" });
  assert.equal(await slider.getAttribute("aria-valuetext"), title);
  const selected = ruler.locator("[data-folder-stop][data-current] a[data-folder]");
  assert.equal(await selected.evaluate(link => new URL(link.href).pathname), path);
  assert.equal(await ruler.locator("a[href]:not([data-folder])").count(), 0, "The ruler uses only its original folder links");
}

async function waitUntil(check, message) {
  const deadline = performance.now() + 10000;
  do {
    if (await check()) return;
    await delay(20);
  } while (performance.now() < deadline);
  assert.fail(message);
}

async function watchGraduations(ruler, horizontal) {
  await ruler.evaluate((root, { horizontal, grip }) => {
    const slider = root.querySelector(grip);
    const ticks = [...root.querySelectorAll(".folder-tick")];
    const center = ({ x, y, width, height }) => horizontal ? x + width / 2 : y + height / 2;
    const highlighted = () => [...root.querySelectorAll("[data-at-grip]")].map(tick => ({
      index: ticks.indexOf(tick),
      major: tick.classList.contains("folder-tick-major"),
      offset: center(tick.getBoundingClientRect()) - center(slider.getBoundingClientRect()),
    }));
    const samples = [highlighted()];
    // Read the geometry on each highlight change, even within one input event.
    const observer = new MutationObserver(() => samples.push(highlighted()));
    observer.observe(root, { subtree: true, attributes: true, attributeFilter: ["data-at-grip"] });
    window.rulerSmokeGraduations = () => {
      observer.disconnect();
      delete window.rulerSmokeGraduations;
      return { samples, final: highlighted() };
    };
  }, { horizontal, grip });
}

async function expectGraduations(ruler, direction, count) {
  const observed = await ruler.page().evaluate(() => window.rulerSmokeGraduations?.());
  assert.ok(observed, "The page retained its graduation observer throughout the drag");
  const { samples, final } = observed;
  assert.ok(samples.every(marks => marks.length <= 1), "Only one graduation is highlighted at a time");
  const start = samples[0][0];
  assert.ok(start?.major, "A settled folder starts on a highlighted major graduation");
  const positions = [];
  for (const { index, offset } of samples.flat()) {
    assert.ok(index >= 0 && Math.abs(offset) <= 1, `Highlighted graduation aligns with the thumb within 1px (offset ${offset}px)`);
    if (positions.at(-1) !== index) positions.push(index);
  }
  assert.deepEqual(positions, Array.from({ length: count + 1 }, (_, step) => start.index + step * direction),
    "A sparse drag crosses consecutive graduations in order");
  assert.deepEqual(final, [], "No graduation is highlighted when the thumb is between marks");
}

export async function verifyHomeFolderRuler({ pageFor, visit }) {
  const desktop = await pageFor({ viewport: { width: 1366, height: 900 }, reducedMotion: "no-preference" });
  try {
    await visit(desktop, "/");
    const ruler = desktop.locator(readyRuler);
    const slider = ruler.locator(grip);
    await ruler.locator(viewport).evaluate(rail => rail.scrollIntoView({ block: "center", behavior: "instant" }));
    assert.equal(await slider.getAttribute("aria-orientation"), "vertical");
    await expectStop(ruler, 1, "What I Use", "/what-i-use");
    const before = await navigation(desktop);
    const bounds = await slider.boundingBox();
    assert.ok(bounds);
    const range = await ruler.locator(viewport).evaluate(el => el.clientHeight - el.querySelector("[data-folder-stop]").offsetHeight);
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    await watchGraduations(ruler, false);
    await desktop.mouse.move(x, y);
    await desktop.mouse.down();
    const sparse = 3.45 / 7;
    await desktop.mouse.move(x, y + range * sparse / 6);
    await waitPosition(desktop, sparse, 0.04);
    await expectGraduations(ruler, 1, 3);
    await desktop.mouse.move(x, y + range * 2.3 / 6, { steps: 8 });
    await ruler.and(desktop.locator("[data-folder-dragging]")).waitFor({ state: "attached" });
    await waitPosition(desktop, 2.3, 0.08);
    const moved = await slider.boundingBox();
    assert.ok(moved && moved.y > bounds.y + 20, "Desktop grip follows the drag");
    await desktop.mouse.up();
    await waitPosition(desktop, 2, 0.01);
    await expectStop(ruler, 3, "Music", "/music");
    await slider.press("ArrowUp");
    await expectStop(ruler, 2, "Projects", "/projects");
    const projectsMark = await ruler.locator(".folder-tick-major[data-at-grip]").boundingBox();
    const projectsGrip = await slider.boundingBox();
    assert.ok(projectsMark && projectsGrip
      && Math.abs(projectsMark.y + projectsMark.height / 2 - projectsGrip.y - projectsGrip.height / 2) <= 1,
    "The settled Projects graduation aligns with the desktop thumb");
    await slider.press("ArrowDown");
    await slider.press("ArrowDown");
    await expectStop(ruler, 4, "Memory", "/memory");
    await slider.press("End");
    await expectStop(ruler, 7, "Books", "/books");
    await slider.press("Home");
    await expectStop(ruler, 1, "What I Use", "/what-i-use");
    assert.deepEqual(await navigation(desktop), before, "Browsing the ruler leaves navigation unchanged");
  } finally {
    await desktop.context().close();
  }

  const mobile = await pageFor({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    await mobile.addInitScript(() => {
      window.rulerSmokeTicks = 0;
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        const result = Reflect.apply(start, this, args);
        if (this.context.state === "running" && Math.abs((this.buffer?.duration ?? 0) - .006) < .001) {
          window.rulerSmokeTicks++;
        }
        return result;
      };
    });
    const touch = await mobile.context().newCDPSession(mobile);
    // Playwright's DOM evaluations can grant activation. Keep the first touch cold.
    const read = async expression => {
      const { result, exceptionDetails } = await touch.send("Runtime.evaluate", {
        expression, returnByValue: true, userGesture: false,
      });
      assert.equal(exceptionDetails, undefined, exceptionDetails?.exception?.description);
      return result.value;
    };
    await visit(mobile, "/");
    const ruler = mobile.locator(readyRuler);
    await waitUntil(() => read(`Boolean(document.querySelector('${readyRuler}'))`), "Mobile ruler is ready");
    const point = await read(`(() => {
      const rail = document.querySelector('${viewport}');
      rail.scrollIntoView({ block: "center", behavior: "instant" });
      const link = rail.querySelector('[data-folder-stop][data-current] a[data-folder="what-i-use"]');
      const bounds = link.getBoundingClientRect();
      const x = bounds.left + bounds.width * .75;
      const y = bounds.top + bounds.height * .55;
      return {
        x, y, step: link.closest("[data-folder-stop]").offsetWidth,
        hit: document.elementFromPoint(x, y)?.closest("[data-folder]")?.dataset.folder,
      };
    })()`);
    assert.equal(point.hit, "what-i-use");
    assert.equal(await read(`document.querySelector('${grip}').getAttribute('aria-orientation')`), "horizontal");
    const before = await read("({ url: location.href, length: history.length, state: history.state })");
    assert.equal(await read("navigator.userActivation.hasBeenActive || window.rulerSmokeTicks > 0"), false, "Start from cold audio");
    const touchAt = (type, x, y) => touch.send("Input.dispatchTouchEvent", {
      type, touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
    await touchAt("touchStart", point.x, point.y);
    const move = fraction => touchAt("touchMove", point.x - point.step * fraction, point.y);
    const reached = (target, tolerance) => read(`(() => {
      const dragging = document.querySelector('${readyRuler}[data-folder-dragging]');
      return dragging && Math.abs(Number(dragging.style.getPropertyValue("--folder-position")) - ${target}) < ${tolerance};
    })()`);
    for (const fraction of [.2, .4, .6, .78]) await move(fraction);
    await waitUntil(() => reached(.78, .08), "The folder follows a partial touch drag");
    // Release on an exact stop so a later snap cannot mask missing first-gesture audio.
    await move(1);
    await waitUntil(() => reached(1, .01), "Reach the next folder before lifting the finger");
    await touchAt("touchEnd");
    await waitUntil(() => read("window.rulerSmokeTicks > 0"), "The first trusted mobile drag plays a ruler tick");
    await waitPosition(mobile, 1, 0.01);
    await expectStop(ruler, 2, "Projects", "/projects");
    assert.deepEqual(await navigation(mobile), before, "Dragging from a real folder link does not activate it");

    const slider = ruler.locator(grip);
    await slider.waitFor({ state: "visible" });
    const dragThumb = async (from, direction) => {
      await waitPosition(mobile, from, 0.001);
      const bounds = await slider.boundingBox();
      assert.ok(bounds);
      const x = bounds.x + bounds.width / 2;
      const y = bounds.y + bounds.height / 2;
      assert.ok(await slider.evaluate((thumb, { x, y }) => thumb.contains(document.elementFromPoint(x, y)), { x, y }),
        "A touch at the visible thumb hits the slider");
      await watchGraduations(ruler, true);
      await touchAt("touchStart", x, y);
      const sparse = .65;
      await touchAt("touchMove", x - point.step * sparse * direction, y);
      await waitUntil(() => reached(from + sparse * direction, .04), "The thumb moves the folder rail during touch");
      await expectGraduations(ruler, direction, 4);
      await touchAt("touchEnd");
      await waitPosition(mobile, from + direction, .01);
    };
    await dragThumb(1, 1);
    await expectStop(ruler, 3, "Music", "/music");
    await dragThumb(2, -1);
    await expectStop(ruler, 2, "Projects", "/projects");
    assert.deepEqual(await navigation(mobile), before, "Thumb dragging leaves navigation unchanged");

    await ruler.locator('[data-folder="projects"]').tap();
    await mobile.waitForURL(url => url.pathname === "/projects");
    await mobile.locator('[data-projects-stage="overlay"][data-project-state="open"]').waitFor({ state: "visible" });
  } finally {
    await mobile.context().close();
  }
  console.log("Folder ruler: ordered graduations on mouse and touch drags, desktop keys, first mobile tick, and Projects open");
}
