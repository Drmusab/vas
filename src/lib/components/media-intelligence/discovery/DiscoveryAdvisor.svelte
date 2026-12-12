<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import { SKILLS_REGISTRY_STATS } from '$lib/media-intelligence/skills';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';

  let { store }: { store: MediaIntelligenceStore } = $props();
</script>

{#if store.advisorOpen}
  <dialog
    class="mi-dialog"
    use:modal
    aria-labelledby="mi-advisor-title"
    onclose={() => (store.advisorOpen = false)}
  >
    <header class="mi-dialog-head">
      <div>
        <span class="eyebrow">DISCOVERY ADVISOR · SIMULATED RECOMMENDATIONS & SKILLS METADATA</span>
        <h2 id="mi-advisor-title" class="text-sm font-semibold text-[#e5f1f4]">
          Contextual Discovery Advisor & Relevant Skills
        </h2>
      </div>
      <button
        class="icon-button"
        aria-label="Close Discovery Advisor"
        onclick={() => (store.advisorOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="mi-dialog-body">
      <div class="flex flex-wrap items-center gap-2">
        <span class="mi-pill warn">Skill Adapter — Not Connected</span>
        <span class="mi-pill info">
          Historical Skills Map Snapshot ({SKILLS_REGISTRY_STATS.generated}):
          {SKILLS_REGISTRY_STATS.totalSkills} skills · {SKILLS_REGISTRY_STATS.stageCount} stages ·
          {SKILLS_REGISTRY_STATS.totalScripts} scripts · {SKILLS_REGISTRY_STATS.totalFindings}
          findings
        </span>
      </div>
      <p class="mi-meta-line">
        Registry counts are historical inventory statistics, not production-readiness proof. No
        Python scripts, external models, or Skills Runtime commands execute in this frontend.
      </p>

      <section class="flex flex-col gap-2" aria-label="Simulated advisor recommendations">
        <span class="eyebrow">CONTEXTUAL RECOMMENDATIONS (SIMULATED)</span>
        {#each store.advisorRecommendations as rec (rec.id)}
          <div class="mi-context-box">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-xs text-[#dff0f3]">{rec.role} · {rec.title}</strong>
              <span class="mi-pill"><code>{rec.skillId}</code></span>
            </div>
            <p class="text-[11px] text-[#b4ccd6]">{rec.explanation}</p>
            <ul class="m-0 list-disc pl-4 text-[10px] text-[#83a1b0]">
              {#each rec.assumptions as item (item)}
                <li>{item}</li>
              {/each}
            </ul>
            {#if rec.suggestedQuery}
              <div>
                <button
                  class="button"
                  onclick={() => {
                    store.setQuery(rec.suggestedQuery!);
                    store.advisorOpen = false;
                  }}
                >
                  {rec.actionLabel ?? `Apply query "${rec.suggestedQuery}"`}
                </button>
              </div>
            {/if}
          </div>
        {/each}
      </section>

      <section
        class="flex flex-col gap-2 border-t border-[var(--line)] pt-3"
        aria-label="Skill adapters"
      >
        <span class="eyebrow">RELEVANT SKILLS MAP ADAPTERS ({store.skillAdapters.length})</span>
        {#each store.skillAdapters as adapter (adapter.requestedId)}
          <div class="mi-context-box">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong class="text-[11.5px] text-[#e0eef2]">{adapter.name}</strong>
                <span class="ml-1.5 text-[10px] text-[#7e9dab]"><code>{adapter.skillId}</code></span
                >
              </div>
              <div class="flex flex-wrap gap-1.5">
                <span class="mi-pill info">{adapter.lifecycleStage}</span>
                <span class="mi-pill warn">{adapter.connectionStatus}</span>
              </div>
            </div>
            <p class="text-[10.5px] text-[#b1cad4]">{adapter.capability}</p>
            <div class="text-[10px] text-[#81a0ae]">
              <strong>Module:</strong>
              {adapter.relevantModule} ·
              <strong>Audit:</strong>
              {adapter.auditStatus} ({adapter.scriptCount} scripts, {adapter.findingCount} findings)
            </div>
            <div class="text-[10px] text-[#7a97a6]">
              <strong>Input:</strong>
              {adapter.inputContract} ·
              <strong>Output:</strong>
              {adapter.outputContract}
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span class="text-[10px] text-[#9eb49e]">{adapter.scopeLimitations}</span>
              <button
                class="button"
                disabled
                title="Live skill execution is disabled in frontend-only mode"
              >
                Run Skill (Unavailable)
              </button>
            </div>
          </div>
        {/each}
      </section>
    </div>
  </dialog>
{/if}
