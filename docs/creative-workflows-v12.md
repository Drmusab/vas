# VAS — Pre-Production / Creative Workflows V12 Implementation Report

**Module:** Workspace → Pre-Production → Creative Workflows (`/pre-production/creative-workflows/*`)  
**Version:** V12 — Governed Semantic Creative Graph Architecture  
**Implementation Scope:** Strictly Frontend-Only (Svelte 5, SvelteKit, TypeScript Strict, Tailwind CSS)

## A. Repository Audit & Preserved Boundaries

- **Navigation & App Shell Preservation:** Preserved the approved Workspace Information Architecture V7 (`Home`, `Series Studio`, `Pre-Production`, `Media`, `Studio`, `Analyze`, `AI System`, `Calendar`, `Channels`, `Strategy`, `Settings`) and added `Creative Workflows` (`id: 'creative-workflows'`) inside `Pre-Production` with its three canonical primary views:
  - `Workflow Library` (`/pre-production/creative-workflows/library`)
  - `Graph Editor` (`/pre-production/creative-workflows/editor`)
  - `Execution History` (`/pre-production/creative-workflows/history`)
  - `/pre-production/creative-workflows` redirects (307) to `/pre-production/creative-workflows/library`.
- **Canonical Module Ownership Preserved:**
  - **AI System (`src/lib/ai-system/registry.generated.ts`):** Retains ownership of the 306-skill catalog, agents, models, and tool permissions.
  - **Library (`src/lib/library/`):** Retains canonical asset, version, storage, and rights ownership. Creative Workflows holds candidate staging references (`ArtifactRef` `candidate`) and prepares Gate 3 `LibraryRegistrationProposal` records without duplicating binary payloads.
  - **Research Lab, Script, Story Intelligence, Storyboard, Shot List, Templates, Readiness, Studio Hub / CIB:** Referenced strictly via version-pinned `RevisionRef` contracts; zero duplicate editors or timelines.

The existing editor validated each edge by traversing the graph again. Its Fit command reset the viewport to a constant position. The simulator could attach an output to the last planned node even when a different node produced it. Execution History also looked up attempts only in the original fixture list. These defects affected both editing speed and the ability to trace a handoff back to its source.

## B. Architectural decisions

The six existing architecture decisions (NT-ADR-001 through NT-ADR-006) cover an isolated future NodeTool kernel, a curated node library, central AI governance, versioned ComfyUI subgraphs, Council proposal review, and a private local workspace. The frontend continues to describe providers through capability contracts.

Graph Doctor builds one index of nodes, definitions and connections per validation pass and checks cycles once. Interactive connection edits still validate the proposed edge. A change to a pinned upstream source creates a new logical revision after review. Panning and zooming update layout independently. Undo and redo move between existing logical revisions.

Council proposals, budgets, source lookups and artifact review use the active workspace and project. Gate 1 commits a reviewed graph patch. Gate 2 authorizes a bounded simulated run. Gate 3 reviews one candidate and proposes registration with Library. Studio handoff checks the candidate's approved asset version, temporal binding and registration receipt.

## C. Implemented features and status

| Status                   | Feature                                                       | What the user can verify                                                                                                                                                 |
| ------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Complete in the frontend | Typed graph validation and editing                            | Inspect incompatible ports and duplicate edge IDs, frame visible nodes with Fit, zoom around the pointer, and use selection and undo without changing a source revision. |
| Complete in the frontend | Source revision review                                        | Revise Shot 02, inspect the affected branch in Graph Doctor and accept the reviewed shot revision. The other shots retain their pins.                                    |
| Complete in the frontend | Output traceability                                           | Follow a staged candidate back to its generating node, attempt, graph revision and source references. A plan containing only context nodes produces no media candidates. |
| Simulated                | Council, execution, candidate registration and Studio handoff | Review the patch, authorize a plan, review the candidate and inspect the handoff. Run events, budget use and receipts are deterministic local records.                   |
| Partial                  | Session history and replay                                    | Inspect and replay recorded events during navigation. Reloading the application restores its fixtures.                                                                   |
| Unavailable              | Real provider execution, binary media and live cancellation   | The frontend exposes capability and cancellation states. It has no connected provider or media worker.                                                                   |
| Deferred                 | Persistent approvals and external production handoff          | These need storage and runtime contracts beyond this frontend pass.                                                                                                      |

## D. Files, routes and dependencies

The enhancement changed the following existing files:

- Under `src/lib/creative-workflows/`: `domain.ts`, `fixtures.ts`, `graph-validation.ts`, `execution.ts`, `temporal-artifacts.ts`, and `workspace.svelte.ts`.
- Under `src/lib/components/pre-production/creative-workflows/`: `GraphCanvas.svelte`, `BottomDock.svelte`, `ContextualInspector.svelte`, `ExecutionPlanModal.svelte`, and `ExecutionHistoryView.svelte`.
- Under `verification/`: `creative-workflows-state.test.ts`, `creative-workflows-browser-smoke.mjs`, the browser results JSON and its responsive screenshots. The new file is `creative-workflows-benchmark.mjs`.
- Under `docs/`: this report and `BUILD_LEDGER.md`.

All three routes reuse the existing shell, navigation, editor and Library views. The change required no package additions or file removals. The existing module inventory follows.

- **Domain Contracts & Pure TypeScript Services (`src/lib/creative-workflows/`):**
  - `domain.ts`: Strict contracts for `NodeDefinition`, `GraphNode`, `WorkflowRevision`, `GraphLayoutRevision`, `SubgraphManifest`, `ComfySubgraphManifest`, `RuntimeCapabilityDescriptor`, `SkillInvocationDescriptor`, `CouncilSession`, `AgentFinding`, `GraphPatchOperation`, `CouncilProposal`, `AgentRunPolicy`, `BudgetLedger`, `ApprovalRecord` (3 gates), `GraphFinding`, `ExecutionPlan`, `WorkflowRun`, `RunEventEnvelope`, `CandidateArtifactRecord`, `TemporalBinding`, `StudioHandoffPreview`, `APPROVED_V12_ADRS` (`NT-ADR-001`..`NT-ADR-006`), and `CANDIDATE_NODETOOL_PACKAGES`.
  - `graph-validation.ts`: `validateNodeDefinition`, `validateNodeParameters`, `validateConnection`, `detectGraphCycles`, `resolveDependencyClosure`, `resolveCompatibleNodes`, `resolveSubgraphManifest`, `detectRecursiveSubgraphs`, `validateGraph` (5 separated readiness levels), and `compareWorkflowRevisions`.
  - `patch-council.ts`: `previewGraphPatch`, `validateGraphPatch`, `applyGraphPatch`, `evaluateAgentPolicy`, `reserveMockBudget`, and `consumeMockBudget`.
  - `execution.ts`: `evaluateApprovalScope`, `invalidateStaleApprovals`, `prepareExecutionPlan`, `validateRunTransition`, `reduceRunEvent`, `correlateNodeAttempt`, `evaluateCancellationState`, and `prepareRetryPlan`.
  - `temporal-artifacts.ts`: `resolveTemporalBinding`, `calculateGraphImpact`, `propagateStaleState`, `validateArtifactLineage`, `buildRegistrationProposal`, `buildStudioHandoffPreview`, `validateWorkflowImportManifest`, and `exportWorkflowManifest`.
  - `skills-adapters.ts`, `fixtures.ts`, `navigation.ts`, `services.ts`, `workspace.svelte.ts`, and `workspace.css`.
- **Svelte 5 Components (`src/lib/components/pre-production/creative-workflows/`):**
  - `CreativeWorkflowsShell.svelte`, `GraphCommandBar.svelte`, `WorkflowLibraryView.svelte`, `GraphEditorView.svelte`, `GraphLeftRail.svelte`, `GraphCanvas.svelte`, `ContextualInspector.svelte`, `BottomDock.svelte`, `ExecutionHistoryView.svelte`, `ExecutionPlanModal.svelte`, `SkillMapInsightsDrawer.svelte`, and `ManifestImportExportModal.svelte`.

## E. Engineering verification

On 29 November 2026, `npm run check` reported zero Svelte and TypeScript errors or warnings. `npm run lint` passed. `npm test` passed all 417 repository tests, including 11 Creative Workflows tests. `npm run build` prerendered the frontend and the Creative Workflows root redirect.

With `VAS_BROWSER_MODE=preview`, `npm run test:creative-workflows:browser` passed all 24 checks against that build. The run covered Gate 1 patch approval and undo, an upstream shot revision, reference acceptance, Gate 2 execution, Gate 3 registration, Studio handoff and the generating attempt in Execution History. Chrome reported zero uncaught errors and zero off-origin requests. `npm run format:check` passed.

The benchmark times full Graph Doctor validation of the same generated fixtures before and after the index change. Each size had 10 warm-up passes and 30 timed passes. Values are medians on Windows, Node v24.13.0, Intel Core i5-12400F. Use `node --experimental-strip-types verification/creative-workflows-benchmark.mjs` to repeat the current measurements.

| Nodes | Edges |    Before |    After |
| ----: | ----: | --------: | -------: |
|    25 |    20 |  0.275 ms | 0.117 ms |
|   100 |    80 |  1.590 ms | 0.215 ms |
|   300 |   240 | 13.239 ms | 0.665 ms |

This benchmark covers validation CPU time. Rendering time, large dense graphs and provider throughput require separate measurements.

## F. Visual verification

The production browser suite exercises Workflow Library and Graph Editor at 1920×1080, Execution History at 1440×900, and the editor at 1280×800 and 960×640. Fit was checked against actual card boundaries. The compact layout wraps the toolbar and moves the two editor rails behind Nodes and Inspector controls. At 960×640 the graph extends beyond the initial viewport and supports panning and Fit. The suite checks document overflow and keyboard isolation in the authorization dialog. [Browser assertions](../verification/creative-workflows-browser-results.json) · [Responsive screenshots](../verification/screenshots/creative-workflows-v12)

## G. Remaining risks

Review state, budgets and event history are in memory. The mock runtime produces metadata and receipts. Real media generation, durable audit, provider job cancellation, Library writes and Studio delivery remain unverified. NodeTool package compatibility, license obligations for the intended distribution, and engine model and hardware requirements also remain unverified.

## H. Next gate

Run a read-only feasibility audit of the proposed NodeTool packages. Record exact versions, dependency and license metadata, supported platforms, and the boundary a future isolated worker would need. Keep any runtime installation or execution for a separate decision.
