# Growth Opportunities V5

Open **Strategy → Growth & Monetization → Growth Opportunities** in **AI Learning / AI Systems Lab**. This is a local, session-only planning simulation. Reloading clears edits and decisions. No account connections, bookings, publishing or model calls occur.

## What changed

The allocation canvas connects read-only Analyze references to editable growth theses and human-reviewed requests. Growth Command Center records a decision against an exact plan revision. Growth Playbooks can use the approved packet to start a separate intervention draft. The landscape shows which approved objectives receive attention, and the history records what changed and why.

| Gate  | Implementation                                                                                                                                    |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| GO-01 | Audited the existing routes, shell, Strategy store, Analyze projections, capacity and approval contracts, registry, shared components and checks. |
| GO-02 | Added reference grouping, objectives, audience and pillar links, mechanisms, criteria, assumptions, counterevidence and versioned thesis edits.   |
| GO-03 | Added a scoped capacity envelope, parent and child allocations, explicit transfers, reserve checks, branches, comparison and undo.                |
| GO-04 | Added Explore, Validate, Commit and Defer requests, review in Growth Command Center, immutable decisions and validated local handoffs.            |
| GO-05 | Added the lever matrix, concentration alerts, reassessment, reviewed outcomes and proposed allocation changes after verifying the core workflow.  |

## Walkthrough

1. Inspect the approved doctrine. The Growth Opportunities mode loads the scoped sample. **Load Analyze opportunities** opens the reference picker. Select OPP-021, the recurring educational series. TH-004 already groups it with OPP-028. The editor allows deliberate regrouping, including a transfer confirmation for overlapping references.
2. Edit the strategic mechanism, inspect its supporting observation and read its limitations. Compare Audience Continuity against Evergreen Depth and Publishing Volume. Conditional economics belong to the selected scenario. Incremental revenue per initiative stays unknown.
3. The December draft allocates 20 hours to TH-004. The 12-hour validation pilot leaves 8 hours inside that thesis. Raising the parent to 28 hours exposes an 8-hour reserve shortfall. Undo restores the draft. Alternatively, reduce another child before reducing its parent or revise the request. **Move hours** transfers only unassigned hours after confirmation.
4. Save an alternative under **History & drafts**. Inspect revision differences, proposal transitions and the approved baseline. Branches do not accumulate resource claims.
5. Choose **Validate**, **Create proposal**, **Mark ready for review**, then **Submit to Growth Command Center**. Inspect the evidence and enter a rationale. A return leaves the draft editable. Approval records the reviewed plan and authorizes planning only for the selected slice. Every other opportunity still requires its own decision.
6. Open **Review handoff** and submit the simulated packet. **Start playbook draft** fills a draft from the reviewed brief. Review it separately under the existing Playbooks rules. Explore requests produce local Research Lab packets. Defer records a disposition with zero new commitment.
7. Return to the handoff to attach a simulated reviewed experiment result. A contradictory result or advancing the simulation clock triggers reassessment. Change the proposed total, request revalidation or prepare a release. Only a separate reviewed release changes an approved strategic commitment. No operational resource is released here.

## Capacity and approval invariants

| Test                                                          | Result                                                       |
| ------------------------------------------------------------- | ------------------------------------------------------------ |
| 80h after obligations, 64h allocated, 16h protected           | 80% utilization, 16h remaining, 0h allocatable               |
| Increase by 8h                                                | Draft remains visible. Submission blocked with an 8h deficit |
| Reduce the parent by its free 8h                              | 56h allocated and 8h allocatable                             |
| 12h child in a 20h parent                                     | 20h counted once                                             |
| Children exceed the parent                                    | Blocked until corrected                                      |
| Zero capacity                                                 | Utilization unavailable                                      |
| Invalid amounts, missing or expired envelope, foreign pool    | Material commitments blocked                                 |
| Submitted plan changes or mandatory authority becomes unknown | Approval blocked on revalidation                             |
| Repeated or modified packet                                   | Rejected                                                     |
| Deadline passes or reviewed result conflicts                  | Approval history retained and review requested               |

Integer minutes are authoritative. Hours are rounded to the nearest minute on input. The sample has a five-request limit, an eight-hour exploration ceiling, a sixteen-hour validation ceiling and a sixteen-hour protected reserve. The concentration warning starts above a configurable 50% of allocated time. These are illustrative policy choices. The separate Strategy playbook effort limit applies to a single playbook.

## Repository audit and ownership

- Strategy already provided two sidebar destinations, four growth modes, scoped session state, approved doctrine and objectives, a decision history, financial scenarios, revision comparison and a playbook workflow. Growth Opportunities remains inside the existing mode. Evidence view retains the original constraint assessments and metadata tools.
- Analyze V16 owns opportunity data. Its other demo portfolios do not share this channel's scope. A small Analyze-owned projection uses fields from `OpportunityV16Record` and `RevisionRef`. The read-only sample card links back to Strategy. Theses store reference pins. They never copy full opportunity records or create a ranking engine.
- Production Plan's existing project capacity does not establish an available channel pool for this December cycle. The simulation supplies one dedicated envelope for `ws-ai-learning-demo / CHN-YT-MAIN / POOL-EDU-01`. Other scopes show unknown capacity. Editing capacity changes the envelope revision and marks the source as a scenario assumption. Cross-channel allocation stays blocked.
- Allocation decisions extend the shared `StrategicDecision` union. Both workflows use the same append, scope, freeze, audit and undo boundary. Existing intervention consumers narrow to playbook decisions. A return maps to a proposed decision with a recorded reason. A reviewed deferral never adopts a plan.
- Eligibility uses Strategy doctrine and objective checks, canonical financial calculations, the Analyze gate vocabulary, the Skills & Tools registry and a local permission projection. The eight referenced skills are prototypes. Registry presence permits no actual execution. Media rights, governance, feasibility and prerequisite receipts are illustrative. Unknown mandatory authorization blocks use.
- Handoffs reuse the existing packet fields, typed destinations, revision references and reviewed Analyze outcome shape. The local inbox avoids creating a second playbook editor. The matrix deduplicates opportunity pins and labels cross-objective hours as non-additive. Relationship assessments carry evidence and limitations.

## File tree and responsibilities

Paths describe the changes for this workbench within the existing checkout.

```text
src/lib/
├── analyze/
│   └── growth-opportunities.ts       Scoped V16 samples, pins and source URLs
├── components/analyze/
│   └── OpportunitiesView.svelte      Read-only linked opportunity
├── strategy/
│   ├── domain.ts                    Shared draft, decision and session types
│   ├── fixtures.ts                  Per-channel setup
│   ├── assessment.ts                Capability lookup and intervention filtering
│   ├── decisions.ts                 Shared decision append and playbook lookup
│   ├── allocation.ts                Theses, plans, envelopes, proposals and packets
│   ├── allocation-seed.ts           December scenario and relationship records
│   ├── capacity.ts                  Minute arithmetic and plan validation
│   ├── allocation-draft.ts          Branches, thesis edits, transfers and releases
│   ├── allocation-rules.ts          Eligibility, conflict and sunset checks
│   ├── allocation-workflow.ts       Proposal transitions and human decision
│   ├── allocation-handoffs.ts       Preview, validation, inbox and outcomes
│   ├── landscape.ts                 Coverage, concentration and comparison
│   └── allocation.css               Responsive panels, tables and drawer
└── components/strategy/
    ├── Workspace.svelte             Context title and shared shell
    ├── Growth.svelte                Existing mode and review integration
    ├── Command.svelte               Evidence entry and intervention queue
    ├── Doctrine.svelte              Intervention-specific impact references
    ├── Handoffs.svelte              Intervention-specific packet references
    ├── Playbooks.svelte             Intervention-specific decision list
    ├── Allocation.svelte            Canvas, ladder, relationships and dialogs
    ├── AllocationInspector.svelte   Target hours, evidence and actions
    ├── ThesisEditor.svelte          Grouping, alignment and thesis form
    ├── CommitmentDetails.svelte     Gate and proposal inspection
    ├── AllocationReview.svelte      Command Center review actions
    ├── AllocationInbox.svelte       Reviewed Playbooks packets
    ├── AllocationHistory.svelte     Branches, differences and decisions
    ├── Landscape.svelte             Accessible objective matrix and alerts
    └── Reassessment.svelte          Outcome and follow-up proposals
verification/
├── growth-opportunities-v5.test.ts             Domain invariants
├── growth-opportunities-v5-browser-smoke.mjs   Browser flow and viewport checks
├── growth-opportunities-v5-browser-results.json  Recorded browser checks
└── README.md                                  Run instructions
docs/
├── BUILD_LEDGER.md                 Delivery index
└── growth-opportunities-v5.md       Implementation report
README.md                            Workspace entry point
package.json                         Test, lint, format and browser scripts
```

## Verification

The repository test run passed all **637 tests**. That includes 25 new domain tests for the allocation workflow. The production build completed using the static adapter. Vite warned about minified chunks above 500 kB.

Svelte and TypeScript checks, ESLint, formatting and whitespace checks passed. The isolated production browser runs passed **27 Growth Opportunities checks** and **34 Strategy regression checks**, including the round trip to the scoped Analyze reference. Neither run recorded an uncaught browser error or an external API call.

The browser suite covers 1920 × 1080, 1440 × 900, 1280 × 800 and 960 × 640. It checks the inspector, concentration, comparison, budget shortfall, draft history, human return and approval, playbook transfer, duplicate submission, contradictory result, expiry and workspace isolation. The separate Strategy regression suite covers the existing doctrine, evidence, decision, economics and playbook flows.

See [the browser results](../verification/growth-opportunities-v5-browser-results.json) and [run instructions](../verification/README.md).

## Remaining limits and future integration

A production rollout needs authorized, versioned opportunity and evidence feeds, ownership and permission receipts, a cross-channel capacity ledger, durable storage, authenticated reviewer identity, atomic revision checks and idempotent receiver acknowledgments. A reviewed sample cannot establish audience growth or causation. Research packets stay in the local ledger. Production, Calendar and AI System retain operational authority.

GO-06 remains deferred. This includes the interactive collision graph, automated optimization, multiple resource pools and cross-channel allocation. Forecasting, scheduling, reservations and live AI orchestration remain outside this frontend workbench.
