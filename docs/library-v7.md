# Library V7 — Canonical Media Asset & Lifecycle Management Workspace

Library V7 implements the strictly frontend-only Canonical Media Asset & Lifecycle Management workspace under **Workspace → Media → Library** (`/library`).

No backend services, Tauri commands, filesystem scanners, disk checksum readers, media encoders, cloud sync workers, or live AI/skill runtimes were added. Every asset operation, ingest flow, integrity verification receipt, relink confirmation, and portability manifest operates deterministically over local multi-genre fixtures with explicit simulation disclosures.

## Canonical architecture & non-negotiable invariants

- **Identity ≠ Path**: Canonical `AssetRecord.id` values remain stable across display-name renames, storage relocations, collection edits, and confirmed relinks. Platform-specific paths (e.g. Windows drive paths or `..`) are rejected in favor of `storageLocationId` + platform-neutral `relativePath`.
- **Version ≠ Copy**: Multiple physical copies across Local SSD, Removable Drive, NAS, and Cloud are modeled as separate `FileInstance` records referencing one `AssetVersion`, never duplicated logical versions.
- **Rendition ≠ Original**: Proxies, thumbnails, waveforms, and previews (`AssetRendition`) reference an exact `sourceVersionId` and never silently substitute for canonical originals or count as original backups.
- **Reference ≠ Ownership**: Downstream VAS modules consume `AssetUsageReference` records with explicit `pinned` or `follow-current` bindings. Removing collection membership, archiving, or retiring an asset preserves canonical identity, historical versions, license records, and downstream references.
- **Current Version ≠ Approved Version**: New simulated versions (e.g. `v3`/`v4`) leave pinned Studio/Blueprint references (`v2`) untouched, flag stale older renditions, and produce non-destructive Media Intelligence index-staleness signals.
- **Content Equality ≠ Rights Equality**: Identical SHA-256 fixtures with differing license contracts are classified as `independent-licensed-copy` and are never automatically merged or deleted.
- **Reachability ≠ Integrity**: `FileAvailability` (`online`, `offline`, `missing`, `verifying`, `corrupt`, `unknown`) and `IntegrityState` (`verified`, `unverified`, `mismatch`, `stale`, `unknown`) are tracked separately; previously verified offline files are never presented as reachable.

## Module layout

- **Domain contracts & pure logic (`src/lib/library/`)**:
  - [models.ts](../src/lib/library/models.ts): Strict TypeScript contracts for canonical assets, versions, File Instances, storage locations, renditions, contextual rights, usage dependencies, verification receipts, ingest plans/receipts, relink candidates/decisions, duplicate relationships, simulated operations, and portability manifests.
  - [validators.ts](../src/lib/library/validators.ts): `resolveAssetReference()`, `resolveVersionBinding()`, `validateAssetRecord()`, `validateVersionLineage()` (cycle & invalid-current rejection), `validateFileInstance()`, `resolveRenditions()`, `validateArchiveProposal()`.
  - [storage.ts](../src/lib/library/storage.ts): `deriveAssetAvailability()`, `deriveIntegrityState()`, `evaluateStorageResilience()` (last-copy safety distinguishing known/reachable/verified originals and failure domains), `summarizeStorageLocation()` (unknown capacity handled without divide-by-zero), and `validateTransferPlan()`.
  - [rights.ts](../src/lib/library/rights.ts): `evaluateRightsContext()` deriving `UNKNOWN`, `DOCUMENTED`, `RESTRICTED`, `EXPIRED`, or `CLEARED_FOR_USE` strictly for the active `AssetUsageContext`. Library never issues project publication authorization (Readiness owns GO/NO-GO).
  - [dependencies.ts](../src/lib/library/dependencies.ts): `resolveUsageDependencies()` and `calculateDependencyImpact()` reporting directly affected refs, transitive IDs, pinned-safe refs, stale Media Intelligence indexes, broken refs, and incomplete-coverage notices.
  - [relink.ts](../src/lib/library/relink.ts): `classifyRelinkCandidate()` classifying `verified-content-match`, `strong-candidate`, `ambiguous-candidate`, and `rejected-candidate` using deterministic evidence (never relinking by filename alone or fabricating numeric confidence).
  - [duplicates.ts](../src/lib/library/duplicates.ts): `classifyDuplicateRelationship()` separating `exact-duplicate`, `same-logical-asset`, `different-version`, `near-duplicate`, and `independent-licensed-copy`.
  - [ingest.ts](../src/lib/library/ingest.ts): `buildIngestPlan()` modeling placement strategy (`reference-in-place` vs `managed-copy`) separately from verification requirements (`verified-ingest`) with full validation for duplicate review, missing sources, unknown rights, offline storage, insufficient/unknown capacity, checksum mismatch, and invalid paths.
  - [portability.ts](../src/lib/library/portability.ts): `buildPortabilityManifest()` building a deduplicated JSON manifest preserving pinned versions and surfacing missing, offline, restricted, and proxy-only warnings without copying or packing files.
  - [skills.ts](../src/lib/library/skills.ts): Read-only resolution of all 7 requested Library adapters against [registry.generated.ts](../src/lib/ai-system/registry.generated.ts), deterministic contextual advisor insights, and non-destructive cross-module handoff previews.
  - [fixtures.ts](../src/lib/library/fixtures.ts): Three isolated workspaces (`climate-doc` featuring all 12 primary documentary example assets plus byte-identical differently licensed agency copy and archived historical clip; `tech-edu` with Arabic RTL tutorial, unknown-capacity cloud bucket, empty collection, and broken reference; `hist-archive` with expired license, corrupt/mismatch file, offline RAID, and synthetic reconstruction provenance).
  - [workspace.svelte.ts](../src/lib/library/workspace.svelte.ts) & [workspace.css](../src/lib/library/workspace.css): Svelte 5 runes `LibraryStore` retained in `ProductionSession`, editable-state Undo/Redo (preserving immutable historical receipts and version lineage), deterministic step-based simulated Operations Queue, and responsive desktop/`960×640` styling.
- **UI components (`src/lib/components/library/`)**: 13 modular Svelte 5 components (`LibraryWorkspace`, `LibraryHeader`, `AssetExplorer`, `AssetBrowser`, `AssetInspector`, `AssetOperationsDock`, `IngestWizard`, `RelinkResolver`, `DuplicateInspector`, `BulkOperationsModal`, `PortabilityManifestModal`, `LibraryAdvisorDrawer`, `HandoffPreviewModal`).
- **Route**: [src/routes/library/+page.svelte](../src/routes/library/+page.svelte) preserving `/library`, `<h1>Library</h1>`, and `Workspace → Media → Library`.

## Skills Map integration (read-only metadata)

Reads historical catalog metadata from [registry.generated.ts](../src/lib/ai-system/registry.generated.ts) (`306` skills, `12` stages, `1,932` scripts, `274` findings, snapshot `2026-09-07`). All 7 requested adapters resolve cleanly (`story-asset-manifest`, `auto-b-roll-scraper-skill`, `story-to-b-roll-finder-skill`, `video-editor-handoff-skill`, `nle-project-setup-skill`, `generated-media-review-skill`, `export-qc-delivery-skill`), display `Skill Adapter — Not Connected`, and keep `Run Skill (Unavailable)` disabled.

## Verification record · 2026-11-24

- `npm run check`: 0 Svelte/TypeScript errors and 0 warnings.
- `npm run lint`: 0 errors and 0 warnings (`--max-warnings 0`).
- `npm run format:check`: passed across all configured frontend, verification, and documentation files.
- `npm test`: **379 / 379** tests passed, including 7 comprehensive Library domain and scenario suites in [library-state.test.ts](../verification/library-state.test.ts) covering Scenarios A–G.
- `npm run build`: static production build succeeded (`@sveltejs/adapter-static` wrote `build/`).
- `npm run test:routes`: **58 / 58** canonical and legacy HTTP route shells returned HTTP 200.
- Production browser verification (`VAS_BROWSER_MODE=preview`):
  - `npm run test:library:browser` (ports `5210`/`9256`): **21 / 21** checks passed, 0 off-origin requests, 0 uncaught runtime errors. Results in [library-browser-results.json](../verification/library-browser-results.json) and screenshots in [screenshots/library-v7](../verification/screenshots/library-v7/).
  - Regression suites against `build/`: `test:nav-v7:browser` (**20 / 20**), `test:media:browser` (**28 / 28**), and `test:story:browser` (**53 / 53**) all passed with 0 failures and 0 uncaught runtime errors.
