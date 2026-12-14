# VAS AI System — Agents V21 (`AGT-V21`)

## Governed Agent Engineering, Dynamic Councils & Intelligence Lifecycle Workbench

`Agents V21` upgrades **Workspace → AI System → Agents** (`/ai-system/agents`) into the canonical frontend engineering workbench for reusable agent definitions across Video Agent Studio (VAS).

### Architectural Boundaries & V20 Reconciliation

- **Single Canonical Domain Layer (`src/lib/ai-system/domain.ts` + `src/lib/ai-system/agents-v21-domain.ts`):** Reconciles and extends AI System V20 `AgentDefinition` and `AgentRevision` in place rather than creating parallel registries, permission evaluators, model routers, or workflow builders.
- **Lifecycle vs. Availability vs. Runtime Separation:** Separates configuration lifecycle (`AgentRevisionState`: `draft`, `prototype`, `under-review`, `approved`, `released`, `rejected`, `superseded`) from operational availability (`AgentAvailability`: `enabled`, `disabled`, `quarantined`, `deprecated`, `retired`) and Flight Recorder run state (`AgentRun`).
- **One Agent Definition — Multiple Governed Consumers:** Version-pinned `AgentConsumerBinding` references connect `Script`, `Media Intelligence`, `Creative Workflows`, `Production Plan`, `Studio`, `Series Studio`, and `Analyze` without duplicating agent definitions or silently migrating pinned consumers on a new default release.
- **Delegated Control-Plane Authority:** Skills & Tools owns capabilities; Models owns routing (`routeModelRequest`); Context & Memory owns packet assembly (`filterAuthorizedContext`); Governance owns permissions (`evaluatePermissionPolicy`); Evolution Lab owns behavioral evaluation and release gates (`evaluateMandatoryReleaseGates`).

### Five Contextual Workbench Modes (`/ai-system/agents`)

1. **Registry:** Multi-axis search, filtering (`family`, `lifecycle`, `availability`, `capability`, `consumer`, `dependency-health`), sorting, List/Grid toggle, and explicit zero-match empty state (`Fixture U`).
2. **Architect:** 14-layer progressive Agent DNA inspector, structured `AgentMission` contract (`purpose`, `responsibilityIds`, `responsibilities`, `nonGoals`, `qualityRequirements`, `escalationConditions`, `failureBehavior`, `applicableDomains`), deterministic Mission Linter (`LINT-*`), Capability Binding Preflight & Skills Map Browser, `MediaReviewRequest` / `MediaReviewReport` contracts, Governance policy-change proposals, Agent Creation Studio (5 methods), and untrusted Manifest Import/Export (`Fixture I`).
3. **Relationship:** Read-only radial SVG + accessible relationship table (`declared` vs `inferred`), 11-dimension Cross-Agent Capability Matrix, explainable Jaccard Overlap Detector (`4 / 7 = 57.14%` for `AGT-014` vs `AGT-017` without fake `0.72` scores or zero-imputed behavioral gaps), Capability Gap Detector (6-step recommendation order), and Boundary Collision Detector.
4. **Council:** 11 Role Blueprints (`inheritsExecutionGrants: false`), reusable `CouncilProfile` records, Minimum Sufficient Council Composer (single-agent minimality, independence checks `Fixture L`, quarantine exclusions `Fixture R`), and Structured Handoff & 9-Way Delegation Intersection Validator (`Fixtures J & K`).
5. **Compare:** 14-dimension Agent DNA Revision Diff (`breaking` & `security-sensitive` classifications, `Fixture O`), 4-purpose 10-dimension Agent Readiness Passport (`configuration`, `evaluation-request`, `release`, `simulated-invocation` — zero fake `96%` percentages), Consumer Atlas with foreign-workspace redaction, Safe Consumer Migration (`Fixtures P & T`), Replacement Advisor (`Fixture S`), and Non-Destructive Retirement Planner.

### Verification

- Unit suite: `node --test verification/agents-v21.test.ts` (**8 / 8** suites passing; **458 / 458** repository unit tests passing via `npm test`, covering Sections 46.1–46.9 and Mandatory Fixture Scenarios `A–U`).
- Headless multi-viewport browser QA: `npm run test:agents-v21:browser` (**10 / 10** checks passing across `1920x1080`, `1440x900`, `1280x800`, and `960x640` with 0 uncaught runtime errors, 0 off-origin network requests, and zero horizontal page overflow).
- Regression verification: `npm run test:ai-system:browser` (**15 / 15**), `npm run test:routes` (**82 / 82** HTTP route shells), `npm run test:nav-v7:browser` (**20 / 20**), `npm run check` (0 errors, 0 warnings), `npm run lint` (0 errors, 0 warnings), `npm run format:check`, and `npm run build`.
