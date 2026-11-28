# Architecture backlog

## Ready for focused migrations

| Priority | Observed problem | Candidate and acceptance evidence |
| --- | --- | --- |
| High | The extracted GitHub calendar still fetches individually for concurrent cold reads. A valid calendar can return 503 when storing it fails. | Use the new module's contract tests as the baseline. Bound upstream calls and distinguish cache-write failures from provider failures. Verify cross-request behavior in Workerd before sharing in-flight I/O. Preserve the endpoint, 24-hour policy, daily refresh, cache key and payload. |
| Medium | Dock visibility and ride coupon coverage enumerate overlay selectors independently. Three Dock selectors no longer match their showcase markup. Features also restore document overflow and inert state separately. | Verify the overlay matrix in a browser, then introduce one marker for collection overlays and migrate both consumers. Treat shared document locks as a distinct follow-up with overlapping and out-of-order release tests. |
| High | Chromium reproduced a Projects history race. Forward during the return flight leaves `/projects` over the homepage after the overlay closes. | Subscribe to the Home popstate after opening Projects, click the overlay Home control, and schedule Forward immediately from that event. Compare a desired-route owner with reconciliation after the close. Verify the final URL, overlay, focus and scroll ownership across rapid history changes. Check Music separately and preserve native Books and mobile Thoughts navigation. |
| Medium | Browser hydration and animation checks still rely on local probes. The Worker smoke currently covers only the RSS routes. | Add a reproducible browser matrix for overlay handoff and history. Extend the local Workerd check when the calendar request and refresh contract is hardened. Keep warm-cache and actual hydration verification. |
| Medium | Build reports large client chunks. The repository includes licensed or generated rendering code. | Measure which entries load the large chunks. Preserve bundle timing and license provenance. Use concrete request and rendering evidence before reshaping chunks. |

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
