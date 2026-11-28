import { createReturnSound } from "../lib/return-sound";

const modes = ["light", "dark", "system"] as const;
type ThemeMode = typeof modes[number];
const labels = { light: "Light", dark: "Dark", system: "System" };

declare global {
  interface Window {
    homeAppearance?: {
      readonly mode: ThemeMode;
      readonly color: "light" | "dark";
      onApply: (() => void) | null;
      select(mode: ThemeMode): void;
      apply(): void;
    };
  }
}

export function mountThemeDial() {
  const theme = window.homeAppearance;
  const button = document.querySelector<HTMLButtonElement>("[data-theme-dial]");
  const label = button?.querySelector<HTMLElement>("[data-theme-label]");
  const status = document.querySelector<HTMLElement>("[data-theme-status]");
  if (!theme || !button || !label || !status) return;
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let transition: ViewTransition | undefined;
  let generation = 0;
  let hint = 0;
  const sound = createReturnSound();
  const nextMode = () => modes[(modes.indexOf(theme.mode) + 1) % modes.length];

  theme.onApply = () => {
    label.textContent = labels[theme.mode];
    button.setAttribute("aria-label", `Theme: ${labels[theme.mode]}. Switch to ${labels[nextMode()]}`);
  };

  button.addEventListener("click", (event) => {
    const run = ++generation;
    transition?.skipTransition();
    const previousTheme = root.dataset.homeTheme;
    theme.select(nextMode());
    if (event.isTrusted) void sound();
    button.toggleAttribute("data-instant", event.detail === 0);
    button.setAttribute("data-hint", "");
    status.textContent = `${labels[theme.mode]} theme`;
    clearTimeout(hint);
    hint = window.setTimeout(() => button.removeAttribute("data-hint"), 1100);

    if (event.detail === 0 || reduced.matches || !document.startViewTransition || theme.color === previousTheme) {
      theme.apply();
      root.removeAttribute("data-theme-transition");
      return;
    }

    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.setAttribute("data-theme-transition", "");
    const current = document.startViewTransition(theme.apply);
    transition = current;
    void current.ready.then(() => {
      if (run !== generation) return;
      root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] }, {
        duration: 360, easing: "cubic-bezier(.22,1,.36,1)", pseudoElement: "::view-transition-new(root)",
      });
    }).catch(() => { /* A newer click can skip a pending snapshot. */ });
    void current.finished.finally(() => {
      if (run !== generation) return;
      transition = undefined;
      root.removeAttribute("data-theme-transition");
    });
  });
  theme.apply();
}
