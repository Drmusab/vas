<script lang="ts">
  import {
    Camera,
    ChevronLeft,
    ChevronRight,
    ShieldCheck,
    GitBranch,
    Layers,
    History,
    Download,
  } from 'lucide-svelte';
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Frame from '../storyboard/Frame.svelte';
  import { clock, routeNames } from '$lib/shot-list/models';
  import type { Workspace } from '$lib/shot-list/workspace.svelte';
  let { w }: { w: Workspace } = $props();
</script>

<Panel prefix="sl" title="Shot Inspector" icon="camera"
  >{#snippet actions()}<button
      aria-label="Previous shot"
      disabled={w.story.findIndex((x) => x.id === w.id) <= 0}
      onclick={() => w.select(w.story[w.story.findIndex((x) => x.id === w.id) - 1].id)}
      ><ChevronLeft /></button
    ><button
      aria-label="Next shot"
      disabled={!w.selected || w.story.findIndex((x) => x.id === w.id) >= w.story.length - 1}
      onclick={() => w.select(w.story[w.story.findIndex((x) => x.id === w.id) + 1].id)}
      ><ChevronRight /></button
    >{/snippet}{#if w.selected}{@const s = w.selected}
    <div class="sl-ident">
      <Frame
        reference={w.seed.frames.find(
          (r) => r.id === s.anchors.find((a) => a.kind === 'Asset')?.id,
        )}
        label={s.description}
      />
      <div>
        <strong>{s.id}</strong><b>{s.description}</b><small>{s.scene} · {clock(s.ms)} screen</small>
      </div>
    </div>
    <h4>Shot DNA</h4>
    <dl>
      {#each [['Visual intent', s.intent], ['Execution method', s.spec.kind], ['Setup', s.setup || 'Unassigned'], ['Storyboard', s.anchors
            .filter((a) => a.kind === 'Storyboard')
            .map((a) => a.id)
            .join(' · ')], ['Script blocks', s.anchors
            .filter((a) => a.kind === 'Script')
            .map((a) => a.id)
            .join(' · ')], ['Claim / moment', s.anchors
            .filter((a) => a.kind === 'Claim' || a.kind === 'Moment')
            .map((a) => a.id)
            .join(' · ') || 'Unlinked'], ['Review', s.review], ['Execution', s.execution], ['Readiness', w.checks.get(s.id)?.state]] as r}<div
        >
          <dt>{r[0]}</dt>
          <dd>{r[1]}</dd>
        </div>{/each}
    </dl>
    <button class="primary" onclick={() => w.open('Shot specification')}
      ><Camera />Edit specification</button
    ><button onclick={() => w.open('Shot review')}>Review shot</button>
    <h4><ShieldCheck /> Feasibility review</h4>
    <div class="sl-assess">
      {#each s.requirements as r}<button
          title={r.label}
          class:good={r.state === 'Available'}
          onclick={() => w.open('Shot specification')}>{r.kind} · {r.state}</button
        >{/each}
    </div>
    <h4><ShieldCheck /> Critical shot protection</h4>
    <button class="sl-policy" onclick={() => w.open('Shot specification')}
      >{s.critical ? 'Protected' : 'Unprotected'} · {s.why || 'Set coverage policy'}</button
    >
    <h4><GitBranch /> Execution route matrix</h4>
    <div class="sl-routes">
      <button class="active" onclick={() => w.open('Execution routes')}
        ><small>Current route</small>{routeNames[s.spec.kind]}</button
      >{#each s.options.slice(0, 2) as o}<button onclick={() => w.open('Execution routes', o.id)}
          ><small>Alternative</small>{o.label}</button
        >{/each}
    </div>
    <div class="sl-actions">
      <button onclick={() => w.open('Handoff preview')}><Download />Handoff preview</button><button
        onclick={() => w.open('Sources')}><Layers />Source links</button
      >
    </div>
    <button class="sl-ripple" onclick={() => w.open('Revision ripple')}
      ><History />Revision ripple · {w.checks
        .get(s.id)
        ?.issues.filter((f) => f.rule.startsWith('source.')).length} open</button
    >
  {:else}<p>Select or create a shot.</p>{/if}</Panel
>
