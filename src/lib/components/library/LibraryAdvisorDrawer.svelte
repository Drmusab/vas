<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { LibraryStore } from '$lib/library/workspace.svelte';

  let { store }: { store: LibraryStore } = $props();

  function triggerInsightAction(category: string, assetId?: string) {
    if (assetId) store.selectAsset(assetId);
    if (category === 'relink') {
      store.advisorOpen = false;
      store.relinkOpen = true;
    } else if (category === 'duplicates') {
      store.advisorOpen = false;
      store.duplicatesOpen = true;
    } else if (category === 'portability') {
      store.advisorOpen = false;
      store.portabilityOpen = true;
    } else if (category === 'resilience') {
      store.inspectorTab = 'storage';
      store.advisorOpen = false;
    } else if (category === 'rights') {
      store.inspectorTab = 'rights';
      store.advisorOpen = false;
    }
  }
</script>

{#if store.advisorOpen}
  <dialog
    class="lib-dialog"
    use:modal
    aria-labelledby="lib-advisor-title"
    onclose={() => (store.advisorOpen = false)}
  >
    <header class="lib-dialog-head">
      <div>
        <span class="eyebrow">CONTEXTUAL LIBRARY ADVISOR · READ-ONLY SKILLS MAP ADAPTERS</span>
        <h2 id="lib-advisor-title" class="text-sm font-semibold text-[#e6f3f6]">
          Library Lifecycle Advisor &amp; Skills Registry ({store.skillAdapters.length} Descriptors)
        </h2>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Library Advisor"
        onclick={() => (store.advisorOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="lib-dialog-body">
      <div class="lib-subbox info text-[10.5px]">
        Historical Skills Map snapshot ({store.registryStats.generated}):
        <strong>{store.registryStats.totalSkills} skills</strong>,
        <strong>{store.registryStats.stageCount} stages</strong>,
        <strong>{store.registryStats.totalScripts.toLocaleString()} scripts</strong>,
        <strong>{store.registryStats.totalFindings} audit findings</strong>. Registry statistics are
        historical metadata only — no skills are connected or executable in this frontend-only
        build.
      </div>

      <section class="flex flex-col gap-2" aria-label="Contextual Lifecycle Reminders">
        <strong class="text-xs text-[#e0eff3]"
          >Contextual Lifecycle Reminders (Deterministic)</strong
        >
        {#each store.advisorInsights as insight (insight.id)}
          <div
            class="lib-subbox {insight.severity === 'critical'
              ? 'danger'
              : insight.severity === 'warning'
                ? 'warn'
                : 'teal'}"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-[11px]">{insight.title}</strong>
              <span class="lib-pill">{insight.category}</span>
            </div>
            <p class="text-[10.5px] text-[#c7dfe8]">{insight.detail}</p>
            {#if insight.actionLabel || insight.assetId}
              <div>
                <button
                  type="button"
                  class="button"
                  onclick={() => triggerInsightAction(insight.category, insight.assetId)}
                >
                  {insight.actionLabel ?? 'Inspect Affected Asset'}
                </button>
              </div>
            {/if}
          </div>
        {/each}
      </section>

      <section class="flex flex-col gap-2" aria-label="Library Skill Adapters">
        <strong class="text-xs text-[#e0eff3]">
          Relevant Skills Map Descriptors ({store.skillAdapters.length})
        </strong>
        {#each store.skillAdapters as skill (skill.requestedId)}
          <div class="lib-subbox">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <code class="text-[11px] font-semibold text-[#96eee0]">{skill.name}</code>
                <span class="ml-2 text-[10px] text-[#7ea0af]">
                  ID: <code>{skill.skillId}</code> · {skill.lifecycleStage}
                </span>
              </div>
              <span class="lib-pill warn">{skill.connectionStatus}</span>
            </div>
            <p class="text-[10.5px] text-[#cde2ea]">{skill.integrationRole}</p>
            <div class="text-[9.5px] text-[#85a4b3]">
              Registry: {skill.auditStatus} · {skill.scriptCount} scripts · {skill.findingCount}
              findings
            </div>
            <div class="text-[9.5px] text-[#7f9dac]">
              Input: {skill.inputContract} → Output: {skill.outputContract}
            </div>
            <div class="flex items-center justify-between gap-2 pt-0.5">
              <span class="text-[9.5px] text-[#e6ca80]">{skill.limitations}</span>
              <button type="button" class="button" disabled>Run Skill (Unavailable)</button>
            </div>
          </div>
        {/each}
      </section>
    </div>
  </dialog>
{/if}
