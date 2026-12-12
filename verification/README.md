# VAS verification

## Workspace / AI System V20

`npm test` includes AI System V20 9-destination navigation, immutable released Agent DNA & local draft branching, deterministic non-LLM validator (`AGT-027`), Dynamic Council preference ladder & delegation boundary checks (`Fixtures A, B, C`), dated `2026-09-07` 306-skill audit snapshot honesty, prototype/missing-dependency/quarantine blocks (`Fixtures D, E, T`), zero script-to-tool inflation, Collision Detector & Blast Radius, 8-step Eligibility-First Model Routing (`Fixtures F, G` + approved fallback), default-deny non-cumulative Permission Evaluator, deterministic `fp-v20-*` snapshot fingerprints, single-use ExecutionGrant replay & parameter-tamper rejection (`Fixtures J, K, L`), idempotent Domain Command Gateway, Context Firewall (`Fixtures H, I, V` + `VAS Global` zero-leak isolation & task-sized context budget), integer-microdollar Intelligence Budget Governor (`Fixtures M, N` + unconfirmed-cancel hold), deterministic Run State Machine (`Fixtures O, P, Q, R`), merged-interval parallel Trace Waterfall (`12,400 ms` wall-clock vs `15,900 ms` summed work), `$0.00` Safe Fixture Replay, and Evolution Lab mandatory permission-regression release blocker (`AGT-014 v1.3` `98/100` task vs `22/24` permission → `RELEASE BLOCKED`, `Fixture S`) + compatibility-checked Rollback (`Fixture U`) in [ai-system-v20.test.ts](ai-system-v20.test.ts) (450 total). After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:ai-system:browser` for isolated headless Chrome checks on loopback ports 5226 and 9273 across `1920×1080`, `1440×900`, `1280×800`, and `960×640` viewports. `npm run test:routes` checks all 82 canonical and legacy HTTP route shells (including `/ai-system` and its 9 views). [AI System V20 report](../docs/ai-system-v20.md) · [Browser results](ai-system-v20-browser-results.json) · [Captures](screenshots/ai-system-v20/).

Verification on 2026-12-06: 450 unit tests, 82 HTTP route shells, 15 AI System V20 production browser checks (0 off-origin requests, 0 uncaught runtime errors, zero horizontal overflow across all 4 viewports) and Workspace Navigation V7 browser regression suite (`nav-v7` 20) all passed (`check`, `lint`, `format:check` and static `build` passed).

## Workspace / Analyze → Learning V19

`npm test` includes Learning V19 9-gate Knowledge Promotion & AI anti-contamination guards (`LC-043` missing evidence, `LC-044` unsupported causal leap, `LC-046` AI non-proof & repeated rejected belief, blocked human override), Shared-Origin Evidence Independence (`Fixture K` on `LR-014` collapsing 3 `EXP-VSA-01` refs to `1` origin), invalidated source propagation (`Fixture E` `LR-052` quarantined), non-averaging incompatible effect units, immutable `LearningRevision` draft creation & exact receipt-revision binding, Contradiction resolution rules (`Fixture C` coexistence vs `Fixture D` material conflict blocking `coexist`), 9-step ordered Applicability (`unknown-context` preservation & explicit exclusions), Workspace Isolation (`Fixture G` restricted `LR-068` & `KREL-SECRET-068` never leaked + sanitized consumer denial), Version-Pinned Sharing Grants & Revocation (`Fixture H` `GRANT-LR014-V2` non-inheritance to `v3` & immediate revocation), Playbook Dependency Safety (`PB-003 v2` vs `Fixture F` `PB-007` retracted/quarantined block & clean upgrade draft), Advisory Context Packets (`KCP-024`, provisional exclusion, empty-workspace honesty) & Time Machine (`Fixture L` `KCP-019` stale `v2` vs `v5`), Application Funnel & High-Usage Guard (`Fixture J` `LR-071` `0%` outcome coverage, zero-denominator guard, causal attribution rejection), and 6 verified Skills Map + 8 script contract suites in [learning-v19.test.ts](learning-v19.test.ts) (441 total). After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:learning:browser` for isolated headless Chrome checks on loopback ports 5225 and 9272 across `1920×1080`, `1440×900`, `1280×800`, and `960×640` viewports. [Learning V19 report](../docs/learning-v19.md) · [Browser results](learning-v19-browser-results.json) · [Captures](screenshots/learning-v19/).

Verification on 2026-12-03: 441 unit tests, 73 HTTP route shells, 17 Learning V19 production browser checks (0 off-origin requests, 0 uncaught runtime errors, zero horizontal overflow across all 4 viewports) and parent Analyze/Experiments regression suites (`analyze` 22, `experiments` 17) all passed (`check`, `lint`, `format:check` and static `build` passed).

## Workspace / Analyze → Experiments V18

`npm test` includes Experiments V18 statistical anchors (`EXP-024` mandatory `108/2,000` vs `122/2,000` → `+0.70 pp`, `+12.96%` lift, `[-0.74, +2.14] pp` 95% CI, `inconclusive`; `EXP-018` `740/12,500` vs `855/12,500` → true Cohen's $h = 0.0377$, `[+0.31, +1.53] pp` 95% CI, $Z = 2.9760$, $p = 0.0029$, `supported`; Fixed-Horizon Sample Size Planner `33,472 / arm`, `66,944` total with zero post-hoc observed power; zero-denominator & multi-variant multiplicity rejection), Chi-square SRM (`EXP-031`, $\chi^2 = 144.4$, blocking interpretation), Level 1 provider-native verdict honesty (`EXP-029` without fabricated counts/$p$-values), 11 Validity Gates & Scientific Accuracy Veto (`EXP-026`), ordinal Confounder Diagnostics, Locked Protocol Immutability & Amendment Trail (`EXP-041`), Forest-Plot Replication Comparability without automatic pooling (`HYP-FAMILY-008`), Collision Detection (`COL-018`), Opportunities V16 intake (`VAL-024 → EXP-042`), Append-Only `ExperimentDecisionReceipt` immutability & Stale Decision Drift, 9-destination Handoff Router, and 6 verified Skills Map + 25/25 `creator-experimentation-learning-loop-skill` script contract suites in [experiments-v18.test.ts](experiments-v18.test.ts) (438 total). After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:experiments:browser` for isolated headless Chrome checks on loopback ports 5224 and 9271 across `1920×1080`, `1440×900`, `1280×800`, and `960×640` viewports. [Experiments V18 report](../docs/experiments-v18.md) · [Browser results](experiments-v18-browser-results.json) · [Captures](screenshots/experiments-v18/).

Verification on 2026-12-03: 438 unit tests, 73 HTTP route shells, 17 Experiments V18 production browser checks (0 off-origin requests, 0 uncaught runtime errors, zero horizontal overflow across all 4 viewports) and parent Analyze/Opportunities/Audience/Retention/Navigation regression suites (`analyze` 22, `opportunities` 17, `audience` 20, `retention` 21, `nav-v7` 20) all passed (`check`, `lint`, `format:check` and static `build` passed).

## Workspace / Analyze → Opportunities V16

`npm test` includes Opportunities V16 deterministic economics (`OPP-031` mandatory `-$1,355` negative-net-value fixture, `+105.33%` break-even lift, zero-cost/zero-effort/zero-RPM/`<-100%` guards, and currency/horizon incompatibility rejection), Action-Scoped 7-Gate eligibility overriding raw priority scores (`OPP-019` `blocked` by Library rights; `OPP-033` `incomplete` without zero imputation; zero-weight policy rejection), Linear Pareto Frontier (`$0` & negative preservation + unplottable separation), Runway Capacity & Shared-Asset Benefit Overlap + Duplicate Candidate guards, Content Recovery Matrix separating Exposure from CTR (`OPP-024` `hidden-gem` vs missing-baseline `not-classifiable`), Validation Readiness (`4/6` checks + `VAL-024`), qualitative Value of Information (`$2,400` vs `$180` = `7.5%`) & Illustrative EVSI, Substitution No-Action baseline, Failure Memory (`FM-OPP-006`) & Kill Criteria, Branching Lifecycle, Append-Only Decision Receipts, 9-destination Handoff Bridge, and 8 verified Skills Map + 10 script contract suites in [opportunities-v16.test.ts](opportunities-v16.test.ts) (435 total). After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:opportunities:browser` for isolated headless Chrome checks on loopback ports 5223 and 9270 across `1920×1080`, `1440×900`, `1280×800`, and `960×640` viewports. [Opportunities V16 report](../docs/opportunities-v16.md) · [Browser results](opportunities-v16-browser-results.json) · [Captures](screenshots/opportunities-v16/).

Verification on 2026-11-30: 435 unit tests, 73 HTTP route shells, 17 Opportunities V16 production browser checks (0 off-origin requests, 0 uncaught runtime errors, zero horizontal overflow across all 4 viewports) and parent Analyze/Audience/Retention/Navigation regression suites (`analyze` 22, `audience` 20, `retention` 21, `nav-v7` 20) all passed (`check`, `lint`, `format:check` and static `build` passed).

## Workspace / Analyze → Audience V17

`npm test` includes Audience V17 partition-integrity (`62k + 24k + 14k = 100k` vs overlapping/suppressed cohorts), `pp` share shift vs `%` count growth & `yt-reg-v1 → yt-reg-v2` definition-change guards, cross-platform unique-viewer sum rejection, `420`-comment sample-denominator honesty (`20.5%` / `15.0%`), multi-label human-review override, duplicate feedback collapse, multilingual/dialectal (`en` / `ar-MSA` / `ar-IQ` / `ar-en-mixed`) & sarcasm review, Needs DNA, `7×5` Relative Affinity (`1.50×`, zero-reference guard, engagement-ratio separation), measured Relationship Map loyalty guard, Strategy `v2.3` vs stale `v1.9` alignment, Contradiction co-occurrence (`fb-04-dual`), `99.63%` Silent Audience coverage, 9-destination Evidence-to-Action Bridge, and 7 verified Skills Map + 10 script contract suites in [audience-v17.test.ts](audience-v17.test.ts) (432 total). After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:audience:browser` for isolated headless Chrome checks on loopback ports 5222 and 9269 across `1920×1080`, `1440×900`, `1280×800`, and `960×640` viewports. [Audience V17 report](../docs/audience-v17.md) · [Browser results](audience-v17-browser-results.json) · [Captures](screenshots/audience-v17/).

Verification on 2026-11-30: 432 unit tests, 73 HTTP route shells, 20 Audience V17 production browser checks (0 off-origin requests, 0 uncaught runtime errors, zero horizontal overflow across all 4 viewports) and parent Analyze/Retention/Navigation regression suites (`analyze` 22, `retention` 21, `nav-v7` 20) all passed (`check`, `lint`, `format:check` and static `build` passed).

## Workspace / Analyze → Content & Retention V15

`npm test` includes Content & Retention V15 snapshot/sample validation, published-revision binding (`r3` vs editable `r7`), pointwise-vs-interval-vs-excess delta separation (`RET-018` `−12.8 pp` / `−18.0 pp` / `−11.0 pp`), deterministic 7-kind event detection, non-double-counted `percentage-point seconds` Loss Budget, 9-dimension Friction Fingerprint (`playback` `not-measured` / unscored), Hypothesis Challenge, Prediction-to-Reality Calibration (`−2.4 pp` signed error, post-outcome rejection), Diagnostic Diff, Evidence-to-Action Bridge, and 5 verified Skills Map + 15 script/resource contract suites in [content-retention-v15.test.ts](content-retention-v15.test.ts) (427 total). After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:retention:browser` for isolated headless Chrome checks on loopback ports 5221 and 9268 across `1920×1080`, `1440×900`, `1280×800`, and `960×640` viewports. [Content & Retention V15 report](../docs/content-retention-v15.md) · [Browser results](content-retention-v15-browser-results.json) · [Captures](screenshots/content-retention-v15/).

Verification on 2026-11-29: 427 unit tests, 73 HTTP route shells, 21 Content & Retention V15 production browser checks (0 off-origin requests, 0 uncaught runtime errors, zero horizontal overflow across all 4 viewports) and parent Analyze/Navigation regression suites (`analyze` 22, `nav-v7` 20) all passed (`check`, `lint`, `format:check` and static `build` passed).

## Workspace / Analyze V14

`npm test` includes Analyze V14 metric-semantics, missing-vs-zero, deduplication, currency/version/denominator/snapshot guards, matched-baseline & outlier-ratio, semantic-retention & published-revision alignment, experiment-validity & blocking quality-guardrail, learning-scope & Drift Sentinel, stale-handoff, competitor-privacy, and verified Skills Map suites in [analyze-state.test.ts](analyze-state.test.ts) covering all 25 Critical Acceptance Scenarios (423 total). After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:analyze:browser` for isolated headless Chrome checks on loopback ports 5220 and 9267 across `1920×1080`, `1440×900`, `1280×800`, and `960×640` viewports. `npm run test:routes` checks all 73 canonical and legacy HTTP route shells (including `/analyze` and its 6 views). [Analyze V14 report](../docs/analyze-v14.md) · [Browser results](analyze-browser-results.json) · [Captures](screenshots/analyze-v14/).

Verification on 2026-11-29: 423 unit tests, 73 HTTP route shells, 22 Analyze V14 production browser checks (0 off-origin requests, 0 uncaught runtime errors, zero horizontal overflow across all 4 viewports) and affected navigation/studio regression suites (`nav-v7` 20, `studio` 21) all passed (`check`, `lint`, `format:check` and static `build` passed).

## Workspace / Studio V13

`npm test` includes Studio V13 capability-routing, semantic-proposal, 5-stage authorization, single-writer ownership, revision-guard, unknown-outcome & partial-batch retry blocking, offline-media QC & non-inherited candidate approval, Creative Coach guided learning, interchange compatibility, many-to-many document binding, selective stale propagation, rational temporal validation, declarative manifest import security, Gate 03 12-domain preservation, and 17 Skills Map passport suites in [studio-state.test.ts](studio-state.test.ts) covering Critical Acceptance Scenarios A–O (417 total). After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:studio:browser` for isolated headless Chrome checks on loopback ports 5219 and 9266 across `1920×1080`, `1440×900`, `1280×800`, and `960×640` viewports. `npm run test:routes` checks all 67 canonical and legacy HTTP route shells (including `/studio` and its 4 views). [Studio V13 report](../docs/studio-v13.md) · [Browser results](studio-browser-results.json) · [Captures](screenshots/studio-v13/).

Verification on 2026-11-28: 417 unit tests, 67 HTTP route shells, 21 Studio V13 production browser checks (0 off-origin requests, 0 uncaught runtime errors, zero horizontal overflow across all 4 viewports) and affected navigation/workflow regression suites (`nav-v7` 20, `creative-workflows` 23) all passed (`check`, `lint`, `format:check` and static `build` passed).

## Pre-Production / Creative Workflows V12

`npm test` includes Creative Workflows V12 graph, typed-port, cycle/closure, GraphPatch, Creative Council policy, Budget Governor, 3-gate approval, event-reducer, truthful cancellation, decoupled review, temporal binding, selective stale propagation, Studio Hub CIB handoff, manifest import security, and 25/100/300-node stress suites in [creative-workflows-state.test.ts](creative-workflows-state.test.ts) covering Critical Acceptance Scenarios A–M (403 total). After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:creative-workflows:browser` for isolated headless Chrome checks on loopback ports 5218 and 9265 across `1920×1080`, `1440×900`, `1280×800`, and `960×640` viewports. `npm run test:routes` checks all 63 canonical and legacy HTTP route shells (including `/pre-production/creative-workflows` and its 3 views). [Creative Workflows V12 report](../docs/creative-workflows-v12.md) · [Browser results](creative-workflows-browser-results.json) · [Captures](screenshots/creative-workflows-v12/).

Verification on 2026-11-28: 403 unit tests, 63 HTTP route shells, 16 Creative Workflows V12 production browser checks (0 off-origin requests, 0 uncaught runtime errors, zero horizontal overflow across all 4 viewports) and affected navigation regression suites (`nav-v7` 20, `story` 53) all passed (`check`, `lint`, `format:check` and static `build` passed).

## Media / Templates V7

`npm test` includes 16 Templates V7 contract, compatibility, dependency-cycle, contextual-rights, migration, security-import, portability, handoff, and Skills Map tests in [templates-state.test.ts](templates-state.test.ts) covering Acceptance Scenarios A–J (395 total). After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:templates:browser` for isolated headless Chrome checks on loopback ports 5212 and 9259 across `1920×1080`, `1440×900`, `1280×800`, and `960×640` viewports. `npm run test:routes` checks all 59 canonical and legacy HTTP route shells (including `/templates`). [Templates V7 report](../docs/templates-v7.md) · [Browser results](templates-browser-results.json) · [Captures](screenshots/templates-v7/).

Verification on 2026-11-24: 395 unit tests, 59 HTTP route shells, 23 Templates V7 production browser checks (0 off-origin requests, 0 uncaught runtime errors, zero overflow across all 4 viewports) and affected regression suites (`nav-v7` 20, `library` 21, `media` 28, `story` 53) all passed (`check`, `lint`, `format:check` and static `build` passed).

## Media / Library V7

`npm test` includes 7 Library V7 canonical identity, version/rendition, ingest, storage-resilience, relink, contextual-rights, duplicate-relationship, dependency, portability, and Skills Map test suites in [library-state.test.ts](library-state.test.ts) (379 total). After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:library:browser` for isolated headless Chrome checks on loopback ports 5210 and 9256. `npm run test:routes` checks all 58 canonical and legacy HTTP route shells (including `/library`). [Library V7 report](../docs/library-v7.md) · [Browser results](library-browser-results.json) · [Captures](screenshots/library-v7/).

Verification on 2026-11-24: 379 unit tests, 58 HTTP route shells, 21 Library V7 production browser checks (0 off-origin requests, 0 uncaught runtime errors) and affected regression suites (`nav-v7` 20, `media` 28, `story` 53) all passed (`check`, `lint`, `format:check` and static `build` passed).

## Media Intelligence V7

`npm test` includes 5 Media Intelligence domain, temporal, Filter AST / Smart Collections, index-freshness / rights-identity and handoff / Skills Map test suites in [media-intelligence-state.test.ts](media-intelligence-state.test.ts) (372 total). After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:media:browser` for isolated headless Chrome checks on loopback ports 5209 and 9255. `npm run test:routes` checks all 58 canonical and legacy HTTP route shells (including `/media-intelligence`, `/media-intelligence/semantic-search` and `/media-intelligence/smart-collections`). [Media Intelligence V7 report](../docs/media-intelligence-v7.md) · [Browser results](media-intelligence-browser-results.json) · [Captures](screenshots/media-intelligence-v7/).

Verification on 2026-11-24: 372 unit tests, 58 HTTP route shells, 28 Media Intelligence V7 production browser checks (0 off-origin requests, 0 uncaught runtime errors) and affected regression suites (`nav-v7` 20, `story` 53, `scenes` 52, `production` 24) all passed (`check`, `lint`, `format:check` and static `build` passed).

## Workspace Information Architecture V7

`npm test` includes 7 V7 navigation, breadcrumb, command palette, route compatibility, ownership and workspace-isolation tests in [workspace-navigation-v7.test.ts](workspace-navigation-v7.test.ts) (367 total). After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:nav-v7:browser` for isolated headless Chrome checks on loopback ports 5208 and 9254. `npm run test:routes` checks all 57 canonical and legacy HTTP route shells. [V7 architecture report](../docs/workspace-navigation-v7.md) · [Browser results](workspace-navigation-v7-browser-results.json) · [Captures](screenshots/workspace-navigation-v7/).

Full post-V7 production verification on 2026-11-23: 367 unit tests, 57 HTTP route shells, and 661 production browser checks across all 17 automated suites passed with 0 failures and 0 uncaught runtime errors (`check`, `lint`, `format:check` and static `build` passed).

## Pre-Production integration gate PP-IG-01

`npm test` includes the cross-module contract scenarios. Build the frontend, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell, and run `npm run test:production:browser` for the reviewed handoffs and signed-gate drift workflow. The suite uses local ports 5211 and 9258. [Gate audit](../docs/pre-production-integration-gate.md) · [Browser results](production-integration-browser-results.json).

## Production Plan / Readiness V7

Run `node --test verification/readiness-state.test.ts` for policy, scope, waiver, drift and approval checks. For the browser workflow, build the app, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:readiness:browser`. [Engineering report](../docs/production-readiness-v7.md) · [Browser results](readiness-browser-results.json).

## Production Plan / Runway V6

Run `node --test verification/runway-state.test.ts` for calendar, graph, critical path, scenario, resource and approval checks. To exercise the Gantt and the real Blueprint import flow, build the site, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:runway:browser`. The isolated harness uses loopback ports 5204 and 9250. [Browser results](runway-browser-results.json) · [Captures](screenshots/runway-v6/) · [Engineering report](../docs/production-runway-v6.md).

## Production Plan / Blueprint V6

`node --test verification/blueprint-state.test.ts` exercises requirements, links, coverage, revision impact, assumptions and compilation. The suite also runs in `npm test`. After `npm run build`, set `$env:VAS_BROWSER_MODE='preview'` in PowerShell and run `npm run test:blueprint:browser`. The isolated browser uses loopback ports 5203 and 9249. It starts with the documentary, imports an actual Shot List export, builds a second package from an empty registry and checks the compact inspector with the keyboard. [Browser results](blueprint-browser-results.json) · [Desktop and compact captures](screenshots/blueprint-v6/) · [Implementation report](../docs/production-blueprint-v6.md).

## Shot List Intelligence V5

`npm test` runs the Shot List domain suite. After `npm run build`, set `VAS_BROWSER_MODE=preview` and run `npm run test:shot-list:browser`. The harness uses an isolated Chrome or Edge profile and loopback ports 5202 and 9248. [Browser checks](shot-list-browser-results.json) · [Desktop and compact captures](screenshots/shot-list-v5/) · [Implementation report](../docs/shot-list-intelligence-v5.md).

## Storyboard Intelligence Studio V5

`npm test` includes the storyboard domain checks. Run `npm run build`, set `VAS_BROWSER_MODE=preview`, then run `npm run test:storyboard:browser`. The harness starts a loopback preview on port 5201 and an isolated browser on port 9247. It exercises real frame edits, reorder, sketch, animatic, review, revision and export controls at desktop and compact widths. [Browser results](storyboard-browser-results.json) · [Desktop and compact captures](screenshots/storyboard-v5/) · [Delivery report](../docs/storyboard-intelligence-v5.md).

## Script Intelligence V5

`npm test` includes the Script domain checks. After `npm run build`, set `VAS_BROWSER_MODE=preview` and run `npm run test:script:browser` to exercise native editing, source reattachment, review, revisions, handoffs, downloads and Arabic composition at desktop and compact widths. The harness uses an isolated Chrome or Edge profile and loopback ports 5200 and 9246. [Browser results](script-browser-results.json) and [screenshots](screenshots/script-v5).

## Compare Versions V5

`npm test` exercises fixed-snapshot comparison, review history, conflict resolution and selective adoption. To run component and workflow checks against the production build, run `npm run build`, set `VAS_BROWSER_MODE=preview`, and run `npm run test:compare:browser`. The runner uses an isolated Chrome profile and loopback ports 5199 and 9245. [Browser results](compare-versions-browser-results.json) and [desktop and compact captures](screenshots/compare-versions-v5/) accompany the [implementation report](../docs/compare-versions-v5.md).

## Teaching Flow V4

`npm test` includes 23 Teaching Flow domain regressions. `npm run test:teaching:browser` exercises the shared selection, editors, comparison, source freshness, review and handoff flows in isolated Chrome on ports 5197/9243. Set `VAS_BROWSER_MODE=preview` after `npm run build` to verify the static production output. Results are written to `teaching-flow-browser-results.json` and screenshots to `screenshots/teaching-flow-v4/`. See [the implementation report](../docs/teaching-flow-v4.md) for the final validation results and exact simulation boundaries.

## Narrative Structure V4

Run `npm run test:narrative:browser` for isolated Chrome checks on ports 5195/9241. Set `VAS_BROWSER_MODE=preview` after a production build to test `build/`. The runner uses a temporary profile and writes `narrative-browser-results.json` plus screenshots in `screenshots/narrative-v4/`.

The integrated unit suite now includes 28 Narrative regressions (149 total). Browser coverage includes shared selection, immutable source order, chapter/beat editing and reordering, undo/redo, canonical source resolution, strict cycle rejection, draft relationship removal, promise review, stale/approved/rejected proposals, handoff snapshots, real registry identifiers, bilingual content, 100/300-beat graphs and responsive layouts. See [the Narrative report](../docs/narrative-structure-v4.md) for final results and model boundaries.

Final production verification: 53 Narrative, 53 Story navigation and 52 Scenes browser checks passed; all 39 route shells passed on the fresh port-5179 preview. Typechecking reported zero errors/warnings; ESLint, the complete formatting check and the static production build passed. All browser suites reported zero uncaught runtime errors.

## Story Intelligence navigation V4

Run `npm run test:story:browser` for isolated Chrome checks of the consolidated sidebar, all six canonical destinations, all nine legacy deep links, reload, search, browser history, keyboard controls, stored preferences and narrow layouts. Set `VAS_BROWSER_MODE=preview` to use the production build. The runner uses ports 5194/9240 and writes `story-navigation-browser-results.json` plus screenshots in `screenshots/story-navigation-v4/`.

Seven navigation regressions are included in `npm test`. The existing 52-check Scenes browser suite now targets its canonical Pre-Production URL. `test:routes` includes all canonical and compatible Story paths. See [the migration report](../docs/story-intelligence-navigation-v4.md) for final results and preserved feature boundaries.

Final V4 validation: 121 unit regressions, 53 production navigation browser checks, 52 production Scenes feature checks and 39 production HTTP route shells passed. Typecheck, lint and static build passed. The redirect implementation captures query/anchor state after hydration so static prerendering remains valid.

## Scenes & Topics V3.1 verification

Run `npm run test:scenes:browser` for isolated Chrome/Edge UI checks on loopback ports 5193/9239. To verify the production app, run `npm run build`, set `VAS_BROWSER_MODE=preview`, then run the browser command. Results are in [scenes-browser-results.json](scenes-browser-results.json), with [responsive screenshots](screenshots/scenes-v3.1/). The suite exercises synchronized selection, interval/source integrity, semantic review, opportunities, handoff previews, keyboard navigation, empty states, bilingual content, 50/100-scene fixtures and page overflow.

`npm test` includes 24 Scenes domain tests. The shared route suite includes the explicit Story Intelligence destination. See [the implementation report](../docs/scenes-topics-v3.1.md) for actual final outcomes, model contracts and simulation boundaries.

Final verification on 2026-11-17: 114 integrated regression tests, 52 production browser assertions and 25 production HTTP route shells passed. Typechecking reported zero errors/warnings; lint, formatting and static build passed.

## Research Lab V3.1 — 2026-11-15

Typechecking (zero errors/warnings), lint, formatting and the static production build passed. `npm test` now runs 46 regressions: 20 Ideas tests, 20 Research domain/event tests and 6 registry/import tests. The HTTP smoke suite passed all 24 route shells against the development preview on port 5174.

All 34 recorded manual browser assertions passed at 1440×1000 and 960×640, with no browser console warnings/errors during verified flows. See [research-browser-results.json](research-browser-results.json) and [Research screenshots](screenshots/research-v3.1/). These checks cover query/source continuity, evidence and claim review, Challenge, registry configuration, run gates/replay/resync/cancel, handoff previews, immutable source revisions, scene concepts, Vault organization, project context, persistence, density and keyboard focus. Production output was built but not separately visually verified. The build required filesystem access after sandboxed generated-output creation returned EPERM.

See [the Research implementation report](../docs/research-lab-v3.1.md) for boundaries, files and deferred Gates B–E. Research providers, runtime execution and downstream production application remain mocked or unavailable.

## Story Diagnostics V6 verification

Run `npm test` for domain checks and `npm run test:diagnostics:browser` for the interactive workflows. Set `VAS_BROWSER_MODE=preview` after `npm run build` to exercise the static production build. The isolated browser uses loopback ports 5198 and 9244. See the [browser results](story-diagnostics-browser-results.json), [screenshots](screenshots/story-diagnostics-v6/) and [implementation report](../docs/story-diagnostics-v6.md).

## Historical Ideas Lab V3 verification

Run `npm run check`, `npm run lint`, `npm run format:check`, `npm test` and `npm run build` from the project root. Node 24 is used for native TypeScript tests. Run `npm run test:routes` for self-contained HTTP checks of the navigation shells.

## Series Studio V3.1 verification

The current integrated suite passes 73 tests, including 27 Series state tests. Series browser results are in [series-browser-results.json](series-browser-results.json): 37 checks against the production build, with no uncaught runtime errors. Screenshots are in [screenshots/series-v3.1](screenshots/series-v3.1/). Four views were checked at 1440×1000 and 960×640. The shared HTTP suite covers 24 routes.

Run `npm run test:series:browser` for isolated headless Chrome/Edge UI verification. To test `build/`, build first and set `VAS_BROWSER_MODE=preview` before running it. The runner uses new local profiles under `.tmp/`, loopback ports 5191/9237, and no user browser profile. See [the Series implementation report](../docs/series-studio-v3.1.md) for coverage, model boundaries and deferred integrations.

## Ideas Lab results (earlier verification)

- Svelte/TypeScript: zero errors and warnings.
- ESLint and Prettier checks: passed.
- State and handoff tests: all 20 passed.
- HTTP route shells: all 19 passed; these check status, HTML type and titles.
- Browser checks: all 55 passed at 1440×1000 and 960×640 on 2026-11-02.
- Browser console: no warnings or errors during the verified flows.
- Static production build: passed.

Individual browser results are in [browser-results.json](browser-results.json). Current screenshots are in [screenshots/v3](screenshots/v3/), covering Board, Timeline, Clusters, Mutation Canvas, Vault and narrow layouts. The older JPGs directly under `screenshots/` belong to the previous implementation.

## Browser coverage and fixes

Browser checks cover Sidebar expansion/collapse, active route state, idea creation/search/edit, notes and task persistence, source linking, approval gates, Research/Series previews, cluster rename and merge/split previews, mutation generation/comparison/refinement/combination/save, Vault, explicit proposal review, cancellation, stale-result rejection and disabled unavailable contracts.

Visual checks confirmed document bounds and Timeline internal scrolling at 960×640. Keyboard checks verified drawer focus, Escape closure and return to the opener.

The browser pass found and fixed rejected choices remaining visible in native selects, approved-idea edits being blocked by an unchanged Ready milestone, and toolbar-opened drawers keeping focus outside the drawer. Full-record editor updates now have a state regression test.

The earlier browser connectivity blocker was resolved by running the loopback-only Vite preview outside the network-restricted sandbox. Browser interaction checks were executed through the computer-use tool; they are recorded evidence, not an installed browser test runner.

Merge/split previews were reviewed without applying a destructive merge to the sample dataset. Content, reference records and Skill operations are illustrative or explicitly simulated. Actual AI execution, downstream handoff services and a Tauri desktop build are outside this checkout.

A later attempt to reopen the built production preview encountered an embedded-browser network buffer error. The production build passed, but that final preview session was not visually verified. The 55 browser results apply to the development preview. Temporary verification servers were stopped.
