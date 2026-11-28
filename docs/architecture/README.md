# Architecture map

This map tracks the application as it exists. [Decisions](decisions.md) record
the interfaces adopted during governance. The [backlog](backlog.md) records
ownership conflicts and gaps. [Progress](progress.md) records executed checks.

## Entry points and dependency direction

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

The generated graph includes relative and `/src/` imports, re-exports,
literal dynamic and type imports, Astro scripts and local CSS imports.
JSON and other source assets are leaves. Runtime DOM selectors, custom events,
storage keys and HTTP contracts are described below.

```sh
node scripts/check-architecture.mjs --graph
```

The round-one snapshot (`c1dbccc`) has 188 source files and 246 local dependency edges.
The check rejects cycles, unresolved local imports and catalog dependency
paths that reach UI or runtime entry points, including paths through shared
helpers. `pnpm verify` runs it with the other source and built-output checks.

## Ownership and contracts

| Area | Owner and interface | Relevant contracts |
| --- | --- | --- |
| Routes and shared chrome | `src/pages`, `src/layouts/Layout.astro`, `ParentLink.astro`, `astro.config.mjs` | Standalone pages have explicit parents and use the configured site for absolute route metadata. Overlays use their close hooks. Keep direct URLs, legacy writing redirects and browser history semantics. |
| Collections | `src/data/collections.ts`, `Folder.astro`, feature showcase controllers | Each card declares its kind and each collection its layout. Folder selects a single active layout and hands off cloned flights through the same source contract. Uses and Memory carry original elements through their existing sequences. Music and Books have feature-specific motion. |
| Book jacket images | `BookJacket.astro`, `book-jacket.ts`, `books-shelf.ts` | The jacket installs load and error handling. A shared reveal operation applies decoded art and clears the fallback lettering. The shelf owns prioritization and detail insertion. |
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
| Home collection navigation | `Folder.astro`, feature controllers and the Music page controller | Homepage anchors share a plain-click gate for same-document navigation. Folder reconciles the latest history location after a return flight. Music owns interruptible rack motion and same-URL record history. Direct pages use explicit parent links. |
| Collection coverage | Six feature showcase roots, Dock and ride coupon | `data-collection-overlay` identifies the homepage overlays. Their `aria-hidden` state determines when the Dock and ride coupon are covered. |
| Chat, Moments and email | Feature components and pure behavior modules where they exist | Feature events coordinate the Dock and other surfaces. Each feature owns its interaction phase, focus and release timing. |
| Shared document interaction locks | `src/lib/document-locks.ts` | Folder, Music, mobile Chat, Moments and the email composer hold root scroll or background inert locks. The first owner captures the baseline and the last owner restores it. Native dialogs keep their browser modality and CSS scroll rules. |
| Finds browsing position | `FindsCabinet.tsx`, `finds-transition.ts` | `finds-position` in session storage. Drawer and selected card stay local to the cabinet. The transition requests one early reset for the reader and tab when the overlay closes. |
| Shelf media loading | `UsesGrid.astro`, `UsesShelf.tsx` | The closed Uses overlay hides its lazy images by layout while leaving the four eager flight targets in place. Native lazy loading resumes when the overlay opens. The standalone shelf uses the regular image policy. |
| Audio playback and feedback | `music-preview.ts`, return, wake and step sound modules | Visibility, media events and gesture unlocks have feature-specific timing. Reuse each sound module's public behavior. |
| Remote feed snapshots | Worker and per-feed loaders | Cloudflare KV and request-life-cycle continuations. No remote feed credentials belong in islands or prerendered HTML. |
