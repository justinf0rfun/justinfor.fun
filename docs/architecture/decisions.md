# Architecture decisions

## 01 · Verify once, then inspect the same build

The old documentation listed individual checks, including checks that expect
an existing `dist` folder. The cache check may build if development dependencies
are warm. Running every check independently therefore leaves clean-checkout
behavior and build ordering up to the caller.

`pnpm verify` runs the cache diagnostic in build mode, typechecks, then runs
the sorted verification files against that one build. The diagnostic retains
its original no-argument behavior. GitHub Actions uses the same command.

An explicit list of checks would require updating the runner whenever a check
was added. Moving all checks to separate test directories would broaden this
migration. Discovering checks within the existing filename convention keeps
their ownership and admits new checks without a registry.

The tool-strip and Inspiration checks compare rendered entries with their
catalogs and check link, uniqueness and initial active-slot behavior.

GitHub Actions installs Node.js 22 and uses Corepack to honor the
`packageManager` version in `package.json`. See the [Node.js CI guide](https://docs.github.com/en/actions/tutorials/build-and-test-code/nodejs)
and [Corepack documentation](https://github.com/nodejs/corepack#when-authoring-packages).

## 02 · Own Projects as one ordered catalog

`src/data/projects.ts` owns the current project records and derived count
label. The homepage preview and both showcase surfaces project that array.
Preview geometry stays beside its record so reorder and deletion happen in one
place. The cover flight still receives the existing matching order.

Stable DOM keys could also replace the ordinal handoff. That changes selectors
and flight addressing. One ordered projection satisfies the existing ordinal
contract. The build check compares the visible covers, links, order and
preview widths at all three callers.

## 03 · Query published Thoughts through one interface

`getPublishedThoughts()` owns the draft predicate and newest-first order.
Home news, the reading list and static detail generation all call it in the
Astro server context. The Markdown collection remains the authority for the
records and content.

Putting the rules in a statically cached registry would introduce an extra
cache life cycle in development. Keeping the caller-local Astro query copies
would allow publication rules to drift. The shared query delegates loading and
invalidation to Astro. Existing built-output assertions check the homepage
news link, reading list, routes and Markdown export.

## 04 · Derive the static import map from installed parsers

The architecture check uses Astro's parser and the Vite parser already used by
the project. It follows literal imports into source files and exposes the graph
through the same command. Data catalogs may import other data and shared logic
without depending directly on UI or runtime entry points.

A substring scan can confuse comments and strings for imports and omit
multiline declarations. A separate dependency scanner would bring another
tool to configure and keep aligned with the build. Reusing the installed
parsers covers Astro frontmatter and scripts as well as TypeScript.

A temporary cyclic fixture and a prohibited catalog type import through
`/src/` both failed the check. The current graph passes.

## 05 · Keep the GitHub calendar policy in its loader

`github-contributions.js` owns the GraphQL request, payload mapping, KV key,
expiry and refresh. The Worker HTTP route reads through it, and the scheduled
handler uses the same refresh path. Status codes and headers remain part of
Worker routing.

A generic cache interface would need to accommodate one calendar snapshot
and per-source RSS refreshes, including different expiry and failure timing.
Separate loaders keep each policy and its tests together. This extraction
preserves the existing write and failure semantics. The next calendar round
can use the new fixtures and a local Worker to verify behavior changes.

## 06 · Resolve and apply document appearance in one head script

`Layout.astro` emits the same synchronous script on the opted-in routes.
`document-theme.js` owns persistence, system resolution and DOM attributes.
Home, Music and Uses use the live policy. Books keeps its initial-color policy.
The theme dial owns interactions and View Transition timing. It selects and
persists the mode before asking the appearance owner to paint, so an OS change
during a pending snapshot sees the selected mode.

A deferred shared module would move theme application after the initial paint.
An inline bootstrap plus another runtime resolver would keep two sources of
truth. Executing the single classic script in the head serves both timings.
Built-output checks enforce route policy and script placement, and the dial
tests cover system changes during a pending reveal and denied storage.

## 07 · Repair feed records at the storage boundary

The RSS loader validates each configured source's existing v2 cache record.
It preserves valid articles, restarts completely unusable records, and
retains retry markers for failed sources. The old merge export became
private and the tests exercise the reader. The Worker homepage handles
loading and rendering failure as an optional part of transforming the
asset. It preserves the prerendered placeholder on failure.

Invalidating the entire snapshot can discard usable results and refresh
healthy sources. A KV version change would cause the same cold-start cost
and is unnecessary for records written by the existing reader. The source
order, key, freshness and retention remain in the same owner. Local
Workerd verified that overlapping reads in one isolate can join the
existing refresh and receive its plain article values. Production
cross-isolate coordination is a separate concern. [Cloudflare Workers I/O errors](https://developers.cloudflare.com/workers/observability/errors/#cannot-perform-io-on-behalf-of-a-different-request)

The separate Worker check uses the Miniflare runtime installed with
Wrangler, so its compatibility date and runtime track the project's Worker
tools. Its fixture intentionally needs local loopback access. The Node
build and contract checks can run independently when loopback is restricted.
[Cloudflare Miniflare guide](https://developers.cloudflare.com/workers/testing/miniflare/get-started/)

## 08 · Plan local Memory publication before writing to R2

Both CLI modes build the same ordered plan from the manifest and the flat
export directory. A source must be a readable file and may belong to only
one planned upload. When public URLs will change, the command writes a
sibling replacement before uploading and renames it only after success.
Existing public records without a local file retain their URLs. A final
manifest comparison catches edits made during the upload before replacement.

Introducing a publish service for the single CLI would add another interface.
Preparing the replacement beside the manifest is sufficient for atomic local
publication. The command leaves successful R2 puts in place if a later put
fails, and the manifest comparison is best-effort against concurrent edits.

## 09 · Project homepage previews from their content owners

The Thoughts folder uses its existing pinned slug and the published-article
query. Its title and description come from the article. Removing or drafting
the pin requires updating the selection, otherwise homepage generation reports
the invalid pin. Choosing the latest article automatically would change an
editorial choice, and emitting an empty preview would remove the paper used in
the transition.

Music uses the existing record rack and track catalog for its compact and full
views. The old photo-card projection and its video branch had no render path.
The contract checks all three rack instances, including moving covers, and
the selected audio preloads.

## 10 · Give every collection an explicit showcase

The six configured collections already render feature-owned showcases in
their routes and on the homepage. The generic route fallback and temporary
stage were unreachable through their layouts. Removing that pair also
removed its duplicate template, keyboard handlers and data attributes.
Folder still owns hover and the shared flight and navigation handoff. The
individual showcases still own content and their return controls.

Keeping a generic showcase as a future extension would preserve a
second animation and accessibility path without a caller. Replacing the
entire Folder controller would change the five working flights. Requiring
a supported layout and retaining the existing dispatch keeps new unsupported
layouts visible at build time. The rendered route contract covers all six
showcases and a browser probe covers their current entry paths.

## 11 · Reveal a ready book jacket through one operation

`revealBookJacketImage` decides whether art is usable, exposes it and clears
fallback lettering. The jacket uses it for eager and dynamically inserted
images through its load handler, and the shelf uses it for cached images
cloned into a detail. The shelf retains its loading priority and timing.

The cloned detail had set the readiness marker separately and relied
on a nested scoped CSS selector to hide the lettering. Sharing the reveal
operation removes that selector and its build diagnostic. A DOM observer
or another decoded marker would add a second way to resolve the same state.

## 12 · Reconcile Folder history at the end of the return flight

Folder reads the latest browser location after the return flight completes
and opens the requested collection when it owns the route. Uses' landing
completion also checks the identity of the flight. A rapid Back and Forward
can leave the close in progress without losing the new URL.

A common animation state machine would have to avoid serializing Music's
reversible morph or taking over its same-URL record history. Keeping the
pathname reconciliation with Folder fixes the reproduced race while retaining
the existing animation owners. Chromium exercised the stale-URL reproduction,
a subsequent Back that supersedes a Forward, and Music's independent morph.

## 13 · Identify active collection overlays by their markup

The six homepage showcases emit one collection overlay marker. Dock and
ride coupon read the same marker and the existing accessible visibility
state. Standalone showcases omit it. This removes parallel lists of feature
selectors and restores Dock hiding for Projects, Thoughts, and Finds.

Using the user-facing CSS classes would bind visibility to feature-specific
styles. A selector registry would duplicate the overlay inventory between
CSS and JavaScript. The marker identifies the boundary without owning its
motion. The SSR checks and browser smoke guard the markup and observed
coverage for all six overlays.

## 14 · Share calendar refresh work within the Worker isolate

HTTP and Cron callers await one in-flight provider call and KV write per
isolate. The shared promise resolves to materialized data and the cache
write outcome. The HTTP route can return valid live data if KV is unavailable.
Cron and background refresh report failed writes. The promise clears after
settlement so later requests can retry.

Moving all refreshes to Cron would remove cold-read recovery. A distributed
coordinator would require a new binding and storage protocol. Local Workerd
reproduced the duplicate cold fetch and 503s, then verified shared refresh,
cache recovery, the 4.5-second request timeout, and Cron success and failure.
The existing API route, freshness, headers, cache key, and schedule still
apply. Cross-isolate refresh remains separate.

## 15 · Verify hydrated navigation against the built site

`pnpm verify:browser` starts Astro preview on a loopback port and launches
the Chromium version installed for the pinned Playwright dependency. The
browser and server close on completion. The script also accepts a loopback
development origin. CI runs it after the canonical Node checks and the
separate Workerd checks.

SSR contract and geometry checks cannot observe hydration or the ordering
of real browser history events. The existing local probe depended on a
machine-specific browser installation. The checked-in command tests the
built application with one browser dependency and third-party requests
blocked. [Playwright browsers](https://playwright.dev/docs/browsers) and [Astro preview API](https://docs.astro.build/en/reference/programmatic-reference/#preview)

## 16 · Restore document interaction state after the last owner releases it

Folder, Music, Chat, Moments and the email composer share the document
interaction-lock module. A caller gets an idempotent release function for
root overflow or a specific inert element. The first owner captures the
original value. The last owner restores it, including the inline overflow
longhands and their priorities. Focus and the start and end of each lock
remain part of the feature lifecycle.

Per-feature snapshots restore the wrong state when surfaces close out of
order. A global CSS or modal registry would need to track responsive
variants, flight phases and native modality. Counting only the actual
shared resources keeps those contracts at their existing owners. Native
dialogs, CSS conditions, and component-local inert state keep their
independent roles.

Chromium reproduced two interleavings using normal history and resize.
Projects could release scroll while mobile Chat remained modal. Chat
resizing to desktop during Music could release both locks, then Music
restored stale values on Home. Both paths now have checked-in browser
regressions. Node checks cover release order, repeated release and
preexisting inline state.

## 17 · Enforce the catalog boundary along dependency paths

The architecture check follows catalog imports through intermediate
modules. It reports the path to a forbidden UI or runtime entry point.
A three-file fixture passed the direct-edge rule and failed with the
new check. The current application graph passes.

## 18 · Give Folder cards and flights explicit variants

Card authors choose photo, logo or note and supply the required content.
Shape defaults still follow the item's position. There is no longer a
runtime guess based on field names or a cast that makes the rendered
payload optional.

Folder keeps one layout per active stage and uses a common source and
return dispatch for Projects, Writing and Finds. Each implementation
keeps its own clone geometry, phase and focus. Uses prepares a live
shelf and Memory carries real photos toward transformed targets. Moving
those sequences into the clone interface would expose mutable stage
state or change their handoff. They keep their original-node paths.

## 19 · Let the Finds transition own its closing signal

The transition publishes one overlay-local closing notification after
its synchronous return setup. The reader and tab subscribe through the
same helper, so they reset before the visible surface finishes leaving.
Standalone Finds retains its own reader and Escape behavior.

Finds and Uses checks now import the production modules. The Finds
test passes unordered saved records through the same sorting and
editorial projection used by the live cabinet. The previous test
evaluated rewritten source and bypassed the saved-record sorter.

## 20 · Validate remote calendars and publishing inputs at their boundaries

The calendar loader uses one shape check for KV and provider responses.
Malformed snapshots and invalid or future timestamps take the existing
cold-refresh path. Valid v1 snapshots keep their payloads. A malformed
upstream response cannot overwrite the last valid version.

The Memory publisher checks months, dimensions and the public URL
prefix before staging or sending anything. Public prefixes support
HTTP(S), a path and an explicit port. Credentials, queries and fragments
would make the published URL unsuitable as a public prefix. Dry-run
and publishing continue to share their validation and upload plan.

## 21 · Let native lazy loading wait for the Uses shelf

The closed overlay applies `display: none` only to its lazy photos.
Its layout anchors, eager preview artwork and React hydration remain
available for the flight. Opening the existing surface allows the
browser to load the lazy photos. The standalone shelf has the same
server-rendered image markup and loading instructions.

Removing source attributes would introduce a new media activation
path. Deferring hydration would also introduce readiness coordination
for the first flight. The scoped CSS change reuses the existing
surface state and native image loading. [Browser-level image lazy loading](https://web.dev/articles/browser-level-image-lazy-loading)

## 22 · Keep navigation intent with the anchor and the current feature

Folder and Music share the primary-click rule for opening a homepage
collection in the current document. Cmd/Ctrl activation takes the actual
standalone link in a new tab. Enter and an ordinary click keep the
existing overlay behavior.

A related card or breadcrumb in Finds resolves one primary drawer before
opening the reader. Clicking the selected card still prefers its current
drawer. Related handoff, trail truncation and saved position stay with the
cabinet. Passing one explicit destination replaces the earlier pair of
calls that could start a position spring and immediately stop it.

Books and resume derive absolute metadata URLs from the existing Astro
site configuration, as Thoughts already does. An alternate-origin build
verified all three from the same setting. [Astro programmatic build](https://docs.astro.build/en/reference/programmatic-reference/#build)

## 23 · Measure first-open readiness before deferring media or islands

The closed Memory wall uses eight unique photos. Loopback tests found
all three photos beyond the folder preview in the first active grid at
desktop and phone sizes. The five carry targets can be ready while the
wall still needs the other photos. Keep that eager contract until a
cold-open waiting or placeholder policy is chosen. A delay applied only
to the wall would also miss the archive's independent image URLs.

Astro's load promise can resolve after an import failure, and the
renderer-completion signal can precede React effects. Uses needs its
preparation listener and Finds restores its session drawer before the
flight can rely on geometry. Keep the current hydration while measuring
its CPU cost. A deferred design would need a readiness and cancellation
contract in addition to a client directive. [Astro client directives](https://docs.astro.build/en/reference/directives-reference/#client-directives)

## 24 · Reduce Music artwork bytes without narrowing the warm cover range

The home rack displays a few covers at rest. Opening grows the visible
window, and the first large wheel jump can immediately expose records
near the end. In a desktop experiment at 150 ms RTT and 1 Mbps, warming
only nearby covers left records 14–20 without decoded art during the
sampled first jump. The baseline, with all cover requests warm, had
decoded artwork for the visible records. A CSS variant that began the
remaining downloads on opening completed that particular scroll test
after the downloads had already started. Applying the same bandwidth limit
before opening exposed record 10 without decoded art at morph completion.
Records 14–20 were blank on the first fast wheel, with 119 affected
sampled frames in one second. The warm-all baseline had zero.

The cover files instead use optimized JPEG entropy tables. They remain
sequential JPEGs at the same URLs. Quantization, dimensions, sampling,
metadata, and fully decoded pixels match all 21 originals in Pillow
and Chromium. The files total 5,823,851 bytes, saving 147,567 bytes.
Progressive scans saved more in a temporary probe and have a different
partial-render sequence. The sequential form keeps that sequence.

## 25 · Reuse the native anchor activation rule

Module-loaded handlers for Books, Memory, Thoughts, AI app links, reading
chapters and parent return navigation now use the same primary-click
predicate as the homepage collection anchors. Each owner still decides
whether to intercept the plain activation and what motion or fallback to
run. The inline Books hinge keeps its early navigation check in the
document head.

The AI app links, article actions and reading capsule tests now import
their production modules directly. Fixture globals restore their original
descriptors after each test. Only the Motion import in the two animation
fixtures is replaced to observe animation arguments and intermediate state.
A negative control confirmed the reading capsule test rejects an
intercepted nonprimary click.

## 26 · Separate the tool catalog, React wrapper and physics owner

The homepage owns the selection and order of 14 fixed tool records.
Shared tools receive their metadata from Uses. The ChatGPT artwork and
Claude chat link are explicit homepage choices. The six Devin slots keep
their separate rotation owner. A fixture verifies the relationship when
Uses metadata changes, an unrelated tool is added, or a referenced tool
is removed.

The existing Tumble Wall controller owns its Matter world and browser
resources behind the same mount, sync, interaction and teardown interface.
The React wrapper retains its public props, markup and effect order.
Physics tests import that controller directly with scoped browser
primitives in place of a source slice delimited by comments.

## 27 · Type-check Astro and TypeScript through one supported gate

The verification command checks the Astro project after the production
build has generated its types. It explicitly loads the checker because
Astro's CLI can exit successfully when its optional checker is absent.
The previous TypeScript CLI invocation covered TS and TSX. The Astro
checker also checks component frontmatter, processed browser scripts and
template props.

The checker uses the TypeScript 6 compiler API it supports. The previous
TypeScript 7 package lacks that programmatic API. Both checker and
compiler are pinned as development dependencies. A fixture checks four
failures and their corrected counterparts, including ordinary TypeScript.
The local fixes handle an Astro-provided named slot and nullable Folder
and blink state. [Astro check command](https://docs.astro.build/en/reference/cli-reference/#astro-check)

## 28 · Distinguish browser diagnostics from application failures

Full-page WebKit controls tested native navigation while the Alfred model
was in flight, an upstream status failure and an interrupted response.
The exact access-control message appeared in the forced Inspector-denial
control, with a failed request and empty-stack Playwright page error.
Window error and unhandled-rejection listeners stayed quiet; the loader
kept the poster. The initial intermittent trigger is unresolved in the
full-page case.

The browser smoke now routes only URLs outside the preview origin. Local
assets follow the browser's normal request path. Page-error assertions
still run without filtering.

## 29 · Keep collection metadata shared and route imports local

The catalog owns each collection's title, slug and shared teaser text.
Visible headings use that data in folders, overlays and direct pages.
Showcases derive their own count variants from the relevant catalog.

Two experiments shared the Astro component dispatcher between Home
and standalone collection pages. Static and deferred imports both
attached other collections' CSS to direct Thoughts. The direct page
grew from 60,792 bytes of referenced assets to 128,300 and 125,901
bytes respectively. The retained catalog projection keeps the static
route imports and CSS boundaries. The final build matched the baseline
headings, document titles, stage markers and CSS bytes on Home, all
six collections and a Thoughts article.

## 30 · Keep one Back request pending per active return owner

Folder and Music issue the Home Back request through the same gate.
Each surface owns its gate and resets it on popstate. Folder verifies
the active entry belongs to its collection before requesting Back.
Repeated activation while a return is pending leaves the previous
document's history entry intact. Music still owns its separate album
selection and same-URL history behavior.

The browser regression uses real prior and Home documents and a trusted
double-click on the overlay's Home control. Both Projects and Music
previously consumed the prior document on the second activation. Both
now perform one traversal and preserve the Home entry and its unrelated
history data.

## 31 · Define RSS and Memory URL boundaries at their owners

The RSS source reader and the station guide merge select the same newest
record per normalized link. An out-of-order duplicate fixture exposed the
source reader's earlier first-record choice. Both paths share one
date-sort and deduplication rule.

The Memory publisher preserves raw keys and local filenames in its
upload plan. One slash-preserving encoded key serves the Wrangler URL
and the resulting public URL. Dot path segments fail preflight because
the URL parser normalizes them. Recorded fixtures cover reserved and
Unicode characters, nested paths and the previous URL-safe output.
[Cloudflare R2 upload API](https://developers.cloudflare.com/api/resources/r2/subresources/buckets/subresources/objects/methods/upload/)

## 32 · Verify the iframe boundary on the actual Holo host

A loopback child adapter exercises the shipped parent controller and
native dialog in Chromium. A valid release from a different same-origin
window is ignored. Release from the child opens the dialog, Escape
returns focus to the original iframe, and covered release stays compact.
The fixture checks pause and resume plus a single startup. The existing
manual geometry and artwork probe uses the valid release payload, so
its forged message actually reaches the source identity check.

## 33 · Own focus for the active collection surface

The active Folder overlay locks the home content through the existing
inert leases. The five overlays declare named dialog roles. Focus enters
through their existing Home control or the Finds stage, and returns to
the source at the end of the flap. Music owns the corresponding rack
handoff and shares the same Tab boundary and focus restoration logic.

Tab and Shift+Tab wrap at the active surface boundaries. Within a surface
native traversal continues, including from a programmatically focused
heading or archive. A native modal keeps its own keyboard behavior.
When another owner still holds Home inert on return, the scope restores
the prior visible control. A surface opened during the closing flight
retains the focus it has already acquired, even after the flap settles.
A native dialog replacement would change
the geometry and layering of the existing flights. [WAI modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

History Forward can restore a collection above an existing Home sheet.
Moments and Email check their own layer visibility before handling
keyboard or outside interactions. Covered email descendants follow
the layer's visibility. This prevents keyboard interaction from closing
or entering the sheet behind the collection.

## 34 · Reuse Tab containment for single-surface panels

Compact Chat, Email and the Inspired list use the existing collection
focus scope. The active surface owns initial focus and whether it is
modal at the current viewport. The scope uses native sequential behavior
between controls and wraps at the boundary or after focus falls outside.
When the surface itself initially has focus, the scope explicitly
enters at the first or last tab stop for consistent keyboard entry.
The email Send button owns its temporary removal from sequential focus
while preparing the receipt. Inspired retains prevent-scroll focus.
WebKit's Option+Tab follows native link traversal within the panel and
wraps at the same boundaries as Tab. Inspired, Chat and Moments let
native dialogs take keyboard priority.

Moments includes an external Dock trigger in its focus order and directs
focus there during transitions. Article Share retains local boundary
wrapping within its native dialog. In a Chromium probe with that handler
suppressed, stepping past either edge took focus out of the document.

## 35 · Evaluate the RSS window inside its byte budget

The source reader decodes through the 2 MiB boundary and looks for a
complete eight-entry window there before rejecting an oversized stream.
A response can deliver the window and part of its archive in the same
network chunk. Only bytes within budget contribute to parsing. A fixture
exercises identical bytes split across two chunks and received whole,
plus entry closures exactly at and one byte beyond the boundary.

## 36 · Give the Holo runtime one bootstrap and a direct entry

The homepage host still owns when the embedded scene starts and goes
full-screen. A direct visit prepares a full arena and runs the same
runtime bootstrap. A completed direct tear can now advance into the
card reveal locally. The embedded and direct paths both use the same
tear, reveal and reset implementation.

The previous classic script had two top-level functions named `start`.
The startup declaration displaced the feedback declaration, and the
two tear calls reached an already-started bootstrap. Removing those
calls and the shadowed declaration preserves the observed tear. The
syntax gate detects a conflicting declaration. The original feedback
is a separate interaction decision.

## 37 · Reuse the prepared Uses shelf on its first opening

Fresh hydration renders All and prepares the four eager flight targets.
The first preparation consumes that state directly. A mount into an
already-open overlay, an interrupted flight and later sessions use the
synchronous reset before the next flight measures its targets. This
retains the filtered reopen and Grok SVG handoff contracts.

## 38 · Tie embedded Holo startup to the active frame document

The iframe's WindowProxy persists across navigation. Its `contentDocument`
identifies the document currently in the frame. The host associates its
startup command with that document and uses the existing child bootstrap
for each replacement. [HTML Standard, WindowProxy](https://html.spec.whatwg.org/multipage/nav-history-apis.html#the-windowproxy-exotic-object) · [HTML Standard, contentDocument](https://html.spec.whatwg.org/multipage/iframe-embed-object.html#dom-iframe-contentdocument)

A replacement clears the old readiness and returns an expanded pack to its
compact presentation. The host waits for the replacement runtime before
starting it, with the existing visibility and coverage gates. Once the new
pack is ready, the host can restore its prior focus. A surface with its own
focus can keep it during recovery.

## 39 · Give each standalone collection its own style entry

The five collections previously rendered through one `[slug].astro`
entry. Each direct page carried the other four showcases' styles.
The collections now use explicit page files and retain their public
paths. Each entry imports the shared layout, the catalog title and its
own showcase. The homepage continues to compose every showcase.
[Astro file-based routing](https://docs.astro.build/en/guides/routing/#static-routes)

The built-output gate reads local linked stylesheets and inline styles.
Every standalone collection requires its own showcase marker and
excludes the other five. The homepage provides the positive control for
all six markers. CSS filenames and byte sizes can change with the build.

## 40 · Declare initial collection modality in one render helper

The six showcases share the initial hidden dialog attributes through
`collectionOverlayAttributes`. Each caller supplies its heading ID and
keeps its native element, stage hooks and runtime state. Music also
labels its standalone region. Finds uses its overlay-only focus target.
The rendered navigation checks cover the modal role, label, coverage
marker, initial inert state and standalone parent links across all six.

## 41 · Check the dependencies of each execution environment

The site and the Worker may share public contracts such as
`engineering-blogs.mjs`. The Worker entry, its feed and calendar providers,
and modules using `cloudflare:workers` stay on the Worker side. Worker
dependencies also stay clear of site code and Astro's content and loader APIs.
The checker follows transitive dependencies and reports their source path.

The Astro parser identifies browser script blocks separately from frontmatter.
The checker also follows literal script sources and imported components used
with a `client:*` directive. A content query in frontmatter can supply rendered
data while the same import inside a browser entry fails the check. The existing
aggregate graph still includes both phases for cycle and catalog checks.

## 42 · Synchronize Memory's scroll-dependent tab stops before traversal

Wrapping from the last photograph back to Home can scroll the stage
while its scroll notification is still queued. A following Tab could
focus the outgoing intro link. The scroll handler then made the link
inert and focus fell back to the page body.

Memory uses its existing scene update during Tab before focus traversal.
The scene controller owns eligibility for the intro and chapter links.
The browser and the shared collection scope own traversal and wrapping.

## 43 · Bind the GitHub calendar snapshot to its configured account

The contribution loader validates the account along with the timestamp and
calendar. The snapshot writer stores `GITHUB_USERNAME` verbatim, so the reader
requires that same string, including case. A mismatch enters the coalesced
cold-read path, which fetches and stores the configured account's data.

## 44 · Keep Music's standalone parent link aligned with its destination

In rack browse the parent anchor points to Home. With an album open it points
to the Music rack. The label changes with that destination. Plain activation
performs the same-tab record return. The shared plain-link rule lets a modified
activation open the rack in the browser while preserving the original album.
