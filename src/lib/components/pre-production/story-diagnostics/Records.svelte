<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { registrySnapshot } from '$lib/ai-system/registry.generated';
  import { display, categories } from '$lib/story-diagnostics/models';
  import { adapters, councils } from '$lib/story-diagnostics/adapters';
  import type { DiagnosticsWorkspace } from '$lib/story-diagnostics/workspace.svelte';
  let { w }: { w: DiagnosticsWorkspace } = $props();
  const issueOverlays: Record<string, string> = {
    'Repetition clusters': 'repeated-explanation',
    'Missing transitions': 'transition',
    'Setup / payoff gaps': 'missing-payoff',
  };
</script>

<div class="sd-records">
  <Panel title="Regression Sentinel" icon="shield" collapsible>
    {#if !w.data.regressions.length}<p>
        No regression check has produced a new finding in this session.
      </p>{/if}
    {#each w.data.regressions as reg}<div class="sd-record">
        <span class="sd-badge" data-tone="medium">{reg.status}</span><strong
          >{reg.rule.ruleId} · {reg.rule.explanation}</strong
        ><button onclick={() => w.open('regression', reg.id)}>Review</button>
      </div>{/each}
    <p class="sd-note">
      Re-check the actual production revision after a repair. Sandbox outcomes are limited to the
      declared local rules.
    </p>
  </Panel>
  <Panel
    title="Diagnostic Debt Ledger"
    icon="layers"
    detail={w.data.debt.length + ' items'}
    collapsible
  >
    {#each w.data.debt as debt}<button
        class="sd-ledger"
        onclick={() => {
          w.choose(debt.findingId);
          w.open('debt', debt.id);
        }}
        ><span
          >{w.data.findings.find((f) => f.id === debt.findingId)?.title ?? debt.findingId}<small
            >{debt.ownerId} · {debt.revisitCondition}</small
          ></span
        ><span class="sd-badge" data-tone={debt.status === 'triggered' ? 'medium' : 'neutral'}
          >{display(debt.status)}</span
        ></button
      >{/each}
  </Panel>
  <Panel
    title="Repair Verification Receipts"
    icon="clipboard"
    detail={w.data.receipts.length + ' local checks'}
    collapsible
  >
    <div class="sd-scroll">
      <table>
        <thead
          ><tr
            ><th>Finding / proposal</th><th>Revision</th><th>Sandbox result</th><th>Review</th></tr
          ></thead
        ><tbody
          >{#each [...w.data.receipts].reverse() as r}<tr
              ><td>{r.findingId}<small>{r.repairProposalId} v{r.proposalVersion}</small></td><td
                >{r.baselineRevisionId} → {r.evaluatedRevisionId}</td
              ><td
                ><span
                  class="sd-badge"
                  data-tone={r.outcome === 'passed-local-checks' ? 'good' : 'medium'}
                  >{display(r.outcome)}</span
                ><small>Awaiting actual revision</small></td
              ><td><button onclick={() => w.open('receipt', r.id)}>Inspect</button></td></tr
            >{/each}</tbody
        >
      </table>
    </div>
  </Panel>
</div>
<Panel
  title="Narrative X-ray"
  icon="scan"
  detail="Overlay on supplied source units"
  collapsible
  compact
>
  <div class="sd-row">
    <label
      >Overlay <select aria-label="Narrative overlay" bind:value={w.overlay}
        ><option>Findings</option><option>Repairs</option
        >{#each [...categories, ...Object.keys(issueOverlays)] as c}<option>{c}</option
          >{/each}</select
      ></label
    ><a href="/pre-production/story/narrative-structure">Open Narrative Structure ↗</a>
  </div>
  <div class="sd-xray">
    {#each w.r.units as u, i}<article>
        <small>{String(i + 1).padStart(2, '0')} · {u.id}</small><strong>{u.title}</strong
        >{#each w.data.findings.filter((f) => f.targetEntityId === u.id && (w.overlay === 'Findings' || (w.overlay === 'Repairs' && f.repairProposalIds.length) || f.category === w.overlay || f.issueKey === issueOverlays[w.overlay])) as f}<button
            class:sd-selected={w.f.id === f.id}
            onclick={() => w.choose(f.id)}
            >{f.title}<small
              >{w.overlay === 'Repairs'
                ? f.repairProposalIds.length + ' drafts'
                : display(f.status)}</small
            ></button
          >{/each}
      </article>{/each}
  </div>
</Panel>
<div class="sd-footer-grid">
  <Panel
    title="Skill Descriptors / Diagnostic Adapters"
    icon="sparkles"
    detail={adapters.length + ' mapped descriptors'}
  >
    <div class="sd-tags">
      {#each adapters as a}<button onclick={() => w.open('skill', a.id)}
          >{a.alias} <span aria-hidden="true">↗</span></button
        >{/each}<button onclick={() => w.open('rules')}>Local rule catalog</button>
    </div>
    <small
      >Skills Map snapshot · {registrySnapshot.generated} · {registrySnapshot.totalSkills} skills · {registrySnapshot
        .stages.length} stages · {registrySnapshot.totalScripts.toLocaleString('en-US')} scripts. Local
      descriptor mapping.</small
    >
  </Panel>
  <Panel title="Editorial QA Council" icon="users" detail="Simulated review assistance">
    <div class="sd-council">
      {#each councils as role, i}<button onclick={() => w.open('council', String(i))}
          ><strong>{role[0]}</strong><small>{role[1]}</small></button
        >{/each}
    </div>
    <small
      >Authored mock candidates enter the same import and human review path. No AI agents run here.</small
    >
  </Panel>
</div>
