export function collectionOverlayAttributes(isOverlay: boolean, titleId: string) {
  if (!isOverlay) return {};

  return {
    "data-collection-overlay": true,
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": titleId,
    "aria-hidden": "true",
    inert: true,
  } as const;
}
