# Teaching Flow Intelligence V4

Implemented at **Pre-Production → Story Intelligence → Teaching Flow**, with canonical route `/pre-production/story/teaching-flow`.

## A. Audit results

The existing Teaching Flow destination was a shared placeholder. The existing sidebar, breadcrumbs, shell, theme tokens, six Story Intelligence destinations, compatible legacy URLs, Narrative Structure, Key Moments, Scenes & Topics, Research and Transcript implementations were preserved. The dynamic Story page now excludes Teaching Flow from its prerender entries because a specific implemented page owns that URL.

The audit used existing source and domain contracts rather than creating an independent transcript, evidence matrix, scene explorer, or narrative store. Script, Storyboard and Story Diagnostics do not expose production record stores for this feature; their destinations remain explicit handoff previews. The five architecture filenames named in the brief were absent; the repository's implementation reports and source files supplied the architecture context.

The supplied Skills Map was already imported into the shared research registry. Its actual snapshot date is **2026-09-07**: 306 skills, 12 lifecycle stages, 1,932 script references. The Teaching Flow adapters reference those catalog records without executing scripts.

## B. UI architecture

Eleven new scoped Svelte components work with the existing shared icon and App Shell:

| Component          | Responsibility                                                                                  |
| ------------------ | ----------------------------------------------------------------------------------------------- |
| Panel              | Shared section header, actions and responsive disclosure                                        |
| Objectives         | Outcome mapping, selection, status filters, ordering and review entry                           |
| Journey            | Configurable teaching functions, planned timing, shared selection and keyboard reorder controls |
| Inspector          | Selected unit, objective and concept links, source inspection and review                        |
| Knowledge          | Directed prerequisites, density chart and accessible data, knowledge debt                       |
| Planning           | Misconception annotations, activities, audience lens, channel audit and handoffs                |
| Choices            | Labeled checkbox groups for typed relationships                                                 |
| Editor             | Typed local forms for units, objectives, checks, dependencies, deferrals, lens and annotations  |
| ReviewControls     | Guarded human review and source revalidation                                                    |
| ReviewDesk         | Proposal decisions, local application, handoff snapshots and decision history                   |
| CompareLab         | Independent A/B sequences and producer preference                                               |
| Existing Icon      | Existing Lucide mapping, reused without a separate icon library                                 |
| Existing App Shell | Existing navigation, breadcrumbs and project context                                            |

The first eleven rows are new components; the final two are existing shared components.

The primary desktop grid contains objectives, journey and inspector. At widths at or below 1100px, the inspector opens in a native dialog and secondary sections collapse. At 960×640 the page remains within the viewport horizontally. Native controls, visible focus states, explicit labels, direction-aware author text, keyboard reorder buttons, Escape dismissal and focus return support keyboard use. Charts have textual rule bases and accessible tables.

## C. TypeScript contracts

`models.ts` defines Teaching-owned `Draft`, `Unit`, `Objective`, `Concept`, `Dependency`, `Deferral`, `Check`, `Misconception`, `Lens`, `Finding`, `Proposal`, `Decision`, `Handoff`, and `Variant` records.

Source snapshots extend the existing Key Moments `SourceRecord` and use the existing Scenes `Interval` contract. Time formatting reuses the shared source clock. The fixture adapter references canonical VSA transcript, scene, visual, beat and claim IDs from the existing read-only project catalog, including its approved moment references. Documentary references use the existing documentary fixture. No owner record is mutated.

A unit's planned time is derived from its duration and position. Referenced original media intervals and source revisions are separate fields. Initial durations are 00:36, 02:20, 01:18, 01:00, 01:20 and 02:02, totaling **08:36**.

Handoffs include workspace/asset identity, proposal and approval-decision identity, flow/entity revisions, original source revision captures, immutable unit snapshots with planned intervals, dependencies, request, rationale, and known concerns. Every payload is labeled **Preview Only — Not Sent**.

## D. State management

One route-scoped Svelte 5 rune workspace owns the current project. Derived selectors calculate timings, mapping ratios, prerequisites, debt, density and findings. VSA and documentary drafts are retained independently in memory during project switching.

Draft edits use clone-before-mutation commands. Undo/redo retains up to 20 planning snapshots and advances revision monotonically. It preserves decisions, source catalogs, proposals and historical handoff snapshots. Selection is repaired if undo removes the selected record.

Review follows Draft → Needs Review → Approved or Rejected. Approved and Rejected records must explicitly reopen. Approval requires a rationale, valid references, current source/sequence captures and no relevant blocking findings. Revalidation records its own decision and reopens approved records. Applying an approved proposal changes only the Teaching draft; an applied proposal cannot be applied twice, including after revalidation.

Freshness is independent of human status. Source changes, sequence changes, withdrawn approvals and replacement approval decisions mark affected handoffs historical. Prior decision captures remain available in the history view.

## E. Interactive workflows

- Add, edit, select, remove draft and reorder objectives; associate units, concepts and checks.
- Add, edit and reorder units; configure all 13 instructional functions, duration, notes, concept relationships, source references and channel annotations.
- Select an objective or concept to highlight its related units; inspect previous/next units and original source passages.
- Inspect/edit directed prerequisite edges, detect cycles, and propose missing-definition repairs.
- Compare planned first mention with explanation time, document a deliberate deferral, and derive resolved/unresolved debt.
- Inspect misconception wording and source context, author clarification, reject or review annotations, accept a local draft, and prepare an evidence-review request.
- Author six activity types with prompts, expected reasoning and feedback. Compare a local challenge variation and prepare its editorial proposal.
- Change or customize Beginner/Intermediate/Expert assumptions and recalculate prerequisites.
- Inspect verbal/visual plans, timing offsets, redundant text and unexplained visuals; prepare Storyboard proposals.
- Run deterministic review, filter findings, inspect their context, create proposals, dismiss with a rationale, and record resolution only after a rule no longer reports the finding.
- Compare definition-first, example-first, segmented explanation, visual-first and added-checkpoint sequences. Review A/B timing, mapping, prerequisite gaps, density, visual requirements, dependencies and concerns; record a human preference.
- Submit, approve, reject, reopen, revalidate and locally apply proposals. Prepare Script, Storyboard, Studio or Story Diagnostics handoff previews.
- Simulate source revision and availability changes to inspect freshness propagation.
- Use Explanation Clarity Mode without required formal outcomes.

## F. Simulated intelligence

All findings are deterministic frontend rules over producer-authored data. No language model, speech analysis, visual inference, audience measurement, scientific assessment, or skill execution runs.

| Rules               | Basis                                                                           |
| ------------------- | ------------------------------------------------------------------------------- |
| TF01–TF02           | Required objectives and valid unit mappings                                     |
| TF03–TF04           | Missing, invalid and circular concept prerequisites                             |
| TF05–TF06           | Required examples and placed checks with expected reasoning                     |
| TF07                | First mention versus explanation and explicit deferral rationale                |
| TF08                | Unreviewed producer-authored misconception annotations                          |
| TF09 / TF09-channel | Missing visual plans, offset, redundant text and unexplained visual annotations |
| TF10                | Invalid planned duration                                                        |
| TF11                | Missing/unavailable or changed source captures                                  |
| TF12                | Approval provenance and sequence freshness                                      |
| TF13                | Incomplete handoff proposals                                                    |
| TF15                | Annotated information density                                                   |

Density uses annotated terms/minute, unmet prerequisites, simultaneous visual elements, and continuous explanation duration. Every contribution is displayed; missing term or duration data produces Unknown. Bar widths follow planned duration. Low/Moderate/Elevated describe this rubric only.

Coverage labels show explicit numerators and denominators: mapped objectives, satisfied unit–concept prerequisites, required visual plans with available references and aligned timing, and required objectives with authored checks. They are planning indicators, not claims of learning success.

All ten skill aliases resolve to the existing registry. Descriptors expose catalog status, local rule mapping, mock suggestion and unavailable execution. Script references are plain metadata. No market statistics or active-agent claims were added.

## G. Test results

Validation used the local fixture app and isolated Chrome, with no user browser profile or external providers.

| Command                                                  | Result                                                         |
| -------------------------------------------------------- | -------------------------------------------------------------- |
| `npm test`                                               | 188 passing unit regressions, including 23 Teaching Flow tests |
| `npm run check`                                          | 0 errors, 0 warnings                                           |
| `npm run lint`                                           | Passed with zero allowed warnings                              |
| `npm run build`                                          | Passed; static site generated in `build/`                      |
| `VAS_BROWSER_MODE=preview npm run test:teaching:browser` | 39 production browser checks passed                            |
| `VAS_BROWSER_MODE=preview npm run test:story:browser`    | 53 production navigation checks passed                         |

In PowerShell, set `$env:VAS_BROWSER_MODE='preview'` before the browser command. The browser suite covers objective mapping, stage editing and ordering, undo/redo and selection repair, search/filtering, bilingual text, human approval and local repair, source and handoff freshness, A/B comparison, documentary mode, responsive drawers, focus return, keyboard reordering, misconception review, activity authoring, prerequisite cycle repair and catalog inspection. It recorded zero uncaught browser errors and no off-origin/API requests.

Unit regressions cover exact denominators, source-versus-planned timing, cycles, audience assumptions, deferrals, unknown density, stable finding IDs, scoped source references, invalid review transitions, immutable decisions/handoffs, repeated application prevention, withdrawn approval freshness, repeated segmentation, and in-memory undo.

Evidence: `verification/teaching-flow-browser-results.json`, `verification/story-navigation-browser-results.json`, and screenshots under `verification/screenshots/teaching-flow-v4/` (`vsa-1440.png`, `vsa-960.png`, `handoff-preview.png`, `planning-panels-1440.png`).

The complete `npm run format:check` also passed after normalizing the generated navigation results file.

## H. Changed files

New domain/state files:

- `src/lib/teaching-flow/models.ts`
- `src/lib/teaching-flow/domain.ts`
- `src/lib/teaching-flow/fixtures.ts`
- `src/lib/teaching-flow/editors.ts`
- `src/lib/teaching-flow/workspace.svelte.ts`
- `src/lib/teaching-flow/workspace.css`

New components under `src/lib/components/pre-production/teaching-flow/`:

`Panel.svelte`, `Objectives.svelte`, `Journey.svelte`, `Inspector.svelte`, `Knowledge.svelte`, `Planning.svelte`, `Choices.svelte`, `Editor.svelte`, `ReviewControls.svelte`, `ReviewDesk.svelte`, `CompareLab.svelte`.

New route and verification:

- `src/routes/pre-production/story/teaching-flow/+page.svelte`
- `verification/teaching-flow-state.test.ts`
- `verification/teaching-flow-browser-smoke.mjs`
- `verification/teaching-flow-browser-results.json`
- `verification/screenshots/teaching-flow-v4/`

Updated:

- `src/routes/pre-production/story/[view]/+page.ts`: canonical prerender ownership.
- `src/lib/components/pre-production/narrative/BeatInspector.svelte`: existing Teaching Flow link no longer describes a placeholder.
- `verification/story-navigation-browser-smoke.mjs`: verifies implemented workspace at canonical/legacy destinations.
- `package.json`: adds the unit/browser suite and includes the feature in lint/format checks.
- `README.md`, `verification/README.md`, this implementation report.
- Generated static build and verification result artifacts.

No source feature files were removed. No backend, database, runtime service, global store or execution adapter was added.

## I. Known limitations

All edits and review records are held in memory and reset on full reload or navigation that destroys this route. There is no filesystem/database persistence or multi-user identity; the reviewer is labeled Local producer.

Source records are immutable fixture snapshots within this module, not live subscriptions to sibling workspace state. Simulated source changes affect only the local catalog copy. Production media is not loaded, played, analyzed or rendered.

Script, Storyboard, Studio and Story Diagnostics receive no writes. Handoffs are inspectable typed previews; named destination modules do not consume them automatically. Research requests remain local proposals for later routing.

The planning rubric and mock suggestions do not measure comprehension or validate factual claims. Activity drafts are not validated assessments. Real AI agents, executable skills, ASR/OCR, Whisper, remote APIs, provider integrations, background tasks and publishing remain outside this frontend task.
