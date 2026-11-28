# Architecture backlog

## Ready for focused migrations

| Priority | Observed problem | Candidate and acceptance evidence |
| --- | --- | --- |
| High | The extracted GitHub calendar still fetches individually for concurrent cold reads. A valid calendar can return 503 when storing it fails. | Use the new module's contract tests as the baseline. Bound upstream calls and distinguish cache-write failures from provider failures. Verify cross-request behavior in Workerd before sharing in-flight I/O. Preserve the endpoint, 24-hour policy, daily refresh, cache key and payload. |
| High | The generic `Carousel.astro` route fallback and Folder `.fstage` implementation have no current layout callers. | Require explicit collection layouts and remove both old fallback paths, their selectors, and their obsolete template contract. Retain the shared folder flights, accessibility state and history for the five specialized overlays. Establish a hydrated browser baseline for each overlay and standalone route before deleting the fallback. |
| Medium | Dock visibility and ride coupon coverage enumerate overlay selectors independently. Three Dock selectors no longer match their showcase markup. Features also restore document overflow and inert state separately. | Verify the overlay matrix in a browser, then introduce one marker for collection overlays and migrate both consumers. Treat shared document locks as a distinct follow-up with overlapping and out-of-order release tests. |
| Medium | Folder handoff and Music handle history independently. Code review identified a possible rapid Back/Forward race during an async close. | Reproduce it across standalone and overlay transitions. Compare a desired-route owner with a smaller close-after-history reconciliation. Preserve native Books and mobile Thoughts navigation. |
| Medium | Browser hydration and animation checks still rely on local probes. The Worker smoke currently covers only the RSS routes. | Add a reproducible browser matrix for overlay handoff and history. Extend the local Workerd check when the calendar request and refresh contract is hardened. Keep warm-cache and actual hydration verification. |
| Medium | Build reports a scoped Books CSS selector diagnostic and large client chunks. The repository includes licensed or generated rendering code. | Resolve the CSS warning at its owning component and measure which entries load the large chunks. Preserve bundle timing and license provenance. Use concrete request and rendering evidence before reshaping chunks. |

## Decisions requiring confirmation

- Selecting a different source for the pinned Thoughts preview or making it
  follow the newest entry changes an editorial choice.
- A Cron-only calendar loader or HTTP method restrictions change public Worker
  behavior. Keep current routes and on-demand recovery until the contract is
  agreed.
- Production KV or R2 migrations, release configuration changes, and required
  branch protection checks need a separate rollout decision. The workflow
  runs verification with read-only repository access.
- A transaction spanning R2 objects and local manifest publication would
  require a change to the publishing protocol. The local publisher assumes
  stable source files and a single upload command per worktree. On failure,
  already-uploaded objects may remain and the manifest stays unchanged.
