# Architecture governance progress

## Round 1 · Verification and catalog ownership

Base: `54aafea`. Work proceeds on `refactor/architecture-governance` in an
isolated worktree with its own installed dependencies and Vite caches.

Baseline evidence: Node.js 22 built 27 pages, and typechecking passed. The
existing checks passed 200 of 202 assertions. The two remaining failures
were fixed inventory counts for the tool strip and Inspiration catalog.

| Commit | Completed change |
| --- | --- |
| `85575dc` | Added the canonical verification entry point, CI workflow, and catalog-backed assertions. |
| `1c3d2bd` | Migrated the three published-Thoughts callers to one query. |
| `739dcf9` | Moved Projects metadata and preview geometry into the shared ordered catalog. Added a generated-page contract. |
| `f2854ce` | Removed the unused Astro welcome component and both assets referenced only by it. |
| `c1dbccc` | Added the source graph and automatic checks for cycles and catalog dependency direction. |

### Verification

- `pnpm verify` passed all 203 checks with the isolated dev server running.
  The build preserved all 41 active development dependency files.
- A fresh detached checkout of `c1dbccc` passed all 203 checks after a
  frozen-lockfile installation with no prior `dist` or development optimizer.
- Chromium verified the hydrated introduction, tool strip, chat open and close,
  and both Projects targets before and after production verification.
- Controlled dependency fixtures confirmed a cycle and a forbidden catalog
  type import each fail the architecture check.
- The workflow has read-only token permissions and invokes `pnpm verify`.
  A hosted GitHub Actions run remains to be verified after publishing the branch.

The [architecture map](README.md) and [backlog](backlog.md) cover the remaining
ownership migration, runtime verification and rollout work.

## Round 2 · GitHub calendar owner

`f691c12` moved the complete GitHub calendar loader out of Worker routing.
Both HTTP and Cron use the extracted interface. The old functions were removed
from the Worker. Independent review confirmed identical routing and extraction
semantics. Five tests cover the GraphQL shape, first read, expiry boundary,
background refresh and failure cases.

- `pnpm verify` passed all 208 checks. All 41 active Vite files were preserved.
- Wrangler completed a Worker bundle dry run with the existing bindings.
- Chromium verified the hydrated homepage and Projects opening after the build.

The remaining calendar timeout and concurrent-refresh work stays in the
backlog pending a Workerd reproducer. Live remote API and hosted CI behavior
require their own verification.

## Round 3 · Appearance, publication and runtime boundaries

| Commit | Completed change |
| --- | --- |
| `fc35392` | Migrated Home, Music, Uses and Books to the shared appearance owner and removed the old route bootstraps and duplicate OS-theme handlers. |
| `1a02a00` | Kept the pinned Thoughts preview and migrated its title and description to the published article. |
| `941d431` | Repaired invalid v2 RSS cache records per source and isolated Worker homepage feed failures. |
| `21cccec` | Added the local Workerd request and streaming-response check to CI. |
| `1f184aa` | Migrated Memory dry-run and upload to one preflight plan with atomic local manifest replacement. |
| `60fadb4` | Removed the unused Music photo-card projection and video branch. Both sizes of the record rack still render from the track catalog. |

### Verification

- Node.js 22 `pnpm verify` passed 224 checks, built 27 pages and preserved
  all 41 active Vite development dependency files. The source dependency
  check passed for 190 files.
- Chrome for Testing 149 verified the generated theme policy for Home,
  Music, Uses and Books, system changes, blocked storage, keyboard and
  pointer dial activation, persistence, and mobile chat hydration on the
  warm server before and after a build.
- Chromium desktop and reduced-motion touch checks verified Music's 21
  records, the home-to-full handoff, the same moving cover node in both
  directions, record detail and put-back, and return Home. Desktop checks
  also covered Back/Forward and direct `/music`. Native Safari and
  external audio playback remain untested.
- `pnpm verify:worker` passed in local Workerd with fixture KV and
  upstreams. The API served valid old records and handled failed source
  reads. The complete homepage body, including content after the feed,
  survived an injected feed failure. Separate local overlap probes
  confirmed that cold and stale concurrent requests joined the same RSS
  refresh in a single isolate.
- Nine Memory CLI cases exercised staged replacement, write and upload
  failures, conflicting filenames, skipped URLs, and an intervening
  manifest edit. The real manifest dry-run found eight published records
  and zero pending local files. No remote objects were written.
- Hosted CI and production runtime behavior remain unverified. The
  current build still reports the Books scoped-selector and bundle-size
  diagnostics.

## Round 4 · Collection stages and jacket readiness

| Commit | Completed change |
| --- | --- |
| `1cada0f` | Removed the unused generic Carousel and Folder stage. All collection layouts are explicit, and the six direct showcases have a rendered route contract. |
| `c870955` | Routed eager, loaded and cloned jacket images through one reveal operation. Removed the redundant scoped selector. |

The same Chromium probe passed before and after deletion. Each of the
five desktop overlays opened from Home, settled, closed through its Home
control in the same document, and handled Back and Forward. Mobile
Thoughts used a new document, and all six direct routes and their Home
links survived a cache-bypassed reload. Homepage chat hydrated and the
old carousel, template and stage were absent.

The Books probe covered a delayed cover, image failure with visible
fallback lettering, on-demand loading, and opening and closing a detail
with a cached cover. `pnpm verify` built 27 pages, preserved all 41 active
Vite dependency files, and passed 226 checks. The scoped-selector
diagnostic is gone. The client chunk-size diagnostic remains.

A separate history probe reproduced a URL and overlay mismatch. Forward
arrived during the Projects return flight, and the final URL was
`/projects` with the overlay closed and inert. The ordinary Back and
Forward sequence passed. The [backlog](backlog.md) records this
reproduction for the navigation ownership migration.

## Round 5 · History, coverage and calendar refresh

| Commit | Completed change |
| --- | --- |
| `f312985` | Folder reconciles the latest history location after a return flight. Uses checks the identity of its landing flight. |
| `fac83d6` | Six collection overlays share one visibility marker for the Dock and ride coupon. |
| `961ca11` | GitHub calendar cold reads share refresh work and can serve valid data through cache failure. The local Workerd check exercises the actual API and Cron. |
| `cd0d5da` | Added portable Playwright verification of the built application and configured Chromium runs in CI. |

- `pnpm verify` passed 227 checks, built 27 pages, and preserved all 41 warm
  development optimizer JavaScript files.
- Projects and What I Use failed the rapid Back and Forward checks before
  the navigation change and passed afterward. A production-preview probe
  also verified that a final Back takes precedence, Music can reverse its
  in-progress return, and same-URL album history works from the overlay and
  direct route.
- The new `pnpm verify:browser` command passed on pinned Chromium 147 against
  Astro preview. It covers hydrated Chat, desktop history on six overlays,
  Dock and coupon visibility, and mobile native navigation. The fixture
  closed its preview after both a passing run and a forced browser launch
  failure.
- In local Workerd, two cold requests with a failed KV write went from two
  upstream calls and two 503s to one upstream call and two successful
  responses. The check also covers KV recovery, timeout, retry, RSS
  fallback, and Cron outcomes.
- Raw and gzip asset inventory distinguished the large lazy Three and
  vendor chunks from the eager Holo iframe. The backlog records the loading
  decisions that need measured browser requests and product acceptance.

The browser check is configured in CI. Hosted CI, live provider behavior
and Safari remain outside these local runs.

## Round 6 · Shared background interaction locks

`fe6f47c` moved all five JavaScript writers of shared root scroll and
background inert to one owner. Existing activation and release phases
remain in Folder, Music, Chat, Moments and the email composer. Folder
still releases scroll before its return flight. Memory restores
background interaction at landing, and Music holds its locks through a
reversed morph.

- In mobile Chromium, Projects used to unlock scrolling while Chat was
  still modal. The same history sequence now leaves the Chat lock active.
- During Music, resizing Chat to desktop used to unlock the background
  early, then returning to Home restored stale scroll and inert values.
  The same sequence now keeps Music's locks until its return completes
  and leaves Home unlocked afterward.
- Both cases passed against Astro preview in the original reproducer and
  in the checked-in Chromium suite.
- Chromium also verified that mobile Moments and email compose lock
  their backgrounds and restore focus and interaction on Escape. Their
  desktop variants remain nonmodal. The email check stops at the composer.
- Node checks covered both release orders, repeated release, existing
  inline overflow values and priorities, and independently locked inert
  targets. `pnpm verify` passed 229 checks, built 27 pages and preserved
  all 41 warm dependency files.
