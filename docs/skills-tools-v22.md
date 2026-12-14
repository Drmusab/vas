# VAS AI System — Skills & Tools V22 (`SKT-V22`)

## Capability Engineering, Scoped Certification & Intelligent Resolution Workbench

`Skills & Tools V22` upgrades **Workspace → AI System → Skills & Tools** (`/ai-system/skills-tools`) in place into the canonical frontend **Capability Operating System** for Video Agent Studio (VAS).

### Architectural Boundaries & In-Place Reconciliation

- **Single Canonical Capability Layer (`src/lib/ai-system/domain.ts` + `src/lib/ai-system/skills-tools-v22-domain.ts`):** Reconciles `CapabilityIdentity` (`CapabilityDefinition`) and `CapabilityRevision` in place on top of `AI System V20` (`AIS-V20`) and `Agents V21` (`AGT-V21`) without duplicating agent registries, permission evaluators, model routers, or workflow builders.
- **Orthogonal Maturity Separation:** Distinguishes `Discovered` ≠ `Structurally Valid` ≠ `Runtime Tested` ≠ `Scoped Certification` ≠ `Revision State` ≠ `Operational Availability` ≠ `Task Authorized` (`ExecutionGrant`), eliminating aggregate readiness percentages (`Readiness: 62%`) and conflated script-to-tool counts (`298` script folders ≠ `8` registered executable tool operations).
- **Skills Map Snapshot Honesty (`2026-09-07`):** Preserves the `306`-skill, `12`-stage, `1,932`-script, `6,368`-file, `95.5/100` structural audit snapshot (`References: 300`, `Scripts: 298`, `Tests: 296`, `Agent metadata: 259`, `Schemas: 228`, `Examples: 196`, `Assets: 9`) and accounts for all `274` historical findings (`264` across 6 reported categories + `10` `other_unclassified_in_snapshot`).

### Eight Contextual Workbench Modes (`/ai-system/skills-tools`)

1. **Atlas:** 12-stage lifecycle coverage (`Skills / Scripts / Findings`), 7-component coverage honesty matrix, snapshot SHA-256 provenance, and the Section 28 Media Production Capability Group.
2. **Registry:** Multi-axis discovery, search, filtering, exact revision selection, Compatibility Alias Resolver (`generated-media-review` vs blocked ambiguous `media-handoff-router`), and 4-path Skill Creation Studio / Untrusted Import boundary.
3. **Engineering:** Skill DNA (`generated-media-review-skill@v1.3-demo`), local draft branching & Undo/Redo, sanitized `SKILL.md` preview, deterministic Instruction Linter (`confirmed-structural` vs `suspected-semantic`), Input/Output/Failure Contract Designer, local Contract Sandbox (`blocked_by_missing_ingest`, `unsupported` schema constructs), Package Explorer (`48` inert script paths + `.exe` binary block on `audience-avatar`), and 4-Level Progressive Skill Loading preview.
4. **Tool Ops:** Curated executable `ToolOperation` catalog (`8` operations, zero fabricated runtime latency), 7-dimension `CapabilityEffectProfile`, and non-idempotent `unknown_outcome` retry/cancellation safety guards.
5. **Certification:** 10-checkpoint Qualification Passport across 5 purposes (`configuration`, `evaluation-request`, `certification-review`, `release`, `task-resolution`), modality/runtime/consumer-scoped `CapabilityCertification` (`image/png`, `image/webp`), expiration checks, non-inheritance across revisions, and read-only Evidence Ledger.
6. **Dependency:** Version-pinned dependency graph & accessible table, mandatory `requires` cycle detection (`cycle-alpha <-> cycle-beta`) distinguished from harmless reciprocal peer links, and workspace-redacted Consumer Blast Radius.
7. **Maintenance:** Prioritized Audit Queue, Canonical Identity Collision Detector, Section 18 Explainable Jaccard Overlap Detector (`generated-media-review-skill` vs `external-media-quality-review-skill` and `media-tool-handoff-router-skill` vs `media-production-handoff-router-skill`), 14-dimension Capability Genome Diff & Directional Schema Drift, and stale-guarded Consumer Migration proposals.
8. **Resolution:** 12-step Intelligent Capability Resolver enforcing mandatory hard gates before ordinal ranking, returning `authorizationRequired: true` on eligible selection proposals or an explicit `CapabilityResolutionGapReport` with qualified alternatives when blocked.

### Verification

- Unit suite: `node --test verification/skills-tools-v22.test.ts` (**8 / 8** suites passing; **466 / 466** repository unit tests passing via `npm test`, covering Sections 4–31, Section 28 16-step slice, and Edge Cases `SKT-01`–`SKT-24`).
- Headless multi-viewport browser QA: `npm run test:skills-tools-v22:browser` (**10 / 10** checks passing across `1920x1080`, `1440x900`, `1280x800`, and `960x640` with 0 uncaught runtime errors, 0 off-origin network requests, and zero horizontal page overflow).
- Regression verification: `npm run test:ai-system:browser` (**15 / 15**), `npm run test:agents-v21:browser` (**10 / 10**), `npm run test:routes` (**82 / 82** HTTP route shells), `npm run test:nav-v7:browser` (**20 / 20**), `npm run check` (0 errors, 0 warnings), `npm run lint` (0 errors, 0 warnings), `npm run format:check`, and `npm run build`.
