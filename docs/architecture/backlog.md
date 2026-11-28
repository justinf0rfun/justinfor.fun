# Architecture backlog

## Ready for focused migrations

| Priority | Observed problem | Candidate and acceptance evidence |
| --- | --- | --- |
| Medium | Build reports large client chunks. Static analysis found high-cost Three and vendor renderer chunks behind dynamic imports. The Holo iframe starts about 181 KiB gzip of artwork and runtime on Home. | Measure cold browser request timing and preserve artwork provenance. Prototype splitting compact Holo art from interaction-only reveal assets. Check the entrance, early tear, first revealed frame and reset before changing loading behavior. |
| Medium | Hidden Uses and Finds hydration has about 17 KiB of uniquely deferrable gzip code. Installed Astro import and renderer-completion signals do not guarantee feature readiness. | Profile main-thread cost before introducing an intent-based loader. A complete migration must preserve SSR art, wait for actual Uses/Finds initialization, handle a failed or superseded opening, and preserve standalone navigation. |
| Medium | Music's compact and full racks share the same artwork. Both near-record loading and native lazy guards missed visible covers when bandwidth was limited before first use. | Compare prewarming and cold-open readiness policies before revisiting load timing. Preserve first-fast-scroll coverage and the existing motion-artwork handoff. |
| Medium | A WebKit loopback probe intermittently reported an Alfred model request error during immediate Home-to-Thoughts navigation. The native route and Home link completed. Twelve isolated controls, including canceled navigation and a broken response body, did not reproduce the error. | Capture document errors, rejection events and request timing together during an affected full-page run before changing the renderer or fetch policy. |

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
- Deferring Holo's reveal artwork may affect the first tear when assets
  are still loading. Preserve the current entrance and first reveal
  until its loading policy is decided.
- Memory's three overlay-exclusive photos are visible immediately in both
  tested viewports. One is in the center row at the center of the wall.
  Deferral under a cold, slow request needs a readiness wait or a first-frame
  placeholder policy. The current wall keeps its eager source URLs.
- With the current covers, Music's native-lazy prototype saved about 2.95 MB
  before opening. Limiting bandwidth before opening exposed an undecoded cover
  at the end of the opening morph and seven undecoded covers on the
  first fast scroll. A new loading policy needs a cold-open readiness
  or placeholder decision.
