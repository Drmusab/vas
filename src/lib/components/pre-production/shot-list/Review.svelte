<script lang="ts">
  import { untrack } from 'svelte';
  import type { Workspace } from '$lib/shot-list/workspace.svelte';
  import {
    byId,
    methods,
    categories,
    uid,
    clone,
    type Coverage,
    type Shot,
  } from '$lib/shot-list/models';
  import {
    changes,
    reviseSource,
    acknowledge,
    decide,
    outcomes,
    logOutcome,
  } from '$lib/shot-list/production';
  import { sourceStatus } from '$lib/shot-list/validation';
  let { w }: { w: Workspace } = $props();
  const initial = untrack(() => ({
    id:
      w.target ||
      w.coverage.find((c) => c.record.scene === (w.scene || w.selected?.scene))?.record.id ||
      '',
    source: w.selected?.anchors.find((a) => a.kind === 'Storyboard')?.id ?? w.sources[0]?.id ?? '',
  }));
  let covId = $state(initial.id),
    sourceId = $state(initial.source),
    reason = $state(''),
    change = $state(''),
    newText = $state(''),
    decision = $state<Shot['review'] | 'Comment' | 'Intentional coverage.unassigned'>('In review'),
    result = $state<(typeof outcomes)[number]>('Captured'),
    confirmed = $state(false);
  let scene = $derived(w.scene || w.selected?.scene || w.plan.scenes[0]?.id || ''),
    matches = $derived(w.coverage.filter((c) => c.record.scene === scene));
  function getCoverage(id: string): Coverage {
    const c = w.plan.coverage.find((c) => c.id === id);
    return c
      ? clone(c)
      : { id: '', scene, category: '', state: 'Required', reason: '', method: 'Any', eligible: [] };
  }
  let draft = $state(untrack(() => getCoverage(initial.id)));
  function load(id: string) {
    covId = id;
    draft = getCoverage(id);
  }
  let src = $derived(w.sources.find((s) => s.id === sourceId)),
    affected = $derived(w.plan.shots.filter((s) => s.anchors.some((a) => a.id === sourceId)));
  function reviewed(to: typeof decision) {
    if (w.edit((s, p) => decide(p, s, to, reason, w.sources))) reason = '';
  }
</script>

{#if w.dialog === 'Coverage contract'}<p>
    {w.required.filter((c) => c.state === 'Covered').length} of {w.required.length} required items covered
    across the plan. Each requirement counts once when an eligible shot of the specified method is ready.
    Optional and intentionally omitted items are outside the denominator.
  </p>
  <label
    >Requirement in {scene}<select
      aria-label="Coverage item"
      value={covId}
      onchange={(e) => load(e.currentTarget.value)}
      ><option value="">New requirement</option>{#each matches as c}<option value={c.record.id}
          >{c.record.category} · {c.state}</option
        >{/each}</select
    ></label
  >
  <label
    >Category<input
      aria-label="Coverage category"
      list="sl-categories"
      bind:value={draft.category}
    /><datalist id="sl-categories"
      >{#each categories as c}<option value={c}></option>{/each}</datalist
    ></label
  >
  <div class="sl-formgrid">
    <label
      >Requirement state<select aria-label="Requirement state" bind:value={draft.state}
        >{#each ['Required', 'Optional', 'Intentionally omitted'] as s}<option>{s}</option
          >{/each}</select
      ></label
    ><label
      >Eligible method<select aria-label="Eligible method" bind:value={draft.method}
        ><option>Any</option>{#each methods as m}<option>{m}</option>{/each}</select
      ></label
    >
  </div>
  <fieldset>
    <legend>Eligible shots</legend>{#each w.plan.shots.filter((s) => s.scene === scene) as s}<label
        class="check"
        ><input type="checkbox" value={s.id} bind:group={draft.eligible} />{s.id} · {s.description} ·
        {w.checks.get(s.id)?.state}</label
      >{/each}
  </fieldset>
  <label
    >Omission or coverage rationale<input
      aria-label="Coverage rationale"
      bind:value={draft.reason}
    /></label
  ><button
    class="primary"
    onclick={() => {
      const c = clone($state.snapshot(draft));
      if (
        w.change((p) => {
          if (!c.category.trim() || !scene) throw Error('Choose a scene and name the requirement.');
          if (c.state === 'Intentionally omitted' && !c.reason.trim())
            throw Error('Explain the omission.');
          if (!c.id) c.id = uid('COV');
          c.scene = scene;
          c.eligible = [...new Set(c.eligible)].filter((id) =>
            p.shots.some((s) => s.id === id && s.scene === scene),
          );
          p.coverage = [...p.coverage.filter((r) => r.id !== c.id), c];
        })
      ) {
        load(c.id);
        w.close();
      }
    }}>Save coverage contract</button
  >
{:else if w.dialog === 'Revision ripple'}<label
    >Read-only source<select
      aria-label="Ripple source"
      bind:value={sourceId}
      onchange={() => {
        change = '';
        newText = '';
      }}
      >{#each w.sources as r}<option value={r.id}>{r.kind} · {r.id} · {r.label}</option
        >{/each}</select
    ></label
  >
  {#if src}<p><b>{src.version}</b> · {src.label} · {src.available ? 'Available' : 'Removed'}</p>
    <div class="sl-formgrid">
      <label
        >Fixture event<select aria-label="Source change" bind:value={change}
          ><option value="">Choose a change</option>{#each changes[src.kind] as c}<option
              >{c}</option
            >{/each}</select
        ></label
      ><label>Changed input<input aria-label="Changed input" bind:value={newText} /></label>
    </div>
    <button
      onclick={() =>
        w.run(() => {
          w.repo.sources = reviseSource(w.sources, sourceId, change, newText);
        }, 'Updated the simulated upstream revision.')}>Simulate upstream revision</button
    >
    <label>Reassessment rationale<input aria-label="Ripple rationale" bind:value={reason} /></label>
    {#each affected as s}{@const a = s.anchors.find((a) => a.id === sourceId)!}
      <article>
        <b>{s.id} · {s.description}</b>
        <p>{sourceStatus(a, w.sources)} · captured {a.version}</p>
        <small>{a.label}</small>{#if sourceStatus(a, w.sources) !== 'Current'}<p>
            {src.change} · compare this specification with the revised input above.
          </p>
          <button
            onclick={() =>
              w.change((p) => acknowledge(p, byId(p, s.id), sourceId, w.sources, reason))}
            >{src.available ? 'Acknowledge' : 'Detach'} {s.id}</button
          >{/if}
      </article>{:else}<p>No shot cites this reference.</p>{/each}{/if}
{:else if w.dialog === 'Blocker review'}<p>
    Current findings for {w.scene || 'all scenes'}. A readiness blocker stays open until its
    condition changes.
  </p>
  {#each w.story.filter((s) => w.checks.get(s.id)?.issues.length) as s}<article>
      <h3>{s.id} · {s.description}</h3>
      {#each w.checks.get(s.id)?.issues ?? [] as f}<p>
          <strong>{f.severity}</strong> · {f.condition}
        </p>
        <small>{f.rule} · {f.ref} · {f.action}</small>{/each}
      <div class="sl-actions">
        <button
          onclick={() => {
            w.select(s.id);
            w.open('Shot specification');
          }}>Edit requirements</button
        ><button
          onclick={() => {
            w.select(s.id);
            w.open('Shot review');
          }}>Review shot</button
        ><button
          onclick={() => {
            w.select(s.id);
            w.open('Revision ripple');
          }}>Inspect sources</button
        >
      </div>
    </article>{:else}<p>No open findings in this selection.</p>{/each}
{:else if w.selected}{@const s = w.selected}
  <h3>{s.id} · {s.description}</h3>
  <p>Specification {s.review} · Readiness {w.checks.get(s.id)?.state} · Execution {s.execution}</p>
  {#each w.checks.get(s.id)?.issues ?? [] as f}<small>{f.rule} · {f.condition} · {f.action}</small
    >{/each}
  <label
    >Review decision<select aria-label="Review decision" bind:value={decision}
      >{#each ['In review', 'Approved', 'Rejected', 'Needs review', 'Draft', 'Comment', 'Intentional coverage.unassigned'] as d}<option
          >{d}</option
        >{/each}</select
    ></label
  ><label>Rationale<textarea aria-label="Review rationale" bind:value={reason}></textarea></label
  ><button class="primary" onclick={() => reviewed(decision)}>Record review</button>
  <details>
    <summary>Execution receipt preview</summary><label
      >Outcome<select aria-label="Execution outcome" bind:value={result}
        >{#each outcomes as o}<option>{o}</option>{/each}</select
      ></label
    >{#if result === 'Cancelled' && s.critical}<p>Critical fallback · {s.fallback || 'Missing'}</p>
      {#each w.coverage.filter((c) => c.record.eligible.includes(s.id)) as c}<p>
          {w.impact(c.record, s.id)} · alternatives {c.record.eligible
            .filter((id) => id !== s.id)
            .join(', ') || 'None'}
        </p>{/each}<label class="check"
        ><input type="checkbox" bind:checked={confirmed} />Confirm critical cancellation impact</label
      >{/if}<button
      onclick={() => {
        if (
          w.edit((shot, p) => logOutcome(p, shot, result, reason, w.sources, { confirmed, reason }))
        )
          reason = '';
      }}>Record local outcome</button
    >
  </details>
  <details open>
    <summary>Decision history</summary>{#each w.plan.decisions
      .filter((d) => d.shot === s.id)
      .slice()
      .reverse() as d}<article>
        <b>{d.before} → {d.after}</b>
        <p>{d.reason}</p>
        <small>{d.reviewer} · {d.time} · {d.shotRevision}</small>
      </article>{:else}<p>No decisions recorded.</p>{/each}
  </details>{/if}
