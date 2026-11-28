import assert from "node:assert/strict";
import test from "node:test";
import { lockDocumentScroll, lockInert } from "../src/lib/document-locks.ts";

function rootStyle() {
  const properties = new Map();
  return {
    set overflow(value) {
      this.setProperty("overflow-x", value);
      this.setProperty("overflow-y", value);
    },
    setProperty(property, value, priority = "") {
      if (value) properties.set(property, { value, priority });
      else properties.delete(property);
    },
    getPropertyValue(property) { return properties.get(property)?.value ?? ""; },
    getPropertyPriority(property) { return properties.get(property)?.priority ?? ""; },
  };
}

test("the last scroll owner restores each original inline value and priority in either release order", (t) => {
  const style = rootStyle();
  style.setProperty("overflow-x", "clip", "important");
  style.setProperty("overflow-y", "scroll");
  const originalDocument = globalThis.document;
  globalThis.document = { documentElement: { style } };
  t.after(() => {
    if (originalDocument) globalThis.document = originalDocument;
    else delete globalThis.document;
  });

  for (const [first, last] of [[0, 1], [1, 0]]) {
    const releases = [lockDocumentScroll(), lockDocumentScroll()];
    releases[first]();
    releases[first]();
    assert.equal(style.getPropertyValue("overflow-x"), "hidden");
    assert.equal(style.getPropertyValue("overflow-y"), "hidden");
    releases[last]();
    assert.equal(style.getPropertyValue("overflow-x"), "clip");
    assert.equal(style.getPropertyPriority("overflow-x"), "important");
    assert.equal(style.getPropertyValue("overflow-y"), "scroll");
    assert.equal(style.getPropertyPriority("overflow-y"), "");
  }

  style.setProperty("overflow-x", "");
  style.setProperty("overflow-y", "");
  const release = lockDocumentScroll();
  style.setProperty("color", "red");
  release();
  assert.equal(style.getPropertyValue("overflow-x"), "");
  assert.equal(style.getPropertyValue("overflow-y"), "");
  assert.equal(style.getPropertyValue("color"), "red");
});

test("inert owners share only the same element and restore its original state", () => {
  const main = { inert: false };
  const controls = { inert: true };
  const releaseChat = lockInert(main);
  const releaseMusic = lockInert(main);
  const releaseControls = lockInert(controls);
  lockInert(null)();

  releaseChat();
  releaseChat();
  assert.equal(main.inert, true);
  releaseMusic();
  assert.equal(main.inert, false);
  releaseControls();
  assert.equal(controls.inert, true);
});
