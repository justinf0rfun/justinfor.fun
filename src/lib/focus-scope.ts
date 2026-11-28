export function hasNativeModal(document: Document) {
  return document.querySelector("dialog:modal") !== null;
}

export function isFocusSurfaceVisible(surface: Element | null | undefined) {
  return Boolean(surface && !surface.closest("[hidden]") && getComputedStyle(surface).visibility === "visible");
}

export function hasFocusOutside(scope: HTMLElement) {
  const document = scope.ownerDocument;
  const active = document.activeElement;
  return Boolean(active && active !== document.body && active !== document.documentElement && !scope.contains(active) &&
    isFocusSurfaceVisible(active) && !active.closest('[inert], [aria-hidden="true"]'));
}

export function restoreOverlayFocus(scope: HTMLElement, trigger: HTMLElement, previous: Element | null) {
  // A newly opened surface may already have focus while the return flight finishes.
  if (hasFocusOutside(scope)) return;
  trigger.focus({ preventScroll: true });
  if (scope.ownerDocument.activeElement !== trigger && previous instanceof HTMLElement && previous.isConnected &&
      isFocusSurfaceVisible(previous) && !previous.closest('[inert], [aria-hidden="true"]')) {
    previous.focus({ preventScroll: true });
  }
}

const tabStopSelector = "a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]";

export function trapTabFocus(event: KeyboardEvent, scope: HTMLElement, focusOptions?: FocusOptions) {
  const document = scope.ownerDocument;
  if (event.key !== "Tab" || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
      hasNativeModal(document)) return;
  if (!isFocusSurfaceVisible(scope) || scope.closest('[inert], [aria-hidden="true"]')) return;

  const stops = [...scope.querySelectorAll<HTMLElement>(tabStopSelector)]
    .filter(element => element.tabIndex >= 0 && !element.matches(':disabled, input[type="hidden"]') &&
      !element.closest('[inert], [hidden], [aria-hidden="true"]') &&
      element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible")
    .sort((a, b) => (a.tabIndex || Number.MAX_SAFE_INTEGER) - (b.tabIndex || Number.MAX_SAFE_INTEGER));
  const first = stops[0];
  const last = stops.at(-1);
  if (!first || !last) return;

  const active = document.activeElement;
  const boundary = event.shiftKey ? first : last;
  if (active !== scope && active !== boundary && scope.contains(active)) {
    if (stops.some(element => element === active)) return;
    // A programmatically focused heading can still advance in document order.
    const direction = event.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
    if (active && stops.some(element => active.compareDocumentPosition(element) & direction)) return;
  }

  event.preventDefault();
  (event.shiftKey ? last : first).focus(focusOptions);
}
