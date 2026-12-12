<script lang="ts">
  import { untrack } from 'svelte';
  import type { Workspace } from '$lib/blueprint/workspace.svelte';
  import {
    categories,
    clone,
    uid,
    newNode,
    outputs,
    policies,
    methods,
    verification,
    relations,
    ends,
    reviews,
    node,
    sameScope,
    type Kind,
    type Relation,
    type Constraint,
    type Criterion,
    type Review,
    type Node,
  } from '$lib/blueprint/models';
  import {
    create,
    duplicate,
    link,
    unlink,
    origin,
    review,
    removeDraft,
    requireScope,
    saveCriterion,
  } from '$lib/blueprint/repository';
  type RequirementOwner = NonNullable<Extract<Node, { kind: 'Requirement' }>['ownerSurface']>;
  let { w }: { w: Workspace } = $props();
  const init = untrack(() => ({
    name: w.dialog,
    target: w.target,
    selected: w.plan.nodes.find((n) => n.id === w.target),
    marked: [...w.marks],
    plan: w.plan,
  }));
  const kind: Kind =
    init.name === 'Add work package'
      ? 'Work package'
      : init.name === 'Add deliverable'
        ? 'Deliverable'
        : 'Requirement';
  let draft = $state<Node>(
    clone(
      init.selected && init.name === 'Edit record'
        ? init.selected
        : newNode(kind, '', '', init.plan.revision, init.plan),
    ),
  );
  let reason = $state(''),
    source = $state(''),
    manual = $state(''),
    constraintKind = $state<Constraint['kind']>('Editorial'),
    constraintText = $state(''),
    inputText = $state('');
  let choice = $state<Review>('In review'),
    action = $state('Request review'),
    pkg = $state(''),
    confirmed = $state(false);
  let relation = $state<Relation>(
    init.selected?.kind === 'Work package'
      ? 'Ownership'
      : init.selected?.kind === 'Deliverable'
        ? 'Satisfaction'
        : 'Assignment',
  );
  let from = $state(''),
    to = $state('');
  function defaults(k: Relation) {
    const [a, b] = ends[k];
    from = init.selected?.kind === a ? init.target : '';
    to = init.selected?.kind === b ? init.target : '';
  }
  untrack(() => defaults(relation));
  const oldCriterion = init.plan.criteria.find((c) => c.id === init.target);
  let criterion = $state<Criterion>(
    clone(
      oldCriterion ?? {
        id: uid('AC'),
        deliverable: init.plan.nodes.some((n) => n.id === init.target && n.kind === 'Deliverable')
          ? init.target
          : (init.plan.nodes.find((n) => n.kind === 'Deliverable')?.id ?? ''),
        description: '',
        required: true,
        method: 'Manual review',
        status: 'Not tested',
        evidence: '',
        note: '',
      },
    ),
  );
  function save() {
    let id = '';
    const d = clone($state.snapshot(draft));
    if (
      w.change(
        reason.trim() || (init.name === 'Edit record' ? 'Revised ' : 'Created ') + d.title,
        (p) => {
          if (!d.title.trim()) throw Error('Enter a title.');
          if (d.kind === 'Requirement' && d.constraints.some((c) => !c.text.trim()))
            throw Error('Enter constraint text or remove the constraint.');
          const n = init.name === 'Edit record' ? node(p, init.target) : create(p, d.kind, d.title);
          if (init.selected && init.name === 'Edit record' && n.revision !== init.selected.revision)
            throw Error('This record changed. Reopen its current revision.');
          id = n.id;
          Object.assign(n, d, { id, revision: n.revision });
          if (n.kind === 'Requirement' && (source || manual.trim())) origin(p, n, source, manual);
          if (init.name !== 'Edit record' && n.kind === 'Requirement' && !n.origins.length)
            throw Error('Choose an origin or enter a manual rationale.');
        },
      )
    ) {
      w.switchView(
        d.kind === 'Requirement'
          ? 'Requirements'
          : d.kind === 'Deliverable'
            ? 'Deliverables'
            : 'Work packages',
      );
      w.select(id);
      w.close();
    }
  }
  function recordAction(a: string) {
    let next = '';
    if (
      w.change(reason || a, (p) => {
        const n = node(p, init.target);
        if (a === 'Duplicate draft') {
          next = duplicate(p, n.id).id;
          return;
        }
        if (!reason.trim()) throw Error('Enter a decision rationale.');
        if (a === 'Update review') review(p, n.id, choice);
        if (a === 'Correct scope') {
          if (!confirmed) throw Error('Review the scope impact first.');
          requireScope(p, n);
        }
        if (n.kind === 'Requirement') {
          if (
            ['Archive', 'Delete draft', 'Restore', 'Activate', 'Supersede'].includes(a) &&
            !confirmed
          )
            throw Error('Confirm the affected relationships first.');
          if (a === 'Delete draft') removeDraft(p, n.id);
          if (a === 'Archive') n.life = 'Archived';
          if (a === 'Supersede') n.life = 'Superseded';
          if (a === 'Restore') {
            n.life = 'Proposed';
            n.review = 'Draft';
          }
          if (a === 'Activate') n.life = 'Active';
        }
      })
    ) {
      if (next) w.select(next);
      w.close();
    }
  }
</script>

{#if init.name.startsWith('Add ') || init.name === 'Edit record'}
  <label>Title<input aria-label="Record title" dir="auto" bind:value={draft.title} /></label><label
    >Purpose<textarea aria-label="Record purpose" dir="auto" bind:value={draft.purpose}
    ></textarea></label
  >
  {#if draft.kind === 'Requirement'}<div class="bp-pair">
      <label
        >Category<select bind:value={draft.category}
          >{#each categories as c}<option>{c}</option>{/each}</select
        ></label
      ><label
        >Obligation type<select aria-label="Obligation type" bind:value={draft.policy}
          >{#each policies as c}<option>{c}</option>{/each}</select
        ></label
      >
    </div>
    <label
      >Obligation owner<select
        aria-label="Obligation owner"
        value={draft.ownerSurface ?? 'Blueprint'}
        onchange={(e) => {
          if (draft.kind === 'Requirement')
            draft.ownerSurface = e.currentTarget.value as RequirementOwner;
        }}
        >{#each ['Blueprint', 'Runway', 'Resources', 'Readiness', 'Studio'] as o}<option>{o}</option
          >{/each}</select
      ></label
    >
    <fieldset>
      <legend>Origins</legend>{#each draft.origins as o, i}<div class="bp-entry">
          <span>{o.kind === 'manual' ? o.rationale : o.source + ' @ ' + o.revision}</span><button
            onclick={() => {
              if (draft.kind === 'Requirement') draft.origins.splice(i, 1);
            }}>Detach</button
          >
        </div>{/each}
      <label
        >Additional source<select aria-label="Source origin" bind:value={source}
          ><option value="">Manual or existing origin</option>{#each w.plan.sources as s}<option
              value={s.id}>{s.module} · {s.entity} · {s.label.slice(0, 65)}</option
            >{/each}</select
        ></label
      >{#if !source}<label
          >Manual rationale<input aria-label="Manual rationale" bind:value={manual} /></label
        >{/if}
    </fieldset>
    <fieldset>
      <legend>Constraints</legend>{#each draft.constraints as c, i}<div class="bp-entry">
          <label>{c.kind}<input bind:value={c.text} /></label><button
            onclick={() => {
              if (draft.kind === 'Requirement') draft.constraints.splice(i, 1);
            }}>Remove</button
          >
        </div>{/each}
      <div class="bp-pair">
        <label
          >Constraint type<select bind:value={constraintKind}
            >{#each ['Editorial', 'Technical', 'Evidence', 'Accessibility', 'Style', 'Max seconds', 'Required seconds', 'Resolution'] as v}<option
                >{v}</option
              >{/each}</select
          ></label
        ><label
          >New constraint<input aria-label="New constraint" bind:value={constraintText} /></label
        >
      </div>
      <button
        disabled={!constraintText.trim()}
        onclick={() => {
          if (draft.kind === 'Requirement')
            draft.constraints.push({
              id: uid('CON'),
              kind: constraintKind,
              text: constraintText.trim(),
            });
          constraintText = '';
        }}>Add constraint</button
      >
    </fieldset>
    <label
      >Intentional omission rationale<input
        aria-label="Omission rationale"
        bind:value={draft.omission}
      /></label
    >
  {:else if draft.kind === 'Work package'}<label
      >Scope boundaries<textarea aria-label="Package scope" bind:value={draft.scope}
      ></textarea></label
    ><label>Draft exception<input bind:value={draft.exception} /></label>
  {:else}<div class="bp-pair">
      <label
        >Output type<select bind:value={draft.output}
          >{#each outputs as o}<option>{o}</option>{/each}</select
        ></label
      ><label>Expected format<input aria-label="Expected format" bind:value={draft.format} /></label
      >
    </div>
    <label
      >Technical specification<textarea aria-label="Technical specification" bind:value={draft.spec}
      ></textarea></label
    ><label class="check"
      ><input type="checkbox" bind:checked={draft.accessible} />Accessibility treatment required</label
    >
    <fieldset>
      <legend>Required inputs</legend>{#each draft.inputs as i, j}<div class="bp-entry">
          <label class="check"
            ><input type="checkbox" bind:checked={i.resolved} />{i.label} · specified</label
          ><button
            onclick={() => {
              if (draft.kind === 'Deliverable') draft.inputs.splice(j, 1);
            }}>Remove</button
          >
        </div>{/each}<label>Input description<input bind:value={inputText} /></label><button
        disabled={!inputText.trim()}
        onclick={() => {
          if (draft.kind === 'Deliverable')
            draft.inputs.push({ id: uid('INPUT'), label: inputText.trim(), resolved: false });
          inputText = '';
        }}>Add input</button
      >
    </fieldset>{/if}
  <button class="primary" onclick={save}>Save specification</button>
{:else if init.name === 'Relationships'}<p>{init.target} · {init.selected?.title}</p>
  {#each w.plan.links.filter((l) => l.from === init.target || l.to === init.target) as l}<div
      class="bp-entry"
    >
      <span>{l.kind} · {l.from} → {l.to}<small>{l.reason}</small></span><button
        onclick={() =>
          w.change('Removed ' + l.kind + ' ' + l.from + ' → ' + l.to, (p) => unlink(p, l))}
        >Unlink</button
      >
    </div>{/each}
  <label
    >Relationship<select
      aria-label="Relationship kind"
      bind:value={relation}
      onchange={(e) => defaults(e.currentTarget.value as Relation)}
      >{#each relations as k}<option>{k}</option>{/each}</select
    ></label
  >
  <div class="bp-pair">
    <label
      >{ends[relation][0]} from<select aria-label="From record" bind:value={from}
        ><option value="">Choose record</option
        >{#each w.plan.nodes.filter((n) => n.kind === ends[relation][0]) as n}<option value={n.id}
            >{n.id} · {n.title}</option
          >{/each}</select
      ></label
    ><label
      >{ends[relation][1]} to<select aria-label="To record" bind:value={to}
        ><option value="">Choose record</option
        >{#each w.plan.nodes.filter((n) => n.kind === ends[relation][1]) as n}<option value={n.id}
            >{n.id} · {n.title}</option
          >{/each}</select
      ></label
    >
  </div>
  <label
    >Relationship rationale<input aria-label="Relationship rationale" bind:value={reason} /></label
  ><button
    class="primary"
    onclick={() =>
      w.change(reason || 'Add relationship', (p) => link(p, relation, from, to, reason))}
    >Link records</button
  >
{:else if init.name === 'Criterion'}<label
    >Deliverable<select aria-label="Criterion deliverable" bind:value={criterion.deliverable}
      >{#each w.report.deliverables as d}<option value={d.id}>{d.id} · {d.title}</option
        >{/each}</select
    ></label
  ><label
    >Acceptance condition<textarea
      aria-label="Acceptance condition"
      bind:value={criterion.description}></textarea></label
  ><label class="check"
    ><input type="checkbox" bind:checked={criterion.required} />Required criterion</label
  ><label
    >Verification method<select bind:value={criterion.method}
      >{#each methods as s}<option>{s}</option>{/each}</select
    ></label
  ><label
    >Verification result<select aria-label="Verification result" bind:value={criterion.status}
      >{#each verification as s}<option>{s}</option>{/each}</select
    ></label
  ><label
    >Evidence reference<input
      aria-label="Verification evidence"
      bind:value={criterion.evidence}
    /></label
  ><label
    >Verification note<input aria-label="Verification note" bind:value={criterion.note} /></label
  ><button
    class="primary"
    onclick={() => {
      if (
        w.change('Saved acceptance condition', (p) => saveCriterion(p, $state.snapshot(criterion)))
      )
        w.close();
    }}>Save criterion</button
  >
{:else if init.name === 'Bulk actions'}<p>
    {init.marked.length} marked requirements · {init.marked.join(' · ')}
  </p>
  <label
    >Action<select bind:value={action}
      ><option>Request review</option><option>Assign package</option><option>Archive</option
      ></select
    ></label
  >{#if action === 'Assign package'}<label
      >Work package<select bind:value={pkg}
        ><option value="">Choose package</option>{#each w.report.packages as k}<option value={k.id}
            >{k.title}</option
          >{/each}</select
      ></label
    >{/if}
  {@render impact(init.marked)}<button
    class="primary"
    onclick={() => {
      if (
        w.change(reason, (p) => {
          if (!confirmed || !reason.trim() || !init.marked.length)
            throw Error('Confirm the impact and enter a reason.');
          for (const id of init.marked) {
            const n = node(p, id);
            if (n.kind !== 'Requirement') throw Error('Select requirements only.');
            if (action === 'Request review') review(p, id, 'In review');
            else if (action === 'Archive') n.life = 'Archived';
            else link(p, 'Assignment', id, pkg, reason);
          }
        })
      )
        w.close();
    }}>Apply bulk action</button
  >
{:else if init.selected}{@const n = init.selected}
  <h3>{n.id} · {n.title}</h3>
  <p>{n.review} · {n.kind === 'Requirement' ? n.life : n.kind}</p>
  <label
    >Review decision<select aria-label="Review decision" bind:value={choice}
      >{#each reviews as r}<option>{r}</option>{/each}</select
    ></label
  >{@render impact([n.id])}
  <div class="bp-controls">
    <button class="primary" onclick={() => recordAction('Update review')}>Update review</button
    >{#if n.kind === 'Requirement'}<button onclick={() => recordAction('Duplicate draft')}
        >Duplicate draft</button
      >{#if n.life === 'Archived' || n.life === 'Superseded'}<button
          onclick={() => recordAction('Restore')}>Restore</button
        >{:else}<button onclick={() => recordAction('Archive')}>Archive</button><button
          onclick={() => recordAction('Supersede')}>Supersede</button
        >{#if n.life === 'Proposed'}<button onclick={() => recordAction('Activate')}
            >Activate</button
          >{/if}{/if}{#if n.life === 'Proposed' && n.review === 'Draft'}<button
          onclick={() => recordAction('Delete draft')}>Delete draft</button
        >{/if}{/if}
  </div>
  {#if !sameScope(w.plan, n)}<p>Current · {n.workspace} / {n.project} / {n.series} / {n.episode}</p>
    <p>Proposed · {w.plan.workspace} / {w.plan.project} / {w.plan.series} / {w.plan.episode}</p>
    <button onclick={() => recordAction('Correct scope')}>Accept scope correction</button>{/if}{/if}
{#snippet impact(ids: string[])}<details open>
    <summary>Affected relationships</summary
    >{#each w.plan.links.filter((l) => ids.includes(l.from) || ids.includes(l.to)) as l}<p>
        {l.kind} · {l.from} → {l.to}
      </p>{:else}<p>No linked records.</p>{/each}
  </details>
  <label>Decision rationale<input aria-label="Decision rationale" bind:value={reason} /></label
  ><label class="check"
    ><input type="checkbox" aria-label="Confirm impact" bind:checked={confirmed} />I reviewed the
    effects on linked records.</label
  >{/snippet}
