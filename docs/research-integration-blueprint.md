# Research Lab integration blueprint

Status: Gate A frontend boundaries implemented; Gates B–E remain future work. Reviewed against the supplied Research Lab V3.1 specification on 2026-11-14.

This document describes how the existing frontend can acquire research services while VAS continues to own projects, sources, evidence, claims, findings, journals and production decisions. It records an integration plan, not a provider, Rust, Tauri or skill-runtime implementation.

## Implemented Gate A boundary

The current checkout contains the Svelte 5 / SvelteKit frontend. A Tauri/Rust application, database, provider process and executable research runtime are absent from this checkout. The intended Tauri 2 desktop boundary remains future work.

The seven Research Lab views share one layout-owned `ResearchStore`. Components use the same selected project, source and canonical records. The global sidebar remains the authoritative page navigation. Production-stage indicators are read-only summaries; the research run pipeline is a separate lifecycle.

The integration seams are already represented in code:

- [models.ts](../src/lib/research/models.ts) defines project, query, source, snapshot, span, evidence, claim/link, decision, finding, insight, agent, tool, skill, execution, run/event, vault and production-handoff contracts.
- [services.ts](../src/lib/research/services.ts) implements `ResearchSearchProvider` and `ResearchExecutionAdapter` with local fixtures. Search performs deterministic token matching over existing source records. Run advancement produces deterministic local events and refers to existing fixture findings.
- [research.state.svelte.ts](../src/lib/research/research.state.svelte.ts) owns frontend orchestration, contextual selection, proposal review and browser-local persistence. It supplies plain snapshots to domain helpers and adapters. Browser storage is a preview persistence mechanism, not a transactional research database or credential store.
- [events.ts](../src/lib/research/events.ts) validates event/request shapes, project references and resource-budget fields; applies ordered events; copies incoming journal values; and supports idempotence and projection replay.
- [domain.ts](../src/lib/research/domain.ts) resolves evidence provenance, distinguishes independent observation groups, records explicit claim reviews, captures handoff review metadata, creates append-only source revisions and validates stored canonical relationships.
- [registry.generated.ts](../src/lib/research/registry.generated.ts) imports the supplied Skills Map's historical metadata. The importer preserves all 306 IDs, 12 lifecycle stages and 1,932 script references with the source SHA-256. Discovery Research accounts for 91 skills, 658 script references and 103 historical findings. Script references are text metadata; no listed script is imported or executed.

The registry snapshot does not provide executable manifests, verified runtime versions, input/output schemas, dependencies, required capabilities or timeout declarations. Those fields remain unknown. Prototype entries are unverified; the supplied needs-repair entry is blocked. Six research-workflow phases and the small capability mapping are explicitly labeled frontend mappings, separate from the global 12-stage taxonomy.

Current skill configuration, selected permissions, agent configuration, run budgets and approvals are local simulation data. They do not connect a provider, grant operating-system permissions, verify a real-world claim or apply a downstream production change.

## Target ownership and integration path

The intended dependency direction is:

```text
VAS views and shared ResearchStore
  → versioned VAS service contracts
  → Tauri command/event adapter                     [future]
  → Rust research orchestrator                      [future]
      → search and retrieval provider adapters      [future]
      → controlled skill runners                    [future]
      → optional deep-research coordinators         [future]
  → VAS-owned repository and immutable source store [future]
  → reviewed production proposals and application   [future]
```

Provider-specific request/response bodies stay behind adapters. They must be normalized into VAS-owned identities and validated records before entering domain state. A provider may suggest candidates or evidence; it does not own canonical claim validation or edit a script, scene, episode or project.

The current `SearchRequest` / `SearchResult` types cover local discovery, and `ResearchRequest`, `ResearchRun` and `ResearchEvent` cover simulated execution. The reference-only `ResearchResult` envelope reserves project/run identity, sequence, status, artifact references, warnings and partial-result state. Its transport, durable repository APIs and concrete IPC command/event names must be validated and versioned when those integrations are implemented. No undocumented vendor endpoint or IPC command is assumed here.

## Gate B — Vane provider proof of concept

Evaluate an optional, separately running local Vane instance through a proposed `VaneSearchAdapter`. Keep the VAS shell, canonical store and source inspector intact.

1. Pin the upstream release or commit. Complete the license, dependency and packaging review below before reuse or distribution.
2. Inspect and exercise that pinned version's documented API. Record supported query/search modes, authentication, response schemas, streaming framing, cancellation and error behavior. Current VAS Web/Academic/Local labels must not imply unsupported provider modes.
3. Normalize provider results into source candidates with provider provenance, retrieval time, original identity, URL, citation data, limitations and partial-result warnings. Assign canonical source/snapshot IDs inside VAS when candidates are collected.
4. Test timeouts, explicit cancellation, empty results, malformed payloads, unavailable providers, rate limits, partial streams and reconnection. Use recorded contract fixtures and a reproducible live test setup.
5. Measure startup, idle and peak memory, latency, source quality, process shutdown and packaging cost. Compare keeping the service separate with a smaller independently implemented adapter/subsystem.

Rust should own approved provider startup and shutdown when the desktop boundary exists. Start services on demand, health-check readiness, limit concurrent operations and stop idle workers. The frontend must remain usable when an optional provider is unavailable.

Gate B exits only with a reproducible provider experiment and a recorded compatibility/operational decision. No Vane service, API adapter or provider benchmark has been run as part of Gate A.

## Gate C — Durable VAS evidence domain store

Replace preview persistence below the shared store with a VAS-owned repository. SQLite is a proposed metadata backend, not an installed dependency. Asynchronous IPC-backed reads, transactions and subscriptions will require an asynchronous repository boundary; the current synchronous mock `load`/`save` interface is not proof of durable compatibility.

The repository should enforce canonical IDs, workspace/project boundaries, unique source versions and foreign keys. Preserve separate source identity, immutable retrieved snapshots and located source spans. Store binary/document assets through a bounded artifact interface, with metadata, integrity hashes, retention and rights records.

Source updates append snapshots. Existing evidence continues to cite the version and locator actually used. Derivative reporting retains its ancestry and observation group; duplicate documents and repeated reporting must not be counted as independent studies or discarded merely because a publisher/domain is shared.

Persist evidence relationships and reviewer decisions independently from source credibility. Preserve historical claim/finding revisions, dossiers, production references and source revision impacts. Record migrations and recover from interrupted writes. Export and restoration must preserve provenance, journals and approval history.

Gate C exits with durable, traceable state and tested migrations, integrity checks, crash recovery and event persistence. Browser-local JSON does not satisfy this gate.

## Event and IPC contract

Gate A uses `schemaVersion: 1` with distinct `eventId`, `runId`, positive per-run `sequence`, `emittedAt`, `type` and typed `data`. The current union covers creation, phase advancement, review/block gates, resumption, warnings, cancellation, failure and completion. Runs follow Plan → Discover → Screen → Extract → Verify → Synthesize → Handoff.

The future Rust orchestrator should:

- Validate a versioned request and its canonical project/question/source/agent/skill references before scheduling. Resolve skill IDs from the validated catalog, not arbitrary filesystem paths.
- Assign authoritative per-run event sequences. Commit the event and associated domain writes transactionally before publishing an IPC notification. Treat delivery as potentially repeated; reducers remain idempotent by event identity.
- Negotiate supported schema versions. Reject or quarantine unsupported payloads with an explicit error. Test event/schema migrations; never silently reinterpret an unknown event as success.
- Order state by sequence, not arrival order or wall-clock timestamps. Ignore duplicate/stale projections, detect sequence gaps and fetch the journal after the last acknowledged sequence. Reconnect must recover missing events before advancing the projection.
- Keep projection replay separate from event execution. Replaying history must not repeat searches, rerun scripts, create new evidence or apply production changes.
- Preserve review, warning, failure and cancellation events. Terminal runs cannot be resurrected by late provider responses. A retry is a new attempt with a new identity and an explicit relationship to the previous attempt.

Current resynchronization re-applies the local journal idempotently; it does not contact a remote or Rust service. Replay reconstructs the run projection from its ordered journal. Incoming event values are copied so later caller mutations cannot rewrite retained history.

For a real worker, cancellation requires a request/acknowledgement protocol, propagation to provider calls and child tasks, bounded graceful shutdown and an audited forced termination path when needed. Add that distinction to a reviewed versioned contract. Gate A's immediate simulated `run.cancelled` event does not implement process cancellation.

IPC commands should be scoped to project/workspace context, carry correlation and idempotency identifiers, validate permissions and expose typed failures. Concrete command names, serialization limits, transport backpressure and service timeouts remain implementation decisions for the desktop integration gate.

## Gate D — Controlled skill runtime

Start with a small explicitly selected skill subset. Do not bulk-enable the 91 Discovery Research records or infer readiness from historical quality scores, filenames or the existence of tests/schema folders.

Each admitted skill needs a pinned manifest containing its actual version, allowlisted runtime, validated input/output schemas, dependency versions, declared capabilities, timeout/resource bounds and audit status. Verify dependencies and contracts in an isolated test environment before marking the skill ready. Preserve failed checks as typed readiness findings.

Future Python and TypeScript runners sit behind Rust orchestration. They must use approved entry points, bounded project/artifact access, isolated dependency environments and deny-by-default capabilities. Skill input content, retrieved webpages, documents and model responses are data; embedded instructions cannot grant permissions or choose arbitrary programs to run.

Enforce wall time, parallelism, source/depth limits, memory/CPU bounds and output-size limits outside the UI process. Track token/API costs when measured; retain unknown values when they are not available. Support cancellation, failure isolation, bounded retries and cleanup of temporary artifacts. A configured Research Council agent is distinct from an executable skill, an external tool and a particular run attempt.

Keep credentials out of localStorage and frontend configuration payloads. The desktop boundary must provide appropriate secure key storage, scoped Tauri permissions, file-access restrictions, sidecar allowlists and outbound network controls. Provider retrieval needs SSRF/redirect validation and explicit rules for approved local services. Document retention, cloud transmission, privacy and source/asset rights before enabling external access.

Gate D exits with an independently tested, limited skill set and enforceable permissions/resources. Gate A configuration checkboxes and numeric budgets remain unenforced proposal fields.

## Approval and immutable production provenance

The canonical chain is source → immutable snapshot → located span → evidence → claim/evidence relationship → validation decision → finding → proposed production contribution. Evidence may support one claim, contradict another and contextualize a third; do not flatten these relationships into a single reliability percentage.

Gate A handoffs capture project/destination, finding IDs and review revisions, claim validation revisions, source/snapshot IDs, evidence relationships, evidence review metadata, limitations and the proposed operation. A pending preview retains its original evidence basis. Approval checks reject changed claim/finding revisions, unapproved findings, changed relationships/reviews, missing provenance and unacknowledged dependent source revisions. Supplemental unreviewed evidence remains flagged; it cannot substitute for the reviewed supporting basis.

Source revision simulation appends a snapshot and flags affected evidence, claims, findings, dossiers and production references. It does not rewrite historical citations or production text. Acknowledgement and editorial approval are explicit local actions.

All Gate A handoffs remain `simulated: true` and `applied: false`, including locally approved previews. Future application must check the destination artifact's expected revision, permissions and approval at the time of application; write the accepted operation and provenance atomically; record an application receipt; and handle concurrent edits without silently replacing approved production content.

## Gate E — Deep research and production integration

Add Planner/Executor/Critic/Synthesizer coordination above the same adapters and VAS domain store. Evaluate optional deep-research engines only after contract, maintenance, resource and license reviews. Keep agent assignments, skill executions, tool calls, run attempts and research events distinct.

Replace deterministic Claim Challenge, lineage inspection, Evidence-to-Scene suggestions and revision-impact previews with reviewed service-backed proposals incrementally. Preserve counter-evidence, uncertainty, scope and all source versions in synthesis. Bridge evidence → finding → narrative angle → script section → scene concept with provenance intact.

Integrate Ideas Lab, Series Studio, Script, Storyboard, Shot List, Production Plan and Media Intelligence through their authoritative module contracts. Research providers and skill runners may propose contributions; VAS owns approval, conflict resolution, application and cross-module synchronization.

Gate E exits with evidence-preserving production handoffs, explicit approvals, revision-conflict tests and end-to-end auditability. Real deep research and downstream writes are outside the current implementation.

## Third-party review and optional candidates

On 2026-11-14 the [official Vane repository](https://github.com/ItzCrazyKns/Vane) displayed an MIT license label, and the [official Scira repository](https://github.com/zaidmukaddam/scira) displayed AGPL-3.0. These observations concern the repository pages at review time. No upstream commit/release has been pinned, no full license/transitive dependency review has been completed, and neither application's code or service has been integrated.

Vane remains the preferred initial search-provider experiment. Scira remains an architectural/UX reference for planning, tool selection and structured progress/results. Do not copy its application into VAS. Running software in a separate process is not, by itself, a conclusion about license obligations.

Before any third-party integration, record the exact version/commit, the intended mode of use (code reuse, API service or bundled sidecar), included file/dependency licenses and notices, source/model/dataset terms, distribution and network-service considerations, required attribution and Windows/Linux/macOS packaging implications. Evaluate security and maintenance at that pinned revision and record the accept/reject decision. A repository's headline license is not blanket clearance for every bundled component.

SearXNG and academic APIs are optional search candidates. GPT Researcher and Open Deep Research are optional deep-research candidates/references requiring current maintenance review. RAGFlow is a possible complex-document retrieval component; Onyx and AnythingLLM are connector/workspace references. Obsidian Markdown, NotebookLM-oriented source packs and citation tools are possible future vault/export boundaries. None is a mandatory dependency or a connected Gate A integration.

The next implementation step is a bounded Gate B provider experiment with a pinned evaluation record. Gate A behavior, validation results and remaining frontend limitations belong in the [implementation report](./research-lab-v3.1.md).
