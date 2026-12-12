# VAS Analyze V14 — Evidence-Aware Content Intelligence & Adaptive Learning Engine

## 1. Architectural Purpose & Canonical Boundaries

VAS Analyze V14 implements the **Evidence-Aware Content Intelligence & Adaptive Learning Engine** under **Workspace → Analyze** (`/analyze` redirecting 307 to `/analyze/overview`, alongside `/analyze/content-retention`, `/analyze/audience`, `/analyze/opportunities`, `/analyze/experiments`, and `/analyze/learning`).

Rather than duplicating a superficial vanity-metrics dashboard or encroaching on owning VAS modules, Analyze V14 connects published artifact performance to production provenance and transforms validated evidence into reviewable experiments, scoped lessons, and non-destructive cross-module action proposals:

**Published Content → Versioned Observations → Metric Semantic Layer → Matched Baselines → Analytical Findings → Testable Hypotheses → Controlled Experiment Design → Human Authorization → Validity & Guardrail Audit → Scoped Learning Registry → Cross-Module Action Proposals.**

### Strict Frontend-Only & Statistical Honesty

- Zero Rust/Tauri IPC, zero SQLite/DuckDB databases, zero OAuth/API requests, zero competitor scraping, zero Python skill execution, zero live LLM inference, and zero automated publishing or upstream content mutation.
- Missing observations (`null` / `import-required` / `unsupported`) are never coerced to `0`, while legitimate zero counts (`0` rights/factual claims) are preserved as verified observations.
- Unweighted ratio averaging, summing cumulative snapshots, summing non-additive unique viewers, mixing currencies (`USD` vs `EUR`), interpolating missing chart bins, fabricating p-values/confidence intervals from aggregate fixtures, and inventing private competitor CTR/retention are strictly prohibited by pure TypeScript engines.

## 2. Six Focused Views & Contextual Inspectors

Analyze uses Sidebar click-to-toggle nested navigation without duplicate permanent top view tabs:

1. **Overview (`/analyze/overview`)**: Versioned KPI Cockpit, Content-Age Progression SVG/Table Canvas (with explicit missing-data gap), Semantic Retention Preview, and Performance Signal Inbox.
2. **Content & Retention (`/analyze/content-retention`)**: Published-artifact (`V04` / `v0.27`) Semantic Retention Analyzer preserving missing bins and `>100%` watch-ratio replay peaks alongside 9 read-only canonical overlay layers (`Hook`, `Narrative Arc`, `Teaching Flow`, `Open Loops`, `Visual Density`, `Audio`, `Evidence`, `Shot`, `Performance Signals`).
3. **Audience (`/analyze/audience`)**: Aggregate recency segments, non-exclusive overlapping topic cohorts (`>100%` valid without pie charts), privacy-suppressed (`<100`) cohorts, anonymized comment themes (`~0.13%` commenter scope disclosure), and aggregate journeys.
4. **Opportunities (`/analyze/opportunities`)**: Matched-cohort Outlier Explorer (`1.69×`), Ranked Evidence-Linked Opportunity Matrix, Content DNA feature comparison, and public `Channels → Competitors` benchmarks (`privateCtrAvailability: 'unavailable'`).
5. **Experiments (`/analyze/experiments`)**: Design-classified Experimentation Lab (`platform-managed`, `randomized-parallel`, `sequential-switchback`, `pre-post`) demonstrating `supported`, `inconclusive` (higher secondary CTR does not win when primary APV% drops), and `invalid` (blocked by Scientific Accuracy Guardrail on `CLM-04`).
6. **Learning (`/analyze/learning`)**: Scoped, versioned, supersedable, and retractable Learning Registry with **Learning Drift Sentinel**, interactive Applicability Scope Checker, Conditional Creative Playbooks, and Application History.

All 10 signature inspectors (`AI Analyst Council`, `Metric Passport`, `Evidence Passport`, `Matched Baseline Inspector`, `Data Quality Observatory`, `Confounder Inspector`, `Content DNA`, `Creative Decision Lineage`, `Skills & Platform Passports`, and `Action Proposal Gateway`) live inside the contextual Right Inspector Drawer.

## 3. Verification Commands

```powershell
npm run check
npm run lint
npm run format:check
npm test
npm run build
$env:VAS_BROWSER_MODE='preview'; npm run test:analyze:browser
$env:NO_COLOR='1'; $env:FORCE_COLOR='0'; npm run test:routes
```
