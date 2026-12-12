# Shot List Intelligence V5

Open **Pre-Production → Shot List**. The documentary fixture opens on **SH-043**, an 18-second motion graphic covering the distinction between correlation and causation. Its inspector links two Storyboard panels, two Script blocks and claim CL-014. The shot is essential and protected. Its initial specification awaits review.

## A. Repository audit

The existing navigation already included `/pre-production/shot-list`. The shared catch-all supplied the page shell. Storyboard V5 already owned sequence and panel identity, source anchors, screen timing and a Shot List JSON export. Script supplied immutable-copy and ID utilities. The established Svelte 5 shell, shared panel component, Storyboard frame renderer, Lucide icons, local thumbnails and historical skill registry were reusable. The five architecture and planning documents named in the brief were absent from the workspace root. The route, upstream models, generated registry, verification fixtures and adjacent implementation reports supplied the implementation contracts.

## B. Architecture

`Plan.shots` holds editorial order. Each shot has a stable ID, editable scene-local number and captured source revisions. `Plan.order` holds the independent production sequence. A tagged TypeScript union defines the technical fields for live action, B-roll, archive, motion graphics, AI generation, screen capture and diagrams. Estimated screen time is stored in milliseconds and production effort in minutes. Unestimated effort remains unknown.

A repository applies validated commands to a working copy. Failed commands leave history and records intact. A successful edit reuses unchanged shot objects. Undo and redo operate on plan revisions. The Svelte workspace derives assessments, coverage, scene totals, groups and visible rows. Search, sorting, open dialogs and selection stay outside domain history. Named snapshots and approval snapshots retain immutable copies of the plan and the source catalogue at capture time.

Every finding identifies the shot, rule, condition, severity, relevant input and next action. Editorial review and execution are recorded separately. The readiness gate checks technical inputs, source links, production requirements, critical fallback and approval. An unresolved prerequisite also prevents dependent shots from becoming ready. A shot can have an approved specification and blocked archive rights at the same time. Coverage counts each required item once when an eligible, method-compatible shot in its scene is ready. Optional items and omissions with a rationale are excluded from the denominator.

## C. Implemented features

- Create, edit, duplicate, remove and reorder shots. Search technical notes and blockers, filter by method or state, sort, customize columns and apply a confirmed bulk edit. Description and duration support in-cell editing. Priority, method and review actions open contextual controls.
- Inspect and edit typed technical fields, screen duration, effort, setup, requirements, source links, prerequisites and critical fallback. Protected removal, cancellation and priority reduction require impact review and a reason.
- Inspect coverage by scene and readiness by method. Compare setup compatibility and preview a dependency-respecting execution order. Saved alternative routes preserve their assumptions, trade-offs, requirements and technical specification. The prior route is recoverable after adoption.
- Inspect upstream revision changes, identify affected shots and reassess one captured link at a time. Review decisions and execution receipts retain their rationale and revision. A local approval captures a frozen snapshot. Restoring a snapshot creates a draft and preserves the outgoing plan.
- Import a same-project Storyboard handoff, inspect fixture planning suggestions, review an individual registered planning descriptor and explicitly adopt a draft or note. Export selected shots to seven destination previews as JSON, CSV or Markdown. Each preview carries the selected records' order, source versions, method-specific payload, requirements, findings, timing and decision history.

## D. Files changed

| Location                                       | Files and purpose                                                                                                                                                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/routes/pre-production/shot-list/`         | New `+page.svelte` installs the workspace in the existing shell.                                                                                                                                     |
| `src/lib/shot-list/`                           | New `models.ts`, `commands.ts`, `validation.ts`, `production.ts`, `adapters.ts`, `fixtures.ts`, `workspace.svelte.ts` and `workspace.css`.                                                           |
| `src/lib/components/pre-production/shot-list/` | New `Workspace.svelte`, `Navigator.svelte`, `ExecutionTable.svelte`, `Inspector.svelte`, `EditForm.svelte`, `Dialog.svelte`, `Review.svelte`, `Planning.svelte`, `Lens.svelte` and `Handoff.svelte`. |
| `verification/`                                | New domain suite, browser suite, browser results and three screenshots under `screenshots/shot-list-v5/`. Updated `routes-smoke.mjs` and `README.md`.                                                |
| Project root and docs                          | Updated `package.json` and `README.md`. Added this report.                                                                                                                                           |

No existing source files were removed.

## E. Validation

| Command                                                          | What it checks                                                                    |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `npm run check`                                                  | Svelte and strict TypeScript diagnostics.                                         |
| `npm test`                                                       | Shared regressions plus the Shot List domain suite.                               |
| `npm run lint` and `npm run format:check`                        | Repository lint and formatting, including the new module.                         |
| `npm run build`                                                  | Compile the static production application.                                        |
| `npm run test:routes`                                            | HTTP responses for 41 route entries, including Shot List.                         |
| `npm run test:shot-list:browser` with `VAS_BROWSER_MODE=preview` | Drive the compiled route through public controls in an isolated headless browser. |

All six command groups passed. Svelte reported **0 errors and 0 warnings**. The Node suite passed **303 tests**, including **19 Shot List tests**. All **41 route checks** and **41 production-browser checks** passed. The browser recorded zero uncaught errors and zero off-origin or API requests.

An intermediate lint run caught a Svelte input reference that needed reactive binding. An intermediate browser run caught a missing native Enter character in the keyboard test driver. Both checks passed after correction. A separate domain timing run produced 1,000 assessments, seven compatible groups and a 1,000-shot proposed order in 39 ms on this machine. That run used synthetic shots without prerequisites and excluded DOM rendering.

## F. Functional verification

The six-scene fixture reconciles to **58 shots, 40 ready, 6 blocked and 20 of 25 required coverage items met** on first load. Demonstration has twelve shots totaling **150 seconds**. The displayed values come from the records. The state tests exercise all seven specification types, dependency cycles, incompatible methods, atomic failure on protected bulk edits, a pending archive license and substitution of a blocked or cancelled shot in a coverage contract.

The final end-to-end check serializes panel PN-008 through Storyboard's own exporter and imports the JSON through Shot List's file control. It completes the diagram specification, assigns evidence close-up coverage, supplies the production inputs and records human approval. The exported Production Plan preview contains the original manifest ID, panel revision, coverage assignment, route and approval receipt.

The browser suite edits SH-043, changes and restores its route, independently reorders execution, approves a specification and simulates a revised Storyboard intent. Reassessing SH-043 leaves the other affected shots pending. The suite also covers omission rationale, bulk tags, frozen revisions, local proposals, an empty plan, handoff contents and native download payloads. It runs at 1440×900 and 960×640, including keyboard access to the compact inspector and focus return after Escape. [Browser results](../verification/shot-list-browser-results.json) · [Desktop](../verification/screenshots/shot-list-v5/documentary-1440.png) · [Compact table](../verification/screenshots/shot-list-v5/table-960.png) · [Compact inspector](../verification/screenshots/shot-list-v5/inspector-960.png).

## G. Limitations

Working revisions, production decisions and snapshots live in the mounted page session. Reloading or leaving the workspace can discard them. Downloads retain copies of the chosen handoff. The importer accepts Storyboard's Shot List JSON for the mapped documentary project and sequences. It preserves captured Script and panel versions. Secondary references whose upstream version is absent use the local catalogue when available and remain unresolved when missing.

Asset, rights, equipment and feasibility values in the samples are illustrative production assessments. The twelve planning assistants expose deterministic examples from registered descriptors. Production receipts and destination previews remain local. Verification covers the demonstration inventory, the empty state and deliberately invalid fixtures. Browser rendering performance above the demonstration inventory and screen-reader behavior remain unmeasured.

## H. Next implementation gate

Have a producer walk one approved Storyboard handoff through specification, rights review, coverage and a destination preview. Compare the exported payload with the receiving team's required fields before adding persistence or service integrations.
