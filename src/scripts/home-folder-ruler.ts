import { animate } from "motion";
import { wakeSound } from "../lib/wake-sound";

type Gesture = {
  id: number;
  surface: HTMLElement;
  x: number;
  y: number;
  origin: number;
  range: number;
  horizontal: boolean;
  moved: boolean;
  sound: boolean;
  playedTick?: boolean;
};

export function mountHomeFolderRuler(root: HTMLElement) {
  const viewport = root.querySelector<HTMLElement>("[data-folder-viewport]")!;
  const grip = root.querySelector<HTMLElement>("[data-folder-grip]")!;
  const stops = [...root.querySelectorAll<HTMLElement>("[data-folder-stop]")];
  const links = stops.map(stop => stop.querySelector<HTMLAnchorElement>("[data-folder]")!);
  const last = stops.length - 1;
  if (last < 1) return;

  const horizontal = matchMedia("(max-width: 767px), (pointer: coarse)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (value: number) => Math.max(0, Math.min(last, value));
  const ticks = [...root.querySelectorAll<HTMLElement>(".folder-tick")];
  const divisions = stops[0].querySelectorAll(".folder-tick").length;
  const firstMajor = ticks.findIndex(mark => mark.classList.contains("folder-tick-major"));
  let litMark: HTMLElement | undefined = ticks[firstMajor];
  let position = 0, selected = 0;
  let destination = 0, frame = 0, travelSound = false;
  let motion: { stop(): void } | undefined;
  let gesture: Gesture | undefined;
  let suppressClick = false;
  const hint = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    grip.setAttribute("data-grip-hint", "");
    hint.disconnect();
  }, { threshold: .95 });

  function paint(next: number, sound = false) {
    const previous = position;
    if (gesture?.moved && next !== position) {
      const look = Math.sign(next - position) * (gesture.horizontal ? -1 : 1);
      root.style.setProperty("--grip-look", String(look));
    }
    position = clamp(next);
    root.style.setProperty("--folder-position", String(position));
    root.style.setProperty("--folder-progress", String(position / last));
    const index = Math.round(position);
    root.toggleAttribute("data-folder-between", Math.abs(position - index) > .28);
    if (index !== selected) {
      stops[selected]?.removeAttribute("data-current");
      selected = index;
      stops[index].setAttribute("data-current", "");
      const title = stops[index].dataset.folderTitle!;
      grip.setAttribute("aria-valuenow", String(index + 1));
      grip.setAttribute("aria-valuetext", title);
    }
    const units = position * divisions;
    const nearest = Math.round(units);
    const aligned = Math.abs(units - nearest) < 1e-6;
    const mark = Math.abs(units - nearest) < .25 ? ticks[firstMajor + nearest] : undefined;
    if (litMark !== mark) {
      litMark?.removeAttribute("data-at-grip");
      mark?.setAttribute("data-at-grip", "");
      litMark = mark;
    }
    if (sound && aligned && Math.abs(position - previous) > 1e-6 && !document.hidden) {
      const played = wakeSound.playRulerTick();
      if (gesture) gesture.playedTick = played || gesture.playedTick === true;
    }
  }

  // Pointer events can jump across several marks. Give each crossing a rendered
  // frame, while letting motion between marks follow the latest pointer position.
  function advance() {
    frame = 0;
    if (position === destination) return;
    const units = position * divisions;
    const forward = destination > position;
    const boundary = forward ? Math.floor(units + 1e-6) + 1 : Math.ceil(units - 1e-6) - 1;
    const next = forward ? Math.min(destination, boundary / divisions) : Math.max(destination, boundary / divisions);
    paint(next, travelSound);
    if (position !== destination) frame = requestAnimationFrame(advance);
  }

  function travel(next: number, sound: boolean) {
    destination = clamp(next);
    travelSound = sound;
    if (!frame && destination !== position) frame = requestAnimationFrame(advance);
  }

  function stopMotion() {
    motion?.stop();
    motion = undefined;
    cancelAnimationFrame(frame);
    frame = 0;
    destination = position;
  }

  function snap(sound: boolean) {
    const target = Math.round(destination);
    if (reduced.matches) {
      stopMotion();
      paint(target, sound);
    } else if (destination === target) travel(target, sound);
    else motion = animate(destination, target, {
      type: "spring", stiffness: 325, damping: 32, onUpdate: value => travel(value, sound),
    });
  }

  function begin(event: PointerEvent, surface: HTMLElement, axis: boolean) {
    if (gesture || event.button !== 0 || !event.isPrimary) return;
    hint.disconnect();
    grip.removeAttribute("data-grip-hint");
    const range = axis ? stops[0].offsetWidth : viewport.clientHeight - stops[0].offsetHeight;
    if (range <= 0) return;
    gesture = {
      id: event.pointerId, surface, x: event.clientX, y: event.clientY, origin: position,
      range, horizontal: axis, moved: false, sound: event.isTrusted,
    };
  }

  grip.addEventListener("pointerdown", event => {
    stopMotion();
    begin(event, grip, horizontal.matches);
  });
  viewport.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !event.isPrimary) return;
    suppressClick = false;
    stopMotion();
    if (horizontal.matches && !(event.target as Element).closest("[data-record-scroll]")) begin(event, viewport, true);
  });

  window.addEventListener("pointermove", event => {
    const drag = gesture;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (drag.horizontal && Math.abs(dy) > 4 && Math.abs(dy) > Math.abs(dx)) {
        gesture = undefined;
        return;
      }
      if (Math.abs(drag.horizontal ? dx : dy) < 4) return;
      drag.surface.setPointerCapture(drag.id);
      drag.moved = true;
      root.setAttribute("data-folder-dragging", "");
    }
    event.preventDefault();
    const distance = drag.horizontal ? -dx : dy * last;
    travel(drag.origin + distance / drag.range, drag.sound);
  }, { passive: false });

  function finish(event: PointerEvent) {
    const drag = gesture;
    if (!drag || drag.id !== event.pointerId) return;
    // Moving touch capture from the pressed folder to the rail releases the folder first.
    if (event.type === "lostpointercapture" && event.target !== drag.surface) return;
    gesture = undefined;
    root.removeAttribute("data-folder-dragging");
    root.style.removeProperty("--grip-look");
    if (drag.moved) {
      suppressClick = drag.horizontal;
      const sound = drag.sound && event.type === "pointerup";
      if (sound && event.pointerType !== "mouse" && drag.playedTick === false) {
        // On a first swipe the browser may only allow audio when the finger lifts.
        const releasedAt = performance.now();
        Promise.resolve(wakeSound.unlock()).then(() => {
          if (!gesture && !document.hidden && performance.now() - releasedAt < 200) wakeSound.playRulerTick();
        });
      }
      snap(sound);
    }
  }

  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
  root.addEventListener("lostpointercapture", finish);
  viewport.addEventListener("dragstart", event => { if (horizontal.matches) event.preventDefault(); });
  viewport.addEventListener("click", event => {
    if (suppressClick && event.detail !== 0) {
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  grip.addEventListener("keydown", event => {
    const offsets: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
    if (!(event.key in offsets) && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    stopMotion();
    paint(event.key === "Home" ? 0 : event.key === "End" ? last : selected + offsets[event.key], event.isTrusted);
  });

  function reveal(event: Event) {
    const link = (event.target as Element).closest<HTMLAnchorElement>("[data-folder]");
    const index = links.findIndex(entry => entry === link);
    if (!link || index < 0) return;
    stopMotion();
    const rect = link.getBoundingClientRect(), windowRect = viewport.getBoundingClientRect();
    const hasVisibleArea = horizontal.matches
      ? rect.left < windowRect.right && rect.right > windowRect.left
      : rect.top < windowRect.bottom && rect.bottom > windowRect.top;
    if (!hasVisibleArea || (event.type === "focusin" && link.matches(":focus-visible"))) paint(index);
  }

  viewport.addEventListener("focusin", reveal);
  viewport.addEventListener("home-folder-reveal", reveal);

  function syncOrientation() {
    stopMotion();
    grip.setAttribute("aria-orientation", horizontal.matches ? "horizontal" : "vertical");
    paint(Math.round(position));
  }

  if (document.documentElement.dataset.homeFolderReturn === "books") position = last;
  syncOrientation();
  root.setAttribute("data-folder-ready", "");
  hint.observe(grip);
  horizontal.addEventListener("change", syncOrientation);
}
