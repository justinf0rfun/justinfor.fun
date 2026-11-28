# Architecture map

This map tracks the application as it exists. [Decisions](decisions.md) record
the interfaces adopted during governance. The [backlog](backlog.md) records
ownership conflicts and gaps. [Progress](progress.md) records executed checks.
The [acceptance audit](acceptance.md) indexes the removed duplicate paths,
intentional differences, and evidence against the original goals.

## Content, request and state flow

```mermaid
flowchart LR
  Content["Markdown writing collection"] --> Publisher["Published Thoughts query"]
  Publisher --> Pages["Astro pages and layouts"]
  Catalogs["TypeScript and JSON catalogs"] --> Pages
  Catalogs --> Islands["Astro components and React islands"]
  Pages --> Islands
  Islands --> Controllers["Browser controllers and behavior modules"]
  Controllers --> Storage["Browser storage and document state"]
  Pages --> Assets["Static build assets"]
  Browser["Browser requests"] --> Worker["Cloudflare Worker"]
  Worker --> Assets
  Worker --> Feeds["Engineering RSS reader"]
  Worker --> Calendar["github-contributions.js"]
  Feeds --> KV["CONTRIBUTIONS KV"]
  Calendar --> KV
  Feeds --> Origins["RSS publishers"]
  Calendar --> GitHub["GitHub GraphQL"]
  Photos["Memory manifest"] --> Catalogs
  Photos --> Publish["Local publishing script"]
  Publish --> R2["R2 image objects"]
```

The generated import graph points from importer to dependency. It covers
`src/` and includes relative and `/src/` imports, re-exports, literal dynamic
and type imports, Astro scripts and local CSS imports. JSON and other source
assets are leaves. The scripts, configuration, and classic Holo runtime
have separate verification. Runtime DOM selectors, custom events, storage keys
and HTTP contracts are described below.

```sh
node scripts/check-architecture.mjs --graph
```

The final audit measured 203 source files and 298 local dependency edges. The
check rejects cycles, unresolved local imports and catalog dependency
paths that reach UI or runtime entry points, including paths through shared
helpers. The site and Worker have separate runtime dependencies. The browser's
entry points are Astro scripts, imported components with a `client:*`
directive, and `src/scripts/`. These entries cannot reach modules that import
Astro's content or loader APIs. `pnpm verify` runs the boundary fixtures and
the source and built-output checks.

## Ownership and contracts

| Area | Owner and interface | Relevant contracts |
| --- | --- | --- |
| Routes and shared chrome | `src/pages`, `src/layouts/Layout.astro`, `ParentLink.astro`, `astro.config.mjs` | Standalone pages have explicit parents and use the configured site for absolute route metadata. Overlays use their close hooks. Keep direct URLs, legacy writing redirects and browser history semantics. |
| Collections | `src/data/collections.ts`, direct pages, `Folder.astro`, feature showcase controllers | The catalog owns titles, slugs, shared copy and folder previews. The homepage composes all showcases and each direct route imports its own. The built CSS check enforces that division. Folder selects a single active layout and hands off cloned flights through the same source contract. Uses and Memory carry original elements through their existing sequences. |
| Book jacket images | `BookJacket.astro`, `book-jacket.ts`, `books-shelf.ts` | The jacket installs load and error handling. A shared reveal operation applies decoded art and clears the fallback lettering. The shelf owns prioritization and detail insertion. |
| Homepage tool strip | `src/data/agent-tools.ts`, `AgentTools.tsx`, `tumble-wall-controller.ts` | The homepage orders its curated selection and projects shared tools from Uses. AgentTools owns bot rotation and motion policy. The controller owns the Matter world, frame loop and gestures. The React wrapper owns markup and its mount lifecycle. |
| Writing | `src/content/writing`, `getPublishedThoughts`, `ArticleLayout`, `article-sharing.ts` | Drafts stay unpublished. Homepage announcement and lists use newest-first publication order. The Thoughts folder pins one published article and projects its title and description from Markdown. Article routes, canonical URLs, note markup and Markdown export retain their contracts. |
| Catalogs and images | `src/data`, `src/content.config.ts`, `scripts/publish-memory.mjs` | Catalog IDs and ordering feed visual transitions and direct routes. Memory records bind dimensions and month to local or published image URLs. Dry-run and upload share one local export plan. The publisher replaces the manifest after the complete R2 batch and updates only the records uploaded. |
| Engineering Radio | `engineering-blogs.mjs`, `engineering-feed.js`, `engineering-radio.ts` | Source order defines channel IDs. The Worker serves the JSON endpoint and injects the feed into the prerendered homepage. The client owns the selected channel, command prompt, archive order and animation state. |
| GitHub calendar | `github-contributions.js`, `GitHubContributions.astro` | The loader validates stored and provider calendars, bounds the provider request and shares one refresh per Worker isolate. A live read can serve valid data through a KV failure. Scheduled refresh reports persistence failures. The Worker keeps the token, public payload, cache headers, `github-contributions:v1` key, daily Cron and 24-hour freshness. |
| KV and retry policies | `wrangler.jsonc`, `github-contributions.js`, `engineering-feed.js` | The shared namespace has separate key formats and policies. RSS validates stored data per source and owns freshness, retention and retry timing. A loopback Worker entrypoint gives each RSS parse its own invocation. |
| Worker routing and faults | `worker.js`, `wrangler.jsonc` | Assets serve prerendered routes. The homepage HTML and two public JSON routes run through the Worker. Request handlers own response status, cache headers and logging. |
| Configuration and verification | `package.json`, `pnpm-workspace.yaml`, `astro.config.mjs`, `wrangler.jsonc`, `scripts/verify.mjs`, `scripts/smoke-worker.mjs`, `scripts/smoke-browser.mjs` | Node.js 22 and a pinned pnpm version. Vite caches are keyed by command and mode. Cloudflare owns its bindings and deploy configuration. Pull requests and main commits run the build checks, local Worker checks with fixture bindings, and hydrated Chromium checks against the build. |

## State ownership

| State | Current owner | Crossing point |
| --- | --- | --- |
| Document appearance | `document-theme.js` emitted by `Layout.astro`; `theme-dial.ts` owns the control and reveal | The shared owner reads and writes `home-theme` in local storage and applies `data-home-mode` and `data-home-theme`. Home, Uses and Music follow the system when selected. Books snapshots the effective color at load. |
| Home collection navigation | `Folder.astro`, feature controllers and the Music page controller | Homepage anchors share the plain-click rule. Folder and Music share the per-owner Back request gate for returning to Home. Folder reconciles the latest location after a return flight. Music owns interruptible rack motion and same-URL record history. Direct pages use explicit parent links. |
| Public contact | `src/data/contact.ts`, `HomeDock.astro`, `home-chat.ts` | The Dock exposes the address to the email composer. Chat uses the same public address in its written and voice reply. |
| Collection coverage | `collection-overlay-attributes.ts`, six feature showcase roots, Dock and ride coupon | The shared render helper supplies the initial dialog attributes. Each showcase owns its stage and controller hooks. The Dock and ride coupon use `data-collection-overlay` and `aria-hidden` to track active coverage. |
| Chat, Moments and email | Feature components and pure behavior modules where they exist | Feature events coordinate the Dock and other surfaces. Each feature owns its interaction phase, focus and release timing. |
| Shared document interaction locks | `src/lib/document-locks.ts` | Folder, Music, mobile Chat, Moments and the email composer hold root scroll or background inert locks. The first owner captures the baseline and the last owner restores it. Native dialogs keep their browser modality and CSS scroll rules. |
| Modal keyboard focus | `src/lib/focus-scope.ts` and each surface's lifecycle owner | Collection overlays, mobile Chat and Email, and the compact Inspired list share single-surface Tab containment. Folder and Music also share origin focus restoration. Moments includes its external Dock trigger. The browser owns native modality, with local Tab wrapping for Article Share and an iframe Escape handoff for Holo. |
| Finds browsing position | `FindsCabinet.tsx`, `finds-transition.ts` | `finds-position` in session storage. Drawer and selected card stay local to the cabinet. The transition requests one early reset for the reader and tab when the overlay closes. |
| Shelf media loading | `UsesGrid.astro`, `UsesShelf.tsx` | The closed Uses overlay hides its lazy images by layout, prepares four eager flight targets, and reuses its initial shelf on the first opening. Later opens synchronously reset before the flight measures. The standalone shelf uses the regular image policy. |
| Audio playback and feedback | `music-preview.ts`, return, wake and step sound modules | Visibility, media events and gesture unlocks have feature-specific timing. Reuse each sound module's public behavior. |
| Remote feed snapshots | Worker and per-feed loaders | Cloudflare KV and request-life-cycle continuations. No remote feed credentials belong in islands or prerendered HTML. |

## Runtime and tooling inventory

| Approach | Responsibility | Verification and rationale |
| --- | --- | --- |
| Astro static pages and React islands | Page markup, explicit navigation, and interactive component state | Build checks cover generated routes and markup. The browser gate runs hydrated interactions from the built output. |
| Tailwind, scoped CSS and Astro Icon | Shared design tokens, utility layout, feature styles, and icon rendering | `DESIGN.md` records visual intent. The layout and reusable controls own shared presentation, and the built CSS check enforces collection boundaries. |
| Motion and native animations | Interruptible springs for folders, records, cards and sheets. Native dialogs, CSS transitions and View Transitions own their browser lifecycles. | Controller and browser checks cover handoff, focus and history. Lifecycle differences are recorded in the [decisions](decisions.md). |
| GSAP | Signature path drawing and the Say hi scroll guide | These two sequences own their DrawSVG and scrolling timing. Their adapters remain local. |
| Matter.js | Tool wall physics, containment and gestures | The wall controller exposes the interaction and lifetime interface to React. Tests run the real engine and controller. |
| Torph and Skullet | Intro text morphing, X profile skeleton, and belief sticker rendering | The wrappers live in `IntroCopy.tsx`, `XProfileLink.tsx`, and `BeliefSticker.tsx`. |
| Three and adapted renderer code | Visible Dock and Moments characters, Devin bots and the interactive sticker | Each renderer manages its assets and context. Provenance lives with [Dots](../../src/lib/dots/SOURCES.md) and [Devin Bots](../../src/lib/devin-bots/SOURCES.md). |
| Holo iframe | Native tear, reveal, audio, reset and host pause handshake | The embedded host owns startup and readiness for the active frame document. A direct visit starts in its own full arena. Browser checks cover the host protocol, embedded reveal and reload, and standalone reveal. The [source record](../../public/holo/SOURCE.md) documents provenance. |
| Cloudflare assets, Worker, KV and R2 | Static serving, feed APIs, request caches and the Memory publication boundary | Local Workerd checks test both cache strategies and Cron. Publishing fixtures verify preflight and manifest replacement. |
| Verification commands and hosted workflow | Type, source boundary, built output, Worker and browser checks | The workflow invokes the local gates. Hosted results and production bindings are separate evidence. |

The [progress record](progress.md) tracks removed parallel paths and verified
behavior. The [backlog](backlog.md) lists observed gaps and release or
interaction decisions that still need evidence.
