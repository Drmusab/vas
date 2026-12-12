# Production Plan / Readiness V7

Open **Pre-Production → Production Plan → Readiness**. The opening gate evaluates **Start Editing in Studio** under **Studio Handoff v2.4** for the _Correlation vs Causation_ demonstration. Scene 04 has an archive-rights blocker. The editor may request project setup, cleared asset organization, unaffected scene editing and internal rough cuts. The opening evaluation is unsigned.

To exercise the workflow, open **Authorize / Update**, review the selected operations, enter a rationale, confirm and request authorization. Select **Mara Ellis · Executive producer** and confirm the local approval. Open the passport or handoff preview to inspect the exact permissions. Under **Evidence Drift Sentinel → Inspect changes**, observe a cosmetic description edit, then a material script revision. The first preserves the permission. The second disables handoff and keeps the signed passport available for inspection.

## A. Repository audit

The previous Readiness URL resolved through the generic section renderer. It had no gate controls, policy evaluator, approver model or receipt store to migrate. The five architecture and build-ledger files named in the brief were absent from this checkout. Existing module reports, SvelteKit routes, the sidebar configuration, shared panel, Script revision helpers, Blueprint compiler, Runway manifest writer, skills registry and browser harness provided the integration points.

The prior navigation still listed Resources alongside Blueprint, Runway and Readiness. V7 specifies three destinations. The sidebar now exposes those three. The former Resources URL redirects to Runway, which already presents capacity snapshots. Blueprint and Runway retain their upstream responsibilities. The existing Script, Storyboard and Shot List data models have module-specific revisions, with no shared read-through receipt provider.

## B. Architecture decisions

- **Policy and evidence.** A pure TypeScript evaluator takes a target, versioned policy, read-only evidence, capability data and an explicit clock. It matches the project, module, entity, evidence type and scope before checking source revision, normalized material fields, verification time and expiry. Conflicting applicable receipts require review. A local attestation keeps its own provenance.
- **Scope.** Each operation declares its asset or scene scopes, requirements and prerequisite operations. The evaluator traverses prerequisites and excludes dependent work when a rule blocks. Unknown links and cycles fail closed. The archive and captioned archive cut are excluded together. External distribution and release are prohibited by the editing policy.
- **Authorization.** Eligibility produces a proposed scope. A separate request records the chosen subset and rationale. Sign-off binds the request to the evaluated inputs, the permitted reviewer roles, the exact scope and an expiry. All required roles must sign. Waivers require a permitted reviewer, policy, rule, evidence version, scope, reason and validity limit. Their receipt preserves the original evidence result.
- **History and drift.** Frozen evaluation, policy and decision records retain their inputs or references. The effective decision is derived separately. Material changes cancel pending reviews and invalidate affected approvals. Cosmetic description changes retain validity. Draft undo/redo covers scope, notes, policy options and waiver proposals. It cannot undo signed records.
- **Module integration.** The scientific project is a deterministic fixture with explicitly labeled evidence. Importing actual JSON opens a separate gate for internal package review. The adapter matches an approved Runway baseline to the exact compiled Blueprint package and project, validates the Readiness payloads and keeps real upstream IDs. A package intake decision authorizes only inspection of those records.

## C. Implemented features

| Surface                         | Behavior                                                                                                                                                                                                                                                   |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gate Navigator and matrix       | Six gate targets, target-specific evidence and decision states, search, sorting, requirement and evidence views, source inspection and blocker filters.                                                                                                    |
| Decision Inspector and passport | Technical eligibility, sign-off state, scoped reasons, allowed and prohibited operations, evidence IDs, revisions, local signatures, expiry, historical decision inspection and JSON export.                                                               |
| Blocker Resolution Dock         | Groups equivalent corrective actions, orders shared prerequisites, identifies owner and upstream reference, distinguishes advisory findings and identifies cases requiring manual routing.                                                                 |
| Policy workshop                 | Six production templates, additional review-role and conditional-scope settings, dry-run outcomes, rule/role diffs and immutable versions. Applying changes requires confirmation.                                                                         |
| Drift Sentinel and audit        | Cosmetic and material script changes, Blueprint or Runway revisions, replaced or conflicting rights evidence, missing Studio capability data and clock advance. Events preserve associated gate, revision, actor and receipt references.                   |
| Handoff probe                   | Compares supplied media types, assets, schema, deliverables, tracks, audio, frame rate, resolution and execution features. A current signed scope is required to download a handoff preview.                                                               |
| Skill descriptors               | Nine registry-backed mappings across the applicable gates. Each provides a simulated suggestion tied to a rule and its evidence. The source snapshot is dated 7 September 2026 and records 306 skills, 12 stages, 1,932 scripts and 274 registry findings. |
| Review sessions                 | Includes signed and unsigned decisions, restricted roles, expired approvals, missing or contradictory evidence, scope exceptions and unsupported policies. Practice sessions and imported packages keep separate local histories.                          |

## D. Files changed

| Kind                    | Files                                                                                                                                                                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New domain code         | `src/lib/readiness/models.ts`, `catalog.ts`, `engine.ts`, `repository.ts`, `intake.ts`, `advisors.ts`, `workspace.svelte.ts` and `workspace.css`.                                                                                              |
| New interface           | `Workspace.svelte`, `Navigator.svelte`, `Inspector.svelte`, `Lower.svelte`, `Dialog.svelte` and `Badge.svelte` in `src/lib/components/pre-production/readiness/`.                                                                              |
| New routes              | `src/routes/pre-production/production-plan/readiness/+page.svelte` and the compatibility redirect at `src/routes/pre-production/production-plan/resources/+page.ts`.                                                                           |
| Modified                | `src/lib/data/navigation.ts`, `package.json`, `README.md` and `verification/README.md`.                                                                                                                                                        |
| Verification and report | `verification/readiness-state.test.ts`, `verification/readiness-browser-smoke.mjs`, [browser results](../verification/readiness-browser-results.json), [captures](../verification/screenshots/readiness-v7/) and this report.                  |
| Reused                  | Existing application shell, shared `WorkspacePanel.svelte`, Script clone/freeze helpers, Runway's compiled-contract reader, Blueprint and Runway manifest writers, generated research skill registry, route suite and isolated Chrome harness. |

No existing source files were deleted.

## E. Verification

- `node --test verification/readiness-state.test.ts` passed all 15 focused tests. They cover eligibility, scope dependencies, hard stops, receipt provenance, expiry, role checks, multiple signatures, immutable decisions, waivers, drift, conflicting evidence, policy dry runs, blocker ordering, capability mismatches and paired Blueprint/Runway manifests.
- `npm test` passed all 350 repository tests. `npm run check` reported zero errors and zero warnings. `npm run lint` and `npm run format:check` passed. An initial lint run identified one redundant status initializer, which was removed before the final checks.
- `npm run build` produced the static site. `npm run test:routes` passed all 44 route shell checks. The production browser also followed the former Resources address to Runway.
- With `$env:VAS_BROWSER_MODE='preview'` set in PowerShell, `npm run test:readiness:browser` passed 32 checks against the static build. The suite followed the restricted editing decision through sign-off, JSON download, cosmetic change and material invalidation. It also exercised a scoped waiver, compared policy revisions, imported real paired manifests, checked the compact keyboard drawer and verified zero off-origin requests, API calls or uncaught browser errors. [Recorded results](../verification/readiness-browser-results.json)
- Captures cover the [unsigned gate](../verification/screenshots/readiness-v7/readiness-1440.png), [authorized desktop workspace](../verification/screenshots/readiness-v7/readiness-overview.png), [960-pixel matrix](../verification/screenshots/readiness-v7/readiness-960.png) and [compact inspector](../verification/screenshots/readiness-v7/inspector-960.png).

## F. Known limitations

Approvers are local identities. The audit and approvals last for the browser session. JSON exports preserve a record for review. They do not carry authenticated permissions into another application. Reloading clears the working session.

The imported package gate accepts the existing Blueprint and Runway Readiness export formats. Other module receipts, observed source edits, usage rights and Studio capabilities are supplied fixtures. Clock advance and expiry use the explicit simulation clock. The capability check validates declared compatibility without launching an editor. The blocker list uses dependency ordering and makes no cost or scheduling optimization claim.

The templates cover the stated production workflows and exact role requirements. Trusted revocations, concurrent sign-offs, cross-user access, persistent audit retention and live Studio invocation require separate infrastructure. The UI has desktop and compact keyboard coverage. Physical touch devices and assistive-technology combinations require further validation.

## G. Next engineering gate

Agree a versioned evidence contract with the Script, Library and Studio owners. Exercise one real Scene 04 clearance change through receipt replacement, affected-operation discovery and revocation of a prior scoped decision. This would validate the asset and operation references before connecting trusted identities or persistent authorization.
