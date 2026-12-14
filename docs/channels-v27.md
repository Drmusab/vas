# VAS — Channels V27 (`CHN-V27`)

## Multi-Platform Creative Distribution, Release Engineering & Channel Operations Intelligence

Channels V27 upgrades **Workspace → Channels** (`/channels` redirecting `307` to `/channels/overview`, plus `/channels/{overview,connected-channels,distribution,publishing,audience,competitors,operations}`) into the frontend-only **Creative Distribution Operating System** inside the canonical expandable `Channels` global sidebar group, with zero duplicate global 7-view top navigation tabs.

### Architectural Highlights

- **Strict Canonical Ownership Boundaries:**
  - `Channels` owns distribution plans, destination bindings, version-pinned release packages, deterministic Release Fingerprints, Manual Publishing Passports, 5-dimension publication records, public competitor observations, and publication reconciliation.
  - `Story Intelligence` / `Script` own canonical story revisions (`ST-024 v7` → `v8`), `Media Library` owns media assets and rights clearances, `Media Intelligence` owns repurposing discovery, `Calendar` owns canonical scheduling events, `Analyze` owns performance diagnostics and attribution, and `AI System → Governance` / `Skills & Tools` / `Runs & Observability` / `Evolution Lab` retain their control-plane ownership.
- **Entity & Capability Separation (`src/lib/channels/domain.ts`, `src/lib/channels/engine.ts`):**
  - Separates `PlatformDefinition` (`6` core + `5` extended product coverage targets) × `ChannelAccount` (including multi-channel accounts such as `ACC-GOOGLE-AI` → `CHN-YT-MAIN` + `CHN-YT-SHORTS`) × `ChannelDestination` × `ChannelConnectionRef` × 8-operation `PlatformCapabilitySnapshot` with clock-derived freshness (`current`, `stale`, `expired`, `unknown`) and zero stored credentials/secrets.
  - Replaces opaque health percentages (`96%`) with explainable operational assessments (`operational`, `attention-required`, `restricted`, `blocked`, `unknown`).
- **Release Engineering & Non-Compensatory Preflight:**
  - Finalized/authorized `ReleasePackage` revisions are immutable; payload changes branch a new draft revision (`-r2`) with a recalculated `rfp-v27-*` fingerprint (excluding authorization IDs) and never transfer stale authorizations or silently switch delivery contracts (`direct` vs `assisted` vs `manual`).
  - Evaluates all 15 preflight gates non-compensatorily (`REL-ST024-IG-r1` remains `blocked` on missing rights clearance despite passing format and destination checks).
- **5-Dimension Publication Reliability, Manual Passport & Unknown-Outcome Safety:**
  - Separates `Release Readiness` × `Execution State` × `Publication Outcome` × `Verification State` × `Reconciliation State`.
  - First-class `Manual Publishing Passport` (`MP-TT-024`) never marks content published on open/copy/export, blocks complete-export claims when local demo binaries are absent (`MP-SUB-024-DRAFT`), and records user-entered URLs as `user-reported` / `verification-pending`.
  - Separate Unknown-Outcome scenario (`PUB-ST022-FB-UNKNOWN`) preserves `outcome-unknown` after a lost remote response and deterministically blocks automatic or blind retry until failure is confirmed and an authorized retry proposal is approved.
- **Data & Competitive Honesty:**
  - Preserves missing native metrics as `null` (never `0`), distinguishes genuine `0` observations, separates `Interactions / Reach = 3.0%` (`240 / 8,000`) from `Interactions / Followers = 1.2%` (`240 / 20,000`), prohibits cross-platform unique follower sums, prohibits automatic community replies, and blocks fabricated private competitor CTR/retention/revenue claims.
