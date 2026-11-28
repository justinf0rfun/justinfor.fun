# Architecture backlog

## Ready for focused migrations

| Priority | Observed problem | Candidate and acceptance evidence |
| --- | --- | --- |
| Medium | Build reports large client chunks. Static analysis found high-cost Three and vendor renderer chunks behind dynamic imports. Holo's extracted WebP bodies would total 161,318 bytes compared with 161,263 bytes for the existing gzipped art script. | Keep first-reveal measurements when evaluating a split. The completed tear used all five reveal characters and reused the same decoded assets on reset. |
| Medium | Closed Uses and Finds added 14.3 KiB gzip and 29.6 ms median script time in an isolated cold Chromium comparison. Full-home script measurements overlapped. Astro import and renderer completion can precede feature readiness. | A candidate loader must preserve SSR art, wait for the feature's listeners and restored state, handle failed or superseded opens, and preserve standalone navigation. Compare fresh full-home and slow first-open traces before migrating. |
| Medium | Either Music rack independently requests all 21 artwork URLs in a cold run. Chromium coalesces shared URLs when both exist. Earlier attempts to defer covers missed visible art on the first fast scroll. | Keep uses of the authored URLs together. Compare cold-open readiness policies before changing fetch timing. Measure allocations separately from draw events before changing the separate Safari face images. |
| Medium | A WebKit loopback probe intermittently reported an Alfred model request error during immediate Home-to-Thoughts navigation. The exact message also appears when the Inspector deliberately blocks the request. Full-page controlled failure and navigation runs reached the expected state without a window error or unhandled rejection. | Capture request-failure classification, document errors and timing in any recurrence. Keep the browser assertions strict. |
| Low | Reloading only the compact Holo iframe in WebKit loads a fresh runtime while the homepage retains the previous startup latch and ready state. A valid start command advances the new frame to idle. | Cover new-document readiness and focus for compact and expanded iframe reload before changing the host lifecycle. |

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
  are still loading. The completed reveal had all 25 card image parts
  ready at insertion about 92 ms after release. The five rigs contribute
  about 135 KB. A cold reveal would need earlier prewarming or an explicit
  loading policy. The early-entrance probe was inconclusive.
- Restoring Holo's previously shadowed tear feedback would change the
  flap, wince, squeeze and lean during dragging and the audio on tear
  and release. Treat that as an interaction decision with a native-input
  and audio comparison.
- Memory's three overlay-exclusive photos are visible immediately in both
  tested viewports. One is in the center row at the center of the wall.
  Deferral under a cold, slow request needs a readiness wait or a first-frame
  placeholder policy. The current wall keeps its eager source URLs.
- With the current covers, Music's native-lazy prototype saved about 2.95 MB
  before opening. Limiting bandwidth before opening exposed an undecoded cover
  at the end of the opening morph and seven undecoded covers on the
  first fast scroll. A new loading policy needs a cold-open readiness
  or placeholder decision.
- Reloading a direct Music page with an album selected retains its browser
  history state and starts in browse mode. Automatic album restoration
  would change that reload behavior. The current Back/Forward selection
  rules remain covered separately.
