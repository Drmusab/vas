# VAS Analyze — Audience V17 (`AUD-V17`)

**Module:** `Workspace → Analyze → Audience` (`/analyze/audience`)  
**Parent Module:** VAS Analyze V14  
**Implementation Scope:** Strictly Frontend-Only (Svelte 5 Runes + SvelteKit Static Adapter + TypeScript `strict: true` + Tailwind CSS v4)  
**Deferred Backend Gate:** `AUD-DATA-00` (Future Audience Report Availability, Privacy & Survey Integration Gate)

---

## 1. Purpose & Architectural Position

Audience V17 upgrades `/analyze/audience` in place into the **Evidence-Aware Audience Relationship, Needs & Affinity Intelligence Workbench**. It answers who is reaching and returning to published content, what vocal commenters explicitly ask for across languages, how topic/format preferences index relative to reference populations, and where observed audience signals align or conflict with intended Strategy assumptions — without duplicating top-level navigation, fabricating viewer personas, tracking individuals, or mutating upstream VAS modules.

---

## 2. Methodological Corrections Over Static Reference Mockups

1. **Population Partition Integrity Guard (`validatePartitionIntegrity`)**:
   - Proportional 100% Donut / Stacked visuals are enabled **only** for verified mutually exclusive and collectively exhaustive cohorts sharing the exact snapshot and denominator (`100,000` monthly YouTube viewers: `New = 62,000 [62.0%]`, `Casual = 24,000 [24.0%]`, `Regular = 14,000 [14.0%]`).
   - Overlapping cohorts (`Returning Viewers = 38,000`, `Series Followers = 22,640`), feedback-unit cohorts (`Practical-Example Seekers = 86/420`), and privacy-suppressed slices (`<100`, `n = 42` hidden) are strictly excluded from 100% composition charts.
2. **Population Share (`pp`) vs. Relative Growth (`%`) & Anti-Migration Guard**:
   - `compareAudienceSnapshots()` separates `Regular Viewers` `+4.0 pp` population-share change (`10.0% → 14.0%`) from `+40.0%` relative count growth (`10,000 → 14,000`), blocks incompatible cohort definition shifts (`yt-reg-v1 → yt-reg-v2`), and prohibits individual viewer migration claims (zero Sankey flows).
3. **Sample-Denominator Honesty & Multilingual Voice Review**:
   - `420` sampled comments across `18` publications (`368` distinct commenters = `0.37%` of `100,000` monthly viewers; `99.63%` silent audience unobserved).
   - Preserves redacted English, Modern Standard Arabic (`ar-msa`), Iraqi Arabic (`ar-iraqi`), and AR–EN code-switched excerpts (`dir="auto"`), duplicate cluster collapse, sarcasm ambiguity flags, and non-destructive translation/classification review.
4. **Denominator-Safe Relative Affinity (`calculateAffinityIndex`)**:
   - `300/1,000 (30.0%) ÷ 800/4,000 (20.0%) = 1.50×`, blocking `0%` reference rates (`undefined-reference-rate`, never `Infinity`), preserving unobserved cells, and distinguishing `Relative Engagement Ratio` from `Relative Interest Affinity`.
5. **Measured Relationship Axes, Qualitative Strategy Alignment & Contradictions**:
   - Plots `(Saves + Comments) per 1,000 Views` vs `% with ≥2 Sessions` (never `"Loyalty"`), uses qualitative Strategy alignment statuses (`aligned`, `possible-mismatch`, `stale` on `v1.9` vs `v2.3` — zero fake `92%` bars), and preserves opposing desires including co-occurring single-comment requests (`fb-04-dual`).

---

## 3. File Inventory

- `src/lib/analyze/audience-v17-domain.ts` — Typed Audience V17 contracts, 9-role council types, 9-destination bridge map, and `FUTURE_AUDIENCE_DATA_GATE` (`AUD-DATA-00`).
- `src/lib/analyze/audience-v17-engine.ts` — 27 pure deterministic TypeScript validation, share, voice, JTBD, affinity, alignment, contradiction, coverage, drift, and handoff functions.
- `src/lib/analyze/audience-v17-fixtures.ts` — Canonical Datasets A–E + 23 edge cases across `VAS`, `vas-workspace`, and `empty-analyze-ws`.
- `src/lib/analyze/{domain,engines,fixtures,skills-platforms,workspace.svelte}.ts` — Exports, 7 candidate skills + 10 verified script contracts + 6 capability gaps + 9 council profiles, and reactive `$state`/`$derived` store + Undo/Redo.
- `src/lib/components/analyze/audience/{AudienceWorkbenchToolbar,AudienceCohortAtlasPanel,AudienceVoiceNeedsPanel,AudienceComparativeAlignmentPanel,AudienceEvidenceInspector}.svelte` — Modular V17 workbench UI & contextual inspector.
- `src/lib/components/analyze/{AudienceView,AnalyzeShell,AnalyzeRightInspector}.svelte` — In-place `/analyze/audience` integration.
- `verification/{audience-v17.test.ts,audience-v17-browser-smoke.mjs}` — Unit & 4-viewport headless Chrome verification suites.
