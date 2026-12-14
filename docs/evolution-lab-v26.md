# VAS AI System — Evolution Lab V26 (`EVO-V26`)

## Architectural Identity

**Evolution Lab V26** (`/ai-system/evolution-lab`) upgrades the ninth destination in the 9-item **AI System** control plane into a canonical, provider-neutral, evidence-driven, multimodal, regression-aware, and human-governed **AI Capability Evolution Laboratory** — strictly client-side with zero live LLM calls, LLM-as-a-Judge execution, external evaluation frameworks (`DeepEval`, `Promptfoo`, `Inspect AI`, `DSPy`), or autonomous deployments.

## Core Invariants

1. **Canonical Ownership & Separation from Analyze → Experiments V18 / Learning V19:** Evolution Lab owns technical evaluation protocols, frozen benchmarks, calibrated evaluators, mutation proposals, and release evidence packages for AI capabilities — never duplicating audience/content experimentation (`Analyze → Experiments V18`), creative knowledge playbooks (`Analyze → Learning V19`), or released capability definitions (`Agents V21`, `Skills & Tools V22`, `Models`, `Context & Memory V24`).
2. **Non-Compensatory Mandatory Gates (`EVO-024` Reference Slice):** In the 100-case paired benchmark (`DS-014 v3`) on `generated-media-review-skill`, Challenger Revision B (`MUT-008`) improves descriptive accuracy from `82/100` (`82.0%`) to `90/100` (`90.0%`, `+8.0 pp`, `44.4%` relative failure reduction, `78` both-passed, `12` fixed, `4` regressed, `6` both-failed, exact two-sided McNemar $p = 0.0768 \ge 0.05$), yet remains strictly **`RELEASE BLOCKED`** because `REG-024-RIGHTS-01` falsely cleared missing archival rights (`LIB-RIGHTS-AST042`) and lacked sealed-holdout evidence.
3. **Immutability, Self-Judge Prohibition & Calibration Discipline:** Frozen dataset revisions (`DS-014 v3`) and locked protocols (`PROTO-EVO024-V1`) reject post-hoc edits (`EVO-EC-07`, `EVO-EC-08`); capabilities never serve as their own sole judge (`EVO-EC-05`); Judge Calibration (`60/10/5/25` → `85.0%` agreement, `16.7%` FAR, `14.3%` FRR) blocks standalone critical safety use due to `1` critical rights false approval (`EVO-EC-25`); repeated trials never multiply independent sample size ($N = 100$, `EVO-EC-30`); and eligible packages (`RELPKG-EVO024-CANDC-HANDOFF`) always keep `authorizesProductionDeployment: false`.

## Verification Commands

```powershell
$env:NO_COLOR='1'; npm run check
$env:NO_COLOR='1'; npm run lint
$env:NO_COLOR='1'; npm test
$env:NO_COLOR='1'; npm run test:evolution-lab-v26:browser
$env:NO_COLOR='1'; npm run test:ai-system:browser
```
