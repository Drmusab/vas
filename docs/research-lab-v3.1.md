# Research Lab V3.1 — Gate A implementation

## Architecture audit and modification plan

The current checkout is a Svelte 5 / SvelteKit frontend with strict TypeScript, Tailwind 4, Lucide, a static adapter, and the existing VAS shell. Ideas Lab already has canonical local models and reviewed mock workflows. Research currently consists of navigation shells. There is no Research service, Tauri/Rust source, executable Skill Registry, persistent evidence database, or provider connection in this checkout. The requested PROJECT_CONTEXT.md, ARCHITECTURE.md, ARCHITECTURE_DECISIONS.md, IMPLEMENTATION_PLAN.md and BUILD_LEDGER.md were not present; their contents are not assumed.

Retain the global Sidebar, Topbar, Icon wrapper, approved dark slate/teal tokens, Ideas Lab, sibling routes and Series Studio shells. Extend Research in its existing position with seven authoritative destinations. Preserve the old news-desk address as a Discovery alias and the existing sources-evidence address. Use local contextual tabs only.

Establish canonical Research models, deterministic domain-neutral fixtures, pure event/provenance/approval helpers and typed mock adapters before wiring seven views to a single Research layout-owned Svelte store. Use immutable source snapshots and explicit evidence relationships. Keep source credibility, evidence quality, independence, claim support and editorial decisions separate. Add shared Council, density modes, narrow-window drawers and reviewed handoff previews. Gate A does not execute skill scripts or integrate external providers.

The supplied Skills Map is a historical 2026-09-07 snapshot: 306 skills across 12 lifecycle stages; Discovery Research has 91 records, 658 script references and 103 audit findings. Its registry scores and prototype labels are not execution manifests. Import available metadata with provenance and keep missing runtime/schema/dependency information explicitly unknown.

## Unified frontend specification

The existing Sidebar is authoritative. Research Overview lives at `/pre-production/research`; its children are `discovery`, `sources-evidence`, `skills`, `runs`, `synthesis`, and `vaults`. The legacy `news-desk` route resolves to Discovery. The global production indicator is a read-only ordered list: Ideas → Research → Script → Storyboard → Shot List → Production Plan. It never navigates between Research views or changes production status.

Overview contains project-wide counts and readiness. Discovery owns query composition, nine lenses, local query history, filters, source metadata/comparison, bookmarks, collection and question association. Sources & Evidence owns immutable source/span inspection, extraction, evidence relationships, editorial decisions, Claim Challenge, source lineage and revision impact. Skills owns the historical registry catalog, taxonomy, phase mapping, manifest inspection, selection and local configuration previews. Runs owns requests, budgets, deterministic event simulation and journals. Synthesis owns findings, uncertainty, creative hypotheses, source-backed script foundations, Evidence-to-Scene concepts and reviewed handoff previews. Vaults presents the same canonical records through core/smart collections, searches, grid/list views, provenance inspection, snapshots and JSON exports.

The reusable Research Council provides contextual Agents, Skills, Runs, Findings and Approvals. Supporting content becomes a drawer below 1440px. Comfortable/Compact density changes spacing while retaining the same records and controls. Labels, text statuses, native selects, keyboard-operable buttons and a native handoff dialog supplement color.

## Canonical contracts and data flow

`src/lib/research/models.ts` defines the workspace/project, question/query, source/snapshot/span, evidence, claim/relation/validation decision, finding/insight, skill/manifest/configuration/execution, agent/tool, request/run/event, review/gap/note, visual/dossier/collection, research snapshot, production artifact/handoff, challenge and revision-impact contracts. `ResearchSearchProvider`, `ResearchExecutionAdapter` and `ResearchRepository` are replaceable seams. Frontend components consume these contracts; vendor response shapes do not enter the views.

Each Research route shares one layout-owned `ResearchStore`, created per layout instance. It is not a server-global singleton. Project and source selections carry across sibling views. Project switching resets transient inspectors and limits operations to that project's records. Browser persistence validates field shapes, reference ownership, provenance cycles and journal projections before hydration. Invalid stored data is left intact and is not overwritten by fixture fallback. Browser storage is a local prototype, not the future durable evidence database.

The source chain is Source → immutable SourceSnapshot → located SourceSpan → EvidenceItem → ClaimEvidenceLink → Claim → Finding → ProductionArtifact/Handoff. A source has credibility metadata; evidence has its own quality and editorial review; a link has a relationship and review; claims have manual validation decisions. None is inferred from registry score, source credibility, or a raw source count. Derivative publications share an independence group with their original observation. UI independence counts include supporting groups only, and the lineage view exposes contextual/conflicting evidence separately.

Manual claim review requires located support and a rationale. Evidence editorial review is a separate action and records a local audit note. Claim Challenge creates a proposal containing support, counter-evidence, weaknesses, missing information and recommendations. It never changes the selected claim or production text.

Source revision appends a snapshot and span. Existing evidence continues to reference its old version. Impact records identify affected claims, findings, dossiers and illustrative idea/script/scene/episode/plan references. Dependents are flagged for review; titles and approved production content are preserved. Handoffs capture claim and finding revisions, evidence relationships and review state, historical snapshot IDs, limitations and approval state. Stale or incomplete previews cannot be approved. Local approval keeps `applied: false`.

## Fixtures and registry provenance

`createResearchFixtures()` returns a reproducible graph for Virtual Assistant Systems (primary technical case), CT interpretation (secondary medical education case), and Apollo Mission Control (historical case). Each includes original and derivative sources, a separate independent source, immutable v1/v2 examples, support/context/contradiction links, findings, gaps, visual rights marked unverified, a dossier, collection, production dependencies, a stable review-paused simulated run and a pending Script handoff. Fixture citations, quotations and decisions are synthetic demonstration content, not a factual research bibliography or medical guidance. Their source URLs are not invented.

The metadata-only importer is `verification/import-skills-map.mjs`. It records the supplied absolute source path, generation date and SHA-256 (`efcde1634b7e644f0f522c54619617b0e4bf896d02dec3569da1182b46373b62`). `registry.generated.ts` preserves all 306 canonical identifiers, 12 lifecycle stages, 1,932 script references and 274 audit findings. The six operational skill phases are a view over that taxonomy, not a replacement. Runtime, version, schemas, dependencies and executable readiness remain unknown. No referenced script is opened or executed by the application. There is no bulk enablement of the 91 Discovery Research records.

## Deterministic run simulation

Runs use explicit Advance controls, not timers or synthetic live progress. The completion, review, blocked and failure scenarios emit structured version-1 events. Cancellation is terminal. Events validate identity, schema, payload and sequence; duplicate/stale events are idempotent, gaps require resynchronization, invalid phase skips are rejected, and late events cannot revive terminal runs. Replay rebuilds the projection from the retained ordered journal; resynchronization exercises duplicate-safe delivery. Budget fields and permissions are previews with `enforced: false`, and token/cost figures remain unknown. Agents, skills, tools, runs and events retain separate identities. Completed simulations reference existing fixture findings and do not manufacture verified claims.

## Files changed and reused

- Reused the global VAS layout, Sidebar, Topbar, Icon wrapper, app tokens, source assets, Ideas Lab and unrelated page shells. The Sidebar/Topbar received Research destinations and contextual labels/search entries.
- Added `src/lib/research/` for contracts, registry, fixtures, pure provenance/event helpers, typed mock services, layout-owned state, route metadata and feature-scoped styles.
- Added `src/lib/components/pre-production/research/` for seven views, shared shell/Council, handoff dialog and Evidence-to-Scene preview.
- Added the Research layout, overview and child route dispatcher under `src/routes/pre-production/research/`.
- Extended package verification scopes, route smoke checks and TypeScript import support; added registry/domain regressions and this report. No runtime dependencies were added for Research.

## Integration boundaries and deferred work

The detailed [Gates B–E integration blueprint](research-integration-blueprint.md) covers Rust/Tauri IPC, provider normalization, durable VAS-owned storage, isolated skill execution, event persistence and approved production integration. It is a design for future work, not implemented backend code. Vane is an optional first provider candidate; Scira is an architectural/UX reference. Neither application has been cloned, installed, connected or bundled.

Gate B requires a pinned Vane version, verified API/stream/cancellation contract, provider normalization tests, local lifecycle/resource benchmarks, and license/packaging/dependency review. Durable storage, executable manifests, worker isolation, actual web/model calls, live Claim Challenge, asset licensing, cross-module writes and Tauri packaging remain deferred to their respective gates.

## Verification

Executed on 2026-11-15:

- `npm run check`: zero errors and warnings, including Svelte accessibility diagnostics.
- `npm run lint` and `npm run format:check`: passed across Ideas, shared shell and Research scopes. The ESLint configuration now parses Svelte TypeScript rune modules correctly.
- `npm test`: all 46 regressions passed (20 existing Ideas, 20 Research state/event/provenance, 6 registry/import tests).
- `VAS_SMOKE_PORT=5174 node verification/routes-smoke.mjs`: all 24 HTTP route-shell checks passed, including all seven Research destinations, the legacy alias and existing siblings. This command used the running local development preview.
- Manual browser verification: all 34 recorded assertions passed at 1440×1000 and 960×640. Coverage includes source/query continuity, independent evidence and claim review, Challenge, real registry metadata/configuration, run review/blocked/cancel/replay/resync, local handoff approval and stale-source blocking, source revisions, scene-note provenance, collections/snapshots, project switching, persistence, density, keyboard focus/Escape and existing Ideas Board navigation. No warnings or errors appeared in the verified preview's browser console.
- `npm run build`: passed using the static adapter; output is in `build/`. The first sandboxed attempt hit EPERM on generated SvelteKit output. The authorized build with filesystem access succeeded. Production output was compiled, not separately visually verified.

Browser evidence is in [research-browser-results.json](../verification/research-browser-results.json), with screenshots under [screenshots/research-v3.1](../verification/screenshots/research-v3.1/). All seven views stayed within the 960px document width; large evidence tables scroll internally. The temporary preview's local records include the explicitly simulated verification actions. No real research or downstream content was changed.

Compiler accessibility diagnostics were supplemented by manual keyboard and responsive checks; this is not a WCAG certification or backend security audit. No real provider, executable skill, native desktop package or external service was tested. The implementation remains Gate A, with the integration blueprint identifying the next gate's prerequisites.
