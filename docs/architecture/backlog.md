# Architecture backlog

## Ready for focused migrations

| Priority | Observed problem | Candidate and acceptance evidence |
| --- | --- | --- |
| Medium | Build reports large client chunks. Static analysis found high-cost Three and vendor renderer chunks behind dynamic imports. The Holo iframe starts about 181 KiB gzip of artwork and runtime on Home. | Measure cold browser request timing and preserve artwork provenance. Prototype splitting compact Holo art from interaction-only reveal assets. Check the entrance, early tear, first revealed frame and reset before changing loading behavior. |
| Medium | Hidden Uses and Finds content hydrates with the homepage. Their uniquely deferrable code contributes about 17 KiB gzip in the measured build. | Compare initial hydration with loading on opening intent. Preserve SSR art, animation targets, first-click handling and history behavior. Verify a browser request difference before adding load coordination. |
| Medium | The closed Memory overlay's wall includes 187 eager image slots across eight URLs. Three photos are absent from the five-photo home preview. | Measure the three exclusive URLs and test when the first wall frame needs them. Preserve the grid, archive and center-of-wall reveal while evaluating deferral. |
| Medium | Music artwork is shared by the live compact rack and closed full rack. The baseline transferred about 5.98 MB of local artwork. | Identify the first visible cover window and measure fast browsing before changing loading. Preserve continuous flipping and the existing motion-artwork handoff. Hiding the full rack alone cannot remove the shared requests. |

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
