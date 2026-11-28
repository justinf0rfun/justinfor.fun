import assert from "node:assert/strict";
import test from "node:test";
import { revealBookJacketImage } from "../src/scripts/book-jacket.ts";

function jacket(naturalWidth) {
  const fallback = new Set(["series", "title", "authors"]);
  const image = {
    naturalWidth,
    dataset: {},
    closest: () => ({ querySelectorAll: () => [...fallback].map(label => ({ remove: () => fallback.delete(label) })) }),
  };
  return { image, fallback };
}

test("an unloaded or placeholder-size cover leaves the jacket lettering visible", () => {
  for (const width of [0, 39]) {
    const { image, fallback } = jacket(width);
    revealBookJacketImage(image);
    assert.deepEqual(image.dataset, {});
    assert.equal(fallback.size, 3);
  }
});

test("a ready book cover replaces its fallback lettering on both first and repeated reveal", () => {
  const { image, fallback } = jacket(40);
  revealBookJacketImage(image);
  revealBookJacketImage(image);
  assert.equal(image.dataset.ready, "");
  assert.equal(fallback.size, 0);
});
