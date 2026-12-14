<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { SkillsToolsWorkbenchMode } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const modes: ReadonlyArray<{
    id: SkillsToolsWorkbenchMode;
    label: string;
    icon: string;
  }> = [
    { id: 'atlas', label: 'Atlas', icon: 'layers' },
    { id: 'registry', label: 'Registry', icon: 'list' },
    { id: 'engineering', label: 'Engineering', icon: 'code' },
    { id: 'tool', label: 'Tool Ops', icon: 'wrench' },
    { id: 'certification', label: 'Certification', icon: 'shield' },
    { id: 'dependency', label: 'Dependency', icon: 'network' },
    { id: 'maintenance', label: 'Maintenance', icon: 'warning' },
    { id: 'resolution', label: 'Resolution', icon: 'sparkles' },
  ];
</script>

<section class="ais-panel space-y-2.5" aria-label="Skills and Tools V22 Capability OS Header">
  <!-- 1. Top Provenance & Summary Strip -->
  <div class="grid gap-2 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Skills Map Snapshot</div>
      <div class="ais-kpi-value">{store.skillsMapSummary.totalMappedSkills} skills</div>
      <div class="ais-kpi-sub">
        Dated {store.skillsMapSummary.snapshotDate} · {store.skillsMapSummary.lifecycleStagesCount} stages
      </div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Historical Scripts</div>
      <div class="ais-kpi-value">{store.skillsMapSummary.totalScriptFiles.toLocaleString()}</div>
      <div class="ais-kpi-sub">
        {store.skillsMapSummary.totalSupportingFiles.toLocaleString()} files · never auto-registered as
        tools
      </div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Registered Tools</div>
      <div class="ais-kpi-value text-[#38bdf8]">
        {store.skillsSummaryMetrics.registeredToolCount}
      </div>
      <div class="ais-kpi-sub">Explicit operation contracts (≠ 298 script folders)</div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Scoped Certifications</div>
      <div class="ais-kpi-value text-[#34d399]">
        {store.skillsSummaryMetrics.activeScopedCertificationsCount}
      </div>
      <div class="ais-kpi-sub">Revision- & modality-pinned · synthetic demo</div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Static Audit Snapshot</div>
      <div class="ais-kpi-value">{store.skillsMapSummary.meanAuditQuality}/100</div>
      <div class="ais-kpi-sub">
        {store.skillsMapSummary.totalAuditFindings} findings · structural ≠ behavioral
      </div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Quarantined / Blocking</div>
      <div class="ais-kpi-value text-amber-300">
        {store.skillsSummaryMetrics.quarantinedCount} / {store.skillsSummaryMetrics
          .openBlockingFindingsCount}
      </div>
      <div class="ais-kpi-sub">Quarantined caps / open blocking findings</div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Capability Packs</div>
      <div class="ais-kpi-value">{store.skillsSummaryMetrics.packsCount}</div>
      <div class="ais-kpi-sub">Reference-only sets (zero workflow edges)</div>
    </div>
  </div>

  <!-- 2. Component Coverage Honesty Strip (Section 7.2 — preserves 300/306 for V20 smoke compatibility) -->
  <div
    class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#2b3c4b] bg-[#0e1720] px-2.5 py-1.5 text-[11px]"
  >
    <div class="flex flex-wrap items-center gap-2 text-slate-300">
      <strong class="text-slate-200"
        >Snapshot Component Presence (≠ Tools / Agents / Passing Tests):</strong
      >
      {#each store.skillsMapSummary.componentCoverage as cov (cov.component)}
        <span class="rounded border border-[#2b3c4b] bg-[#121d28] px-1.5 py-0.5" title={cov.caveat}>
          {cov.component}: <strong class="text-[#2dd4bf]">{cov.skillsContainingCount}/306</strong>
        </span>
      {/each}
    </div>
    <span class="ais-badge ais-badge-approval">Capability not verified · Synthetic sandbox</span>
  </div>

  <!-- 3. 8-Mode Workbench Selector, Scenario Loader & Creation Studio Trigger -->
  <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
    <nav class="agt21-mode-bar" aria-label="Skills and Tools V22 contextual modes">
      {#each modes as m (m.id)}
        <button
          type="button"
          class="skt22-mode-btn"
          aria-pressed={store.skillsWorkbenchMode === m.id}
          onclick={() => (store.skillsWorkbenchMode = m.id)}
        >
          <Icon name={m.icon} size={13} />
          <span>{m.label}</span>
        </button>
      {/each}
    </nav>

    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="ais-btn agt21-drawer-toggle-left"
        onclick={() => (store.skillsLeftDrawerOpen = !store.skillsLeftDrawerOpen)}
      >
        <Icon name="list" size={13} />
        <span>Atlas & Registry</span>
      </button>

      <button
        type="button"
        class="ais-btn agt21-drawer-toggle-right"
        onclick={() => (store.skillsRightDrawerOpen = !store.skillsRightDrawerOpen)}
      >
        <Icon name="shield" size={13} />
        <span>Trust Drawer</span>
      </button>

      <select
        aria-label="Load deterministic Skills and Tools V22 scenario"
        class="ais-select max-w-[230px]"
        onchange={(e) => {
          const val = (e.currentTarget as HTMLSelectElement).value;
          if (val) store.loadSkillsV22Scenario(val);
        }}
      >
        <option value="">Load V22 Edge Scenario (SKT-01..24)...</option>
        {#each store.skillsV22Scenarios as scen (scen.id)}
          <option value={scen.code}>{scen.code}: {scen.title}</option>
        {/each}
      </select>

      <button
        type="button"
        class="ais-btn ais-btn-primary"
        onclick={() => {
          store.skillCreationModalOpen = true;
          store.lastSkillManifestValidation = null;
        }}
      >
        <Icon name="plus" size={13} />
        <span>+ New / Import</span>
      </button>
    </div>
  </div>

  <!-- 4. Canonical Ownership Invariant & Inert Invocation Quick-Check Bar -->
  <div
    class="flex flex-wrap items-center justify-between gap-2 border-t border-[#2b3c4b]/70 pt-2 text-xs"
  >
    <div class="text-[11px] text-slate-400">
      <strong class="text-slate-200">Canonical Ownership:</strong>
      Skills &amp; Tools owns capability definitions, contracts, revisions &amp; scoped qualification
      · Agents V21 owns agent bindings · Governance owns permissions &amp; grants · Evolution Lab owns
      behavioral evaluation.
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      <span class="text-[11px] text-slate-400">Inert Preflight:</span>
      <button
        type="button"
        class="ais-btn py-0.5 px-2 text-[11px]"
        onclick={() => store.selectCapability('image-generation-production-brief-skill')}
      >
        Certified Demo Skill (Eligible)
      </button>
      <button
        type="button"
        class="ais-btn py-0.5 px-2 text-[11px]"
        onclick={() => store.selectCapability('scene-prompt-packager-skill')}
      >
        Prototype Skill (Fixture D)
      </button>
      <button
        type="button"
        class="ais-btn py-0.5 px-2 text-[11px]"
        onclick={() => store.selectCapability('video-editor-handoff-skill')}
      >
        Missing Dependency (Fixture E)
      </button>
      <button
        type="button"
        class="ais-btn py-0.5 px-2 text-[11px]"
        onclick={() => store.selectCapability('short-form-auto-clip-skill')}
      >
        Quarantined Skill (Fixture T)
      </button>
      <span
        class="ais-badge {store.invocationSimulationResult.status === 'eligible'
          ? 'ais-badge-verified'
          : 'ais-badge-blocked'}"
      >
        {store.invocationSimulationResult.status}
      </span>
    </div>
  </div>
</section>
