# Narrative Structure V4

The canonical `/pre-production/story/narrative-structure` route now contains a local narrative architecture editor. Source sequencing, narrative sequencing, editorial approval and factual support remain separate. The existing shell, sidebar, breadcrumbs, compatibility redirects and neighboring workspaces are preserved.

## Architecture audit

Inspected the README, Story Intelligence migration report, navigation catalog, shell and route composition, Transcript models and long-form source editions, Scenes & Topics models/fixtures/resolvers/state/components, Research models/fixtures/registry/routes, Series models, shared Icon component, theme tokens and verification runners. Narrative Structure previously used `WorkspacePlaceholder`; no single-video narrative editor or canonical narrative model existed.

`PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `ARCHITECTURE_DECISIONS.md`, `IMPLEMENTATION_PLAN.md` and `BUILD_LEDGER.md` were not present. The supplied `Skills Map.md` was inspected for identifiers and Narrative Design metadata. The differently named timestamped snapshot mentioned in the brief was not supplied. No executable skills were imported.

The implementation reuses VAS panels/buttons/icons, native dialog conventions, shell routing and CSS tokens. It reuses Transcript's `MediaAsset` type and reads canonical Transcript, Scenes and Research fixture identities through an adapter. Narrative owns its chapters, beats, threads, promises and proposals; it does not duplicate Series episode arcs, source evidence or scene boundary ownership. There are no new dependencies or server routes.

## Workspace behavior

- **Digital Twin:** original source units and independently ordered editorial chapters; mode switching, source lineage, reordered indicators, selected dependencies, setup/payoff arcs, zoom, pan and reset. Multi-source beats highlight multiple original units. Source nodes remain read-only.
- **Outline and Beats:** expandable chapters, nested beats, search, selection, title/role/description/purpose/duration editing, multiple thread assignments, factual flags, within-chapter reordering, movement between chapters, duplication and confirmed draft removal. Existing identities and source locators survive movement. Original fixture beats cannot be deleted; referenced drafts require relationship/proposal review before removal.
- **Dependencies:** typed, directed context/concept prerequisites, evidence support, contrasts, callbacks and editorial references. SVG nodes, filtered edges, zoom/scroll, reset and a textual relationship list share selection. Approved fixture connections are inspected or copied into draft connections. Strict cycles are rejected atomically; non-prerequisite return links remain valid.
- **Promise / Payoff:** setup/payoff identities, expected/planned resolution, source references, captured setup revision, review notes, intentionally open questions and documented nonlinear exceptions. Missing endpoints, changed premises, unsupported factual premises and reversed order create explicit findings.
- **Inspector:** contextual purpose, estimated editorial duration, review state, independent source identity/revision, threads, relationships and related workspace links. Source existence never implies factual verification. Key Moments, Teaching Flow and Story Diagnostics remain their existing shells.
- **Council and Proposals:** six explicitly simulated roles, framework guidance, fourteen registry descriptors and local activity. Previews show current/proposed titles, purposes, review state, order, references and validation impact. Approval needs a rationale and a current base revision; stale proposals require explicit refresh and fresh review. Rejected/already-approved proposals cannot apply again.
- **History:** all supported commands use bounded undo/redo with 30 prior snapshots. New edits clear redo. Undo restores the previous local draft, including review decisions and revision records. Revision numbers describe the current draft branch rather than an external append-only audit. Projects retain separate histories in memory; reload resets the session.
- **Handoffs:** Script and Storyboard actions capture unapplied JSON previews with scope IDs, narrative revision, ordered beats, source locators and review findings. They do not create downstream records.

## Canonical contracts and files

| File group                                                                         | Responsibility                                                                                                                        |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/narrative/models.ts`                                                      | Separate chapters, beats, threads, anchors/source units, typed links, promises, proposals, findings, revisions, commands and handoffs |
| `src/lib/narrative/catalog.ts`                                                     | Read-only owner resolution, scope/revision checks, actual registry IDs and framework guidance                                         |
| `src/lib/narrative/fixtures.ts`                                                    | CT, bilingual VSA and deterministic scale fixtures                                                                                    |
| `src/lib/narrative/domain.ts`                                                      | Atomic commands, validators, ordering, grounding, readiness, graph/progression selectors, previews and history                        |
| `src/lib/narrative/narrative.state.svelte.ts`                                      | One shared domain/selection/presentation/draft store and per-project undo history                                                     |
| `src/lib/narrative/narrative.css`                                                  | Scoped responsive VAS styling                                                                                                         |
| `src/lib/components/pre-production/narrative/`                                     | Workspace, Digital Twin, outline, relationships/curves, inspector, council and dialogs                                                |
| `src/routes/pre-production/story/narrative-structure/+page.svelte`                 | Explicit canonical route                                                                                                              |
| `src/routes/pre-production/story/[view]/+page.ts`                                  | Excludes the implemented Narrative page from generic prerender entries                                                                |
| `verification/narrative-state.test.ts`, `verification/narrative-browser-smoke.mjs` | Domain and rendered interaction checks                                                                                                |

The package scripts include the new source/tests/report. The existing navigation browser suite now expects the implemented Narrative workspace while retaining checks for the remaining shared shells. Navigation models and source-owning stores were not rewritten.

## Invariants and explainable indicators

Source anchors are typed locators rather than copied canonical records. Workspace/project scope, target availability, revision and media intervals are checked. Narrative movement never changes source order, media duration, transcript timecodes or Research validation. A combined beat retains multiple references instead of acquiring an invented unique source position.

Readiness uses four visible boolean gates: required fields/membership, prerequisites/promises, source/evidence gaps and editorial approval. It is not a narrative quality percentage. Mechanical validation and authored editorial observations are labeled separately. Approving a beat cannot verify its Research claims.

Curves are labeled **Illustrative Editorial Model**. Tension is an authored 0–5 annotation. Clarity is an authored 0–5 annotation minus one unit per linked finding, floored at zero. Reasons are visible; points share selection; the current draft can be compared with the saved baseline. Neither curve measures engagement, retention or learning outcomes.

## Fixtures and source integrity

The primary CT fixture has eight chapters, 24 beats, five threads, twelve claim-reference records, six open findings, multiple-source beats, source-free factual content, missing/stale anchors, typed dependencies and approved/rejected/pending proposals.

Those twelve references resolve to **four unique canonical Research claims**. The UI displays four claims and twelve references. Additional medical claims were not fabricated to match screenshot counters. The shared source is the existing **12:52 `ct-long-media` edition**, not the reference image's unrelated 18:42 duration. Estimated narrative durations are labeled separately. All medical content is sample educational material, not clinically verified data.

The VSA fixture uses bilingual content and a technical framework. Additional fixtures contain 20 chapters/100 beats and 50 chapters/300 beats. They reuse explicit existing source units rather than inventing longer recordings. Framework selection supplies guidance without imposing a fixed beat count.

The 306-record, twelve-stage registry and its 26 Narrative Design entries are metadata. All fourteen capability mappings resolve actual identifiers; for example, `story-beats` resolves to `story-beats-skill`. Its nine-beat scaffold is optional. Execution remains disabled.

## Executed validation

- Integrated domain suite: **149 tests passed**, including **28 Narrative tests** covering source preservation, identity/membership, scope, intervals, cycles, promises, readiness, proposal transitions, previews, undo/redo and 300-beat performance.
- Svelte/TypeScript: **zero errors, zero warnings**.
- Development browser suite: **53 checks passed**, including selection synchronization, editing/reorder, source inspection, invalid dependency rejection, promise review, proposal decisions, keyboard interaction, scale fixtures and responsive layouts. No uncaught runtime errors or off-origin application requests.

- Production build: static adapter output completed successfully, including the new explicit Narrative route and preserved compatible routes.
- Production Narrative browser suite: **53/53 passed**. Viewports included 1920×1080, 1440×1000, 1366×768, 960×640 and 390×844. Controls remain reachable, narrow layouts keep scrolling inside the graph, and the council starts collapsed at smaller widths.
- Production navigation regression: **53/53 passed**, including all six canonical destinations, all nine legacy URLs, query/hash preservation, refresh, sidebar preferences, keyboard controls, search and neighboring workspaces.
- Production Scenes & Topics regression: **52/52 passed**. Its existing selection, boundary editing, provenance, proposal/handoff, scale and responsive behavior remain intact.
- Production HTTP smoke check: **39/39 route shells passed** against the fresh preview on port 5179.
- ESLint: passed with zero warnings. `npm run format:check`: passed across the complete configured frontend, reports and verification scope.

All three production browser result files report zero uncaught runtime errors. Narrative and Scenes runners also assert that application requests stay on the local origin. The initial development browser failure was a test reading a textarea's text content instead of its value; that assertion was corrected before the complete development and production runs passed. An initial build attempt was not executed because automatic approval review hit an account usage limit; the approved retry completed successfully.

Results: `verification/narrative-browser-results.json`, `verification/story-navigation-browser-results.json`, `verification/scenes-browser-results.json`. Screenshots: `verification/screenshots/narrative-v4/`. The fresh review preview is `http://127.0.0.1:5179/pre-production/story/narrative-structure`.

## Boundaries

Frontend-only deterministic editing: no AI execution, ASR/OCR, media processing/playback, database, filesystem persistence, backend API or applied production handoff. Read-only adapters inspect authored snapshots; separate source workspace edits do not live-sync. Missing external references stay unavailable. Evidence gaps cannot be cleared by pretending a source is verified.

The complete 300-beat graph remains scrollable without a heavy graph dependency. Owner-workspace links open established pages; they do not claim a new cross-workspace selection API. Multi-episode arcs link to Series Studio. Existing Transcript, Scenes, Research and Series stores, and backend-related folders, were not modified.
