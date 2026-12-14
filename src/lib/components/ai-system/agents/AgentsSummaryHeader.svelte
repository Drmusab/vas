<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { AgentsWorkbenchMode, HumanOperatorRole } from '$lib/ai-system/domain';
  import type { AgentsV21ScenarioCode } from '$lib/ai-system/fixtures';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  let selectedScenarioCode = $state<AgentsV21ScenarioCode>('A');

  const modes: ReadonlyArray<{
    id: AgentsWorkbenchMode;
    label: string;
    icon: string;
    subtitle: string;
  }> = [
    {
      id: 'registry',
      label: 'Registry',
      icon: 'list',
      subtitle: 'Search, filter & classify canonical identities',
    },
    {
      id: 'architect',
      label: 'Architect',
      icon: 'layers',
      subtitle: '14-layer Agent DNA, Mission, Bindings & Contracts',
    },
    {
      id: 'relationship',
      label: 'Relationship',
      icon: 'network',
      subtitle: 'Graph, 11-dim Matrix, Jaccard Overlap, Gaps & Collisions',
    },
    {
      id: 'council',
      label: 'Council',
      icon: 'users',
      subtitle: 'Role Blueprints, Minimal Councils & 9-Way Handoffs',
    },
    {
      id: 'compare',
      label: 'Compare',
      icon: 'scan',
      subtitle: 'DNA Diff, 4-Purpose Readiness, Consumers & Migration',
    },
  ];

  const operatorRoles: ReadonlyArray<{ id: HumanOperatorRole; label: string }> = [
    { id: 'agent-engineer', label: 'Agent Engineer (Edit Drafts)' },
    { id: 'governance-lead', label: 'Governance Lead (Edit + Release)' },
    { id: 'creative-producer-invoker', label: 'Producer Invoker (Use Only · No Edit)' },
    { id: 'read-only-auditor', label: 'Auditor (Inspect Only)' },
  ];
</script>

<section class="ais-panel space-y-3" aria-label="Agents V21 operational summary and mode bar">
  <!-- Derived Operational KPI Strip (Zero Hardcoded Percentages — Section 10) -->
  <div class="ais-kpi-strip">
    <div class="ais-kpi-card">
      <span class="ais-kpi-label">Registered Agents</span>
      <span class="ais-kpi-value text-[#a78bfa]">{store.agentsSummaryMetrics.registeredAgents}</span
      >
      <span class="ais-kpi-meta"
        >{store.agentsSummaryMetrics.distinctFamilies} canonical families · synthetic</span
      >
    </div>

    <div class="ais-kpi-card">
      <span class="ais-kpi-label">Released Revisions</span>
      <span class="ais-kpi-value text-[#34d399]"
        >{store.agentsSummaryMetrics.releasedRevisions}</span
      >
      <span class="ais-kpi-meta">Immutable snapshots · mock release</span>
    </div>

    <div class="ais-kpi-card">
      <span class="ais-kpi-label">Active Drafts / Review</span>
      <span class="ais-kpi-value text-[#fbbf24]">
        {store.agentsSummaryMetrics.activeDraftAgents} / {store.agentsSummaryMetrics
          .reviewRequiredAgents}
      </span>
      <span class="ais-kpi-meta">Drafts / Pending review</span>
    </div>

    <div class="ais-kpi-card">
      <span class="ais-kpi-label">Prototype / Quarantined</span>
      <span class="ais-kpi-value text-[#f87171]">
        {store.agentsSummaryMetrics.prototypeAgents} / {store.agentsSummaryMetrics
          .quarantinedAgents}
      </span>
      <span class="ais-kpi-meta"
        >{store.agentsSummaryMetrics.unresolvedDependencyAgents} unresolved dep(s)</span
      >
    </div>

    <div class="ais-kpi-card">
      <span class="ais-kpi-label">Council Profiles</span>
      <span class="ais-kpi-value text-[#38bdf8]"
        >{store.agentsSummaryMetrics.councilProfilesCount}</span
      >
      <span class="ais-kpi-meta">Reusable role contracts (not live teams)</span>
    </div>

    <div class="ais-kpi-card">
      <span class="ais-kpi-label">Policy Coverage</span>
      <span class="ais-kpi-value text-[#60a5fa]">
        {store.agentsSummaryMetrics.policyCoverageNumerator} / {store.agentsSummaryMetrics
          .policyCoverageDenominator}
      </span>
      <span class="ais-kpi-meta">{store.agentsSummaryMetrics.policyCoverageScopeLabel}</span>
    </div>

    <div class="ais-kpi-card">
      <span class="ais-kpi-label">Dated Skills Map</span>
      <span class="ais-kpi-value text-[#2dd4bf]"
        >{store.skillsMapSummary.totalMappedSkills} skills</span
      >
      <span class="ais-kpi-meta">
        {store.skillsMapSummary.lifecycleStagesCount} stages · 259 w/ agent metadata (≠ 259 agents)
      </span>
    </div>
  </div>

  <!-- 5 Contextual Workbench Modes + Operator Role + Actions -->
  <div
    class="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#2b3c4b]/70 pt-2.5"
  >
    <nav class="agt21-mode-bar" aria-label="Agents engineering workbench modes">
      {#each modes as mode (mode.id)}
        <button
          type="button"
          class="agt21-mode-btn"
          aria-pressed={store.agentsWorkbenchMode === mode.id}
          title={mode.subtitle}
          onclick={() => (store.agentsWorkbenchMode = mode.id)}
        >
          <Icon name={mode.icon} size={13} />
          <span>{mode.label}</span>
        </button>
      {/each}
    </nav>

    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="ais-btn agt21-drawer-toggle-left"
        aria-expanded={store.agentsLeftDrawerOpen}
        onclick={() => (store.agentsLeftDrawerOpen = !store.agentsLeftDrawerOpen)}
      >
        <Icon name="list" size={13} />
        Registry Rail
      </button>

      <label class="flex items-center gap-1 text-xs text-slate-300">
        <span class="text-slate-400">Operator:</span>
        <select
          aria-label="Simulated human operator permission role"
          class="ais-select"
          value={store.operatorRole}
          onchange={(e) =>
            (store.operatorRole = (e.currentTarget as HTMLSelectElement)
              .value as HumanOperatorRole)}
        >
          {#each operatorRoles as op (op.id)}
            <option value={op.id}>{op.label}</option>
          {/each}
        </select>
      </label>

      <div class="flex items-center gap-1">
        <select
          aria-label="Select Agents V21 fixture scenario A to U"
          class="ais-select max-w-52"
          value={selectedScenarioCode}
          onchange={(e) => {
            selectedScenarioCode = (e.currentTarget as HTMLSelectElement)
              .value as AgentsV21ScenarioCode;
            store.loadV21Scenario(selectedScenarioCode);
          }}
        >
          {#each store.agentsV21Scenarios as sc (sc.code)}
            <option value={sc.code}>Fixture {sc.code}: {sc.title}</option>
          {/each}
        </select>
      </div>

      <button
        type="button"
        class="ais-btn ais-btn-primary"
        disabled={!store.canOperatorPerform('edit-agent-draft').allowed}
        onclick={() => (store.creationStudioOpen = true)}
      >
        <Icon name="plus" size={13} />
        Create Agent
      </button>

      <button
        type="button"
        class="ais-btn"
        onclick={() => {
          store.exportSanitizedSelectedManifest();
          store.manifestModalOpen = true;
        }}
      >
        <Icon name="download" size={13} />
        Manifest I/O
      </button>

      <button
        type="button"
        class="ais-btn agt21-drawer-toggle-right"
        aria-expanded={store.agentsRightDrawerOpen}
        onclick={() => (store.agentsRightDrawerOpen = !store.agentsRightDrawerOpen)}
      >
        <Icon name="shield" size={13} />
        Authority Drawer
      </button>
    </div>
  </div>

  <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
    <div>
      <strong class="text-slate-300">Canonical Ownership Invariant:</strong> Agents defines reusable identities,
      missions, bindings &amp; Council Profiles · Skills &amp; Tools owns capabilities · Governance owns
      permissions · Evolution Lab owns behavioral evaluation &amp; release gates.
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <a href="/ai-system/skills-tools" class="text-[#2dd4bf] underline">Skills &amp; Tools</a>
      <a href="/ai-system/governance" class="text-[#fbbf24] underline">Governance</a>
      <a href="/ai-system/evolution-lab" class="text-[#38bdf8] underline">Evolution Lab</a>
    </div>
  </div>
</section>
