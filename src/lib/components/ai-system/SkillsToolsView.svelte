<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { SkillLifecycleState } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();
  const pageSize = 14;

  let pagedRows = $derived(
    store.filteredCapabilityRows.slice(
      (store.capabilityPage - 1) * pageSize,
      store.capabilityPage * pageSize,
    ),
  );
  let totalPages = $derived(Math.max(1, Math.ceil(store.filteredCapabilityRows.length / pageSize)));

  const stages = [
    'discovered',
    'indexed',
    'contract-validated',
    'dependency-resolved',
    'security-reviewed',
    'tested',
    'certified',
    'released',
  ] as const;
</script>

<div class="space-y-3">
  <!-- 1. Skills Map Audit Snapshot & Component Coverage Honesty (Sections 13.1 & 13.2) -->
  <section class="ais-panel" aria-label="Skills Map Audit Snapshot">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="sparkles" size={16} />
          <span
            >Skills Map Historical Audit Snapshot ({store.skillsMapSummary.snapshotDate}) ·
            Component Coverage</span
          >
        </div>
        <p class="ais-panel-subtitle">
          306 mapped skills · 12 stages · 1,932 scripts · 6,368 supporting files · 274 findings ·
          95.5 mean audit quality. File presence is never treated as passing tests or runtime
          readiness.
        </p>
      </div>
      <span class="ais-badge ais-badge-approval">Capability not verified</span>
    </div>

    <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-6 text-xs">
      {#each store.skillsMapSummary.componentCoverage as cov (cov.component)}
        <div class="ais-panel-elevated">
          <div class="flex items-center justify-between">
            <span class="font-semibold text-slate-200">{cov.component}</span>
            <strong class="text-[#2dd4bf]">{cov.skillsContainingCount}/306</strong>
          </div>
          <p class="mt-1 text-[11px] text-slate-400">{cov.caveat}</p>
        </div>
      {/each}
    </div>
  </section>

  <!-- 2. Skill Certification Pipeline & Invocation Adapter Simulator (Sections 14 & 15) -->
  <div class="grid gap-3 xl:grid-cols-2">
    <section class="ais-panel" aria-label="Skill Certification Pipeline">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="shield" size={16} />
            <span>8-Stage Skill Certification Pipeline ({store.selectedCapabilityId})</span>
          </div>
          <p class="ais-panel-subtitle">
            Certification binds exact capability revision, dependency revisions, permission scope,
            and policy version.
          </p>
        </div>
        <span
          class="ais-badge {store.selectedCapabilityCertification.eligibleForCertification
            ? 'ais-badge-verified'
            : 'ais-badge-approval'}"
        >
          Stage: {store.selectedCapabilityCertification.effectiveStage}
        </span>
      </div>

      <div class="flex flex-wrap gap-1.5 mb-2.5 text-xs">
        {#each stages as st (st)}
          <span
            class="ais-badge {store.selectedCapabilityCertification.effectiveStage === st
              ? 'ais-badge-cap'
              : 'ais-badge-muted'}"
          >
            {st}
          </span>
        {/each}
      </div>

      <div class="ais-panel-elevated text-xs space-y-1">
        <div class="font-semibold text-slate-200">Certification Gate Evaluation</div>
        {#each store.selectedCapabilityCertification.reasons as reason (reason)}
          <p class="text-slate-300">{reason}</p>
        {/each}
      </div>
    </section>

    <section class="ais-panel" aria-label="Skill Invocation Adapter and Progressive Loader">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="workflow" size={16} />
            <span>Inert Skill Invocation Adapter · 4-Layer Progressive Loading</span>
          </div>
          <p class="ais-panel-subtitle">
            Never loads all 306 skills into context; validates dependencies, schemas, permissions,
            and budget first.
          </p>
        </div>
        <span
          class="ais-badge {store.invocationSimulationResult.status === 'eligible'
            ? 'ais-badge-verified'
            : 'ais-badge-blocked'}"
        >
          {store.invocationSimulationResult.status}
        </span>
      </div>

      <div class="flex flex-wrap gap-1.5 mb-2.5">
        <button
          type="button"
          class="ais-btn"
          onclick={() => {
            store.invocationSimCapabilityId = 'image-generation-production-brief-skill';
            store.selectedCapabilityId = 'image-generation-production-brief-skill';
          }}
        >
          Certified Demo Skill (Eligible)
        </button>
        <button
          type="button"
          class="ais-btn"
          onclick={() => {
            store.invocationSimCapabilityId = 'scene-prompt-packager-skill';
            store.selectedCapabilityId = 'scene-prompt-packager-skill';
          }}
        >
          Prototype Skill (Fixture D)
        </button>
        <button
          type="button"
          class="ais-btn"
          onclick={() => {
            store.invocationSimCapabilityId = 'video-editor-handoff-skill';
            store.selectedCapabilityId = 'video-editor-handoff-skill';
          }}
        >
          Missing Dependency (Fixture E)
        </button>
        <button
          type="button"
          class="ais-btn"
          onclick={() => {
            store.invocationSimCapabilityId = 'short-form-auto-clip-skill';
            store.selectedCapabilityId = 'short-form-auto-clip-skill';
          }}
        >
          Quarantined Skill (Fixture T)
        </button>
      </div>

      <div class="ais-panel-elevated text-xs space-y-1.5">
        <div>
          <span class="text-slate-400">Loaded Progressive Layers:</span>
          <strong class="ml-1 text-[#2dd4bf]"
            >{store.invocationSimulationResult.loadedLayers.join(' → ')}</strong
          >
          <span class="ml-2 text-slate-400"
            >({store.invocationSimulationResult.estimatedTokens} est. tok vs loading 306 skills)</span
          >
        </div>
        <p class="text-slate-200">{store.invocationSimulationResult.reasons.join(' ')}</p>
      </div>
    </section>
  </div>

  <!-- 3. Read-Only Capability Dependency Graph, Blast Radius & Collision Detector (Section 16) -->
  <div class="grid gap-3 xl:grid-cols-2">
    <section class="ais-panel" aria-label="Capability Dependency Graph and Blast Radius">
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="network" size={16} />
          <span>Read-Only Capability Dependency Graph & Blast Radius</span>
        </div>
        <span class="ais-badge ais-badge-muted">Preserves pinned revisions</span>
      </div>

      <svg
        viewBox="0 0 560 120"
        class="w-full rounded border border-[#2b3c4b] bg-[#0e1720] p-2"
        role="img"
        aria-label="Read-only capability dependency graph"
      >
        <line x1="125" y1="60" x2="215" y2="60" stroke="#38bdf8" stroke-width="1.6" />
        <line x1="345" y1="60" x2="430" y2="35" stroke="#2dd4bf" stroke-width="1.6" />
        <line x1="345" y1="60" x2="430" y2="88" stroke="#a78bfa" stroke-width="1.6" />

        <rect x="12" y="36" width="113" height="48" rx="6" fill="#1a2936" stroke="#a78bfa" />
        <text x="68" y="57" text-anchor="middle" fill="#e2e8f0" font-size="10" font-weight="600">
          Consumer Agents
        </text>
        <text x="68" y="72" text-anchor="middle" fill="#94a3b8" font-size="9">
          {store.selectedCapabilityRevision.dependentAgentIds.join(', ') || 'None pinned'}
        </text>

        <rect x="215" y="32" width="130" height="56" rx="6" fill="#121d28" stroke="#2dd4bf" />
        <text x="280" y="55" text-anchor="middle" fill="#2dd4bf" font-size="10" font-weight="700">
          {store.selectedCapabilityId.slice(0, 22)}
        </text>
        <text x="280" y="72" text-anchor="middle" fill="#94a3b8" font-size="9">
          {store.selectedCapabilityRevision.version} · {store.selectedCapabilityRevision.lifecycle}
        </text>

        <rect x="430" y="14" width="118" height="40" rx="6" fill="#1a2936" stroke="#60a5fa" />
        <text x="489" y="32" text-anchor="middle" fill="#e2e8f0" font-size="9.5" font-weight="600">
          Schema & Policy
        </text>
        <text x="489" y="45" text-anchor="middle" fill="#94a3b8" font-size="8.5">
          {store.selectedCapabilityRevision.outputSchemaRef.entityId}
        </text>

        <rect x="430" y="66" width="118" height="40" rx="6" fill="#1a2936" stroke="#fbbf24" />
        <text x="489" y="84" text-anchor="middle" fill="#e2e8f0" font-size="9.5" font-weight="600">
          Workflows Impacted
        </text>
        <text x="489" y="97" text-anchor="middle" fill="#94a3b8" font-size="8.5">
          {store.selectedCapabilityBlastRadius.affectedWorkflowIds.length} workflow(s)
        </text>
      </svg>

      <div class="mt-2 grid grid-cols-3 gap-2 text-xs">
        <div class="ais-panel-elevated">
          Affected Agent Revs:
          <strong>{store.selectedCapabilityBlastRadius.affectedAgentRevisionIds.length}</strong>
        </div>
        <div class="ais-panel-elevated">
          Affected Councils:
          <strong>{store.selectedCapabilityBlastRadius.affectedCouncilSessionIds.length}</strong>
        </div>
        <div class="ais-panel-elevated">
          Affected Active Runs:
          <strong>{store.selectedCapabilityBlastRadius.affectedActiveRunIds.length}</strong>
        </div>
      </div>
    </section>

    <section class="ais-panel" aria-label="Capability Collision Detector">
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="warning" size={16} />
          <span>Capability Collision Detector (Review Candidates)</span>
        </div>
        <span class="ais-badge ais-badge-approval">
          {store.capabilityCollisions.length} Review Candidate(s)
        </span>
      </div>

      <div class="space-y-2 text-xs">
        {#each store.capabilityCollisions as col (col.id)}
          <div class="ais-panel-elevated">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-amber-300">{col.kind} · {col.capabilityIds.join(', ')}</strong>
              <span class="ais-badge ais-badge-approval">{col.severity}</span>
            </div>
            <p class="mt-1 text-slate-300">{col.explanation}</p>
            <p class="mt-0.5 text-[11px] text-slate-400">Action: {col.recommendedReviewAction}</p>
          </div>
        {/each}
      </div>
    </section>
  </div>

  <!-- 4. Canonical Skills & Tools Catalog Table -->
  <section class="ais-panel" aria-label="Canonical Skills and Tools Catalog">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="list" size={16} />
          <span
            >Canonical Skills & Tools Registry ({store.filteredCapabilityRows.length} Matching Records)</span
          >
        </div>
        <p class="ais-panel-subtitle">
          Skills organize capabilities; Tools expose specific callable contracts. Script files are
          never auto-converted into tools.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2 text-xs">
        <label>
          Kind:
          <select
            aria-label="Filter capability kind"
            class="ais-select ml-1"
            value={store.capabilityKindFilter}
            onchange={(e) => {
              store.capabilityKindFilter = (e.currentTarget as HTMLSelectElement).value as
                'all' | 'skill' | 'tool';
              store.capabilityPage = 1;
            }}
          >
            <option value="all">All ({store.allCapabilityRows.length})</option>
            <option value="skill">Skills</option>
            <option value="tool">Callable Tools</option>
          </select>
        </label>

        <label>
          Lifecycle:
          <select
            aria-label="Filter capability lifecycle"
            class="ais-select ml-1"
            value={store.capabilityLifecycleFilter}
            onchange={(e) => {
              store.capabilityLifecycleFilter = (e.currentTarget as HTMLSelectElement).value as
                SkillLifecycleState | 'all';
              store.capabilityPage = 1;
            }}
          >
            <option value="all">All Lifecycles</option>
            <option value="released">Released (Demo Receipt)</option>
            <option value="prototype">Prototype (Unverified)</option>
            <option value="quarantined">Quarantined</option>
            <option value="disabled">Disabled</option>
          </select>
        </label>
      </div>
    </div>

    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>Capability ID</th>
            <th>Kind</th>
            <th>Stage</th>
            <th>Execution</th>
            <th>Lifecycle</th>
            <th>Audit / Scripts</th>
            <th>Truth State</th>
            <th>Inspect</th>
          </tr>
        </thead>
        <tbody>
          {#each pagedRows as row (row.id)}
            <tr class:is-selected={store.selectedCapabilityId === row.id}>
              <td class="font-mono font-semibold text-[#2dd4bf]">{row.id}</td>
              <td>{row.kind}</td>
              <td>{row.lifecycleStage}</td>
              <td>{row.executionKind}</td>
              <td>
                <span
                  class="ais-badge {row.lifecycle === 'released'
                    ? 'ais-badge-verified'
                    : row.lifecycle === 'quarantined' || row.lifecycle === 'disabled'
                      ? 'ais-badge-blocked'
                      : 'ais-badge-approval'}"
                >
                  {row.lifecycle}
                </span>
              </td>
              <td class="text-xs text-slate-400">
                {row.auditQuality !== null ? `Q:${row.auditQuality}` : 'Synthetic'} · {row.scriptCount}
                scripts · {row.findingCount} findings
              </td>
              <td><span class="ais-badge ais-badge-muted">{row.truthLabel}</span></td>
              <td>
                <button
                  type="button"
                  class="ais-btn"
                  onclick={() => {
                    store.selectedCapabilityId = row.id;
                    store.invocationSimCapabilityId = row.id;
                    store.inspectorOpen = true;
                  }}
                >
                  Select
                </button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
      <span>Page {store.capabilityPage} of {totalPages}</span>
      <div class="flex flex-wrap gap-1.5">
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
  </section>
</div>
