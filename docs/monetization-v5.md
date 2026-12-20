# Monetization & Economics V5

## ME-01 · Ownership audit

| Decision | Repository finding and design                                                                                                                                                                                                                                                                                 |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reuse    | The existing Growth & Monetization route, StrategyStore desk, workspace and channel keys, frozen version helpers, decision ledger, WorkspacePanel, modal focus helper, shared CSS tokens and local browser harness cover navigation and state.                                                                |
| Adapt    | Strategy already models one episode. Analyze V16 models incremental opportunity lift. Share exact money arithmetic while preserving their inputs and whole versus fractional break-even outputs. Extend StrategicDecision and recordDecision for a commercial proposal in the existing Growth Command Center. |
| Create   | No shared minor-unit money or portfolio coverage validator exists. Add shared economics services and four scoped Strategy records for revenue models, assumptions, scenarios and proposals. Reference synthetic external evidence through narrow read-only adapters.                                          |
| Defer    | Real account connections, forecasting, operational execution and reconciliation require separately authorized integrations.                                                                                                                                                                                   |

The build ledger and Strategy V5 guide describe the existing implementation. The checkout has no applicable AGENTS.md or separate PROJECT_CONTEXT, ARCHITECTURE, IMPLEMENTATION_PLAN or ARCHITECTURE_DECISIONS files. The generated AI System registry lists all six requested skill IDs as prototypes. No registry entries or agents need to be added.

## Start with the Premium Learning Pack

Open **Strategy → Growth & Monetization → Monetization & Economics** on `/strategy/growth-monetization`. Use **AI Learning** and **AI Systems Lab**. The sample covers December 2026 in USD. Other channels retain separate Strategy desks and show an empty portfolio. If you arrive from a reviewed episode, choose **Monthly portfolio**. **Episode calculator** reopens that view.

1. Select **Digital products**. Inspect what learners get for free and how the practice workbook adds value. **Product bridge** shows the rights and support questions.
2. Use **Edit assumptions** to change pack volume from 180 to 181. The new revenue is $42,335. **Save scenario** creates a revision. **Clone scenario** starts a separate custom scenario. Compare revisions or undo and redo to revisit the saved inputs. **Reset to base** selects the original snapshot without erasing history.
3. Open **All initiatives** for the allocation rules and residuals. **Stress tests** lets you change one line at a time. **Quality & leakage** explains which fees and refunds have already reduced proceeds.
4. In the inspector choose **Create proposal**, review the success and stop conditions, then **Save draft**. The example commitment is $3,800 plus $1,200 per month for three months, or **$7,400**. Setup takes 24 hours and ongoing work takes six hours per month, or **42 hours** in total. The separate example loss limit is $2,000. The proposal does not change the monthly statement.
5. With **Open gaps**, submit an **Investigation**. In **Growth Command Center**, record a rationale and approve only the evidence request, defer it or reject it. An approved investigation can request evidence from Research Lab or Analyze / Experiments. **Review handoff** previews the exact scope. **Submit simulated request** adds one local receipt per decision, proposal and destination.
6. To test commercial planning in the demo, choose **Reviewed sample** for the original digital product. In **Simulation controls**, set the illustrative capacity to 42 hours and cash limit to $7,500. Create or revise the proposal with **Commercial pilot** scope. Check **All checks** and request a fresh human decision. An approval permits proposed planning requests only. Nothing is spent, booked, published or sent to another service.
7. Change the scenario, evidence or permission and reopen the handoff. The original decision remains visible, but it cannot be used outside its reviewed scope. Revise and resubmit. **History** and the shared **Decision Log** retain the earlier references. At narrow widths, open **Decision inspector** for the same actions.

## How to read the model

| Synthetic monthly stream | Assumption                                                    | Modeled revenue |
| ------------------------ | ------------------------------------------------------------- | --------------: |
| Platform                 | 3,375,000 eligible views at $4.80 per thousand                |         $16,200 |
| External memberships     | 700 × $14 outside platform coverage                           |          $9,800 |
| Sponsorship              | 3 × $1,800                                                    |          $5,400 |
| Digital products         | 180 × $35 net                                                 |          $6,300 |
| Affiliate                | 150 × $14                                                     |          $2,100 |
| Services                 | 5 × $500 before separately specified service fees and refunds |          $2,500 |
| **Total**                | All six hypothetical streams                                  |     **$42,300** |

Specified expenses of **$18,600** include paid labor, studio costs, licensing, $1,320 of AI usage, support, allocated overhead, service fees and refunds. Surplus is **$23,700** or **56.03%**. Separately valuing 90 unpaid hours at $40 reduces economic surplus to **$20,100**. The model has no compatible receipts or cash-paid records, so cash flow is unavailable.

The original practice pack assumes $40 gross less $3 in processing and $2 in refund allowance. Its $35 net price already accounts for both. When the estimate changes, the original deduction breakdown is withheld. Replacing the AI total likewise removes attribution to the original seven usage estimates. All unit allocations are illustrative rules. The sample leaves $630 of pack revenue unattributed. The research archive has costs and no directly assigned revenue or production hours, so its per-hour value is unavailable.

| Case                                | Modeled revenue | Specified costs | Specified surplus |
| ----------------------------------- | --------------: | --------------: | ----------------: |
| Conservative                        |         $30,260 |         $18,600 |           $11,660 |
| Base                                |         $42,300 |         $18,600 |           $23,700 |
| Expansion                           |         $58,600 |         $19,290 |           $39,310 |
| Base with 30% less platform revenue |         $37,440 |         $18,600 |           $18,840 |
| Base without sponsors               |         $36,900 |         $18,600 |           $18,300 |
| Both revenue shocks                 |         $32,040 |         $18,600 |           $13,440 |

Only one period is modeled. Comparison bars use each scenario's explicit quantities, prices and costs. The combined shock deducts $4,860 and $5,400 once each. The reference image's inconsistent totals have been replaced by the calculated values.

## Implementation map

```text
src/lib/
├── shared/economics/
│   ├── money.ts                 Minor units, currency scales, exact ratios and break-even
│   ├── validation.ts            Scope, recognition, allocation, cost inclusion and surplus
│   └── scenarios.ts             Comparison, concentration and independent component shocks
├── analyze/
│   └── opportunities-v16-engine.ts   Reuses money and fractional break-even calculations
├── strategy/
│   ├── domain.ts                Extends the Strategy desk and decision union
│   ├── fixtures.ts              Opens the scoped monthly sample
│   ├── allocation-rules.ts      Narrows allocation reviews to their decision type
│   ├── economics.ts             Adapts the existing episode calculator
│   ├── commercial.ts            Portfolio, assumption, scenario and proposal types
│   ├── commercial-seed.ts       Monthly models, variants and example pilot terms
│   ├── commercial-selectors.ts  Statement, break-even, commitments and unit allocation
│   ├── commercial-analysis.ts   Revision differences and shock definitions
│   ├── commercial-costs.ts      AI usage references and deduction reconciliation
│   ├── commercial-evidence.ts   Scoped demo evidence summaries and expiry
│   ├── commercial-revisions.ts  Local snapshots, drafts, undo and redo
│   ├── commercial-review.ts     Readiness, shared decision recording and receipt checks
│   └── commercial.css           Responsive controls, tables, bars and revenue mix
└── components/strategy/
    ├── Workspace.svelte         Existing context, title and undo controls
    ├── Growth.svelte            Mode selection and Command Center review
    ├── Playbooks.svelte         Preserves episode handoff context
    ├── Commercial.svelte        Portfolio, inspector, history and request previews
    ├── CommercialEditor.svelte  Local assumption and proposal drafts
    ├── CommercialLab.svelte     Comparison bars and version differences
    ├── CommercialValue.svelte   Audience value path and product review
    ├── CommercialRisk.svelte    AI detail, revenue quality, stress and sensitivity
    └── CommercialReview.svelte  Human review and rationale in Growth Command Center
verification/
├── monetization-v5.test.ts                Domain tests
├── monetization-v5-browser-smoke.mjs      Local browser walkthrough
├── monetization-v5-browser-results.json   Recorded checks
├── screenshots/monetization-v5-portfolio/ Desktop captures
└── README.md                             Reproduction commands
docs/
├── monetization-v5.md           Audit, pilot walkthrough, contracts and results
└── BUILD_LEDGER.md              Feature entry
README.md                        Workspace entry point
package.json                     Test, lint, formatting and browser scripts
```

## Calculation and review contracts

- **Money** uses safe integer minor units and a supported currency scale. Intermediate products and sums use BigInt. Ratios round ties away from zero. Fixed-cost break-even rounds up to whole eligible views, while Analyze retains its fractional display. A missing rate, incompatible scope or nonpositive divisor yields an unavailable result.
- **Boundaries** require the same workspace, channel, currency and half-open date range. Coverage keys identify overlap even when labels differ. Revenue and cost event references, deductions and allocation residuals remain visible. Rounded cumulative shares keep individual source amounts within bounds.
- **Revisions** use the existing Strategy version and freeze helpers. Every scenario stores its assumption and model revisions. The proposal references those versions plus evidence, objective, doctrine, capacity and registry snapshots. A decision records the computed checks. Handoff rechecks scope, authority, decision state, evidence and duplicate identity.
- **Ownership** stays with the existing Strategy desk, shared decision recorder, Growth Command Center, capability resolver, registry and local event log. The six skill identifiers resolve to prototypes. Capability availability describes simulated planning access. No skills run.

## Scope and remaining risks

ME-01 through ME-04 cover the audit, shared calculations, workbench and reviewed investigation. ME-05 adds comparison and sensitivity. ME-06 adds readiness, audience value and capability checks. ME-07 adds AI attribution, revenue quality, leakage, concentration and content reuse.

ME-08 remains deferred. Real account adapters, metered usage, calibrated forecasting and outcome reconciliation require separate authorization and source contracts. The application keeps drafts, decisions and receipts in memory for this session. Reloading loses local changes. The example evidence bundles, eligibility checks and allocation rules are synthetic. They cannot establish actual demand, rights, payout eligibility or skill certification. A human reviewer must evaluate the commercial language and trust implications. The demonstration does not provide a general policy classifier.

The supported currency list is explicit. Cross-currency conversion and period normalization are outside this implementation. A future persistent repository will need concurrency checks for competing revisions and durable request deduplication. Future data sources will need stable coverage keys and independent freshness guarantees.

## Verification

The first checkpoint passed 82 targeted tests, the Svelte type check and 16 browser checks before the scenario, readiness and advanced cost panels were added. The expanded walkthrough caught an editor closing when the previous dialog unmounted. The regression suite now checks transitions from the compact inspector, the new model dialog and the catalog.

The repository suite passed 671 tests, including 15 dedicated economics tests. Type checking finished with zero errors and warnings. ESLint passed. Browser checks exercise the shared Strategy shell at widths of 960, 1280, 1440, 1672 and 1920 pixels. The smallest viewport is 960 × 640. These are local functional checks. They do not establish commercial viability, accessibility certification or production financial accuracy.

| Browser suite                                                                        | Checks | What it exercises                                                                                      |
| ------------------------------------------------------------------------------------ | -----: | ------------------------------------------------------------------------------------------------------ |
| [Monetization & Economics](../verification/monetization-v5-browser-results.json)     |     33 | Statements, stress, ledger edits, duplicate protection, review, handoff, catalog and channel isolation |
| [Strategy](../verification/strategy-v5-browser-results.json)                         |     34 | Doctrine, legacy episode scenarios, evidence and approvals                                             |
| [Growth Opportunities](../verification/growth-opportunities-v5-browser-results.json) |     27 | Capacity, protected reserve and scoped allocation requests                                             |
| [Growth Playbooks](../verification/growth-playbooks-v5-browser-results.json)         |     30 | Intervention composition, scoped approvals and reviewed outcomes                                       |

See [verification instructions](../verification/README.md) for reproduction commands. The browser harness captures the [desktop layout](../verification/screenshots/monetization-v5-portfolio/economics-1672.png) and the [minimum window](../verification/screenshots/monetization-v5-portfolio/economics-960.png) in the local screenshots directory. Screenshots are generated artifacts.

The static production build passed. Vite warned about minified chunks above 500 kB. Bundle size and initial load time still need profiling.
