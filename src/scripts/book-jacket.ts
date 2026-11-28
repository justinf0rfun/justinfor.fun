export function revealBookJacketImage(image: HTMLImageElement) {
  if (image.naturalWidth < 40) return;
  image.dataset.ready = "";
  image.closest(".book-jacket")?.querySelectorAll(":scope > span").forEach((lettering) => lettering.remove());
}
