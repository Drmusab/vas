<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { TemplatesStore } from '$lib/templates/workspace.svelte';

  let { store }: { store: TemplatesStore } = $props();
</script>

{#if store.advisorOpen}
  <dialog
    class="tpl-dialog"
    use:modal
    aria-labelledby="tpl-advisor-title"
    onclose={() => (store.advisorOpen = false)}
  >
    <header class="tpl-dialog-head">
      <div>
        <h2 id="tpl-advisor-title" style="font-size: 14px; font-weight: 600;">
          Contextual Template Advisor &amp; Skills Map Registry
        </h2>
        <p style="font-size: 10.5px; color: #88a9b8;">
          Advisory review proposals only — never auto-applies changes, executes Python scripts, or
          calls live AI.
        </p>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Advisor and Skills Drawer"
        onclick={() => (store.advisorOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="tpl-dialog-body">
      <div class="tpl-finding info">
        <strong>Verified Registry Snapshot ({store.registryStats.generated}):</strong>
        {store.registryStats.totalSkills} skills · {store.registryStats.stageCount} stages ·
        {store.registryStats.totalScripts} scripts · {store.registryStats.totalFindings} findings. All
        adapters below are strictly read-only descriptors.
      </div>

      <!-- 6 Contextual Advisory Roles -->
      <div class="tpl-subbox">
        <div class="tpl-subbox-title">
          <span
            >6 Contextual Advisory Roles — {store.selectedDefinition?.name ??
              'Selected Template'}</span
          >
          <span class="tpl-pill muted">Simulated Local Review</span>
        </div>

        {#each store.advisorRecommendations as rec (rec.id)}
          <div class="tpl-field">
            <div class="tpl-field-head">
              <span>{rec.role}</span>
              <span
                class="tpl-pill {rec.reviewStatus === 'acknowledged'
                  ? 'ok'
                  : rec.reviewStatus === 'dismissed'
                    ? 'muted'
                    : 'info'}"
              >
                {rec.reviewStatus}
              </span>
            </div>
            <div style="font-size: 10px; color: #8cb0bf;">
              <strong>Trigger:</strong>
              {rec.triggerFinding}
            </div>
            <div style="font-size: 10.5px; color: #dff2f7;">
              <strong>Proposal:</strong>
              {rec.proposedAction}
            </div>
            <div style="font-size: 10px; color: #96b8c6;">
              <strong>Rationale:</strong>
              {rec.rationale} · <strong>Impact:</strong>
              {rec.potentialImpact}
            </div>
            <div style="display: flex; gap: 6px; margin-top: 3px;">
              <button
                type="button"
                class="tpl-btn sm primary"
                disabled={rec.reviewStatus === 'acknowledged'}
                onclick={() => store.setRecommendationReview(rec.id, 'acknowledged')}
              >
                Acknowledge
              </button>
              <button
                type="button"
                class="tpl-btn sm"
                disabled={rec.reviewStatus === 'dismissed'}
                onclick={() => store.setRecommendationReview(rec.id, 'dismissed')}
              >
                Dismiss
              </button>
            </div>
          </div>
        {/each}
      </div>

      <!-- 6 Mapped Skills from Skills Map -->
      <div class="tpl-subbox">
        <div class="tpl-subbox-title">
          <span>Mapped Skills Registry ({store.skillAdapters.length} Verified Skills)</span>
          <span class="tpl-pill warn">Skill Adapter — Not Connected</span>
        </div>

        {#each store.skillAdapters as skill (skill.skillId)}
          <div class="tpl-field">
            <div class="tpl-field-head">
              <span>{skill.name}</span>
              <span class="tpl-pill warn">{skill.connectionStatus}</span>
            </div>
            <div style="font-size: 10px; color: #9ec0ce;">
              Stage: <strong>{skill.lifecycleStage}</strong> · Status:
              <strong>{skill.registryStatus}</strong>
              · Quality: <strong>{skill.quality}</strong> · Scripts:
              <strong>{skill.scriptCount}</strong>
              · Findings: <strong>{skill.findingCount}</strong>
            </div>
            <div style="font-size: 10px; color: #cfe6ee;">{skill.role}</div>
            <div style="font-size: 9.5px; color: #82a3b3;">{skill.limitations}</div>

            {#if skill.mappedScripts.length > 0}
              <details style="margin-top: 3px; font-size: 10px; color: #9ec0ce;">
                <summary style="cursor: pointer; font-weight: 600;">
                  View {skill.mappedScripts.length} Mapped Script Reference(s) (Read-Only)
                </summary>
                <div
                  style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; margin-top: 5px;"
                >
                  {#each skill.mappedScripts as m (m.script)}
                    <div
                      style="padding: 3px 6px; border-radius: 4px; background: #08131b; border: 1px solid #1b313e;"
                    >
                      <div style="color: #d7eff5; font-family: monospace;">{m.script}</div>
                      <div style="color: #7ea0b0; font-size: 9px;">{m.capability}</div>
                    </div>
                  {/each}
                </div>
              </details>
            {/if}

            <div style="margin-top: 4px;">
              <button
                type="button"
                class="tpl-btn sm"
                disabled
                title="Skill Adapter — Not Connected in frontend-only mode"
              >
                Run Skill (Unavailable)
              </button>
            </div>
          </div>
        {/each}
      </div>
    </div>

    <footer class="tpl-dialog-foot">
      <button type="button" class="tpl-btn" onclick={() => (store.advisorOpen = false)}>
        Close
      </button>
    </footer>
  </dialog>
{/if}
