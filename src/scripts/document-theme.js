(() => {
  const root = document.documentElement;
  const live = document.currentScript.dataset.themeBootstrap === "live";
  const system = matchMedia("(prefers-color-scheme: dark)");
  const storageKey = "home-theme";
  let mode = "system";
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "light" || saved === "dark") mode = saved;
  } catch {}

  const theme = {
    get mode() { return mode; },
    get color() { return mode === "system" ? (system.matches ? "dark" : "light") : mode; },
    onApply: null,
    // Keep selection and paint separate while the dial captures a view transition.
    select(next) {
      mode = next;
      try { localStorage.setItem(storageKey, mode); } catch {}
    },
    apply() {
      if (live) root.dataset.homeMode = mode;
      root.dataset.homeTheme = theme.color;
      theme.onApply?.();
    },
  };

  theme.apply();
  if (live) {
    window.homeAppearance = theme;
    system.addEventListener("change", () => { if (mode === "system") theme.apply(); });
  }
})();
