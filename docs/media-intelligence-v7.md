# Media Intelligence V7 — Multimodal Media Understanding & Discovery Workspace

Media Intelligence V7 implements a strictly frontend-only Multimodal Media Understanding & Discovery workspace under **Workspace → Media → Media Intelligence** (`/media-intelligence/semantic-search` and `/media-intelligence/smart-collections`, with `/media-intelligence` redirecting 307 to `/media-intelligence/semantic-search`).

No backend services, Tauri commands, Python workers, media processing pipelines, vector databases or live AI/skill runtimes were added. All retrieval, index coverage, search explanations and handoffs operate deterministically on local multi-genre fixtures with explicit disclosures.

## Architecture & domain ownership

- **Canonical ownership preserved**: `Library` remains the sole owner of canonical media files, `assetId`, `assetRevisionId` and rights records (`LibraryRightsRef`). Missing rights always resolve to `unknown` — never `use-allowed`.
- **Derived discovery layer**: Media Intelligence owns derived multimodal `MediaObservation` records, deterministic `MediaSearchHit` explanations, `AssetIndexState` freshness projections, `SmartCollection` query definitions (never duplicating asset files) and non-dispatched `DiscoveryHandoff` previews.
- **Navigation preserved**: Preserves the V7 `Media` navigation group (`Library` and `Media Intelligence → Semantic Search / Smart Collections`), `Pre-Production → Story Intelligence` (all 6 canonical views untouched) and `Pre-Production → Transcript` (editorial transcript ownership remains there). All 6 Media Detail modes live inside an internal inspection modal rather than adding 6 Sidebar routes.
- **Single Index Health presentation**: `Index Health & Freshness` renders once in the Left Rail (never duplicated in the bottom dock), with coverage percentages derived dynamically from workspace fixtures.

## Module layout

- **Domain contracts & pure logic (`src/lib/media-intelligence/`)**:
  - [models.ts](../src/lib/media-intelligence/models.ts): Strict TypeScript contracts (`MediaTarget` asset/segment union, `MediaObservation`, `MediaSearchHit`, `FilterCondition` / `FilterGroup` AST, `SmartCollection`, `AssetIndexState`, `LibraryRightsRef`, `DiscoveryHandoff`, `MediaSkillAdapter`).
  - [validators.ts](../src/lib/media-intelligence/validators.ts): Integer millisecond `[startMs, endMs)` segment validation, Filter AST validation (`MAX_FILTER_AST_DEPTH = 4`, zero `eval`), and handoff integrity checks.
  - [temporal.ts](../src/lib/media-intelligence/temporal.ts): Timecode formatting, seek/zoom clamping, overlapping temporal track lane packing (with asset-level handling for durationless still images) and fixture-backed Before / Matched / After Context Capsules.
  - [filters.ts](../src/lib/media-intelligence/filters.ts) & [search.ts](../src/lib/media-intelligence/search.ts): Deterministic client-side search across transcript, visual, OCR, audio and metadata fields, multi-token and bilingual Arabic/English matching, strict workspace isolation and stable tie-breaking.
  - [indexHealth.ts](../src/lib/media-intelligence/indexHealth.ts): Revision freshness comparison (`up-to-date`, `partial`, `stale-revision`, `unindexed`, `error`), modality denominators and honest empty-result diagnosis distinguishing incomplete index coverage from zero matches.
  - [collections.ts](../src/lib/media-intelligence/collections.ts): Dynamic Smart Collection evaluation, point-in-time snapshots and live-vs-snapshot diffing (`added`, `removed`, `unchanged`).
  - [handoffs.ts](../src/lib/media-intelligence/handoffs.ts): Non-destructive target eligibility and `DiscoveryHandoff` preview construction that surfaces rights/freshness/research-verification warnings and strips rejected observations.
  - [skills.ts](../src/lib/media-intelligence/skills.ts): Read-only resolution of 7 Media Intelligence adapters against the historical 306-skill catalog in [registry.generated.ts](../src/lib/ai-system/registry.generated.ts) plus 6-role contextual advisor recommendations.
  - [fixtures.ts](../src/lib/media-intelligence/fixtures.ts): Four isolated multi-genre workspaces (`climate-doc`, `tech-edu`, `hist-doc`, `medical-media`) covering stale index revisions, unindexed still images with unknown rights, silent partial B-roll, bilingual Arabic/English + terminal OCR, indexing errors, restricted archival reels, rejected machine observations, overlapping segments and medical diagrams requiring Research verification.
  - [workspace.svelte.ts](../src/lib/media-intelligence/workspace.svelte.ts) & [workspace.css](../src/lib/media-intelligence/workspace.css): Svelte 5 runes store retained in `ProductionSession`, domain-only Undo/Redo, Reset Demo and responsive desktop/compact layout styles.
- **UI components (`src/lib/components/media-intelligence/discovery/`)**: 16 modular Svelte 5 components (`MediaIntelligenceWorkspace`, `DiscoveryCommandBar`, `DiscoveryScopes`, `SmartCollections`, `IndexHealth`, `DiscoveryCanvas`, `MediaSourceViewer`, `SemanticTemporalSpine`, `SearchResultList`, `TemporalInspector`, `RetrievalPassport`, `ExplainableRetrieval`, `ContextCapsule`, `MediaDetail`, `DiscoveryAdvisor`, `HandoffPreview`).
- **Routes (`src/routes/media-intelligence/`)**: [+page.ts](../src/routes/media-intelligence/+page.ts), [semantic-search/+page.svelte](../src/routes/media-intelligence/semantic-search/+page.svelte), [smart-collections/+page.svelte](../src/routes/media-intelligence/smart-collections/+page.svelte).

## 6 internal Media Detail modes

Accessible from any selected asset without leaving Media Intelligence:

1. **Transcript**: Source-linked read-only transcript segments with speaker labels, timestamps, revision IDs and seek buttons (plus direct link to `/pre-production/transcript`).
2. **Text Edit**: Non-destructive local correction overlays (`proposal-preview`) that never alter canonical Library media or Pre-Production Transcript records.
3. **Speakers**: Read-only diarization clusters explicitly marked unverified until reviewed.
4. **Translations**: Side-by-side bilingual LTR/RTL translations (`dir="auto"` / `dir="rtl"` / `dir="ltr"`).
5. **Captions**: Timed subtitle preview tracks derived from local fixtures.
6. **Summary**: Clearly labeled demo source-bounded summary derived strictly from fixture observations.

## Skills Map integration (read-only metadata)

Reads historical catalog metadata from [registry.generated.ts](../src/lib/ai-system/registry.generated.ts) (`306` skills, `12` stages, `1,932` scripts, `274` findings, snapshot `2026-09-07`). All 7 requested adapters resolve cleanly (`story-to-b-roll-finder-skill`, `auto-b-roll-scraper-skill`, `baoyu-youtube-transcript` [`youtube-transcript`], `story-asset-manifest` [`story-asset-manifest-skill`], `visual-evidence-planner` [`visual-evidence-planner-skill`], `video-editor-handoff-skill`, `rough-cut-cleanup-skill`), display `Skill Adapter — Not Connected` with historical audit status, and keep `Run Skill (Unavailable)` disabled.

## Honesty & simulation boundaries

- Explicit labels remain visible throughout the workspace: `Demo Search — Local Fixtures`, `Simulated Index Status`, `Mock Search Explanation`, `Demo Relevance Score`, `Skill Adapter — Not Connected` and `Handoff Preview — Not Dispatched`.
- Simulated local index sync updates local session fixtures only and logs an explicit notice that no real ASR/OCR/vision indexing ran.
- No remote images, remote fonts or off-origin requests are made; previews use local `/images/*.png` assets with a deterministic playhead scrubber.
- Full page reloads clear the in-memory `ProductionSession`, consistent with other VAS V7 frontend-only workspaces.

## Verification record · 2026-11-24

- `npm run check`: 0 Svelte/TypeScript errors and 0 warnings.
- `npm run lint`: 0 errors and 0 warnings (`--max-warnings 0`).
- `npm run format:check`: passed across all configured frontend, verification and documentation files.
- `npm test`: **372 / 372** tests passed, including 5 comprehensive Media Intelligence test suites in [media-intelligence-state.test.ts](../verification/media-intelligence-state.test.ts).
- `npm run build`: static production build succeeded (`@sveltejs/adapter-static` wrote `build/`, including `307 /media-intelligence -> /media-intelligence/semantic-search`).
- `npm run test:routes`: **58 / 58** HTTP route shells returned HTTP 200.
- Production browser verification (`VAS_BROWSER_MODE=preview`):
  - `npm run test:media:browser` (ports `5209`/`9255`): **28 / 28** checks passed, 0 off-origin requests, 0 uncaught runtime errors. Results in [media-intelligence-browser-results.json](../verification/media-intelligence-browser-results.json) and screenshots in [screenshots/media-intelligence-v7](../verification/screenshots/media-intelligence-v7/).
  - Regression suites against `build/`: `test:nav-v7:browser` (**20 / 20**), `test:story:browser` (**53 / 53**), `test:scenes:browser` (**52 / 52**) and `test:production:browser` (**24 / 24**) all passed with 0 failures and 0 uncaught runtime errors.
