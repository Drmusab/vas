<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { display, strategies } from '$lib/story-diagnostics/models';
  import { simulate } from '$lib/story-diagnostics/domain';
  import type { DiagnosticsWorkspace } from '$lib/story-diagnostics/workspace.svelte';
  let { w }: { w: DiagnosticsWorkspace } = $props();
  let strategy = $state<(typeof strategies)[number]>('Clarify Transition');
</script>

<div class="sd-analysis">
  <Panel title="Root Cause Chain" icon="network" collapsible>
    <div class="sd-cause-graph">
      <div class="sd-symptom"><small>Observed symptom</small><strong>{w.f.title}</strong></div>
      <span aria-hidden="true">→</span>
      <div>
        {#each w.causes as h}<button
            class:sd-selected={w.cause === h.id}
            onclick={() => (w.cause = h.id)}>{h.title}<small>{display(h.status)}</small></button
          >{/each}{#if !w.causes.length}<p>
            No cause has been proposed for this imported finding.
          </p>{/if}
      </div>
      <span aria-hidden="true">→</span>
      <div class="sd-cause-output">
        <Icon name="workflow" /><small>Candidate repair</small>{w.p?.title ?? 'No draft selected'}
      </div>
    </div>
    {#each w.causes.filter((h) => h.id === w.cause) as h}<p>{h.rationale}</p>
      <small
        >Supports: {h.supportingAnchorIds.join(', ') || 'none'} · Counterevidence: {h.contradictingAnchorIds.join(
          ', ',
        ) || 'none'}</small
      >
      <div class="sd-row">
        <button onclick={() => w.open('cause', h.id)}>Review hypothesis</button><button
          onclick={() => w.open('causes')}>Compare causes</button
        >
      </div>{/each}<small
      >Accepting a cause supports repair planning; it does not establish causal truth.</small
    >
  </Panel>
  <Panel title="Story Impact / Dependencies" icon="network" collapsible>
    <div class="sd-impact">
      <div class="sd-impact-center">{w.f.targetEntityId}<small>Selected source unit</small></div>
      {#each w.deps as dep}<button
          class:sd-direct={dep.basis === 'explicit-reference'}
          class:sd-in-scope={w.p?.confirmedDependencies.includes(dep.id)}
          onclick={() => w.open('dependency', dep.id)}
          ><Icon
            name={dep.basis === 'explicit-reference' ? 'layers' : 'workflow'}
          />{dep.targetLabel}<small
            >{dep.basis === 'explicit-reference'
              ? 'Confirmed fixture link'
              : 'Potential effect'}</small
          ></button
        >{/each}
    </div>
    <small
      >{w.deps.filter((x) => x.basis === 'explicit-reference').length} explicit references · {w.deps.filter(
        (x) => x.basis !== 'explicit-reference',
      ).length} potential effects. Teal outline marks the selected proposal’s scope.</small
    >
  </Panel>
  <Panel title="Repair Lab" icon="workflow" detail={w.repairs.length + ' alternatives'} collapsible>
    <div class="sd-repairs">
      {#each w.repairs as p}<article class:sd-selected={w.p?.id === p.id}>
          <button
            class="sd-repair-select"
            aria-pressed={w.p?.id === p.id}
            onclick={() => (w.proposal = p.id)}
            ><Icon name="file" /><strong>{p.title}</strong></button
          >
          <dl>
            <div>
              <dt>Scope</dt>
              <dd>{p.scope}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{display(p.status)}</dd>
            </div>
            <div>
              <dt>Target</dt>
              <dd>{p.targetModule}</dd>
            </div>
          </dl>
          <small>{p.risks[0]}</small>
          <div class="sd-row">
            <button
              onclick={() => {
                w.proposal = p.id;
                w.open('diff');
              }}>Preview</button
            ><button
              onclick={() => {
                w.proposal = p.id;
                w.open('repair');
              }}>Edit</button
            >
          </div>
        </article>{/each}
    </div>
    <div class="sd-row">
      <button disabled={w.repairs.length < 2} onclick={() => w.open('compare')}
        >Compare repairs</button
      ><button
        disabled={!w.p}
        onclick={() => {
          if (
            w.act(
              (d) => simulate(d, w.p!.id),
              'Sandbox check completed; production finding remains open.',
              false,
            )
          )
            w.open('receipt', w.data.receipts.at(-1)!.id);
        }}>Simulate repair</button
      ><button disabled={!w.p} onclick={() => w.open('approve')}>Approve draft</button><button
        disabled={!w.p}
        onclick={() => w.open('reject')}>Reject draft</button
      ><button disabled={!w.p} onclick={() => w.open('handoff')}>Prepare handoff</button>
    </div>
    <div class="sd-row">
      <select aria-label="Repair strategy" bind:value={strategy}
        >{#each strategies as s}<option>{s}</option>{/each}</select
      ><button onclick={() => w.addRepair(strategy)}>Add alternative</button>
    </div>
    <small>Estimates are qualitative. Draft approval changes no source or production content.</small
    >
  </Panel>
</div>
