# Growth Playbooks V5

**Strategy → Growth & Monetization → Growth Playbooks** turns an approved commitment into a versioned plan. Review the proposed work, check that the evidence and available hours support it, then send simulated requests to the teams that own each deliverable.

[Pilot walkthroughs](#where-to-start) · [File tree](#implementation-tree) · [Verification](#validation-method)

## GP-01 · Repository and ownership audit

The existing `/strategy/growth-monetization` route hosts four modes. The composer extends `GrowthPlaybook` and retains the hypothesis and decision brief, allocation inbox and earlier handoff preview. The Strategy desk owns workspace and channel selection, doctrine, objectives, scenario references, approval history and the decision log.

Analyze V19 calls its conditional source `CreativePlaybookRevision`. Existing V19 fixtures belong to `VAS` and `vas-workspace`. AI Systems Lab uses `ws-ai-learning-demo`. I added read-only sample references with `LearningRecord` and `RevisionRef` links in that scope. Analyze owns `MetricDefinition`, the illustrative 28-day observation and `ExperimentResult`. A protocol request is distinct from a reviewed evaluation.

Growth Opportunities owns `CommitmentHandoff`, allocation decisions and sunset checks. Existing packets remain authoritative. For standalone use, the demo includes two pre-reviewed inputs in a separate fictional cycle. Plans track requested minutes locally and never reserve production capacity.

AI System supplies the registry snapshot and permission vocabulary. All twelve suggested skill names resolve to prototype entries when using the canonical -skill suffix for weekly-creator-review and loyalty-loop-architect. Registry membership is insufficient for deployment. Downstream acceptance, execution, cancellation and strategic readiness require distinct local receipts because existing Strategy preview stages cannot represent those distinctions.

The composer reuses `WorkspacePanel`, modal focus handling, Strategy design tokens and the existing browser test harness. The extension adds no routes or package dependencies.

## Where to start

Open **Strategy → Growth & Monetization → Growth Playbooks** in AI Learning, AI Systems Lab. The intervention is a set of requirements that other teams can inspect. All records, evidence, dates and owner responses in this walkthrough are illustrative. The session survives in-app navigation and resets on reload.

### Audience Loyalty Sprint

1. Select **GP-014**. Open the decision chip to trace the objective, decision, commitment, Learning revision and measurement proposal. The default demonstration has a 12-hour limit. The 30-day planning cycle includes a 28-day observation window.
2. Under **Applicability**, compare the audience with the source. Choose **Adapt context**, describe a beginner-friendly example and save. In **Resolve capabilities**, propose a human editor for the series brief. This creates another draft. Each revision needs its own receipts.
3. Inspect **Delta & paths**. Review the proposed change, alternatives and constraints. **Baseline & protocol** can request protocol design with no baseline. A preparation request has separate authority. Deployment stays blocked.
4. Open **Review plan** and **Load reviewed receipts**. Inspect applicability, the metric definition, baseline, capability and substitute receipts and feasibility. Add a note and submit. Reopen review, record the human decision and approve the exact revision. The readiness summary requires every mandatory check.
5. In **Handoffs**, preview and submit each external step. Simulate acceptance, work in progress and completion for S1, S3, S4, S5 and S6. S2 belongs to Strategy. The series brief, production contract and evaluation requests remain distinct. Inspect the receipt trail for each destination.
6. Open **Outcomes**. Load the inconclusive sample and inspect the independent guardrail status. Record a request for further evidence. Preview the Learning candidate and submit only after reviewing the proposed lesson. Local closure preserves unresolved requests, risks and future review needs.

### Promise Integrity

Use **+ Draft** and select **Create promise draft · CP-03@r1**. Compare the packaging claim with the opening example. Exaggerated framing blocks the composition. Review the proposed human alternative for the packaging brief, load the scoped receipts and approve the revised six-hour pilot. S3 requests a packaging brief from Pre-Production. In Handoffs, request cancellation of an accepted brief. The owner must accept and then confirm cancellation. This leaves other handoffs unchanged.

### Integration and controls

- A supported approved Growth Opportunities packet can start a plan through **Reviewed growth commitments**. This path reads the actual in-session references and applies the upstream sunset checks. The example cycle is separate and never changes the allocation ledger. **Open decision brief** returns to the original hypothesis editor.
- The catalog separates local interventions from Learning references. PB-05 also appears under PB-09. PB-03 and PB-05 implement pilots. Remaining categories are filters. Use **Map** to inspect ownership, prerequisites, outputs and handoffs. Use **Sequence** to edit. Dependency cycles, self-links, missing steps and invalid ordering are rejected.
- Use **Simulation controls** to change language, niche, permissions, source freshness and capability availability. Advancing eight days expires the short-lived proof samples. A new Learning revision leaves the old pin intact. Selecting a new pin, adapting a step or changing the measurement contract creates a draft. Undo and redo only move between drafts.
- Entering 14 hours against a 12-hour envelope blocks the handoff. Plans sharing a commitment compete for the same minutes. Older deployment requests still outstanding retain their capacity. A role or skill marked available does not satisfy an absent authorization or substitute review.
- A favorable sample cannot change the tier. L0 permits preparatory work. L1 and L2 need approval. L3 and L4 require separate strategic authority beyond the sample. Stop rules surface conditions for review. Custom wording, unreported costs and operational side effects need human evidence.

## Implementation tree

Paths are relative to the repository root. A plus marks a new file for this feature.

```text
src/lib/
├── analyze/
│   └── intervention-references.ts +   Scoped Learning revisions and measurement references
├── components/
│   ├── analyze/LearningView.svelte    Read-only scoped reference and return link
│   └── strategy/
│       ├── Workspace.svelte           Contextual heading and draft undo and redo
│       ├── Growth.svelte              Mode selection and simulation controls
│       ├── Command.svelte             Original decision brief entry
│       ├── AllocationInbox.svelte     Route supported approved packets to drafts
│       ├── Composer.svelte +          Catalog, sequence, inspector and review dialogs
│       ├── InterventionMap.svelte +   SVG projection of the saved steps
│       ├── InterventionEditor.svelte + Local edit buffer and validation
│       ├── InterventionPackets.svelte + Request previews and response history
│       └── InterventionOutcome.svelte + Evaluation, feedback and closure
└── strategy/
    ├── domain.ts                     Add the intervention session to the desk
    ├── fixtures.ts                   Initialize per-workspace and channel state
    ├── decisions.ts                  Preserve the existing hypothesis workflow
    ├── intervention.ts +             Plan, receipt, request and outcome contracts
    ├── intervention-source.ts +      Approved input references and pilot steps
    ├── intervention-rules.ts +       Scope, readiness, capacity and authority
    ├── intervention-review.ts +      Immutable revisions and approval history
    ├── intervention-delivery.ts +    Idempotent packets and owner transitions
    ├── intervention-insights.ts +    Deltas, stop signals, differences and feedback
    ├── intervention-outcome.ts +     Reviewed samples and follow-up actions
    └── intervention.css +            Scoped layout, badges, map and drawers
verification/
├── growth-playbooks-v5.test.ts +       Deterministic service tests
├── growth-playbooks-v5-browser-smoke.mjs + Isolated Chrome walkthrough
├── growth-playbooks-v5-browser-results.json + Recorded checks
├── screenshots/growth-playbooks-v5-composer/ + Responsive captures
└── README.md                          Test commands
docs/
├── growth-playbooks-v5.md +           This guide
└── BUILD_LEDGER.md                    Build index
package.json                           Test, lint, format and browser registration
README.md                              Entry point
```

## Scope and verification

GP-01 through GP-04 cover the ownership audit, reference and revision model, readiness and simulated handoffs. The initial browser walkthrough passed before GP-05 and GP-06 added applicability details, a read-only map, alternatives, outcomes and closure.

### Validation method

| Check                                                                                | Result                                                                       |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `npm test`                                                                           | 656 passed, including 19 Growth Playbooks tests                              |
| `npm run check`                                                                      | 0 errors and 0 warnings                                                      |
| `npm run lint` and `npm run format:check`                                            | Passed                                                                       |
| `npm run build`                                                                      | Static build completed. Vite flagged chunks above 500 kB after minification. |
| [Growth Playbooks](../verification/growth-playbooks-v5-browser-results.json)         | 30 browser checks passed, including five viewport sizes down to 960 × 640    |
| [Strategy](../verification/strategy-v5-browser-results.json)                         | 34 browser checks passed                                                     |
| [Growth Opportunities](../verification/growth-opportunities-v5-browser-results.json) | 27 browser checks passed                                                     |

The three production browser suites recorded no uncaught runtime errors or off-origin or API requests. The tests caught a discrepancy between the closure log and the displayed review state during development. Closure now reads the latest saved follow-up for the exact revision, and the browser test confirms the archive state with a pending Learning handoff.

The domain tests exercise both pilot families, the existing allocation workflow, authority and scope changes, the 14-hour overrun, concurrent allocations, graph integrity, stale proofs, distinct handoff identities, cancellation, revision history, evaluation and closure. The Chrome checks use an isolated browser profile and the static production build served on loopback. Screenshots document responsive layouts. The checks detect uncaught exceptions and off-origin or API requests.

### Limits and integration

The simulation stores local receipt IDs and applies scope and revision checks. It has no provider access, real authorization service, persistent ledger, live skill certification, scheduling, production execution or audience exposure. Human alternatives are illustrative editorial contracts. A favorable result describes a fictional reviewed sample and cannot establish growth or causal impact.

GP-07 remains deferred, including advanced collision analysis, optimization across interventions, additional pilot families, replication analysis and multi-channel portfolios. Live integration would require authorized scoped sources, reviewed metric and experiment evidence, permission and budget services, durable version and approval history, receiver-owned idempotency and cancellation acknowledgments, and explicit approval from the relevant execution owners. Analyze retains control of experimental conclusions and publication of lessons.
