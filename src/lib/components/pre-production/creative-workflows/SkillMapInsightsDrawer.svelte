<script lang="ts">
  import { modal } from '$lib/components/shared/modal';
  import { APPROVED_V12_ADRS, CANDIDATE_NODETOOL_PACKAGES } from '$lib/creative-workflows/domain';
  import type { CreativeWorkflowsStore } from '$lib/creative-workflows/workspace.svelte';

  let { store }: { store: CreativeWorkflowsStore } = $props();
</script>

{#if store.skillInsightsOpen}
  <dialog
    use:modal
    class="cw-dialog"
    aria-labelledby="cw-skills-insights-title"
    onclose={() => (store.skillInsightsOpen = false)}
  >
    <div class="space-y-4 text-xs">
      <div class="flex items-start justify-between gap-3">
        <div>
          <span class="cw-pill sim">AI System Registry Snapshot · Contextual Drawer</span>
          <h2 id="cw-skills-insights-title" class="mt-1.5 text-base font-semibold text-slate-100">
            Skills Map Insights, NodeTool Boundary &amp; V12 Architectural Decisions
          </h2>
        </div>
        <button
          type="button"
          class="cw-btn"
          aria-label="Close Skills Map Insights"
          onclick={() => (store.skillInsightsOpen = false)}
        >
          ✕
        </button>
      </div>

      <!-- 306-Skill Registry Coverage (Kept out of permanent Canvas space per Section 38) -->
      <div class="grid grid-cols-3 gap-2 sm:grid-cols-6 text-center">
        <div class="cw-card">
          <strong class="block text-base text-teal-300"
            >{store.skillsSnapshotSummary.totalSkills}</strong
          >
          <span class="text-[9px] text-slate-400">Skills</span>
        </div>
        <div class="cw-card">
          <strong class="block text-base text-cyan-300"
            >{store.skillsSnapshotSummary.lifecycleStageCount}</strong
          >
          <span class="text-[9px] text-slate-400">Stages</span>
        </div>
        <div class="cw-card">
          <strong class="block text-base text-slate-100"
            >{store.skillsSnapshotSummary.totalScripts}</strong
          >
          <span class="text-[9px] text-slate-400">Scripts</span>
        </div>
        <div class="cw-card">
          <strong class="block text-base text-slate-100"
            >{store.skillsSnapshotSummary.supportingFilesCount}</strong
          >
          <span class="text-[9px] text-slate-400">Files</span>
        </div>
        <div class="cw-card">
          <strong class="block text-base text-amber-300"
            >{store.skillsSnapshotSummary.totalFindings}</strong
          >
          <span class="text-[9px] text-slate-400">Findings</span>
        </div>
        <div class="cw-card">
          <strong class="block text-base text-purple-300"
            >{store.skillsSnapshotSummary.discoveryResearchSkills}</strong
          >
          <span class="text-[9px] text-slate-400">Discovery Skills</span>
        </div>
      </div>

      <p class="text-[10.5px] text-amber-200">
        Honesty Disclosure: Registry statistics reflect historical catalog coverage (<code
          >src/lib/ai-system/registry.generated.ts</code
        >). Zero Python scripts are executed, and not every skill or script is converted into a
        graph node.
      </p>

      <!-- 8 Governed Creative Skill Invocation Descriptors -->
      <div class="space-y-1.5">
        <strong class="block text-slate-200">8 Candidate Creative Workflow Skill Adapters</strong>
        <div class="grid gap-2 md:grid-cols-2">
          {#each store.skills as sk (sk.skillId)}
            <div class="rounded border border-slate-800 bg-slate-950/70 p-2 text-[10px]">
              <div class="flex items-center justify-between gap-1">
                <strong class="font-mono text-teal-300">{sk.skillId}</strong>
                <span class="cw-pill">{sk.registryStatus} · {sk.verificationStatus}</span>
              </div>
              <div class="mt-0.5 text-slate-400">
                Registry ID: {sk.registryRecordId} · Stage: {sk.lifecycleStage} · Scripts: {sk.scriptCount}
                · Findings: {sk.findingCount}
              </div>
            </div>
          {/each}
        </div>
      </div>

      <!-- Preserved V12 ADRs -->
      <div class="space-y-1.5">
        <strong class="block text-slate-200"
          >Preserved V12 Architectural Decisions (NT-ADR-001..006)</strong
        >
        <div class="grid gap-1.5 md:grid-cols-2">
          {#each APPROVED_V12_ADRS as adr (adr.id)}
            <div class="rounded border border-slate-800 bg-slate-950/60 p-2 text-[9.5px]">
              <strong>{adr.id} — {adr.title}</strong>
              <p class="text-slate-400">{adr.frontendEnforcement}</p>
            </div>
          {/each}
        </div>
      </div>

      <!-- Candidate NodeTool Future Worker Boundary -->
      <div class="space-y-1">
        <strong class="block text-slate-200">
          Candidate Future NodeTool Worker Packages (Not Installed · AGPL-3.0 Gate Pending)
        </strong>
        <div class="flex flex-wrap gap-1.5">
          {#each CANDIDATE_NODETOOL_PACKAGES as pkg (pkg.packageName)}
            <span class="cw-pill" title={pkg.licenseReview}>{pkg.packageName}</span>
          {/each}
        </div>
      </div>
    </div>
  </dialog>
{/if}
