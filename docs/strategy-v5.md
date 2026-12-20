# Strategy V5

Strategy helps an editor decide whether to test a change to a channel. Each approved decision keeps the original doctrine, objective, evidence, plan, economic assumptions and review date. A later change can block the next handoff while the old record stays readable.

## Open the workspace

```text
Strategy
├── Doctrine & Positioning        /strategy/doctrine-positioning
└── Growth & Monetization         /strategy/growth-monetization
    ├── Growth Command Center
    ├── Growth Opportunities
    ├── Growth Playbooks
    └── Monetization & Economics
```

The existing `/strategy` entry redirects to Doctrine & Positioning. The four growth modes live inside the second destination. Navigation within the app keeps each workspace and channel separate. A full page reload clears all Strategy changes.

## Walkthrough for an editor

1. In **AI Learning**, select **AI Systems Lab**. Inspect the approved mission, intended audience, six pillars and Audience loyalty objective. Select a point on the positioning map to see the fictional comparison behind it.
2. Open **Growth & Monetization**, keep the 28-day window and select **Load reviewed observation**. Search for `OBJ-1` and open its queue row. The sample has 18 follow-up clicks per 900 eligible end-screen impressions, compared with 30 per 900 in the earlier cohort. Returning viewers remain unknown. Pending comments are context only.
3. Select **Draft hypothesis**. Compare the proposed explanation with topic and release-interval changes. Review the connected lesson series, prerequisites, controls and stop conditions. Select **Review hypothesis** and **Accept for testing**.
4. Inspect the Base scenario. At 85,000 assumed views and USD 6 per thousand, modeled revenue is USD 510. Direct cash expenses of USD 160 leave USD 350. Subtract 12 hours at USD 20 and USD 25 of overhead for USD 85 economic contribution. The Conservative case gives −USD 353. All inputs are fictional.
5. Return to **Growth Playbooks**. Check the alternative, risks, effort, priority and review date. Acknowledge the limits, submit for review and approve. The local decision now holds immutable copies of the inputs used.
6. Prepare a Series Studio brief. Switch the receiving module to Analyze / Experiments and prepare a separate proposal. Review it, mark it ready, simulate the handoff and simulate acceptance. Load the reviewed result. A supported sample allows **Continue**. A negative result requires reassessment. **Await more evidence** holds production handoffs while allowing research and experiment requests.
7. Edit the doctrine and compare the revision before approval. Return to Growth to see the existing decision flagged. Review and approve the linked objective against the new doctrine before drafting a revised decision. The previous decision is superseded only when a replacement is approved.

To explore failure paths, switch packaging to **Exaggerated**, reduce capacity, remove sharing permission or fail the optional skill. Change the window to see unavailable evidence. Reject a hypothesis to preserve it in the log without authorizing a handoff.

## Repository audit and implementation gates

| Gate                 | Findings and implementation                                                                                                                                                                                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| STR-00 · Audit       | The original Strategy entry reached a placeholder. The existing shell already provided navigation, breadcrumbs, command search, shared panels, dialogs and session ownership. Channels had destination and workspace references. Analyze and Research demos used different workspace identifiers. |
| STR-01 · Doctrine    | One versioned document owns identity, audiences, differentiation, pillars and guardrails. Objectives have independent revisions. Draft edits support undo and redo. Approval seals history.                                                                                                       |
| STR-02 · Decisions   | The scoped YouTube sample uses Analyze contracts. A proposal links competing explanations, evidence and limitations to a playbook and explicit human review. Eight receiving modules have local handoff previews.                                                                                 |
| STR-03 · Assessments | Seven dimensions keep evidence availability separate from observed conditions. The queue supports search and seven filters. Metadata checks flag unrelated or repeated tags. Guardrails, capacity, permission and skill checks explain blocks.                                                    |
| STR-04 · Economics   | Three editable scenarios expose cash, creator time, overhead, hourly measures, break-even views, preferences and single-input sensitivity. Missing or incompatible inputs suppress dependent results.                                                                                             |
| STR-05 · Integration | The shell retains its existing routes. Local tests cover isolation, decisions, permissions, economics and responsive interactions. See verification below.                                                                                                                                        |

### Reused contracts and ownership

- The Svelte 5 app uses `ProductionSession.owner` to retain the Strategy store, `WorkspacePanel` for panels, the shared modal action for keyboard focus and `Icon` for Lucide symbols. The native SVG map places depth and applicability on independent axes.
- Channels supplies the destination list, workspace access, competitor observations and redacted feedback. Analyze owns `AnalyticalFinding`, `OpportunityRecord`, `RevisionRef` and `ExperimentResult`. A small read-only fixture adapter provides a scoped example where the existing Analyze sample has no matching channel.
- The existing `CrossModuleHandoffPreview` fixes its source module to Channels. Strategy reuses the compatible fields and adds a decision pin, target, evidence, authority, deliverables, constraints and review state. It never writes receiving-module records.
- Existing canonical serialization and recursive freezing protect snapshots. The AI System registry supplies capability identifiers and lifecycle labels. Simulation evaluates availability, revision, authority and budget separately.

## File tree and responsibilities

```text
src/
├── routes/strategy/
│   ├── +page.ts                         Redirects the original route
│   ├── doctrine-positioning/+page.svelte  Opens the doctrine view
│   └── growth-monetization/+page.svelte   Opens the growth view
└── lib/
    ├── data/navigation.ts               Registers the two sidebar destinations
    ├── analyze/strategy-references.ts    Supplies scoped Analyze examples
    ├── strategy/
    │   ├── domain.ts                    Types, revision helpers, events and draft history
    │   ├── workspace.svelte.ts          Retains isolated channel sessions
    │   ├── fixtures.ts                  Seeds fictional doctrines, objectives and costs
    │   ├── doctrine.ts                  Compares and reviews doctrine and objectives
    │   ├── assessment.ts                Checks references, skills, tags and constraints
    │   ├── decisions.ts                 Validates, approves and reassesses proposals
    │   ├── handoffs.ts                  Stages local requests and consumes reviewed outcomes
    │   ├── economics.ts                 Calculates contribution, break-even and sensitivity
    │   └── styles.css                   Styles the responsive Strategy workbench
    └── components/
        ├── shell/Sidebar.svelte         Shows Strategy context and the active branch
        └── strategy/
            ├── Workspace.svelte         Scope controls, draft actions and ledger
            ├── Doctrine.svelte          Approved doctrine, alignment and context drawer
            ├── Editor.svelte            Draft fields, pillar management and review
            ├── Positioning.svelte       Keyboard-selectable map and peer references
            ├── Skills.svelte            Capability availability and simulation details
            ├── Growth.svelte            Evidence window, simulation controls and modes
            ├── Command.svelte           Attention queue and opportunity inspection
            ├── Playbooks.svelte         Hypothesis, plan and decision review
            ├── Handoffs.svelte          Decision history, proposal review and outcomes
            └── Economics.svelte         Editable scenarios and trade-offs
verification/
├── routes-smoke.mjs                     Includes both new destinations
├── strategy-v5.test.ts                  Verifies domain behavior
├── strategy-v5-browser-smoke.mjs         Exercises the rendered workflow
├── strategy-v5-browser-results.json      Captures production browser checks
└── README.md                            Documents verification commands
package.json                             Registers testing, lint and formatting coverage
README.md                                Links to Strategy
docs/
├── BUILD_LEDGER.md                      Records the implementation
└── strategy-v5.md                        Explains the walkthrough and boundaries
```

## Verification

| Check                                                              | Observed result                                                                                                                   |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                                                    | Svelte and TypeScript reported zero errors and zero warnings.                                                                     |
| `npm run lint`, `npm run format:check`, `git diff --check`         | Passed.                                                                                                                           |
| `npm test`                                                         | 612 tests passed, including 27 Strategy tests.                                                                                    |
| `npm run test:routes`                                              | 91 HTTP route shells passed on the localhost rerun. The initial sandboxed cold start timed out.                                   |
| `npm run build`                                                    | Static site generated. Vite warned about large output chunks.                                                                     |
| `npm run test:strategy-v5:browser` with `VAS_BROWSER_MODE=preview` | All 34 [browser checks](../verification/strategy-v5-browser-results.json) passed in isolated Chrome against the production build. |

The browser walkthrough checked Doctrine and the Growth Command Center at 1920 × 1080, 1440 × 900, 1280 × 800 and 960 × 640. At minimum size it exercised the context drawer, draft history, filters, metadata, playbooks, simulated review, economics, doctrine changes and scope switching. No external or API requests or uncaught browser errors were observed. This was a desktop interaction check, with no formal accessibility certification.

## Simulation limits and future integration

- The demonstration uses the Channels fixture clock, fictional observations, one local editor and one open proposal per channel. The mapping coordinates, channel priorities, costs and skill permissions are illustrative. The two redacted community comments have pending review status. No individual viewing histories or private competitor metrics are inferred.
- The doctrine stress test uses structured checks and simple phrase matching. An editor must assess meaning and accuracy. Only the exact eligible reviewed observation can be inserted as supported wording. Other research references remain pending until Research Lab supplies matching scoped evidence.
- Calculations describe assumptions for one episode. Cash and economic break-even require fixed costs and positive constant RPM. The editor identifies included revenue streams and overlapping expenses. Production approvals use the mock USD cash limit. No exchange rates or future audience counts are inferred.
- No live account, external API, skill execution, advertising, financial transaction, publishing, scheduling or external handoff occurs. Session controls demonstrate local policy decisions. Production adoption would require authenticated identities, scoped owner APIs, durable version storage, server-side authorization, verified skill releases and receiver acknowledgements.
- Calibrated forecasting, cross-platform normalization, autonomous agents, attribution modeling and advanced simulation remain deferred. No production readiness or platform compliance is asserted.
