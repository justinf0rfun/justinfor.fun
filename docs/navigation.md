# Parent navigation

Use `src/components/ParentLink.astro` for page-level navigation to a parent. The visible label names the destination, not the current page. Do not use `history.back()` for standalone pages: a direct visit or an external referrer must still return to the correct parent.

- Top-level collections return to `Home` at `/`.
- Thoughts articles return to `Thoughts` at `/thoughts`, through the common `ArticleLayout`.
- The homepage has no parent navigation.
- Dialog dismiss controls, such as Share and photo previews, retain their dialog semantics.

## Standalone page

```astro
<ParentLink label="Home" href="/" />
```

Providing `href` renders a real anchor. Position it at the header's left, with the current title and metadata on the right. The article layout keeps its existing fixed desktop placement.

## Homepage overlay

```astro
<ParentLink label="Home" data-writing-close />
```

Omitting `href` renders a `type="button"` control. Forward the existing overlay's `data-*-close` hook so the folder controller performs its normal history and reverse animation. Do not also navigate to `/`, reload the homepage or add a second close handler. Closed overlays must be inert.

Every collection declares an explicit supported layout and renders a shared parent control in its showcase. Folder owns the common flight and history handoff. When browser history starts a return flight, Folder reads the current URL again after the flight to honor any subsequent Back or Forward. Music can reverse its rack morph in flight and owns record selection history. Books keeps its native page navigation.

Module-loaded anchor handlers use `isPlainLinkClick` when they replace native navigation. Their focus, audio and animation decisions stay with each feature. Books' cross-document hinge uses the same check inside its early inline script so it can prepare the first paint.

## Appearance and checks

The component owns the 32px avatar, label, avatar-to-arrow hover/focus animation, focus ring, and reduced-motion treatment. Callers own placement; do not duplicate the component's visual CSS or add a second parent/close control for the same action.

## Return sound

The base `Layout` installs one delegated click listener for `ParentLink`, shared by standalone and overlay controls. It only sounds on trusted activation of `[data-parent-navigation]`. The Dock's `ThemeDial` reuses the same synth for trusted changes between light, dark, and system appearance; hovering and automatic OS appearance changes stay silent. Other controls and programmatic clicks remain silent. Each consumer creates its Web Audio context and 30ms noise buffer lazily, with no audio downloads or autoplay.

`ThemeDial.astro` and `theme-dial.ts` own the single 44px appearance control. Click cycles Light → Dark → System. The classic head script in `Layout.astro` reads `home-theme` before paint and owns system preference changes. Home, Music, and What I Use follow the system in System mode, and Books uses the color resolved at load. The sun morphs through an eclipse into the moon, and a half-lit disk and A identify System. A brief label and accessible next-action name explain the current mode. Pointer changes reveal the new page from the control using a 360ms native View Transition, keeping the Dock in a separate stable layer. Keyboard activation, reduced motion, unsupported browsers, and changes with the same effective color apply immediately. Rapid clicks skip stale snapshots. Moments sheets reserve at least 320px of reading width where the viewport permits, independently of the compact Dock.

Run `pnpm verify` to check the emitted head scripts and controls, then inspect 320–1440px layouts, native Safari's eclipse/reveal, preference reload, OS-following behavior, keyboard focus, and opening/closing Moments. Keep the existing Say hi and email interactions intact.

The synth follows https://ehsandesigns.com/index.html (`app.js`): a sine falls from 170Hz to 110Hz, layered with a 1200Hz low-pass noise transient, ±6% pitch variation, and the original compressor and gain envelopes. Nodes disconnect after 80ms. Overlay navigation starts immediately; same-tab parent links allow 80ms of playback, with a 120ms absolute navigation deadline. Unsupported or rejected audio does not block navigation. Modified clicks retain native browser behavior.

With Node 22, build and run `node --test scripts/check-parent-navigation.mjs scripts/check-return-sound.mjs`. In a browser, also verify a directly opened article → Thoughts → Home, and a homepage folder → Home without a reload. Check the same controls at phone widths.
