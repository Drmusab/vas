<script lang="ts">
  import Panel from './Panel.svelte';
  import type { FlowData } from '$lib/teaching-flow/models';
  import { coverage } from '$lib/teaching-flow/domain';
  let {
    data,
    selected,
    objective,
    compact,
    onedit,
    onselect,
    onproposal,
    onlens,
  }: {
    data: FlowData;
    selected: string;
    objective: string;
    compact: boolean;
    onedit: (kind: string, id: string) => void;
    onselect: (id: string) => void;
    onproposal: (kind: string, id: string) => void;
    onlens: (name: string) => void;
  } = $props();
  let d = $derived(data.draft),
    u = $derived(d.units.find((u) => u.id === selected)),
    ratio = $derived(coverage(d, data.sources).visuals);
</script>

<div class="tf-secondary">
  <Panel
    title="Misconception Firewall"
    icon="shield"
    detail={d.misconceptions.filter((m) => m.status === 'Open').length + ' open annotations'}
    collapsible
    {compact}
  >
    {#each d.misconceptions as m}<div class="tf-list-row" class:tf-linked={m.unitId === selected}>
        <span
          ><strong>{m.category}</strong><small dir="auto">{m.original}</small><span
            class="tf-status">{m.status} · {m.severity}</span
          ></span
        ><button onclick={() => onedit('misconception', m.id)}>Inspect</button>
      </div>{:else}<p>No misconception annotations in this fixture.</p>{/each}
    <p class="tf-muted">
      Producer-authored planning phrases; source passages provide context, not factual verification.
    </p>
  </Panel>
  <Panel
    title="Transfer Challenge Designer"
    icon="users"
    detail={d.checks.length + ' draft activities'}
    collapsible
    {compact}
  >
    {#each d.checks as c}<div
        class="tf-check-card"
        class:tf-linked={objective === c.objectiveId || c.unitId === selected}
      >
        <div class="tf-row">
          <strong>{c.title}</strong><span class="tf-status">{c.status}</span>
        </div>
        <small>{c.type} · {d.units.find((u) => u.id === c.unitId)?.title ?? 'Unassigned'}</small>
        <p dir="auto">{c.prompt}</p>
        <div class="tf-actions">
          <button onclick={() => onedit('check', c.id)}>Edit activity</button><button
            onclick={() => onedit('review-check', c.id)}>Review activity</button
          ><button onclick={() => onedit('challenge-compare', c.id)}>Compare variant</button><button
            onclick={() => onproposal('check', c.id)}>Prepare proposal</button
          >
        </div>
      </div>{/each}
    <button onclick={() => onedit('check', '')}>+ Design challenge</button>
  </Panel>
  <Panel
    title="Audience Knowledge Lens"
    icon="users"
    detail="Author assumptions"
    collapsible
    {compact}
  >
    <div class="tf-chips">
      {#each ['Beginner', 'Intermediate', 'Expert'] as name}<button
          class:active={d.lens.name === name}
          onclick={() => onlens(name)}>{name}</button
        >{/each}
    </div>
    <dl class="tf-definition">
      <div>
        <dt>Vocabulary</dt>
        <dd>{d.lens.vocabulary}</dd>
      </div>
      <div>
        <dt>Depth</dt>
        <dd>{d.lens.depth}</dd>
      </div>
      <div>
        <dt>Example</dt>
        <dd>{d.lens.exampleComplexity}</dd>
      </div>
      <div>
        <dt>Known concepts</dt>
        <dd>
          {d.lens.known.map((id) => d.concepts.find((c) => c.id === id)?.title).join(', ') ||
            'None assumed'}
        </dd>
      </div>
    </dl>
    <button onclick={() => onedit('lens', '')}>Edit audience assumptions</button>
  </Panel>
</div>
<div class="tf-two">
  <Panel
    title="Dual-Channel Audit"
    icon="layers"
    detail={ratio[0] + ' / ' + ratio[1] + ' required units have aligned visual plans'}
    collapsible
    {compact}
  >
    <p class="tf-muted">
      Coverage counts a visual description, source reference, offset within 2 seconds, and no
      unexplained visual annotation. This is a planning indicator.
    </p>
    {#if u}<h3>{u.title}</h3>
      <dl class="tf-definition">
        <div>
          <dt>Verbal plan</dt>
          <dd dir="auto">{u.verbal || 'Unassigned'}</dd>
        </div>
        <div>
          <dt>Visual plan</dt>
          <dd dir="auto">{u.visual || 'Missing visual treatment'}</dd>
        </div>
        <div>
          <dt>Timing offset</dt>
          <dd>
            {u.visualOffsetMs / 1000}s · {u.redundantText
              ? 'Redundant text flagged'
              : 'No redundant text annotated'}
          </dd>
        </div>
      </dl>
      <div class="tf-actions">
        <button onclick={() => onedit('unit', u.id)}>Edit channel annotations</button><button
          onclick={() => onproposal('visual', u.id)}>Propose visual explanation</button
        >
      </div>{/if}
    <div class="tf-chips">
      {#each d.units as unit}<button
          class:active={unit.id === selected}
          onclick={() => onselect(unit.id)}>{unit.title}</button
        >{/each}
    </div>
  </Panel>
  <Panel
    title="Editorial Handoffs"
    icon="send"
    detail={data.handoffs.length + ' local previews'}
    collapsible
    {compact}
  >
    <p>
      Prepare reviewed instructional changes for Script, Storyboard, Studio, or Story Diagnostics.
    </p>
    <div class="tf-actions">
      <button onclick={() => onedit('proposals', '')}
        >Review proposals ({data.proposals.length})</button
      ><button onclick={() => onedit('handoffs', '')}>Inspect handoff drafts</button>
    </div>
    <p class="tf-note">
      Preview Only — Not Sent. Original scripts, source media, scenes, and research remain owned by
      their modules.
    </p>
  </Panel>
</div>
