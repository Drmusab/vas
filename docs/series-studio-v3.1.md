# Series Studio V3.1 — Gate A implementation

## Repository audit and scope

This is an incremental Svelte 5 / SvelteKit 2 frontend in the existing VAS workspace. The global layout, Sidebar hierarchy, Topbar, Icon component, dark slate / muted teal theme, existing image assets and static adapter are retained. The four Series destinations previously resolved to sibling page shells; they now have a layout-owned Series store and functional components. Ideas Lab and Research Lab retain their independent canonical stores and browser keys. No Git repository, AGENTS.md, Rust/Tauri source or executable skill runtime was present in this checkout.

The supplied screenshots guide the editorial structure, relationship views and supporting inspectors. Styling follows the existing restrained VAS interface rather than reproducing their neon effects, static quality scores or unverified statistics. The Series brief is authoritative; the Skills Map is imported historical capability metadata, never an instruction to run its scripts.

## Unified UI specification

| Primary Sidebar route                        | Responsibilities and local interactions                                                                                                                                                                                                                                                                   |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/pre-production/series-studio/builder`      | Editable identity, blueprint, audience, promise and season objective; create draft series/seasons/episodes; sequence cards with stable-ID ordering; derived readiness; thread links; impact and revision previews.                                                                                        |
| `/pre-production/series-studio/bible`        | Structured canon explorer, search/filter/sort, ten entry types, separate editorial approval and normative rule strength, draft creation, edit proposals, linked episodes/research, before/after history and restore-as-new proposals. Editorial standards and visual conventions are contextual sections. |
| `/pre-production/series-studio/episodes`     | Episode Plan, Planning Board, Episode List, Dependencies, Evidence Coverage and Release Plan; full plan proposals; reference selection; finding links; workflow gates; explicit unlock; stable ordering; release-date proposals and Script handoff preview.                                               |
| `/pre-production/series-studio/arc-timeline` | Scrollable matrix with episodes as columns and threads as rows; configurable thread categories; eight beat semantics; thread/beat inspectors and editing; actual beat-to-beat setup/payoff links; typed relationships; continuity and impact views.                                                       |

The Sidebar remains the primary navigation. Series and season selectors, density, export and supporting Council controls are shared in the feature layout. Selection and editorial changes synchronize across routes and reloads. The Council is a supporting panel at large widths and a closable drawer below 1600px. Matrix/table overflow stays inside its region. Inputs have labels, icon controls have accessible names, modals use native dialogs, focus returns from the Council, and reduced-motion preferences are respected. At 960 × 640, normal vertical scrolling exposes the full workspace; dense matrices retain internal horizontal scrolling.

Shared implementation: `src/lib/series/{models,fixtures,validators,domain,services,routes}.ts`, `series.state.svelte.ts`, `series.css`; feature components in `src/lib/components/pre-production/series/`; route layout and dispatcher in `src/routes/pre-production/series-studio/`. The global shell changes add Series context and the New Episode destination without replacing navigation.

## Canonical model and ownership

`SeriesState` normalizes Series, Season, AudienceProfile, SeriesPromise, SeriesBlueprint, SeriesBible, CanonEntry, EditorialRule, VisualStyleRule, EpisodePlan, EpisodeBeat, EpisodeDependency, NarrativeThread, ArcBeat, SetupPayoffLink, ResearchReference, ChangeProposal, ChangeImpact, SeriesRevision, agent records, events and handoff previews.

Stable IDs are independent of episode order. One authoritative `SeriesPromise.text` supplies the core promise across views. Canon approval is `draft | proposed | approved | deprecated`; normative strength is independently `required | recommended | allowed | avoid | forbidden`. An approved prohibition is therefore representable without conflating approval and strength.

Research Lab exclusively owns sources, immutable snapshots, claims, evidence, findings, their validation and provenance. Series references retain canonical IDs and captured claim/finding revisions; they contain no copied claim text, evidence engine, citations or source records. The adapter returns read-only inspection data transiently. Missing, stale, contradictory or unreviewed support blocks readiness and remains inspectable.

The browser envelope uses `vas-series-studio-v3.1`, separate from Ideas and Research. Structural validation checks enums, normalized identities, foreign keys, revision records and hard dependency cycles before hydration. Invalid data is preserved and automatic saving is disabled for that session. Browser storage is a Gate A convenience, not native persistence, multiuser concurrency or a migration service.

## Change control and continuity

Canonical edits produce a target-specific proposal with its base revision, exact field changes, rationale, actor and impact. Approval and application are separate actions. Application revalidates fields, relationships, target version and current impact; stale proposals cannot overwrite a newer record. Rejected and applied proposals remain in history. Each application appends immutable before/after records with a monotonic revision. Restore prepares a new proposal from historical content and never rewrites history.

Locked episodes reject direct plan edits and narrative beat edits. Explicit unlock requires a reason and creates a new editorial-review revision. Shared canon changes preserve locked text and workflow status while recording a review flag and new audit revision. Dependency withdrawal retains its stable record and audit references. Reordering changes presentation order only; relationships remain intact and chronology warnings are recomputed.

Only approved prerequisite links participate in hard cycle detection. Soft references, follow-ups, shared concepts and editorial recommendations may form cycles. Setup/payoff links reference actual beats in the same thread. Missing/open payoffs and invalid beat types are explained. A payoff before its setup requires a separately approved nonlinear exception with a rationale.

Continuity checks cover prerequisite cycles/order, missing or unapproved canon, explicit forbidden framing, overlapping terminology, audience level mismatch, stale/missing/unreviewed evidence, canon research basis, unresolved setup/payoff links and outstanding change impacts. Findings include severity, reason, entity IDs and a suggested action. They are deterministic editorial checks; they do not claim semantic understanding, factual verification or narrative quality assessment.

Impact previews follow explicit directed relationships from directly affected episodes to downstream episodes, then collect linked threads, canon and Research references. Applying a change records review flags; no downstream Script or production artifact is rewritten.

## Readiness rules

Planning completeness is the fraction of ten populated fields: title, central question, viewer promise, objective, takeaway, narrative function, audience level, format, opening and resolution. This is a completeness indicator, not a quality score.

Script eligibility requires all ten fields plus:

- At least one explicitly required claim with a required reference to located, reviewed supporting evidence and the captured source/claim/finding versions.
- Explicit episode evidence review and editorial approval.
- Approved usable canon with current reviewed research references.
- Earlier prerequisite episodes that are themselves ready and currently eligible.
- No unresolved blocking continuity finding or editorial impact flag.

Workflow advances one step at a time: idea → drafting → evidence-review → editorial-review → ready-for-script → locked. Source counts, registry quality scores and fixture percentages never grant readiness. A handoff can be previewed with open issues, but approval requires eligibility and current episode/canon/beat versions. Every handoff remains `applied: false`.

## Fixtures and Council

The primary fixture is VSA — Intelligent Delegation Systems. Season 1 has Foundations of VSA, Productivity Evidence, Delegation Failures, Workflow Design, Automation Costs and Human–AI Operating Model. Eight threads cover core definition, productivity evidence, failure/risk, workflow, cost/ROI, human–AI collaboration, audience promise and research validation. Season 2 supplies a separate three-episode context. Apollo — Decisions Under Uncertainty supplies a historical documentary domain with two seasons.

Fixtures include an unresolved payoff, stale Research snapshot, proposed canon revision, episode in editorial review, inactive invalid prerequisite candidate, pending agent recommendation, approved historical revision and rejected proposal. All factual material is illustrative and inherited from the existing Research fixtures; no new factual claims are asserted as verified research.

The Council shares seven agent-role records, skill assignments, recommendations, local runs, review queue, approvals and activity. Its evaluations derive recommendations from deterministic continuity findings. No model, provider or script executes. Recommendations require review, and any content edit still needs a separate approved proposal.

Twelve requested capability tokens resolve through the existing 306-record historical Skills Map catalog, including series-builder, story-series-builder-skill, series-universe-skill, canon-keeper-skill, series-arc-orchestrator-skill, long-form-episode-architect-skill, story-beats, story-matchmaker-skill, story-red-team, narrative-batching-skill, research-to-script-skill and story-to-script-skill. Resolution uses exact IDs or unique imported display aliases. Missing tokens stay unavailable. Manifest audit/runtime/dependency metadata is displayed independently of registry scoring. Source map SHA-256: `EFCDE1634B7E644F0F522C54619617B0E4BF896D02DEC3569DA1182B46373B62`.

## Integration contracts and deferred gates

| Contract                                        | Gate A behavior                                                                                                                             | Later integration                                                                 |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `SeriesResearchAdapter`                         | Loads canonical Research fixtures or validated existing browser Research data; returns snapshots for read-only inspection; explicit refresh | Native read-only query/subscription adapter with revision events                  |
| `SeriesSkillCatalog`                            | Resolves imported registry metadata; no execution                                                                                           | Existing governed VAS skill runtime, typed capability and permission validation   |
| `SeriesRepository` / `SeriesPersistenceAdapter` | Interfaces defined; browser persistence handled by the feature store                                                                        | Gate B native repository, migrations, transactional revisions and conflict checks |
| `SeriesNativeAdapter`                           | Explicitly unavailable                                                                                                                      | Existing Tauri IPC commands, not a new backend service                            |
| `SeriesUndoAdapter`                             | Shared undo unavailable; reviewed restore-as-new is implemented                                                                             | Integrate the application undo service when present                               |
| `SeriesProductionHandoff`                       | JSON preview with objective, promise, outline, approved canon versions, canonical Research IDs, required claims/beats and open issues       | Gate E explicit downstream artifact creation with approval and provenance         |

Gate B persistent native domain, Gate C live Research/Skills orchestration, Gate D advanced narrative intelligence and Gate E production writes remain deferred. There is no autonomous rewriting, semantic claim validation, live provider, source search, skill execution, conflict-free multiuser editor, native Tauri package or production artifact creation. Timeline virtualization for very large seasons is deferred; the prototype uses internally scrollable keyed cells with the supplied bounded fixture sizes.

## Verification

Validation is performed against local fixtures and a temporary loopback Vite server. `verification/series-state.test.ts` checks state invariants, approval/application, revision restore, stale proposals, hard versus soft cycles, lock protection, order preservation, nonlinear payoff review, Research staleness, readiness, handoffs and hydration rejection. Existing Ideas and Research tests remain part of `npm test`.

`npm run test:series:browser` uses an installed Chrome/Edge in headless mode with a fresh test profile under `.tmp/`; it does not use the user's browser profile or contact external sites. The browser-control and desktop-control tool runtimes failed to initialize with “failed to write kernel assets”; this independent local runner supplied the browser validation instead. DOM-driven UI checks and screenshots are recorded in `verification/series-browser-results.json` and `verification/screenshots/series-v3.1/`. HTTP route checks cover 24 destinations, including all existing Ideas and Research routes and the four Series routes.

Final validation pass (client date: 16 November 2026):

| Check                                         | Result                                                                      |
| --------------------------------------------- | --------------------------------------------------------------------------- |
| `npm test`                                    | 73 passed: 20 Ideas, 20 Research, 6 Skills registry and 27 Series tests     |
| `npm run check`                               | Zero Svelte/TypeScript errors or warnings                                   |
| `npm run lint`                                | Passed with zero warnings                                                   |
| `npm run format:check`                        | Passed                                                                      |
| `npm run test:routes`                         | 24 HTTP route checks passed                                                 |
| `npm run build`                               | Static production build passed; output in `build/`                          |
| Browser suite with `VAS_BROWSER_MODE=preview` | 37 checks passed against the production build; zero uncaught runtime errors |

Browser coverage includes four routes, before/after proposal review, separate approval/application, reload persistence, editorial and visual rule editors, draft canon, new threads and beats, the Continuity panel, read-only Research inspection, locked edit protection, handoff approval, six Episode contextual views, episode creation, multi-season and cross-domain selection, Council recommendations/focus return, and document overflow at 960 × 640. Desktop and narrow screenshots were visually inspected. These tests use local illustrative data and do not certify real evidence accuracy or native/backend behavior.

The browser pass found and fixed duplicate episode keys when setup and payoff used the same episode. A separate regression covers shared stale references across episodes. Initial browser-runner navigation races were resolved by waiting for the expected route and hydrated workspace. The sandbox initially denied loopback requests and a generated build directory; scoped elevated local checks then passed. An overlapping lint run exhausted process memory; a subsequent isolated run passed.
