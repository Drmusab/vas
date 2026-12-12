# Story Diagnostics V6

Open **Pre-Production → Story Intelligence → Story Diagnostics** at `/pre-production/story/story-diagnostics`. To try the documentary example, select **Unsupported causal bridge**, read its three transcript passages, then choose **Simulate repair**. The receipt shows the bridge annotation clearing and two new repetition matches in the hypothetical draft. The original passage remains available for comparison.

## A. Repository audit

The existing sidebar and breadcrumbs already identified the canonical destination. A dedicated Svelte page now owns it, and the generic Story route excludes it from its prerender entries. The legacy Media Intelligence URL still redirects with its query and fragment. V6 supplies the implementation scope. V5 informed the evidence, causality and repair concepts.

The page reuses the VAS shell, design tokens, icons, representative still, media contract, source intervals, source-record format, Skills Map catalog and browser harness. The VSA example links to existing workspace fixture records, including the approved key moment. The documentary uses a separate fictional 08:36 source. The live production record stores needed for external verification and handoff are unavailable in this checkout.

## B. Frontend architecture

The route mounts a Svelte 5 workspace. A single selected finding drives the queue, evidence, inspector, hypotheses, dependency display and repair alternatives. Each fixture project retains its own review state and undo history for the life of the page. Typed domain operations validate changes on a copy before the workspace commits them. The rule engine evaluates source or sandbox snapshots independently of the UI.

Teaching Flow and Story Diagnostics share a panel component. Each workspace retains its own styling. At desktop widths the queue, evidence and inspector appear together. At 960×640 the inspector opens in a drawer and lower analysis sections can collapse. Keyboard controls include queue navigation, native form controls and modal focus return.

## C. Implemented modules

| Area                                          | What the editor can do                                                                                                                                                                                                   |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Diagnosis Queue                               | Search by finding or linked unit, filter by category, severity, disposition, basis and source freshness, and sort by priority, support, dependency count or review time.                                                 |
| Evidence Theater and Inspector                | Read the before, flagged and after passages, inspect source versions, move the mock seek position and assign a reviewer. Confirm, dismiss, defer, reopen or record an intentional exception with rationale.              |
| Root Cause Chain and Story Impact             | Compare competing explanations, inspect supporting and contrary references, record a planning decision and distinguish explicit fixture dependencies from possible effects on downstream assets.                         |
| Repair Lab                                    | Create, edit and compare alternatives, inspect proposed wording, choose a destination, run local checks, approve or reject a draft, and prepare a handoff preview. Editing a proposal invalidates its previous approval. |
| Regression Sentinel and Verification Receipts | Inspect rule results before and after a hypothetical change, review newly triggered rules, record a receipt decision and request renewed review.                                                                         |
| Diagnostic Debt and X-ray                     | Attach an exception or revisit condition to a canonical finding. A source revision change flags open debt. Navigate from a unit or issue overlay to the associated finding.                                              |
| Skills, Council and reports                   | Inspect 11 existing skill descriptors, preview contextual recommendations from five simulated advisors, validate candidate JSON, inspect duplicates or conflicts, and download the session as a QA report.               |

## D. Data contracts

`Finding` stores project, workspace, canonical ID, source versions, disposition, evidence strength, basis and target units. Freshness is derived separately. Hypotheses carry independent review states. Dependencies record the target, relationship and basis. An intent record scopes an exception to one issue and revision. Debt records carry an owner, priority, reason and revisit condition.

`Repair` captures a proposed operation, destination, scope, risks, rationale and approval for a specific proposal version. A `Receipt` links the baseline, sandbox revision, rule results, limitations and regressions. A `Handoff` captures the requested change, source versions, approval event and matching receipt IDs. Undo retains historical events, receipts and handoffs.

Candidate import accepts version 1 JSON for the current workspace, project and revision. Validation checks field types, anchors, unit ownership, catalog identities and supported inputs. Duplicate detection considers category, issue, overlapping anchors, interpretation and remedy. Competing remedies remain available for review. Accepted candidates begin with suspected disposition and unknown evidence strength.

## E. Simulation boundaries

The rule catalog covers broken references, missing payoff or context, exact normalized repetition, explicit entity attributes, source revision changes, incomplete proposals, invalid transitions and unverified resolution. The bridge check reads an authored annotation. Factual support requires independent evidence review. Scores for narrative improvement or AI confidence are intentionally absent.

Skill descriptors reference the supplied registry snapshot from 2026-09-07. Its 306 skills, 12 stages, 1,932 script references and 274 audit findings describe the inventory. Council candidates are authored examples. The evidence display uses an illustrative still and timestamp controls. Simulations change an isolated draft. Handoffs have the explicit state **Handoff Preview — Not Sent**.

## F. Testing

Verified on November 20, 2026.

| Command                            | Result                                                                                                                                                     |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                         | All 216 tests passed, including 28 Story Diagnostics tests.                                                                                                |
| `npm run check`                    | 0 errors and 0 warnings.                                                                                                                                   |
| `npm run lint`                     | Passed.                                                                                                                                                    |
| `npm run build`                    | The static adapter emitted the canonical Story Diagnostics page.                                                                                           |
| `npm run test:diagnostics:browser` | [41 of 41 passed](../verification/story-diagnostics-browser-results.json) against the production build, including 1440×1000 and 960×640 layouts.           |
| `npm run test:teaching:browser`    | [39 of 39 passed](../verification/teaching-flow-browser-results.json) against the production build with the shared panel.                                  |
| `npm run test:story:browser`       | [53 of 53 passed](../verification/story-navigation-browser-results.json) against the production build, including legacy redirects and canonical refreshes. |

All three browser runs recorded zero uncaught runtime errors. The Diagnostics browser suite also checked for off-origin and API calls. See the [desktop workspace](../verification/screenshots/story-diagnostics-v6/valley-1440.png), [compact workspace](../verification/screenshots/story-diagnostics-v6/compact-960.png) and [sandbox receipt](../verification/screenshots/story-diagnostics-v6/sandbox-receipt.png).

The diagnostic domain suite exercises source integrity, review and approval transitions, simulation outcomes, regression creation, undo, current-version handoffs, candidate validation and deduplication. Browser scenarios exercise these operations through the canonical route, including keyboard review, mixed-language text, compact layout and legacy links. The machine-readable browser results distinguish development and production runs.

## G. Changed files

- Added `src/routes/pre-production/story/story-diagnostics/+page.svelte`. Updated the existing `[view]/+page.ts` prerender exclusions and the Narrative beat inspector link.
- Added `src/lib/story-diagnostics/{models.ts,fixtures.ts,rules.ts,domain.ts,adapters.ts,workspace.svelte.ts,workspace.css}`.
- Added `Workspace.svelte`, `Queue.svelte`, `Evidence.svelte`, `Inspector.svelte`, `Analysis.svelte`, `Records.svelte` and `Dialog.svelte` under `src/lib/components/pre-production/story-diagnostics/`.
- Extracted `src/lib/components/shared/WorkspacePanel.svelte` and updated the Teaching Flow panel wrapper.
- Added the diagnostic state and browser suites, browser results and screenshots under `verification/`. Updated the shared navigation assertion, package scripts and verification documentation. There were no route removals or new dependencies.

## H. Known limitations

The review session lives in browser memory. Reloading starts a new session. A QA export preserves a copy for inspection. Candidate import accepts the candidate-report schema rather than restoring an entire session. The feature has no backend, persistence service, speech or video analysis, active skill runtime, or cross-module production writes. Closing a real production finding requires an actual revision and independent verification outside this frontend.
