import assert from "node:assert/strict";
import test from "node:test";
import { notifyFindsClosing, onFindsClosing } from "../src/lib/finds-lifecycle.ts";

const overlay = () => Object.assign(new EventTarget(), { dataset: { xBookmarksState: "closing" } });

test("each Finds overlay subscriber resets after the current turn while the stage is still closing", async () => {
  const stage = overlay();
  const child = { closest: () => stage };
  const calls = [];
  onFindsClosing(child, () => calls.push("cabinet"));
  const stop = onFindsClosing(child, () => calls.push("read tab"));

  notifyFindsClosing(stage);
  assert.deepEqual(calls, []);
  await Promise.resolve();
  assert.deepEqual(calls, ["cabinet", "read tab"]);

  stop();
  notifyFindsClosing(stage);
  await Promise.resolve();
  assert.deepEqual(calls, ["cabinet", "read tab", "cabinet"]);
});

test("a superseded close cannot reset a reopened stage and standalone Finds has no overlay subscription", async () => {
  const stage = overlay();
  onFindsClosing({ closest: () => stage }, () => assert.fail("Reopened stage must not reset"));
  notifyFindsClosing(stage);
  stage.dataset.xBookmarksState = "opening";
  await Promise.resolve();

  assert.equal(onFindsClosing({ closest: selector => {
    assert.equal(selector, '[data-x-bookmarks-stage="overlay"]');
    return null;
  } }, () => {}), undefined);
});
