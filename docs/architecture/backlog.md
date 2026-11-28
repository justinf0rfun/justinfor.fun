# Architecture backlog

## Ready for focused migrations

| Priority | Observed problem | Candidate and acceptance evidence |
| --- | --- | --- |
| High | Folder, Music, mobile Chat, Moments and the email composer independently write root overflow or home-content inert. A snapshot restored out of order can unlock another surface or leave stale state behind. | Compare one owner per shared resource with the current per-surface snapshots. Preserve local panel inert, native dialog modality and each feature's release timing. Test live overlap and out-of-order release, preexisting styles, responsive changes and cancellation. |
| Medium | Build reports large client chunks. Static analysis found high-cost Three and vendor renderer chunks behind dynamic imports. The Holo iframe starts about 181 KiB gzip of artwork and runtime on Home. | Measure cold browser request timing and preserve artwork provenance. Prototype splitting compact Holo art from interaction-only reveal assets. Check the entrance, early tear, first revealed frame and reset before changing loading behavior. |
| Medium | Hidden Uses and Finds content hydrates with the homepage. Their uniquely deferrable code contributes about 17 KiB gzip in the measured build. | Compare initial hydration with loading on opening intent. Preserve SSR art, animation targets, first-click handling and history behavior. Verify a browser request difference before adding load coordination. |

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
