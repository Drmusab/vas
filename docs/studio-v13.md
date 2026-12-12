# VAS Studio V13 — Intelligent Creative Execution Hub

## 1. Architectural Purpose & Boundaries

VAS Studio V13 implements the **Intelligent Creative Execution Hub** under **Workspace → Studio** (`/studio` redirecting 307 to `/studio/execution-hub`, alongside `/studio/creative-applications`, `/studio/review-compare`, and `/studio/operations`).

Rather than duplicating a monolithic browser-based multitrack video editor (NLE), motion compositor, 3D suite, or DAW, Studio V13 serves as the governed **Creative Integration Bridge (CIB)** orchestration cockpit connecting VAS Pre-Production context to specialized external applications (`FilmCraft`, `ComfyUI`, `Blender`, `REAPER`, `AniCraft`, `EffectCraft`, `SoundCraft`):

**Creative Task → Capability Routing → Execution Proposal → Human Authorization → Simulated Provider Execution → Snapshot Reconciliation → Artifact Review → Library Registration → Delivery Readiness.**

### Strict Frontend-Only Boundary

- Zero Rust/Tauri IPC, zero external process spawns, zero CLI/MCP/WebSocket/TCP socket calls, zero Python skill execution, and zero native file mutations.
- All provider connections, capability snapshots, commands, receipts, and reconciliations run through deterministic session-scoped fixtures (`DeterministicMockProviderAdapter`) explicitly labeled **`Frontend Simulation`**.
- **Media Preview Honesty**: Renders `<video controls>` strictly when `previewSource.kind === 'local-video'`. Because `static/` contains static reference stills, `SC-01`–`SC-03` render honest **Poster-Only Previews** without fake Play/Pause/Volume transport controls, `V03` renders an explicit SVG offline-media diagnostic diagram, and `SC-04` renders an explicit **Preview Unavailable** diagnostic card.

### Canonical Domain Ownership

- **Media → Library (`/library`)**: Owns canonical `AssetId`, `AssetVersionId`, storage paths, checksums, and rights statuses. Studio stages `StudioArtifactCandidate` records and builds `LibraryRegistrationRequest` proposals only after human authorization.
- **AI System (`/ai-system`)**: Owns canonical Agent, Model, and 306-Skill registries. Studio consumes read-only Skill Passports (`verificationState: 'not-verified'`).
- **Creative Workflows (`/pre-production/creative-workflows/editor`)**: Owns multi-agent semantic graph authoring. Studio links upstream `workflowRef`s without embedding a second node-graph canvas.
- **Production Plan → Readiness (`/pre-production/production-plan/readiness`) & Channels (`/channels`)**: Own gate sign-offs and external distribution/publishing.

## 2. Information Architecture & Four Focused Views

Studio V13 uses Sidebar click-to-toggle nested navigation under **Workspace → Studio** and intentionally omits duplicate permanent top view tabs inside `.st-header`:

1. **Execution Hub (`/studio/execution-hub`)**: Three-zone desktop cockpit (`SceneContextRail`, `StudioPreview` + 2×2 Execution Grid covering Creative Applications, Adaptive Capability Routing, Execution Queue, and 5-Stage Review Gate, plus `StudioRightInspector` with AI Co-Editor, Creative Coach, 17 Skill Passports, Proposal Inspector, Session/Ownership Inspector, and Selective Dependency Radar). Supports `Standard`, `Cinema`, `Production`, `Review`, `Technical`, and `Learning` Focus Modes.
2. **Creative Applications (`/studio/creative-applications`)**: Searchable provider registry across 7 providers, Many-to-Many `ExternalDocumentBinding` & shared `ExternalMediaBinding` bridge, complete **12-Domain Gate 03 Capability Coverage Explorer**, and deferred `CIB-00`..`CIB-05` verification roadmap.
3. **Review & Compare (`/studio/review-compare`)**: **Artifact Time Machine** (`V01`–`V04`), `Side-by-Side` / `A/B Toggle` / `Observed Snapshot Diff` comparison, **Creative Continuity Monitor**, Evidence-Backed Technical QC, 7-Layer Review Findings, Stage 3 Creative Approval, Stage 5 Library Registration, and Delivery Eligibility evaluation.
4. **Operations (`/studio/operations`)**: Active CIB Sessions & Single-Writer Ownership locks, separated VAS vs. External Provider job states, Command Receipts, and Unknown-Outcome / Partial-Batch retry safety (`Automatic Retry Blocked` on `cmd-lost-ack-09` and `cmd-partial-08`).

## 3. Verification Commands

```powershell
npm run check
npm run lint
npm run format:check
npm test
npm run build
$env:VAS_BROWSER_MODE='preview'; npm run test:studio:browser
$env:NO_COLOR='1'; $env:FORCE_COLOR='0'; npm run test:routes
```
