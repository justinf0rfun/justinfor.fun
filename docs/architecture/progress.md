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

## Round 7 · Collection contracts, input validation and cold shelf loading

| Commit | Completed change |
| --- | --- |
| `06831f9` | Catalog checks follow local dependency paths to runtime entry points and report the full path. |
| `92a685b` | Folder card kinds and required content are explicit in the catalog and renderer. |
| `cc05eb0` | Folder uses one active layout and one handoff for the three clone-based transitions. |
| `f4d36ac` | Finds' transition emits one closing notification for its reader and pull tab. |
| `a7fdd6e` | Finds and Uses checks run the production data modules. |
| `94fc72e` | Validates GitHub calendars in KV and at the provider boundary. |
| `29bc690` | Rejects invalid Memory metadata and public URL prefixes before staging or upload. |
| `41ab9aa` | Lets native lazy loading hold Uses photos until the overlay opens and covers the policy in Chromium. |

- `pnpm verify` built 27 pages, preserved all 41 warm dependency files and
  passed 259 checks. The graph covered 192 source files. A temporary
  three-module fixture proved the old direct-edge boundary passed and
  the new check reports the forbidden transitive path.
- Chromium tested a Uses filter change and the return to All with the
  same Grok SVG, Projects scroll reset and interruption without leftover
  clones, and Memory returning from the grid and archive. The photo
  preview restored its thumbnail and scroll, and returning Home restored
  the folder's focus.
- Before and after the Finds signaling change, Chromium reset an open
  reader and a held tab pull during the closing phase while the surface
  remained visible. Standalone Escape returned to the cabinet at
  `/x-threads`. A negative control that skipped the production saved-record
  sorter failed the new catalog check.
- Local Workerd covered invalid stored calendars and malformed upstream
  responses as well as the earlier RSS, refresh, timeout and Cron cases.
  The Memory dry-run still found eight already-published photos and zero
  pending local assets. Invalid fixture inputs caused zero upload calls.
- Cold Chromium measured the hidden Uses shelf at 35 exclusive image
  requests and 2,915,498 received bytes on desktop, and 23 requests and
  585,228 bytes in the phone viewport. After the CSS change, both
  viewports recorded zero exclusive Uses requests before opening. All
  four home preview logos decoded in both. The durable browser smoke
  verifies the MacBook request starts on opening and decodes after
  selecting Hardware, the category resets on reopen, and the same image
  loads on the standalone route.

The cold measurements used local Astro preview. The remaining bundle
warning includes code loaded by the visible Dock and other renderers
after startup. Holo's reveal assets, Memory's animated wall and Music's
cover response are tracked in the backlog with their first-interaction
contracts. Hosted CI, native Safari and production transfer were outside
this round's measurements.

## Round 8 · Navigation contracts and Music artwork

| Commit | Completed change |
| --- | --- |
| `3ec7d80` | Resolves the destination drawer once when following Finds related cards and breadcrumbs. |
| `0bd7eac` | Books and resume build absolute metadata from the Astro site setting. |
| `86e1555` | Homepage collection anchors retain native modified-click navigation and share the same plain-click gate. |
| `82ee7fa` | Optimizes the entropy tables of the 21 existing sequential Music cover JPEGs. |

- Chromium reproduced Cmd/Ctrl-click opening the Projects overlay in the
  current document before the fix. Afterward, all six anchors opened the
  proper standalone page in a new tab with the original URL, scroll,
  inert and overlay state intact. Both the ordinary click and Enter paths
  passed.
- The same Finds probe passed before and after the change. Same-drawer
  and cross-drawer links, a multi-topic note's primary drawer, breadcrumb
  truncation, focus and scroll, overlay reopen and standalone saved
  position all matched.
- An alternate-origin Astro build verified Books index and detail,
  resume and a Thoughts article. The default production build emitted
  the existing public URLs.
- The Music range experiments found that fetching only near covers leaves
  visible art undecoded on a fast first desktop or phone scroll under
  throttling. The native lazy variant saved about 2.95 MB on the cold
  homepage, then also missed visible art with throttling set before
  opening. The sequential JPEG optimization saved 147,567
  bytes. Initial and optimized artwork has the same pixel hashes,
  metadata, dimensions, sampling and quantization. The production build
  copied all 21 verified files byte for byte.
- The Memory wall experiments used loopback photo stand-ins. Three
  overlay-exclusive photos appeared on the opening grid at desktop and
  phone sizes. Static standalone kept the entire 187-tile wall and
  eight archive links with JavaScript disabled.
- Playwright WebKit 26.5 at a 390 × 844 iPhone viewport verified Uses
  deferral and Hardware decode, Memory overlay and direct exit, Music
  surface projection and Time handoff, and native Thoughts. Fast
  navigation occasionally surfaced an Alfred model request error while
  the route still completed. Twelve isolated WebKit controls verified
  that navigation cancellation and interrupted responses reached the
  loader's catch without an uncaught error. The backlog records the
  unresolved full-page symptom.
- The final production build passed 259 checks at 193 source files and
  kept all 41 warm optimizer files. Chromium and local Workerd smoke
  passed.

The loading and engine experiments were local. Neither production
transfer nor a physical iOS device was measured.

## Round 9 · Type coverage, controller boundaries and tool ownership

| Commit | Completed change |
| --- | --- |
| `3d2ccdd` | Scope browser smoke routing to requests outside the preview origin. |
| `f590833` | Run article actions, AI app links and reading capsule checks against their production modules. |
| `93b9ec3` | Share the plain anchor activation rule across module-loaded navigation. |
| `0aad8a0` | Project the homepage tool selection from Uses, with explicit homepage-only choices. |
| `122e191` | Move Tumble Wall physics behind the existing controller interface and test the shipped controller directly. |
| `950f6cd` | Use the supported Astro checker as the single Astro and TypeScript gate. |

- The 14 fixed tool links preserved their order, labels, URLs and images.
  Chromium verified that all 20 tools landed, a keyboard nudge moved the
  selected icon, a drag released without navigation, and mobile Chat
  paused physics. Reduced-motion geometry and keyboard behavior passed.
- Node exercised 26 production article controller tests. The former
  nonprimary-click capsule path failed a negative control. The Tumble
  controller body and the React rendering suffix match the baseline.
- The earlier TypeScript CLI missed errors in Astro frontmatter,
  component props and processed scripts. The new fixture requires four
  compiler failures, including ordinary TypeScript, and then verifies
  their corrected versions. The 224-file project diagnostic returned
  zero errors.
- Warm verification built 27 pages, preserved all 41 active Vite files and
  passed 262 checks. A clean snapshot installed the exact lockfile offline
  and passed the same checks plus local Workerd and Chromium smoke. A reused local install had two stale
  dependency links, repaired in the isolated worktree's ignored
  `node_modules` while preserving the active cache.
- A 21-case full-page WebKit control isolated the Alfred error text to a
  deliberate Inspector denial. Native navigations and controlled
  response failures reached their expected states. The intermittent
  original trigger remains in the backlog.
- The completed Holo reveal used all five characters immediately. Its
  existing compressed art payload is marginally smaller than the sum of
  the extracted image bodies. The early-entrance tear and reveal preload
  policy stay in the backlog.

## Round 10 · Collection contracts, history and feed boundaries

| Commit | Completed change |
| --- | --- |
| `3db5518` | Share collection display metadata across folders, overlays and standalone pages. |
| `a4bd354` | Reuse one public contact address for the Dock and Chat replies. |
| `15a62a7` | Select the newest RSS entry per normalized link in each source and the merged guide. |
| `0e3f599` | Encode Memory object keys consistently at the upload and public URL boundaries. |
| `34f31fb` | Verify real Holo host messages, native dialog activation, focus and paused coverage in Chromium. |
| `6fb4290` | Gate each pending Home Back request in Folder and Music. |

- A temporary static build compared two shared Astro dispatch designs.
  Both made direct Thoughts load about 65 KB of extra assets. The
  retained metadata migration matched all six direct route titles,
  stage headings, overlay order and baseline CSS bytes. A Thoughts
  article also matched.
- The RSS test failed against the old source reader and passed when
  the newest normalized link won at both read and merge. Workerd
  validated the bundled worker.
- The Memory dry-run still finds eight already-published photos.
  Tests on the actual pinned Wrangler transport through a loopback
  service round-tripped space, hash, percent, Unicode and nested keys.
  Dot path segments fail before upload.
- Chromium verified Holo's source identity check with a same-origin
  forged release, plus real child release, pause/resume and focus.
  Trusted double-clicks on Projects and Music previously traversed
  through Home into a real prior document. The regression now observes
  one traversal and verifies the exact Home history state.
- The final warm build generated 27 pages, preserved 41 active Vite
  files, reported zero errors across 226 files, and passed 268 checks.
  The architecture check covered 197 source files. Local Workerd and
  the complete Chromium browser verification passed.

The keyboard focus issue led to the next round. The media readiness
choices remain in the [backlog](backlog.md).

## Round 11 · Collection and covered-sheet keyboard focus

`4e3e377` scopes the six collection overlays' focus during entry,
keyboard traversal and return. The baseline showed five surfaces letting
focus leave the overlay. The browser regression covers each surface's
entry, forward and reverse boundaries, and focus return.

- Chromium verified Memory's native photo dialog and the Finds reader
  handle their own Escape and return focus to the relevant photo or
  selected card. The Memory archive's programmatically focused region
  advances naturally to the first photo.
- Browser Forward over an active Home sheet keeps keyboard interaction
  with the collection. Email and Moments retain their state through
  the collection's Escape. Chat keeps its lock and its previous control
  regains focus when Projects returns.
- During a Projects return the Dock can reopen Email before the flap
  settles. A trusted-click regression observes the composer acquire
  focus during that interval and retain it after the flight. This
  addresses an issue found in independent review.
- A WebKit 26.5 loopback probe verified Projects' boundary wrapping,
  Memory's native dialog and return, and the covered Email handoff in
  phone viewport emulation.
- The final build generated 27 pages, preserved 41 active Vite files,
  reported zero type errors across 227 files and passed 268 checks.
  Workerd and the complete Chromium smoke passed.

## Round 12 · Compact focus and radio browser coverage

| Commit | Completed change |
| --- | --- |
| `77af1cf` | Exercise the Engineering Radio Dock and terminal with deterministic server-rendered articles. |
| `bb4285d` | Share compact panel Tab containment and give the native Share dialog priority over Inspired. |
| `eb10c6e` | Preserve initial sheet focus and let Radio handle Escape ahead of desktop Chat. |

- Before the fix, Chromium moved focus to the Chat backdrop when Send
  and Voice became disabled while Justin was typing. The regression
  verifies both Tab directions during a reply and both text and voice
  boundaries. Compact Email covers initial focus, busy Send, receipt
  focus and Escape. Compact Inspired covers disabled-link skipping and
  boundary wrapping.
- On an article opened through Inspired, Escape previously dismissed
  the credits and left Share open. The browser now observes Share close
  first, with its opener regaining focus before Escape can close Inspired.
- The Radio check renders a deterministic four-article fixture through
  the production renderer, then verifies connection, channel and archive
  views, dial and command input, focus return and the no-signal fallback.
- A WebKit probe found that Escape over desktop Chat dismissed Chat
  while the Radio dialog stayed open. It also found that Tab from the
  newly focused Email sheet skipped Close. The exact sequences passed
  after the fix in both WebKit and Chromium on the isolated dev server.
- Follow-up probes verified Option+Tab at both Inspired boundaries in
  WebKit and the real Radio dialog over desktop Moments in Chromium.
  Those keys now stay with the active surface.
- The build generated 27 pages, preserved all 41 active Vite files and
  reported zero type errors across 229 files. All 268 checks, Workerd
  smoke and the complete Chromium smoke passed on the local build.

## Round 13 · First-open work and runtime boundaries

| Commit | Completed change |
| --- | --- |
| `514b744` | Evaluate the recent RSS window within the byte budget for any stream partition. |
| `c0eda75` | Prepare Holo's full viewport on a direct visit and verify both real entry paths. |
| `b044781` | Remove the shadowed Holo startup declaration and enforce unique declarations. |
| `220ea7c` | Migrate the manual Holo reveal probe into the built browser gate. |
| `2ee0464` | Preserve the prepared Uses shelf on the first pristine open. |

- The same 2,122,473 RSS bytes previously succeeded in two chunks and
  failed in one. The production reader now returns the same five newest
  items either way. The eighth entry may close at 2 MiB; a closure one
  byte later fails. Local fixtures exercise both cases.
- A keyboard reveal in the real homepage iframe verifies all five
  card identities, configured links, full viewport geometry and focus
  restoration when the same iframe resets. A direct pointer tear
  previously stalled with no full arena; it now reveals and replays.
  The duplicate classic-script declaration failed the syntax check
  before the removal. Tear callbacks previously reached an already
  started bootstrap.
- Two original first-open Uses dispatches took 7.4 and 8.0 ms and
  replaced all 51 rows. The replacement now keeps the exact prepared
  shelf and four eager targets. Targeted Chromium runs covered a
  filtered reopen, a Back interruption followed by retry, and a
  component that hydrated after its first open. Each later reset
  restores All before measurement.
- Cold Chromium controls kept the same prerendered markup and
  enabled the two hidden React islands independently. Median script
  time across five runs per arm over roughly 1.25 seconds was 77.55 ms
  with neither, 94.05 ms with Uses, 88.33 ms with Finds and 107.14 ms
  with both. The full-home samples overlapped. The measured unique
  transfer difference was 14.3 KiB gzip. The four eager Uses targets
  decoded and lazy hardware stayed cold.
- Three Music controls kept both racks, compact media only or closed
  full-rack media only. Each requested 21 unique JPEGs and received
  5,829,513 HTTP bytes. Opening introduced zero new JPEG requests and
  preserved the original Time video during its round trip. Paint
  events measured drawing and did not establish duplicate allocations.
- WebKit 26.5 passed the two real Holo paths against the final build.
  Reloading only the compact iframe reproduced the host's stale startup
  state and is recorded in the [backlog](backlog.md). The browser checks
  used desktop keyboard and pointer input.
- The build generated 27 pages and preserved 41 active Vite files.
  Type checking reported zero errors across 229 files, the architecture
  check examined 198 source files, and all 270 checks passed. The full
  Chromium and local Workerd runs passed against the build.

## Round 14 · Holo frame replacement

`d1121362` recovers the floating pack after the iframe reloads.

The previous build left a reloaded compact frame without a startup
command. An expanded reload also left the host modal and the page's
scroll lock in place. The same two browser cases now recover a fresh
compact pack and can reveal all five original card identities and
configured offers again.

The host owns readiness for the active frame document. In Chromium and
desktop WebKit the compact case retained a focused Home control and the
expanded case restored focus to the replacement iframe. The existing
Escape case still resets within the same document.

The build generated 27 pages and preserved all 41 active Vite files.
Type checking reported zero errors across 229 files and all 270 checks
passed. The full Chromium and local Workerd verification passed, along
with the focused desktop WebKit test on the build.

## Round 15 · Standalone style boundaries and shared dialog defaults

| Commit | Completed change |
| --- | --- |
| `92f68c03` | Share initial collection dialog attributes across all six showcases. |
| `8a1b1a2d` | Give five direct collections independent page entries and enforce compiled style ownership. |

The old-build test failed on all five routes served by `[slug].astro`.
Each had the other four collections' CSS. The new build passed for all
six direct routes and for the homepage control, which loads all six.
The two builds generated the same 32 `index.html` paths, including
redirects. All 12 rendered showcase opening tags had identical names
and complete attribute sets. Home controls, document attributes, and
theme bootstrap modes also matched across the seven compared routes.

| Direct page | Old CSS bytes | New CSS bytes |
| --- | ---: | ---: |
| `/what-i-use` | 105,695 | 45,486 |
| `/projects` | 105,636 | 44,508 |
| `/music` | 105,816 | 56,749 |
| `/memory` | 105,636 | 50,657 |
| `/x-threads` | 105,695 | 61,046 |
| `/thoughts` | 50,213 | 50,213 |

The measurement sums linked local CSS and inline styles. Compressing
each contribution locally with gzip puts the five direct-page savings
between 7,715 and 11,855 bytes. On Home the split changes raw CSS from
227,772 to 227,776 bytes and the gzip estimate from 48,176 to 50,863
bytes. The Home compression cost is a measured tradeoff of the split.

The build generated 27 pages, preserved all 41 active Vite files and
reported zero type errors across 234 files. The architecture check
examined 203 source files, all 277 checks passed, and the full Chromium
and local Workerd gates passed against the build.

## Round 16 · Enforced site, browser and Worker boundaries

| Commit | Completed change |
| --- | --- |
| `a7c5da50` | Enforce runtime dependency direction with seven fixtures. |
| `2ce5d2cd` | Update Memory's scroll-dependent tab stops before keyboard traversal. |

Four isolated fixtures passed the original checker despite forbidden
dependencies. They cover a site controller reaching the RSS loader, a
Worker reaching a browser controller, an Astro browser script using the
same query as its frontmatter, and a hydrated React component reaching
an Astro content provider. The replacement reports the full dependency
path in all four cases. A fifth negative case covers a direct
`astro:content` import inside a browser script.

Positive fixtures protect the shared public feed contract, the Astro
frontmatter query, and an SSR-only React component. The printed
application graph matched the original byte for byte across 203 source
files and 298 local dependency edges. The new checks use the existing
parser and graph, splitting out browser entry edges for the
environment-specific rules.

The first Chromium run exposed an existing Memory focus race. The
browser could wrap back to Home and scroll to the chapter before the
scene processed its scroll event. A fast subsequent Tab selected the
old intro link, which became inert and dropped focus to the body.
A second test reproduced stale focus deterministically by scrolling
during capture of a real Tab. Memory now updates its scene before Tab
traversal, so focus reaches the active chapter link.

The final build generated 27 pages and preserved 41 active Vite files.
Type checking reported zero errors across 235 files. All 284 checks,
the full Chromium suite, and local Workerd verification passed.

## Round 17 · Contract audit and final compatibility checks

| Commit | Completed change |
| --- | --- |
| `5b1d2e68` | Match the GitHub calendar cache to its configured account. |
| `fb0a42f3` | Keep standalone Music's album parent link aligned with native modified clicks. |

The old calendar loader returned fresh snapshots for mismatched logins.
The current tests cover a distinct account and changed casing. Concurrent
reads of each case share one provider request and write.

In the old Chromium build, a Cmd/Ctrl-click on the album parent removed the
record from the original tab. The real browser regression now opens Music
browse in a new tab, preserves the original album, and verifies that plain
activation still puts the album back.

Three independent passes audited the UI and state, Worker and data, and the
requested records. A baseline rebuild from `54aafea` and the final build have
identical stable public paths and rendered titles, links, redirects and share
metadata. The four published article export templates and pixels of all 21
re-encoded Music covers match. The [acceptance audit](acceptance.md) records
the duplicate ownership inventory, retained variations and exact evidence
limits.

The final build generated 27 pages, preserved all 41 active Vite files,
and reported zero type errors across 235 files. All 286 checks passed,
along with the full Chromium suite and local Workerd.
