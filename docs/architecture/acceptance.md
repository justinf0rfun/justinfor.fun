# Architecture acceptance audit

The audit compares the governance branch with `54aafea`. It uses the current
[architecture and state map](README.md), [decisions](decisions.md),
[verification record](progress.md), and [measured backlog](backlog.md).
Independent passes reviewed UI, routes and state, Worker data and failure
handling, and the completeness of the architecture records.

## Requirements and evidence

| Requirement | Current evidence |
| --- | --- |
| Authoritative business data and policy | Projects, published Thoughts, Uses tools, collection labels, and public contact have named owners in the map. Build checks cover the published article body and links, catalog order, homepage projections, direct headings, and parent labels. |
| Canonical implementations and deletion | The inventory below ties removed duplicate paths to their current owners. The decision record explains retained differences in timing, failure policy, navigation, and browser lifecycles. The branch history separates each migration from unrelated work. |
| Cohesive modules and local changes | The public links, rack state, photo publication, document locks, RSS refresh and GitHub refresh have distinct entry points. The closing fixes apply the album parent rule in the Music controller and cache identity in the calendar loader. Their regressions exercise the actual owners. |
| Dependency direction and cycle checks | The generated `src/` graph has 203 files and 298 local edges. The checker verifies the catalog, Worker, site and browser import boundaries and rejects cycles in that graph. Seven fixtures exercise transitive paths, Astro frontmatter, and client entry classification. Custom events and browser state contracts are covered by scenario tests. |
| UI, rendering and design | `DESIGN.md` records design intent. Shared components own common navigation, initial overlay attributes and appearance. Built checks cover all six independent collection style entries and the common overlays. Chromium exercises the hydrated homepage, desktop overlays, phone viewports, keyboard focus, and nested dialogs. |
| API contracts, storage, error handling and retries | The Worker suite calls both JSON endpoints and homepage injection in local Workerd. It covers cache read and write failures, stale RSS data, contribution timeouts, invalid payloads, refresh overlap and Cron. The R2 publisher checks input before uploads and tests failure before manifest replacement. The origin-specific retry and cache rules stay with their loaders. |
| Credentials, configuration and release | The GitHub token is read in the Worker contribution loader. Workerd supplies fixture credentials and a temporary KV namespace. `wrangler.jsonc`, including binding names and schedules, matches the baseline. The CI workflow uses read-only repository permissions and invokes the same local verification commands. |
| Automated rules and development tools | The workflow runs the production build, Astro and TypeScript checks, the architecture checker, built-output tests, Chromium and Workerd. The local warm-cache check verifies that production preserves the active development optimizer. |
| Public paths and data compatibility | Both builds produce the same 205 stable public paths after excluding generated `_astro` chunks. Across 33 HTML files, document titles, anchor targets, canonical links, redirects and share metadata match. The four article export templates match. The 21 re-encoded Music covers decode to identical pixels. The only other changed non-HTML public asset is the Holo runtime covered by embedded and standalone browser tests. |
| Progress, reviews, decisions and backlog | The map, decisions, progress log, and this inventory record the current structure and the migrations. Independent checks are recorded by round where their evidence was retained. The backlog lists measured candidates and the product or release decisions they require. |

The baseline was rebuilt from a Git archive using Node 22 and the same
installed Astro runtime as the governance build. It used a separate build and
optimizer directory. The compatibility comparison covers stable public files
and rendered metadata. Runtime evidence comes from the focused and full gates
in the progress record. Hosted CI, deployed bindings and browser behavior on
physical iPhones remain separate evidence.

## Duplicate ownership resolved

| Previous parallel path | Current owner | Decision record |
| --- | --- | --- |
| Page-local publication queries and copied Thoughts preview text | `getPublishedThoughts`, the writing collection and one pinned source | 03, 09 |
| Multiple copies of project order, tool records and collection headings | `projects.ts`, `uses.ts`, and `collections.ts` | 02, 09, 26, 29 |
| Per-route appearance bootstrap and scattered interaction locks | `document-theme.js`, `document-locks.ts` and the feature owners | 06, 16 |
| Generic folder variants, duplicated close signals and return guards | Explicit showcases, shared activation rules and feature-owned history | 10, 18, 19, 25, 30 |
| Repeated book jacket readiness and Music cover placeholders | Shared jacket reveal and the music track catalog | 09, 11, 24 |
| Feed normalization and refresh decisions repeated around transport | `engineering-feed.js`, `github-contributions.js` and their public interface | 05, 07, 14, 20, 31, 35 |
| Divergent Memory publishing validation and URL construction | Shared preflight plan and object-key encoding consumed by publishing | 08, 20, 31 |
| Holo startup declarations and manual reveal verification | One child bootstrap and one built-browser verification path | 32, 36, 38 |
| Repeated modal focus and initial collection attributes | `focus-scope.ts`, `collection-overlay-attributes.ts` and the scene owner for dynamic stops | 33, 34, 40, 42 |
| Five independent pages sharing one collection stylesheet entry | One page entry per public path and a built style ownership check | 39 |

## Deliberate variations and deferred decisions

| Variation | Reason and owner |
| --- | --- |
| Shared collection return, Music album history and direct links | Folder owns the common close animation. Music owns same-URL record history. Native links preserve explicit parent destinations and modified browser activation. |
| Calendar and RSS have separate KV rules | GitHub has one configured account and a scheduled refresh. RSS retains per-source results and retry isolation. The two loaders share deployment infrastructure and own their distinct policies. |
| Several motion and audio implementations remain | The [runtime inventory](README.md#runtime-and-tooling-inventory) identifies which physics, gesture, rendering, and native lifecycle each implementation owns. Feedback follows the initiating control and its event lifetime. |
| Native dialogs and some feature-specific keyboard handlers remain | Article Share wraps focus in its own dialog. Holo bridges Escape across an iframe. Moments includes a Dock control outside its panel. Memory updates scroll-derived entry eligibility before Tab. |
| Homepage delivery uses all collection assets | A cold-open asset policy is a measured tradeoff in the [backlog](backlog.md). Existing first-frame behavior and the separate Safari render paths have evidence from earlier probes. |
| Production changes require a rollout decision | KV or R2 migration, deploy settings, and branch protection are managed deployment actions. The local verification gates use controlled fixtures and read-only CI access. |

## Disposition of outstanding candidates

- The Holo split showed no transfer-size reduction for the measured assets.
  Its benefit would depend on an approved first-tear readiness policy.
- The full-home Uses and Finds measurements overlapped. An intent-based
  loader would need slow first-open evidence with the current scene and
  navigation contracts.
- The Music deferral probes missed visible art on the first fast scroll.
  The current shared URLs and cover readiness remain the evidence-backed
  baseline for a future loading policy.
- The intermittent WebKit Alfred report has a reproducible Inspector-denial
  control, and the native trigger remains unidentified. A new reproduction
  with timing is a prerequisite for a targeted runtime change.

The [backlog](backlog.md) records the product and deployment decisions
separately from the locally verified code. The final local gate result was
286 passing checks, a complete Chromium run and local Workerd verification.
