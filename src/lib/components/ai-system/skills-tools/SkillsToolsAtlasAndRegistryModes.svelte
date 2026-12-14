<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import {
    resolveCapabilityAvailability,
    resolveCapabilityRevisionState,
    resolveCertificationStatus,
    resolveV22ExecutionKind,
  } from '$lib/ai-system/engines';
  import type {
    CapabilityAvailability,
    CertificationStatus,
    SkillLifecycleState,
    V22ExecutionKind,
  } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();
  const pageSize = 14;

  let pagedRows = $derived(
    store.v22FilteredCapabilityRows.slice(
      (store.capabilityPage - 1) * pageSize,
      store.capabilityPage * pageSize,
    ),
  );
  let totalPages = $derived(
    Math.max(1, Math.ceil(store.v22FilteredCapabilityRows.length / pageSize)),
  );

  const section28PipelineIds = [
    {
      id: 'image-generation-production-brief-skill',
      role: '1. Approved Scene Visual Brief',
    },
    {
      id: 'scene-prompt-packager-skill',
      role: '2. Scene Prompt Packager (Prototype)',
    },
    {
      id: 'media-tool-handoff-router-skill',
      role: '3. Media Tool Handoff Router',
    },
    {
      id: 'tool-comfy-stage-preview',
      role: '4. External Executor Adapter Ref',
    },
    {
      id: 'external-media-result-ingest-skill',
      role: '5. External Media Result Ingest',
    },
    {
      id: 'generated-media-review-skill',
      role: '6. Generated Media Review (Reference)',
    },
  ] as const;
</script>

{#if store.skillsWorkbenchMode === 'atlas'}
  <div class="space-y-3" aria-label="Capability Atlas Workbench">
    <!-- 1. Historical Snapshot Provenance & Limitations (Section 7.1) -->
    <section class="ais-panel space-y-2.5">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="layers" size={16} />
            <span>
              Skills Map Historical Library Snapshot ({store.skillsMapSummary.snapshotDate}) ·
              Provenance &amp; Methodology
            </span>
          </div>
          <p class="ais-panel-subtitle">
            Source: {store.skillsMapSummary.sourcePath} · SHA-256:
            <span class="font-mono text-[11px]">{store.skillsMapSummary.sha256.slice(0, 20)}…</span>
          </p>
        </div>
        <span class="ais-badge ais-badge-approval">Historical Snapshot ≠ Runtime Inventory</span>
      </div>

      <div class="grid gap-2 md:grid-cols-3 text-xs">
        {#each store.skillsMapSummary.interpretationLimitations as lim (lim)}
          <div class="ais-panel-elevated text-slate-300">{lim}</div>
        {/each}
      </div>

      <!-- 12 Lifecycle Stages Interactive Table -->
      <div class="ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Lifecycle Stage (12)</th>
              <th>Mapped Skills (306)</th>
              <th>Historical Scripts (1,932)</th>
              <th>Audit Findings (274)</th>
              <th>Registry Filter</th>
            </tr>
          </thead>
          <tbody>
            {#each store.normalizedSkillsMapAtlas.stageBreakdown as st (st.name)}
              <tr class:is-selected={store.capabilityStageFilter === st.name}>
                <td class="font-semibold text-slate-200">{st.name}</td>
                <td class="font-mono text-[#2dd4bf]">{st.skills}</td>
                <td class="font-mono text-slate-300">{st.scripts}</td>
                <td class="font-mono {st.findings > 25 ? 'text-amber-300' : 'text-slate-300'}">
                  {st.findings}
                </td>
                <td>
                  <button
                    type="button"
                    class="ais-btn py-0.5 px-2 text-[11px]"
                    onclick={() => {
                      store.capabilityStageFilter = st.name;
                      store.skillsWorkbenchMode = 'registry';
                      store.capabilityPage = 1;
                    }}
                  >
                    Filter Stage in Registry
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <!-- 2. Section 28 Media Production Capability Group -->
    <section class="ais-panel space-y-2">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="sparkles" size={16} />
            <span>Section 28 Media Production Capability Group (Specification-Derived Spine)</span>
          </div>
          <p class="ais-panel-subtitle">
            Canonical engineering capabilities supporting generated-media QA. Actual execution DAG
            ordering belongs strictly to Creative Workflows V12.
          </p>
        </div>
      </div>

      <div class="grid gap-2 md:grid-cols-2 xl:grid-cols-3 text-xs">
        {#each section28PipelineIds as item (item.id)}
          {@const def = store.capabilityIdentities.find((d) => d.id === item.id)}
          {@const rev = store.capabilityRevisions.find((r) => r.id === def?.activeRevisionId)}
          <button
            type="button"
            class="skt22-cap-card"
            class:is-selected={store.selectedCapabilityId === item.id}
            onclick={() => {
              store.selectCapability(item.id);
              store.skillsWorkbenchMode = def?.kind === 'tool' ? 'tool' : 'engineering';
            }}
          >
            <div class="text-[11px] font-semibold text-slate-400">{item.role}</div>
            <div class="mt-0.5 font-mono font-bold text-[#2dd4bf]">{item.id}</div>
            <div class="mt-1 flex items-center justify-between text-[11px] text-slate-300">
              <span>Owner: {def?.ownerRef ?? 'VAS'}</span>
              <span class="ais-badge ais-badge-muted">{rev?.version ?? 'snapshot'}</span>
            </div>
          </button>
        {/each}
      </div>
    </section>
  </div>
{:else}
  <!-- REGISTRY MODE (Section 8) -->
  <div class="space-y-3" aria-label="Canonical Capability Registry Workbench">
    <section class="ais-panel space-y-2.5">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="list" size={16} />
            <span>
              Canonical Capability Registry ({store.v22FilteredCapabilityRows.length} Matching ·
              {store.skillsSummaryMetrics.skillCount} Skills +
              {store.skillsSummaryMetrics.registeredToolCount} Registered Tools)
            </span>
          </div>
          <p class="ais-panel-subtitle">
            One logical registry for Skills and Tools with independent orthogonal contracts — never
            equating 298 script folders with 298 callable tools.
          </p>
        </div>
      </div>

      <!-- Multi-Axis Filter Grid (Section 8.1) -->
      <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
        <label class="flex flex-col gap-1">
          <span class="text-slate-400">Capability Kind</span>
          <select
            aria-label="Filter capability kind"
            class="ais-select"
            value={store.capabilityKindFilter}
            onchange={(e) => {
              store.capabilityKindFilter = (e.currentTarget as HTMLSelectElement).value as
                'all' | 'skill' | 'tool';
              store.capabilityPage = 1;
            }}
          >
            <option value="all">All ({store.allCapabilityRows.length})</option>
            <option value="skill">Skills ({store.skillsSummaryMetrics.skillCount})</option>
            <option value="tool">Tools ({store.skillsSummaryMetrics.registeredToolCount})</option>
          </select>
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-slate-400">Execution Kind</span>
          <select
            aria-label="Filter execution kind"
            class="ais-select"
            value={store.capabilityExecKindFilter}
            onchange={(e) => {
              store.capabilityExecKindFilter = (e.currentTarget as HTMLSelectElement).value as
                V22ExecutionKind | 'all';
              store.capabilityPage = 1;
            }}
          >
            <option value="all">All Execution Kinds</option>
            <option value="instruction-only">instruction-only (0 scripts ok)</option>
            <option value="deterministic">deterministic</option>
            <option value="llm-assisted">llm-assisted</option>
            <option value="hybrid">hybrid</option>
            <option value="external-adapter">external-adapter</option>
          </select>
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-slate-400">Scoped Certification</span>
          <select
            aria-label="Filter certification status"
            class="ais-select"
            value={store.capabilityCertFilter}
            onchange={(e) => {
              store.capabilityCertFilter = (e.currentTarget as HTMLSelectElement).value as
                CertificationStatus | 'all';
              store.capabilityPage = 1;
            }}
          >
            <option value="all">All Qualification States</option>
            <option value="certified">certified (scoped demo)</option>
            <option value="unverified">unverified</option>
            <option value="expired">expired</option>
            <option value="blocked">blocked</option>
          </select>
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-slate-400">Availability &amp; Sort</span>
          <div class="flex gap-1.5">
            <select
              aria-label="Filter operational availability"
              class="ais-select flex-1"
              value={store.capabilityAvailabilityFilter}
              onchange={(e) => {
                store.capabilityAvailabilityFilter = (e.currentTarget as HTMLSelectElement)
                  .value as CapabilityAvailability | 'all';
                store.capabilityPage = 1;
              }}
            >
              <option value="all">All Availability</option>
              <option value="enabled">enabled</option>
              <option value="disabled">disabled</option>
              <option value="quarantined">quarantined</option>
            </select>
            <select
              aria-label="Filter capability lifecycle"
              class="ais-select flex-1"
              value={store.capabilityLifecycleFilter}
              onchange={(e) => {
                store.capabilityLifecycleFilter = (e.currentTarget as HTMLSelectElement).value as
                  SkillLifecycleState | 'all';
                store.capabilityPage = 1;
              }}
            >
              <option value="all">All Lifecycles</option>
              <option value="released">released</option>
              <option value="prototype">prototype</option>
              <option value="draft">draft</option>
              <option value="quarantined">quarantined</option>
            </select>
          </div>
        </label>
      </div>

      <!-- Compatibility Alias Resolver Bar (Sections 8.3 & 26) -->
      <div class="ais-panel-elevated flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="flex flex-wrap items-center gap-2">
          <strong class="text-slate-200">Alias &amp; Canonical ID Resolver:</strong>
          <input
            type="text"
            aria-label="Resolve capability alias or canonical ID"
            class="ais-input w-56"
            value={store.aliasLookupQuery}
            oninput={(e) => (store.aliasLookupQuery = (e.currentTarget as HTMLInputElement).value)}
          />
          <button
            type="button"
            class="ais-btn py-0.5 px-2 text-[11px]"
            onclick={() => (store.aliasLookupQuery = 'generated-media-review')}
          >
            Valid Alias
          </button>
          <button
            type="button"
            class="ais-btn py-0.5 px-2 text-[11px]"
            onclick={() => (store.aliasLookupQuery = 'media-handoff-router')}
          >
            Ambiguous Alias (SKT-12)
          </button>
        </div>
        <div>
          {#if store.aliasResolutionPreview.status === 'resolved'}
            <span class="ais-badge ais-badge-verified">
              Resolved → {store.aliasResolutionPreview.capabilityId}
              {store.aliasResolutionPreview.viaAlias ? '(via alias)' : '(canonical)'}
            </span>
          {:else if store.aliasResolutionPreview.status === 'ambiguous'}
            <span class="ais-badge ais-badge-blocked">
              AMBIGUOUS BLOCKED: {store.aliasResolutionPreview.reason}
            </span>
          {:else}
            <span class="ais-badge ais-badge-muted">{store.aliasResolutionPreview.reason}</span>
          {/if}
        </div>
      </div>

      <!-- Registry Table -->
      {#if pagedRows.length === 0}
        <div class="ais-panel-elevated py-6 text-center text-xs text-slate-300 space-y-2">
          <div class="text-sm font-semibold text-slate-100">
            0 matching capabilities in active registry view
          </div>
          <p class="text-slate-400">
            VAS never fabricates placeholder capability records to disguise an empty filter or
            uninitialized sandbox workspace.
          </p>
        </div>
      {:else}
        <div class="ais-table-wrap">
          <table class="ais-table">
            <thead>
              <tr>
                <th>Canonical ID &amp; Owner</th>
                <th>Kind / Exec</th>
                <th>Stage</th>
                <th>Revision State</th>
                <th>Certification</th>
                <th>Availability</th>
                <th>Origin / Scripts</th>
                <th>Inspect</th>
              </tr>
            </thead>
            <tbody>
              {#each pagedRows as row (row.id)}
                {@const def = store.capabilityIdentities.find((d) => d.id === row.id)}
                {@const rev = store.capabilityRevisions.find((r) => r.id === row.revisionId)}
                {@const revState = rev ? resolveCapabilityRevisionState(rev) : 'draft'}
                {@const avail =
                  def && rev
                    ? resolveCapabilityAvailability(def, rev, store.quarantines)
                    : 'enabled'}
                {@const cert = rev
                  ? resolveCertificationStatus({
                      revision: rev,
                      certifications: store.v22Certifications,
                      activePolicyRevisionId: 'v2.0',
                      nowIso: '2026-12-12T12:00:00Z',
                    }).status
                  : 'unverified'}
                <tr class:is-selected={store.selectedCapabilityId === row.id}>
                  <td>
                    <div
                      class="font-mono font-semibold {row.kind === 'tool'
                        ? 'text-[#38bdf8]'
                        : 'text-[#2dd4bf]'}"
                    >
                      {row.id}
                    </div>
                    <div class="text-[11px] text-slate-400">
                      Owner: {def?.ownerRef ?? 'Unassigned'} · {rev?.version ?? 'snapshot'}
                    </div>
                  </td>
                  <td>
                    <span class="font-semibold text-slate-200">{row.kind}</span>
                    <div class="text-[11px] text-slate-400">
                      {rev ? resolveV22ExecutionKind(rev) : row.executionKind}
                    </div>
                  </td>
                  <td>{row.lifecycleStage}</td>
                  <td><span class="ais-badge ais-badge-muted">{revState}</span></td>
                  <td>
                    <span
                      class="ais-badge {cert === 'certified'
                        ? 'ais-badge-verified'
                        : cert === 'expired' || cert === 'blocked'
                          ? 'ais-badge-blocked'
                          : 'ais-badge-approval'}"
                    >
                      {cert}
                    </span>
                  </td>
                  <td>
                    <span
                      class="ais-badge {avail === 'enabled'
                        ? 'ais-badge-cap'
                        : 'ais-badge-blocked'}"
                    >
                      {avail}
                    </span>
                  </td>
                  <td class="text-[11px] text-slate-400">
                    {def?.origin ?? 'snapshot'} · {row.scriptCount} scripts · {row.findingCount} findings
                  </td>
                  <td>
                    <button
                      type="button"
                      class="ais-btn py-0.5 px-2 text-[11px]"
                      onclick={() => {
                        store.selectCapability(row.id);
                        store.skillsWorkbenchMode = row.kind === 'tool' ? 'tool' : 'engineering';
                      }}
                    >
                      Open DNA
                    </button>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            Page {store.capabilityPage} of {totalPages} ({store.v22FilteredCapabilityRows.length} total)
          </span>
          <div class="flex gap-1.5">
            <button
              type="button"
              class="ais-btn"
              disabled={store.capabilityPage <= 1}
              onclick={() => (store.capabilityPage -= 1)}
            >
              Previous
            </button>
            <button
              type="button"
              class="ais-btn"
              disabled={store.capabilityPage >= totalPages}
              onclick={() => (store.capabilityPage += 1)}
            >
              Next
            </button>
          </div>
        </div>
      {/if}
    </section>
  </div>
{/if}
