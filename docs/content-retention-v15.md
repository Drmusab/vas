# VAS Analyze — Content & Retention V15 (`CR-V15`)

## Architecture & Scope Summary

`CR-V15` upgrades **Workspace → Analyze → Content & Retention** (`/analyze/content-retention`) into the **Evidence-Aware Semantic Performance Diagnostics Workbench** while preserving the Analyze V14 6-view architecture, canonical cross-module ownership, and strict frontend-only simulation boundaries.

### Key V15 Capabilities

1. **Published Revision Binding (`P0`):** Pins retention snapshots to published artifact `art-sc03-v04@V04`, Studio cut `doc-fc-main-cut@v0.27`, published `Script BLK-03-01@r3`, and `Storyboard SB-03@r2`, keeping newer editable `Script r7` and Studio draft `v0.28` isolated. Mapping failures (`revision-mismatch`, `partially-mapped`, `unmapped`, `stale`) disable unsupported semantic overlays and creative handoffs while preserving raw retention curve inspection.
2. **Semantic Retention Workbench (`P0`):** Synchronizes read-only content-time scrubbing, Observed Retention (`#2DD4BF`), Matched Baseline (`#94A3B8`), Pointwise Delta (`Δ = Observed − Baseline`), optional `p25–p75` empirical cohort spread, explicit uninterpolated missing-bin gaps, `>100%` replay peaks (`104.5%`), zoom/pan without fabricating frame-level observations, accessible HTML data table, and the **Critical Moments Explorer**.
3. **Pointwise vs Interval Delta Separation (`P0`):** On reference event **`RET-018`** (`05:12–06:27`, `75s`, cursor `06:00`), derives `62.4%` Observed vs `75.2%` Matched Baseline = **`−12.8 pp` pointwise deviation**, kept strictly distinct from **`−18.0 pp` observed interval change**, **`−7.0 pp` baseline interval change**, and **`−11.0 pp` excess interval change**.
4. **Deterministic Event Detection & Loss Budget (`P0/P1`):** Implements inspectable rules for `hook-loss`, `abrupt-drop`, `gradual-drift`, `local-recovery`, `rewatch-candidate`, `stable-plateau`, and `early-ending`, plus **Retention Loss Budget** in `percentage-point seconds` (merging overlapping events so deficits are never double-counted) and **Retention Curve Fingerprint**.
5. **9-Dimension Friction Fingerprint & Hypothesis Challenge (`P1`):** Organizes competing non-causal hypotheses (`causalityEstablished: false`) with supporting/challenging evidence, falsification criteria, and explicit `not-measured` (`Unscored`, never `0`) status for unavailable client playback QoE telemetry.
6. **Prediction-to-Reality Calibration (`P1`):** Evaluates pre-publish forecasts against post-publish observed loss (`Signed Error = Observed Loss − Predicted Loss`, e.g., `12.8 − 15.2 = −2.4 pp`), rejecting post-outcome retrospective timestamps and incompatible metric units, and keeping missing predictions as `prediction-unavailable`.
7. **Evidence-to-Action Bridge & Verified Skills Map (`P0/P1`):** Resolves all 5 candidate retention/cohort skills and 15 script/resource references against `src/lib/ai-system/registry.generated.ts` without Python execution, and prepares approval-gated local handoff previews for `Experiments`, `Learning` (descriptive draft only), `Story Intelligence`, `Teaching Flow`, `Script`, `Storyboard`, `Studio`, `Channels`, `AI System`, and `Series Studio`.

### Future Backend Data Gate (`RET-DATA-00`)

Live YouTube/platform API retention ingestion (`elapsedVideoTimeRatio`, `audienceWatchRatio`, `relativeRetentionPerformance`), Mux/player QoE rebuffering telemetry, live cohort filter queries, Python skill execution, and database persistence remain deferred to `RET-DATA-00`.
