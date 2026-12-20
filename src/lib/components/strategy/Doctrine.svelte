<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import {
    activeObjectives,
    doctrine,
    identityKeys,
    guardKeys,
    ref,
    type Context,
    interventions,
  } from '$lib/strategy/domain';
  import {
    draftDoctrine,
    draftObjective,
    detectDoctrineContradictions,
  } from '$lib/strategy/doctrine';
  import { evaluateDecisionFreshness } from '$lib/strategy/decisions';
  import Editor from './Editor.svelte';
  import Skills from './Skills.svelte';
  import Positioning from './Positioning.svelte';
  let { q }: { q: Context } = $props();
  let s = $derived(q.s),
    doc = $derived(doctrine(s)),
    goals = $derived(activeObjectives(s));
  let findings = $derived(
    detectDoctrineContradictions(s, s.draft.doc ?? doc, s.draft.plan?.playbook),
  );
  let section = $state(''),
    drawer = $state(false);
  function open(name: string, id?: string) {
    if (name === 'Objective') draftObjective(s, id);
    else draftDoctrine(s);
    section = name;
  }
</script>

{#snippet control(name: string)}
  <button onclick={() => open(name)} aria-label={'Edit ' + name}>Edit</button>
{/snippet}
{#snippet rail()}
  <div class="st-stack">
    <h2><Icon name="layers" /> Strategy Context</h2>
    <Panel prefix="st" title="Doctrine Snapshot" icon="compass"
      ><p>{doc.identity['Creative identity']} · {doc.identity['Long-term direction']}</p>
      <small>{ref(doc)} · {doc.approvedBy} · {doc.approvedAt?.slice(0, 10)}</small></Panel
    >
    <Panel prefix="st" title="Strategic Skills" icon="sparkles"><Skills {s} /></Panel>
    <Panel prefix="st" title="Focus & Alignment" icon="shield">
      {#each goals as o}<div class="st-row">
          <Icon name={o.doctrine === ref(doc) ? 'check' : 'clock'} />{o.title}<small class="st-push"
            >{o.doctrine === ref(doc) ? o.priority : 'Review'}</small
          >
        </div>{/each}
      {#each interventions(s).filter((v) => v.status === 'Approved' && !s.retired.includes(ref(v))) as r}
        {@const f = evaluateDecisionFreshness(q, r)}
        <p class:st-warn={!f.ok}>{ref(r)} · {f.reason}</p>{/each}
    </Panel>
    <Panel prefix="st" title="Next Strategic Actions" icon="arrow">
      <button class="st-wide" onclick={() => open('Identity')}
        >{s.draft.doc ? 'Resume doctrine draft' : 'Refine doctrine'} →</button
      >
      <button class="st-wide" onclick={() => open('Audience')}>Review archetypes →</button>
      <button class="st-wide" onclick={() => open('Pillars')}>Set pillar priorities →</button>
      <button class="st-wide" onclick={() => open('Review')}>Compare revisions →</button>
      <a class="st-wide" href="/strategy/growth-monetization"
        >{s.draft.plan ? 'Resume proposal' : 'Review growth evidence'} →</a
      >
    </Panel>
  </div>
{/snippet}
<div class="st-mobile"><button onclick={() => (drawer = true)}>Strategy Context</button></div>
<div class="st-layout">
  <div class="st-doc">
    <Panel prefix="st" title="Channel Doctrine" icon="compass">
      {#snippet actions()}{@render control('Identity')}{/snippet}
      {#each identityKeys.slice(0, 6) as key, i}<div class="st-pair">
          <b
            ><Icon
              name={['target', 'file', 'shield', 'sparkles', 'bookmark', 'x'][i]}
              size={13}
            />{key}</b
          ><span>{doc.identity[key]}</span>
        </div>{/each}
      <details>
        <summary>Identity & commitments</summary>{#each identityKeys.slice(6) as key}<p>
            <b>{key}</b> · {doc.identity[key]}
          </p>{/each}
      </details>
    </Panel>
    <Panel prefix="st" title="Audience Positioning" icon="users">
      {#snippet actions()}{@render control('Audience')}{/snippet}
      <small>Intended learners · unmeasured</small>
      {#each doc.audiences as a, i}
        <details class="st-avatar">
          <summary
            ><span class="st-symbol"
              ><Icon name={['brain', 'folder', 'compass'][i]} size={20} /></span
            ><span><b>{a.Name}</b><small>{a.Motivation}</small></span><span
              >{a.Need}<small>{a.Knowledge}</small><small>{a['Pain point']}</small></span
            ></summary
          >

          <p>Goal · {a.Transformation}</p>
          <p>{a.Expectations} · {a.Market}</p>
        </details>
      {/each}</Panel
    >
    <Panel prefix="st" title="Unique Value Proposition" icon="sparkles">
      {#snippet actions()}{@render control('Value')}{/snippet}
      <blockquote>“{doc.value['Core benefit']} {doc.value.Approach}”</blockquote>
      <h3>Differentiation Canvas</h3>
      {#each doc.claims as c}<div class="st-pair">
          <b>{c.label}</b><span
            >{c.text}
            {#if c.basis !== 'Intended'}<small>{c.basis} · {c.source}</small>{/if}</span
          >
        </div>{/each}
      <small>Intended promise · {doc.value.Limitations}</small>
    </Panel>
    <Panel prefix="st" title="Content Pillars" icon="layers">
      {#snippet actions()}{@render control('Pillars')}{/snippet}
      <div class="st-pillars">
        {#each [...doc.pillars].sort((a, b) => a.priority - b.priority) as p}<details>
            <summary
              ><Icon name={p.active ? 'layers' : 'clock'} size={14} /><b>{p.Name}</b><small
                >{p.active ? p.kind : 'Archived'} · {p.id}</small
              ><span>{p.Purpose}</span></summary
            >
            <p>{p['Audience value']} · {p.Formats}</p>
            <p>{p.Boundaries}</p>
            <small>Priority {p.priority} · {p.objectives.join(', ')} · {p.Evidence}</small>
          </details>{/each}
      </div>
    </Panel>
    <Panel prefix="st" title="Strategic Objectives" icon="target">
      {#snippet actions()}<button onclick={() => open('Objective')}
          >{s.draft.objective ? 'Resume' : '+ Add'}</button
        >{/snippet}
      {#each goals as o, i}
        <details class="st-goal">
          <summary
            ><Icon
              name={['users', 'target', 'shield', 'search', 'brain', 'chart'][i % 6]}
              size={14}
            /><b>{o.title}</b><span>{o.outcome}</span></summary
          >
          <p>
            {ref(o)} · {o.doctrine} · {o.pillar} · {o.audience} · {o.horizon} · {o.owner} · {o.due}
          </p>
          <p>{o.baseline} · {o.criterion} · {o.target ?? 'Qualitative'} {o.unit}</p>
          <p>{o.constraint} · {o.priority}</p>
          {#if s.draft.plan?.hypothesis.objective === ref(o)}<small
              >{ref(s.draft.plan.hypothesis)} · {s.draft.plan.status}</small
            >{/if}
          {#each interventions(s).filter((r) => r.objective.id === o.id) as r}<small
              >{ref(r.plan.hypothesis)} · {ref(r)} · {r.status}</small
            >{:else}<small>No decisions</small>{/each}
          <div class="st-row">
            <button
              onclick={() => open('Objective', o.id)}
              disabled={!!s.draft.objective && s.draft.objective.id !== o.id}
              >Review objective</button
            >
            <a
              href="/strategy/growth-monetization"
              onclick={() => {
                s.selected = o.id;
                s.dimension = o.dimension;
                s.mode = 'Growth Command Center';
              }}>Assess →</a
            >
          </div>
        </details>
      {/each}
    </Panel>
    <Panel prefix="st" title="Positioning Map" icon="network"><Positioning {q} /></Panel>
    <div class="st-span">
      <Panel prefix="st" title="Brand Voice & Editorial Guardrails" icon="shield">
        {#snippet actions()}{@render control('Guardrails')}{/snippet}
        <div class="st-guards">
          {#each guardKeys as k}<div>
              <b>{k}</b><small>{doc.hard.includes(k) ? 'Hard' : 'Flexible'} · {doc.guards[k]}</small
              >
            </div>{/each}
        </div>
      </Panel>
    </div>
    <Panel prefix="st" title="Doctrine Stress Test" icon="flask">
      <small
        >{s.draft.doc ? 'Draft' : 'Approved'} · Editorial checks{s.draft.plan
          ? ' with playbook'
          : ''}</small
      >
      {#each findings as issue}<p class:st-bad={issue.block} class:st-warn={!issue.block}>
          {issue.source} · {issue.reason}
        </p>{:else}
        {#each ['Audience and active pillars align', 'Objectives have no target conflicts', 'No conflicting promises flagged'] as item}<div
            class="st-row"
          >
            <Icon name="check" />{item}
          </div>{/each}
        <small>Check untested promises manually.</small>{/each}
    </Panel>
  </div>
  <aside class="st-rail">{@render rail()}</aside>
</div>
{#if drawer}<dialog use:modal onclose={() => (drawer = false)} aria-label="Strategy Context">
    <button onclick={() => (drawer = false)}>Close</button>{@render rail()}
  </dialog>{/if}
{#if section}<Editor {s} {section} close={() => (section = '')} />{/if}
