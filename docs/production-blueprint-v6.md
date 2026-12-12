# Production Plan / Blueprint V6

Open **Pre-Production → Production Plan → Blueprint**. In the documentary, select `REQ-002` to inspect the comparison between correlation and causation. In **Compile contract**, choose `WP-007` for an eligible voiceover specification or `WP-011` to inspect the outstanding archive decisions. To build a contract from scratch, choose **Empty blueprint** in the project selector.

## A. Repository audit

The four Production Plan destinations already existed in `src/lib/data/navigation.ts`. Blueprint previously resolved through the generic section route. There was no editable Blueprint registry, compiler or production contract to migrate. Runway, Resources and Readiness still have their existing routes. The five general architecture and ledger documents named in the brief were absent from this checkout.

The route uses the existing app layout, Sidebar and header, the Storyboard workspace styling, the shared WorkspacePanel component and the Script module’s stable ID, clone and freeze utilities. The Shot List fixture and handoff exporter establish the upstream identity and revision conventions. The screenshot labels the storyboard position as S04-P1. Its upstream record here is `PN-007`. The matrix, graph and manifest all refer to that record. The existing research registry supplies the descriptor IDs listed in Skills Map.

## B. Architecture decisions

- A plan owns requirements, work packages, output specifications, acceptance criteria and editorial decisions in one workspace, project, series and episode scope. An upstream observation records the source module, entity and revision. Each requirement pins the revision it used. A manual origin carries an author and rationale.
- Four typed relationships represent assignment, satisfaction, ownership and package dependency. The graph, matrix, inspector and compiler read the same edges. Multiple packages may share an obligation. Each output has one accountable owner. Edge creation checks endpoint types, scope, duplication and cycles.
- A local repository applies each transaction to a copy and commits the complete result. A successful edit creates a revision. Bulk changes form one undo step. Editing an approved specification reopens it for review. Named and approval snapshots preserve their contents. Restoring a snapshot creates a draft and keeps the latest source observations.
- Pure selectors derive coverage, conflicts, possible omissions and source impact. Requirement lifecycle, editorial review, structural completeness and output verification have independent states. Recording a passing or failing output check requires an evidence reference and a verification note.
- A Svelte workspace instance holds navigation, filters, selection, dialog state and session history apart from canonical records. Compilation freezes a versioned manifest. Switching between the three fixture sessions retains their independent edits and compiled manifests until the page is unloaded.

## C. Implemented features

| Workflow            | What an editor can do                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Registry and matrix | Create, rename, inspect, duplicate, archive, restore and delete eligible drafts. Search by title, ID or linked record, filter overlapping groups, choose columns, sort and apply an atomic assignment, review request or archive to a marked set.                                                                                                                                                                                                          |
| Traceability        | Follow sources, requirements, packages and deliverables through the graph or inspector. Select a node using a pointer or keyboard. Pan, zoom, fit or focus the graph. Inspect the affected relationships before a lifecycle or scope decision.                                                                                                                                                                                                             |
| Specifications      | Define package scope, output type, format, inputs, technical constraints and required or optional acceptance criteria. Edit justified relationships. Inspect the evidence, verification method and outcome of each criterion.                                                                                                                                                                                                                              |
| Gaps and advice     | Inspect missing owners, outputs, inputs, criteria, sources, scope errors and cycles. Review typed duration, resolution and representation conflicts. Five deterministic omission rules cover scientific provenance, archive rights, synthetic disclosure, voiceover and accessibility. Ten registered descriptors offer explicitly simulated suggestions. The editor can accept a draft, defer, reject or record an intentional omission with a rationale. |
| Revisions           | Compare saved records and relationships, undo or redo edits, register external references, import a Shot List handoff and inspect the impact of a supplied source revision. A reviewer can reassess one requirement while others retain their original pins.                                                                                                                                                                                               |
| Contracts           | Preview a package, inspect individual blockers, compile an eligible revision and reopen its saved manifest. Runway presents scope and dependencies, Resources presents capabilities and inputs, Readiness presents criteria and approval references, and Studio presents output specifications and editorial origins. Export the preview as JSON, Markdown or CSV.                                                                                         |

The opening fixture has 12 requirements, five packages and nine deliverables. One justified omission leaves 11 eligible requirements. Five are structurally covered. Five of the nine deliverable specifications are complete, and six have a required acceptance criterion. The sidebar, matrix and proof panel derive these values from the same records. The empty and circular-dependency fixtures exercise creation and repair separately.

## D. Files changed

| Area                                  | Files                                                                                                                                                                                                                         |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New route                             | `src/routes/pre-production/production-plan/blueprint/+page.svelte`                                                                                                                                                            |
| New Blueprint domain and state        | `src/lib/blueprint/` contains `models.ts`, `fixtures.ts`, `repository.ts`, `analysis.ts`, `compiler.ts`, `handoff.ts`, `skills.ts`, `workspace.svelte.ts` and `workspace.css`.                                                |
| New interface                         | `src/lib/components/pre-production/blueprint/` contains `Workspace.svelte`, `Matrix.svelte`, `Canvas.svelte`, `Inspector.svelte`, `Editor.svelte`, `Diagnostics.svelte`, `Contract.svelte` and `Dialog.svelte`.               |
| New verification                      | `verification/blueprint-state.test.ts`, `verification/blueprint-browser-smoke.mjs`, the recorded [browser results](../verification/blueprint-browser-results.json) and [captures](../verification/screenshots/blueprint-v6/). |
| Updated integration and documentation | `package.json`, `verification/routes-smoke.mjs`, `README.md` and `verification/README.md`. This report is new.                                                                                                                |

The implementation replaced the generic shell at the Blueprint URL through SvelteKit route precedence. It removed no existing source files.

## E. Verification results

| Command                                                                        | Result                                                                                                                                   |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `node --test verification/blueprint-state.test.ts`                             | 16 Blueprint domain tests passed.                                                                                                        |
| `npm test`                                                                     | 319 integrated tests passed, including the Blueprint tests.                                                                              |
| `npm run check`                                                                | Svelte and TypeScript reported zero errors and zero warnings.                                                                            |
| `npm run lint`                                                                 | Passed with a zero-warning limit.                                                                                                        |
| `npm run format:check`                                                         | All configured files passed Prettier checks.                                                                                             |
| `npm run build`                                                                | Vite and the static adapter generated the production site in `build/`.                                                                   |
| `npm run test:routes`                                                          | All 44 HTTP route shells passed against the runner’s temporary Vite development server, including the four Production Plan destinations. |
| `$env:VAS_BROWSER_MODE='preview'` followed by `npm run test:blueprint:browser` | 33 assertions passed in an isolated browser against the static build.                                                                    |

The browser imported a JSON handoff generated by the existing Shot List exporter, inspected the archive blockers, compiled the voiceover specification, compared downloaded payloads to the three export-format previews, and built and approved a new package from an empty registry. The tests also exercised source reassessment, bulk undo/redo, keyboard graph selection and compact drawer focus. The recorded session had zero uncaught errors, API calls and off-origin requests. [Browser assertions](../verification/blueprint-browser-results.json)

The desktop capture shows the selected requirement and its trace. At 960 × 640, the matrix remains usable, the secondary panels collapse and the inspector opens in a modal drawer. Visual review used the production captures. [Desktop](../verification/screenshots/blueprint-v6/blueprint-1440.png) · [Compact matrix](../verification/screenshots/blueprint-v6/matrix-960.png) · [Compact inspector](../verification/screenshots/blueprint-v6/inspector-960.png) · [Compiled contract](../verification/screenshots/blueprint-v6/compiled-voiceover.png)

## F. Known limitations

Edits, undo history and compiled snapshots live in browser memory. Download a manifest to retain a copy after reloading. The Shot List importer supports the mapped documentary project. Other upstream observations require a supplied identity and revision. Reference freshness reflects the local catalogue. A person supplies evidence for any actual output verification.

The advisor uses local rules and curated examples. Textual contradictions outside the supported policies and typed constraints require editorial review. Fixture records are illustrative. The downstream views produce downloadable previews. Scheduling, resource allocation, final readiness authorization, media execution and Studio timeline changes belong to their respective workspaces.

## G. Next engineering gate

Have a producer and a downstream owner inspect one compiled package and one blocked package. Check whether each can locate the exact source revision, understand who owns each output and identify the evidence needed for acceptance. Record any missing manifest fields, then use the agreed manifests as compatibility fixtures for downstream importers.
