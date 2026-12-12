# VAS Analyze — Opportunities V16 (`OPP-V16`)

**Module:** `Workspace → Analyze → Opportunities` (`/analyze/opportunities`)  
**Parent Module:** VAS Analyze V14  
**Architectural Identity:** Performance-to-Opportunity Decision System  
**Implementation Scope:** Strictly Frontend-Only (Svelte 5 Runes + SvelteKit Static Adapter + TypeScript `strict: true` + Tailwind CSS v4)  
**Deferred Backend Gate:** `OPP-DATA-00`

---

## 1. Architectural Purpose & Core Separation

Opportunities V16 transforms `/analyze/opportunities` in place into an evidence-driven **Creative Investment, Opportunity Intelligence & Validation Workbench**. It preserves strict separation across Analyze:

- **Content & Retention + Audience**: What happened, where, and to whom?
- **Opportunities V16**: Is this opportunity worth investigating, validating first, substituting, deferring, rejecting, or developing under explicit Hard Gates and resource trade-offs?
- **Experiments**: How is a proposed validation hypothesis designed, randomized, sampled, and evaluated for statistical/practical validity?
- **Readiness & Owning Modules**: Production GO/NO-GO authorization (`Readiness`), execution (`Studio`, `Channels`, `Research Lab`, `Series Studio`, `Blueprint`), and reusable knowledge curation (`Learning`).

---

## 2. Key Methodological & Governance Enhancements

1. **Action-Scoped 7-Gate Engine Overrides Priority Score**:
   - Evaluates `evidence`, `rights`, `capacity`, `strategy`, `quality`, `safety`, and `comparability` independently across `investigate`, `prioritize`, `approve-for-validation`, and `approve-for-development`.
   - High raw criteria scores (`OPP-019`: `94 / 85 / 92 / 80`) never override a mandatory `block` or `unknown` gate, and missing mandatory criteria (`OPP-033`) return `incomplete` rather than imputing `0`.
2. **Deterministic Economics Simulator & Linear Pareto Frontier**:
   - Computes exact incremental views, revenue, time opportunity cost, cash expenses, net value, ROI%, net value/hour, and break-even lift — verified against the mandatory Section 17 scenario (`100,000` views, `15%` lift, `$15` RPM, `30h`, `$50/h`, `$80` cash → `-$1,355` net value preserved on a linear Y-axis).
3. **Validation Readiness Passport (`4/6` Checks), Value of Information (`$2,400` vs `$180` = `7.5%`), Structured `VAL-024` Contract & Scoped Feedback Loop**:
   - Evaluates whether buying additional information via a `$180` test is preferable to a `$2,400` 18-episode catalog commitment without fabricating probabilities in default qualitative mode, while supporting optional Illustrative EVSI when valid probability branches are supplied (`OPP-028`).
   - Consumes read-only `ExperimentResult` outcomes (`supported`, `not-supported`, `inconclusive`, `invalid`, `scope-mismatched`) without automatically authorizing development.
4. **Branching Lifecycle, Failure Memory (`FM-OPP-006`), Kill Criteria & Append-Only Decision Receipts**:
   - Separates main progression from branching exits (`deferred`, `rejected`, `expired`), guards reopening of historically failed interventions, and preserves append-only `OpportunityDecisionReceipt` records across local Undo/Redo.
