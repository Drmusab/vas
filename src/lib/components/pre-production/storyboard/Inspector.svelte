<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Frame from './Frame.svelte';
  import {
    ChevronLeft,
    ChevronRight,
    Pencil,
    GitBranch,
    Link2,
    ShieldCheck,
    Camera,
    Film,
    Box,
  } from 'lucide-svelte';
  import { clock } from '$lib/storyboard/models';
  import { status } from '$lib/storyboard/planning';
  import type { StoryboardWorkspace } from '$lib/storyboard/workspace.svelte';
  let { w }: { w: StoryboardWorkspace } = $props();
  let p = $derived(w.panel);
</script>

<Panel prefix="sb" title="Frame Inspector" icon="layers"
  >{#snippet actions()}<button
      aria-label="Previous inspector frame"
      disabled={!p || p === w.panels[0]}
      onclick={() => w.step(-1)}><ChevronLeft /></button
    ><button
      aria-label="Next inspector frame"
      disabled={!p || p === w.panels.at(-1)}
      onclick={() => w.step(1)}><ChevronRight /></button
    >{/snippet}
  {#if p}<div class="sb-inspect-image">
      <Frame
        reference={w.b.refs.find((r) => r.id === p?.asset)}
        label={p.title}
        marks={p.marks}
        guide={p.guide}
        url={w.urls[p.asset]}
      />
    </div>
    <div class="sb-inspect-title">
      <small>{p.id} · {clock(p.duration)}</small><strong dir="auto">{p.title}</strong><span
        class="sb-tag"
        class:good={status(p, w.sources) === 'Approved'}>{status(p, w.sources)}</span
      >
    </div>
    <p class="sb-purpose" dir="auto">{p.intent || 'Describe the purpose of this frame.'}</p>
    <dl>
      {#each [['Modality', p.modality, 'Edit frame'], ['Camera & motion', [p.camera, p.motion]
            .filter(Boolean)
            .join(' · '), 'Edit frame'], ['Composition', p.composition, 'Composition sketch'], ['Script blocks', p.anchors
            .map((a) => a.source.id)
            .join(', '), 'Script anchors'], ['Beats / moments', [...p.beats, ...p.moments].join(', '), 'Script anchors'], ['Shot group', p.shot, 'Edit frame'], ['Material', p.readiness, 'Material ledger']] as [name, value, action]}<div
        >
          <dt>{name}</dt>
          <dd>
            <button class="sb-text-btn" onclick={() => w.open(action)}
              >{value || 'Set details'}</button
            >
          </dd>
        </div>{/each}
    </dl>
    <button class="sb-passport" onclick={() => w.open('Visual truth passport')}
      ><ShieldCheck /><span
        ><b>Visual Truth Passport</b><small
          >{p.truth.representation} · rights {p.truth.rights.toLowerCase()}</small
        ></span
      ></button
    >
    <div class="sb-two">
      <button onclick={() => w.open('Edit frame')}><Pencil />Edit frame</button><button
        onclick={() => w.open('Visual alternatives')}><GitBranch />Compare A/B</button
      ><button onclick={() => w.open('Visual references')}><Film />References</button><button
        onclick={() => w.open('Script anchors')}><Link2 />Anchors</button
      ><button onclick={() => w.open('Continuity settings')}><Camera />Continuity</button><button
        onclick={() => w.open('Panel review')}><Box />Review</button
      >
    </div>
  {:else}<p>Select or create a frame in this sequence.</p>{/if}</Panel
>
