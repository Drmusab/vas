# Scenes & Topics V3.1 — frontend implementation

The canonical route is now `/pre-production/story/scenes-topics`, following the [V4 navigation consolidation](story-intelligence-navigation-v4.md). The former `/media-intelligence/story/scenes-topics` and `/pre-production/scenes-topics` paths redirect to the same workspace. The implementation uses typed, deterministic fixtures and local reactive state. Reloading resets this module's edits. The audit and file list below describe the original V3.1 implementation; V4 changes navigation ownership only.

## Architecture audit and decisions

- The checkout already had a global Sidebar, Topbar, Lucide-backed `Icon`, VAS navy/slate/teal tokens, shared panel/button styling, and rune-based domain stores. Ideas, Research, Series, and Transcript had explicit modules. Scenes & Topics still used the generic catch-all placeholder.
- V3.1 reused the shell at its then-canonical Media Intelligence → Story Intelligence location. V4 subsequently consolidated the navigation under Pre-Production and replaced the former duplicate placeholder with compatibility navigation. No standalone Concept Map or Engagement Analysis route was added.
- The contextual header offers “Find a scene”; the sidebar uses the neutral VAS Creative Workspace label on this route. Other destinations retain their context.
- Read the existing README and Research integration, Series, and Transcript implementation reports. The brief's named `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `ARCHITECTURE_DECISIONS.md`, `IMPLEMENTATION_PLAN.md`, and `BUILD_LEDGER.md` were absent. No assumptions from those unavailable documents were applied.
- The supplied Skills Map is `Skills Map.md`, rather than the brief's `Skills Map(7).md`. Its existing 306-record frontend registry is reused for metadata only.
- The screenshot's 12:52 source is a different edition from the existing 1:50 Transcript demo. New long-form fixtures have distinct media/document IDs and retain Transcript-owned source contracts. Existing Transcript fixtures and UI are unchanged. Research links resolve existing evidence IDs such as `ct-e1` and `vsa-e1`; this module does not duplicate evidence verification.
- Implementation followed shared contracts/fixtures → timeline/explorers → relationship/source inspectors → opportunity review → advisor → validation. All source and production operations stay inside the frontend simulation boundary.

## UI structure and responsibilities

Ten components live in `src/lib/components/media-intelligence/scenes-topics/`:

| Component                      | Responsibility                                                                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `ScenesTopicsWorkspace.svelte` | Shared store, source edition selector, derived metrics, density, advisor visibility, keyboard shortcuts, responsive layout              |
| `SceneTopicTimeline.svelte`    | Scene/topic/both modes, intervals, thumbnails, occurrences, transitions, waveform fixture, source position, zoom and Fit                |
| `SceneExplorer.svelte`         | Scene selection, title/summary search, topic filter, chronology/title sorting, bookmarks and revision/review labels                     |
| `TopicExplorer.svelte`         | Canonical names and aliases, category filter, occurrence/coverage sorting, distinct scene/occurrence/time metrics                       |
| `SceneTopicMatrix.svelte`      | Clickable scene-topic intersections, separate strength/review signals, selected row/column, internal scrolling and arrow-key navigation |
| `SceneInspector.svelte`        | Overview, topics/occurrences, concepts, source context, related scenes, opportunities, history and relationship review                  |
| `ReferenceList.svelte`         | Reusable source locators, availability and read-only source inspection                                                                  |
| `OpportunityPanel.svelte`      | Seven deterministic proposal types, source lineage, editable draft, review transitions and handoff preparation                          |
| `ScenesAdvisor.svelte`         | Four simulated roles, recommendations, source context, insights, review queue, activity and actual registry descriptors                 |
| `ScenesDialogs.svelte`         | Native modal boundary preview, source inspection, opportunity editing and handoff approval                                              |

The timeline is the primary exploration surface. Wide windows place both explorers beside the matrix/inspector and advisor. Smaller desktop windows move the relationship panels beneath the explorers and the advisor beneath the main workspace. Narrow layouts switch between the explorers; timeline and matrix overflow stay inside their panels. Text uses automatic direction for bilingual source content. Reduced-motion preferences are respected.

## Models, calculations and source integrity

`src/lib/scenes-topics/models.ts` distinguishes media assets, immutable shot intervals, editorial scenes, topics, timed topic occurrences, scene-topic links, concepts, evidence locators, recommendations, opportunities, revisions and handoff previews. An editorial scene revision is separate from the underlying source media revision.

`domain.ts` validates stable IDs, ownership, foreign keys and finite, positive intervals within the media duration. Intervals are half-open: touching endpoints do not overlap. Topic occurrence count, distinct containing scene count, and union time coverage are independent calculations. Transcript coverage measures the union of source speech spans within scene intervals; it is not accuracy. Matrix overlap is a union of current intersections. H/M/L is explicitly fixture semantic strength, not a numeric probability or evidence verification.

One `SceneSelection` in `scenes.state.svelte.ts` supplies scene, topic, concept, occurrence, opportunity and source time. Derived selectors drive all panels. Filtering does not erase source selection. Cross-boundary occurrences highlight both containing scenes. The store caches the current matrix and topic metrics; selection alone does not rebuild the fixture dataset. Matrix cells use a keyed lookup.

Boundary changes first create a local draft with its base revision. The dialog validates and previews changed overlaps and affected opportunities. Saving captures before/after intervals, notes, reason, affected IDs and a new editorial revision. It never edits media, shots, original transcript intervals or existing source records. Retained semantic links keep their identity and source references; changed links are flagged for review. Newly overlapping topics receive proposed links. Opportunities and recommendations tied to older scene revisions become stale. Explicit relationship approval captures current occurrence IDs and retains old references alongside newly relevant ones. Undo restores a deep snapshot of the entire local bundle, up to 25 changes.

Opportunities progress Draft → In Review → Approved/Rejected; returning to Draft refreshes the captured scene revisions and current overlapping topics for another review while retaining earlier source references. Only a current approved opportunity can create a handoff preview. Handoffs capture media/source revision, opportunity revision, scene revisions, source ranges, topics and references. A stale preview cannot be approved. `applied` always remains `false`; no destination is written to.

## Deterministic data and registry mapping

`fixtures.ts` supplies five datasets: CT teaching (8 scenes, 14 topics, 34 occurrences), bilingual VSA workshop (8 scenes), 50-scene and 100-scene VSA stress fixtures, and an empty workspace. All displayed totals derive from records, including 28 distinct concepts and three initial opportunities in the CT example. Screenshot numbers were not copied as unsupported metrics.

Fixtures include a repeated mention, an occurrence crossing scenes 4/5, a rejected relationship, an unlinked scene, unavailable Research/Key Moments targets, a previously revised scene, draft/in-review/approved opportunities, long labels, missing thumbnails and a scene with no transcript coverage. Waveform bars are deterministic display data, not analyzed audio.

`src/lib/transcript/scene-reference-fixtures.ts` owns the separate long-form transcript/media/visual/OCR snapshots. `catalog.ts` resolves locators against those records and existing Research fixtures. Missing targets remain unavailable. No canonical Key Moments repository exists in this checkout, so its example link explicitly reports that limitation.

The 13 requested capabilities resolve to actual registry IDs. Four brief aliases map to suffixed IDs: `visual-evidence-planner-skill`, `story-to-visual-timeline-skill`, `story-visual-density-planner-skill`, and `story-red-team-skill`. The remaining IDs are `concept-to-scene-skill`, `story-to-comparison-skill`, `educational-breakdown-skill`, `content-gap-finder-skill`, `story-scene-transition-skill`, `story-to-b-roll-finder-skill`, `shareable-moment-designer-skill`, `research-to-script-skill`, and `scene-prompt-packager-skill`. Registry status is historical metadata; runtime availability remains unverified. No executable skill is imported or invoked.

## File inventory

- Created the ten components listed above and `src/routes/media-intelligence/story/scenes-topics/+page.svelte`.
- Created `src/lib/scenes-topics/{models.ts,domain.ts,catalog.ts,fixtures.ts,scenes.state.svelte.ts,scenes.css}`.
- Created the read-only `src/lib/transcript/scene-reference-fixtures.ts` source editions.
- Updated `src/lib/components/shell/{Topbar,Sidebar}.svelte` for route context and scene search.
- Created `verification/scenes-state.test.ts` and `verification/scenes-browser-smoke.mjs`; added the explicit route to `verification/routes-smoke.mjs`.
- Extended `package.json` check scopes and added `test:scenes:browser`; no dependencies were added.
- Added this report and README/verification documentation links. Browser results and screenshots are generated under `verification/scenes-browser-results.json` and `verification/screenshots/scenes-v3.1/`.

## Validation

- `npm run check`: 0 errors and 0 warnings.
- `npm run lint`: passed with zero warnings.
- `npm test`: all 114 tests passed, including 24 Scenes domain tests and the previous 90 regressions.
- `npm run build`: static production build passed. The first sandboxed attempt could not create Vite's generated output directory (`EPERM`); rerunning with normal workspace filesystem access succeeded.
- Production browser suite: all 52 assertions passed with no uncaught runtime errors and no off-origin application requests. Captures cover 1920×1080, 1440×1000, 960×640 and 390×844 layouts, plus the 100-scene fixture. Both narrow viewports passed page-overflow assertions.
- `npm run format:check`: passed across the integrated frontend and verification scope.
- HTTP route regression: all 25 route shells passed against a fresh production preview on port 5177, including Ideas, Research, Series, Transcript, Scenes & Topics, Studio and Settings. The older preview process held stale build metadata; the fresh preview resolved that process-level issue without changing routes.

The browser runner uses an isolated headless Chrome profile and a temporary local Vite server, leaving the user's browser untouched. Assertions exercise actual rendered components, native dialogs, shared selection, source lineage, local review, undo, reload reset and viewport overflow. Domain tests cover half-open interval mathematics, coverage unions, validation, retained links, stale approvals, handoff integrity and bounded undo.

## Explicit limitations

No scene detection, ASR, OCR, vision, LLM inference, executable agent, network research, database, filesystem persistence, server API or production integration runs here. The app loads bundled frontend resources only. Existing shell preference storage remains unchanged. Reloading discards Scenes & Topics changes. Switching fixtures preserves their edits during the current page session but clears the undo stack.

There is no playable recording attached: source inspection uses illustrative thumbnails and canonical fixture excerpts, with no fake playback. The clinical example is fictional demonstration content, not validated evidence. References are read-only fixture snapshots, not live cross-module synchronization. A local approval records editorial intent and does not authenticate evidence or publish content. Lists render all 100 test scenes with bounded scrolling; larger media sets would need virtualization before a real integration.

Previously present Whisper/service artifacts are unrelated to this work and remain untouched and unconnected. No Python, Rust, Tauri, backend, database or AI execution files were added or modified for this task.
