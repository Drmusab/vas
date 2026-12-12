# VAS Analyze — Experiments V18 (`EXP-V18`)

**Module:** `Workspace → Analyze → Experiments` (`/analyze/experiments`)  
**Architectural Identity:** Frontend-Only Hypothesis-to-Evidence Validation & Scientific Decision Workbench  
**Parent Module:** VAS Analyze V14 (`AN-V14`)  
**Upstream Integration:** Opportunities V16 (`OPP-V16`) Validation Proposal Intake (`VAL-024` / `VAL-028`)  
**Deferred Live Execution & Advanced Statistical Worker Gate:** `EXP-DATA-00`

---

## 1. Architectural Purpose & Canonical Ownership

Experiments V18 upgrades `/analyze/experiments` in place from a basic experiment summary view into a rigorous **Creative Experimentation & Scientific Decision Workbench** without creating duplicate top-level navigation tabs or parallel databases.

- **Owned by Experiments V18**: Falsifiable `HypothesisRecord` & `HypothesisFamilyRecord` registries, Opportunity-to-Experiment intake reviews, versioned `ExperimentProtocol` drafts and immutable pre-registration locks, `VariableComparison` isolation matrices, `ProportionSamplePlan` fixed-horizon calculations, `ExperimentRun` & `ExperimentResultSnapshot` provenance, 11-gate `ExperimentValidityAssessment`, quantitative/policy `ExperimentGuardrailEvaluation`, Chi-square `SampleRatioMismatchEvaluation`, `ReplicationLink` & `ExperimentContradictionFinding` registries, `FailureAtlasEntry` null/negative/inconclusive records, append-only `ExperimentDecisionReceipt` history, and reviewable `LearningCandidatePreview` / `ExperimentHandoff` previews.
- **Canonical External Owners Preserved**:
  - `Opportunities V16` retains opportunity ranking, portfolio economics, and investment prioritization.
  - `Analyze → Learning` retains canonical Learning Record promotion, versioning, supersession, and retraction (`learning_registry.py` never creates a second knowledge repository inside Experiments).
  - `Channels`, `Studio`, `Media → Library`, `Research Lab`, `Story Intelligence`, `Teaching Flow`, `Blueprint`, `Runway`, and `Readiness` retain asset, claim, scheduling, and production GO/NO-GO authority.

---

## 2. Methodological & Statistical Corrections Over Static Reference Mockup

1. **True Cohen’s $h$ Calculation (`0.0377` vs Mockup’s Erroneous `0.41`)**: For `5.92%` (`740 / 12,500`) vs `6.84%` (`855 / 12,500`) on `EXP-018`, $h = 2(\arcsin\sqrt{0.0684} - \arcsin\sqrt{0.0592}) = 0.0377$, computed live rather than hardcoded.
2. **Mandatory Section 19.4 Fixture (`EXP-024`)**: `108 / 2,000` (`5.40%`) vs `122 / 2,000` (`6.10%`) derives `+0.70 pp` absolute difference, `+12.96%` relative lift, and `-0.74 to +2.14 pp` unpooled 95% confidence interval — classified as **`inconclusive`** (never declared a winner from positive lift, and never relabeled equivalent).
3. **Zero Post-Hoc Observed Power**: Power (`1 - β = 0.80`) is restricted strictly to pre-experiment fixed-horizon sample planning (`33,472 / arm` for `5.4%` baseline and `+0.50 pp` MDE).
4. **Ordinal Confounder States Only**: Replaces arbitrary radar decimals (`0.28 seasonality`) with documented ordinal diagnostic states (`no-detected-issue`, `potential-issue`, `needs-investigation`, `material-concern`, `unknown`, `not-applicable`).
5. **No Automatic Replication Pooling**: Compatible binary percentage-point runs share a side-by-side Forest Plot axis (`EXP-018`, `EXP-024`, `EXP-038`, `EXP-009`), while incompatible units (`EXP-VSA-02` switchback APV%) and invalid runs (`EXP-026`, `EXP-031`) are excluded and automatic meta-analytic pooling remains disabled.
6. **Level 1 Provider-Native Honesty (`EXP-029`)**: Preserves verbatim platform watch-time share verdicts without fabricating raw denominators, $p$-values, or confidence intervals.

---

## 3. Verification Commands

```powershell
npm run format:check
npm run check
npm run lint
npm test
npm run build
$env:VAS_BROWSER_MODE='preview'; npm run test:experiments:browser
npm run test:routes
```
