import { hasFocusOutside, hasNativeModal } from "../lib/focus-scope";

type HoloWindow = Window & { holoPack?: { full: () => void; compact: () => void } };
const collectionOverlay = "[data-collection-overlay]";

export function mountRideCoupon() {
  const root = document.querySelector<HTMLDialogElement>("[data-ride-coupon]");
  if (!root) return;
  const frame = root.querySelector<HTMLIFrameElement>("iframe")!;
  const close = root.querySelector<HTMLButtonElement>("[data-ride-close]")!;
  const title = root.querySelector<HTMLHeadingElement>("h2")!;
  let expanded = false;
  let startedDocument: Document | null = null;
  let focusAfterReload = false;
  let entranceDelayElapsed = false;
  const send = (command: string, details = {}) => frame.contentWindow?.postMessage({ type: "ride-pack-command", command, ...details }, location.origin);
  const covered = () => !!document.querySelector(
    `.home-content[inert], #home-chat[data-open="true"], .home-dock[data-moments-open="true"], .home-dock[data-email-open="true"], ${collectionOverlay}[aria-hidden="false"]`,
  );

  function present(next: boolean, keyboard = false) {
    if (expanded === next || (next && covered())) return;
    const pack = startedDocument && frame.contentDocument === startedDocument
      ? (frame.contentWindow as HoloWindow | null)?.holoPack
      : undefined;
    expanded = next; root!.close(); root!.dataset.expanded = String(next); close.hidden = !next;
    title.autofocus = next;
    if (next) {
      window.dispatchEvent(new CustomEvent("ride-coupon-opening")); root!.showModal(); title.focus({ preventScroll: true });
      const controls = getComputedStyle(close);
      frame.contentDocument?.documentElement.style.setProperty("--host-safe-top", `${Math.max(0, parseFloat(controls.top) - 16)}px`);
      frame.contentDocument?.documentElement.style.setProperty("--host-safe-right", `${Math.max(0, parseFloat(controls.right) - 16)}px`);
      pack?.full();
    } else {
      root!.show(); pack?.compact();
      if (keyboard) frame.focus({ preventScroll: true });
    }
  }
  function sync() {
    const child = frame.contentDocument;
    if (startedDocument && startedDocument !== child) {
      focusAfterReload ||= root!.contains(document.activeElement);
      startedDocument = null;
      root!.dataset.ready = "false";
      root!.dataset.entering = "false";
      root!.inert = true;
      present(false);
    }
    const hidden = covered(); if (hidden && expanded) present(false);
    root!.dataset.covered = String(hidden);
    send("pause", { paused: hidden || document.hidden || document.documentElement.dataset.inspiredOpen === "true" });
    if (child && entranceDelayElapsed && !startedDocument && !hidden && !document.hidden && (frame.contentWindow as HoloWindow | null)?.holoPack) {
      startedDocument = child;
      send("start");
    }
  }
  window.addEventListener("message", event => {
    if (event.origin !== location.origin || event.source !== frame.contentWindow || event.data?.type !== "ride-pack") return;
    if (event.data.event === "loaded") sync();
    else if (!startedDocument || frame.contentDocument !== startedDocument) return;
    if (event.data.event === "reset" && !expanded) { root!.dataset.ready = "false"; root!.inert = true; }
    if (event.data.event === "enter") { root!.dataset.ready = "true"; root!.dataset.entering = "true"; root!.inert = false; }
    if (event.data.event === "ready") {
      root!.dataset.ready = "true"; root!.dataset.entering = "false"; root!.inert = false; sync();
      if (focusAfterReload && root!.dataset.covered === "false" && !hasNativeModal(document) && !hasFocusOutside(root!)) {
        frame.focus({ preventScroll: true });
      }
      focusAfterReload = false;
    }
    if (event.data.event === "interact") { window.dispatchEvent(new CustomEvent("ride-coupon-opening")); send("pause", { paused: false }); }
    if (event.data.event === "released") present(true);
    if (event.data.event === "close") present(false, true);
    root!.dataset.phase = event.data.event;
  });
  close.addEventListener("click", event => present(false, event.detail === 0));
  root.addEventListener("cancel", event => { event.preventDefault(); present(false, true); });
  frame.addEventListener("load", sync);
  document.addEventListener("visibilitychange", sync);
  const footer = document.querySelector(".home-content .local-time-footer");
  if (footer) new IntersectionObserver(([entry]) => { root!.dataset.footer = String(entry.isIntersecting); }).observe(footer);
  const observer = new MutationObserver(sync);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-inspired-open"] });
  for (const element of document.querySelectorAll(`.home-content, #home-chat, .home-dock, ${collectionOverlay}`)) {
    observer.observe(element, { attributes: true, attributeFilter: ["inert", "data-open", "data-moments-open", "data-email-open", "aria-hidden"] });
  }
  window.setTimeout(() => { entranceDelayElapsed = true; sync(); }, 1000);
  sync();
}
