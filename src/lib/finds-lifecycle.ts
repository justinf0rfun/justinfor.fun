const closingEvent = "finds-closing";

export function notifyFindsClosing(stage: HTMLElement) {
  // Let the transition capture its geometry before resetting the cabinet.
  queueMicrotask(() => {
    if (stage.dataset.xBookmarksState === "closing") stage.dispatchEvent(new Event(closingEvent));
  });
}

export function onFindsClosing(element: HTMLElement | null, reset: () => void) {
  const stage = element?.closest('[data-x-bookmarks-stage="overlay"]');
  if (!stage) return;
  stage.addEventListener(closingEvent, reset);
  return () => stage.removeEventListener(closingEvent, reset);
}
