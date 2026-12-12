<script lang="ts">
  import { untrack } from 'svelte';
  import type { Workspace } from '$lib/shot-list/workspace.svelte';
  import { columns } from '$lib/shot-list/workspace.svelte';
  import {
    clone,
    fields,
    methods,
    readField,
    writeField,
    availability,
    priority,
    type Method,
    type Shot,
    capture,
  } from '$lib/shot-list/models';
  import { validateShot, guard, touch, bulk, type Bulk } from '$lib/shot-list/commands';
  let { w }: { w: Workspace } = $props();
  const initial = untrack(() => ({
    s: w.selected,
    scene: w.scene || w.plan.scenes[0]?.id || '',
    ids: [...w.marked],
  }));
  let draft = $state<Shot | undefined>(initial.s ? clone(initial.s) : undefined),
    seconds = $state((initial.s?.ms ?? 8000) / 1000),
    title = $state(''),
    scene = $state(initial.scene),
    kind = $state<Method>('Live action'),
    confirmed = $state(false),
    reason = $state(''),
    bulkField = $state('Priority'),
    prio = $state<Shot['priority']>(initial.s?.priority ?? 'Supporting'),
    text = $state(''),
    chosenSource = $state(''),
    coverageId = $state('');
  let impacts = $derived(w.plan.coverage.filter((r) => r.eligible.includes(w.id))),
    patch = $derived<Bulk>(
      bulkField === 'Priority'
        ? { priority: prio }
        : bulkField === 'Method'
          ? { method: kind }
          : bulkField === 'Setup'
            ? { setup: text }
            : bulkField === 'Request review'
              ? { review: true }
              : { tag: text, removeTag: bulkField === 'Remove tag' },
    );
  function save() {
    if (!draft) return;
    const d = clone($state.snapshot(draft));
    d.ms = seconds * 1000;
    if (
      w.edit((s, p) => {
        validateShot(p, d);
        if (
          s.critical &&
          (!d.critical || priority.indexOf(d.priority) > priority.indexOf(s.priority))
        )
          guard(p, s, 'Reduced protection or priority', { reason, confirmed });
        if (d.critical && !d.why.trim()) throw Error('Explain why the shot is critical.');
        Object.assign(s, d);
        if (coverageId) {
          const c = p.coverage.find((r) => r.id === coverageId && r.scene === s.scene);
          if (c && !c.eligible.includes(s.id)) c.eligible.push(s.id);
        }
        touch(p, s);
      })
    )
      w.close();
  }
</script>

{#if w.dialog === 'Sources' && w.selected}{#if w.selected.origin}<p>
      Imported from {w.selected.origin.documentId} · {w.selected.origin.revision} · {w.selected
        .origin.handoffId}
    </p>
    {#each w.selected.origin.warnings as warning}<p>Storyboard review · {warning}</p>{/each}{/if}
  <h3>{w.selected.id} · linked sources</h3>
  {#each w.selected.anchors as a}<article>
      <strong>{a.kind} · {a.id}</strong>
      <p dir="auto">{a.label}</p>
      <small
        >Captured {a.version} · current {w.sources.find((s) => s.id === a.id)?.version ??
          'Missing'}</small
      >
    </article>{:else}<p>No source anchors.</p>{/each}<a
    href="/pre-production/storyboard"
    target="_blank"
    rel="noreferrer">Open Storyboard in a new tab ↗</a
  >
{:else if w.dialog === 'Add shot'}<label
    >Scene<select aria-label="New shot scene" bind:value={scene}
      >{#each w.plan.scenes as sc}<option value={sc.id}>{sc.id} · {sc.title}</option>{/each}</select
    ></label
  ><label>Shot description<input aria-label="New shot description" bind:value={title} /></label
  ><label
    >Execution method<select aria-label="New shot method" bind:value={kind}
      >{#each methods as m}<option>{m}</option>{/each}</select
    ></label
  ><button class="primary" onclick={() => w.add(scene, title, kind)}>Create shot</button>
{:else if w.dialog === 'Columns'}{#each columns as c}<label class="check"
      ><input
        type="checkbox"
        checked={w.visibleCols.includes(c)}
        disabled={['Shot ID', 'Description'].includes(c)}
        onchange={() =>
          (w.visibleCols = w.visibleCols.includes(c)
            ? w.visibleCols.filter((x) => x !== c)
            : [...w.visibleCols, c])}
      />{c}</label
    >{/each}
{:else if w.dialog === 'Removal impact' || w.dialog === 'Priority'}{#if draft}<h3>
      {draft.id} · {draft.description}
    </h3>
    {#if w.dialog === 'Priority'}<label
        >Priority<select aria-label="New priority" bind:value={prio}
          >{#each priority as v}<option>{v}</option>{/each}</select
        ></label
      >{/if}
    {#if draft.critical}<p>Protected shot · {draft.why}</p>{/if}
    <h4>Affected coverage</h4>
    {#each impacts as r}<p>
        {w.impact(r, w.id)} · {r.eligible.filter((id) => id !== w.id).join(', ') ||
          'No other eligible shot'}
      </p>{:else}<p>No linked coverage requirement.</p>{/each}
    <p>Fallback · {draft.fallback || 'Unspecified'}</p>
    {#if draft.critical}{@render confirmImpact()}{/if}
    <button
      class="primary"
      onclick={() => {
        if (w.dialog === 'Removal impact') w.delete({ confirmed, reason });
        else if (w.change((p) => bulk(p, [w.id], { priority: prio }, { confirmed, reason })))
          w.close();
      }}>{w.dialog === 'Removal impact' ? 'Confirm removal' : 'Save priority'}</button
    >{/if}
{:else if w.dialog === 'Bulk edit'}<label
    >Change<select aria-label="Bulk field" bind:value={bulkField}
      >{#each ['Priority', 'Method', 'Setup', 'Request review', 'Add tag', 'Remove tag'] as v}<option
          >{v}</option
        >{/each}</select
    ></label
  >{#if bulkField === 'Method'}<label
      >New method<select aria-label="Bulk method" bind:value={kind}
        >{#each methods as m}<option>{m}</option>{/each}</select
      ></label
    >
    <p>
      Changing method archives the previous specification and reopens production requirements.
    </p>{:else if bulkField === 'Priority'}<label
      >New priority<select bind:value={prio}
        >{#each priority as v}<option>{v}</option>{/each}</select
      ></label
    >{:else if bulkField !== 'Request review'}<label
      >Value<input aria-label="Bulk value" bind:value={text} /></label
    >{/if}
  <h3>Impact preview · {initial.ids.length} shots</h3>
  {#each w.plan.shots.filter((s) => initial.ids.includes(s.id)) as s}<p>
      {s.id} · {s.description} · {s.spec.kind} · {s.priority}
      {s.critical ? '· Critical' : ''}
    </p>
    {#if s.critical}<small
        >Coverage · {w.plan.coverage
          .filter((r) => r.eligible.includes(s.id))
          .map(
            (r) =>
              w.impact(r, s.id) +
              ' (' +
              (r.eligible.filter((id) => id !== s.id).join(', ') || 'sole candidate') +
              ')',
          )
          .join(', ') || 'No linked requirement'} · fallback {s.fallback || 'Missing'}</small
      >{/if}{/each}
  {@render confirmImpact()}<button
    class="primary"
    disabled={!confirmed}
    onclick={() => {
      if (
        w.change((p) => {
          if (['Setup', 'Add tag', 'Remove tag'].includes(bulkField) && !text.trim())
            throw Error('Enter a value.');
          bulk(p, initial.ids, patch, { confirmed, reason });
        })
      )
        w.close();
    }}>Apply bulk edit</button
  >
{:else if draft}
  <h3>{draft.id} · {draft.spec.kind}</h3>
  <label
    >Description<input
      aria-label="Shot description"
      dir="auto"
      bind:value={draft.description}
    /></label
  ><label
    >Visual intent<textarea aria-label="Visual intent" dir="auto" bind:value={draft.intent}
    ></textarea></label
  >
  <div class="sl-formgrid">
    <label>Shot number<input bind:value={draft.number} /></label><label
      >Shot type<input bind:value={draft.type} /></label
    ><label
      >Screen duration (seconds)<input
        aria-label="Screen seconds"
        type="number"
        step=".25"
        bind:value={seconds}
      /></label
    ><label
      >Execution effort (minutes)<input
        type="number"
        value={draft.effortMinutes ?? ''}
        oninput={(e) => {
          if (draft)
            draft.effortMinutes =
              e.currentTarget.value === '' ? null : e.currentTarget.valueAsNumber;
        }}
      /></label
    ><label>Setup / pipeline<input aria-label="Setup" bind:value={draft.setup} /></label><label
      >Priority<select bind:value={draft.priority}
        >{#each priority as v}<option>{v}</option>{/each}</select
      ></label
    >
  </div>
  <h4>Technical specification</h4>
  <div class="sl-formgrid">
    {#each fields[draft.spec.kind] as f}<label
        >{f}<input
          aria-label={f}
          value={readField(draft.spec, f)}
          oninput={(e) => {
            if (draft) writeField(draft.spec, f, e.currentTarget.value);
          }}
        /></label
      >{/each}
  </div>
  <h4>Production requirements</h4>
  {#each draft.requirements as r}<label
      >{r.label}<select aria-label={r.kind + ' readiness'} bind:value={r.state}
        >{#each availability as v}<option>{v}</option>{/each}</select
      ></label
    >{/each}
  <details>
    <summary>Source links and prerequisites</summary>{#each draft.anchors as a}<div class="sl-row">
        {a.kind} · {a.id} · {a.version}<button
          onclick={() => {
            if (draft) draft.anchors = draft.anchors.filter((x) => x.id !== a.id);
          }}>Detach {a.id}</button
        >
      </div>{/each}
    <label
      >Source<select aria-label="Attach source" bind:value={chosenSource}
        ><option value="">Choose a reference</option
        >{#each w.sources.filter((r) => r.available && !draft?.anchors.some((a) => a.id === r.id)) as r}<option
            value={r.id}>{r.kind} · {r.id} · {r.label}</option
          >{/each}</select
      ></label
    ><button
      disabled={!chosenSource}
      onclick={() => {
        const r = w.sources.find((x) => x.id === chosenSource);
        if (draft && r && !draft.anchors.some((a) => a.id === r.id)) draft.anchors.push(capture(r));
        chosenSource = '';
      }}>Attach reference</button
    >
    <label
      >Prerequisite shots<select multiple bind:value={draft.depends}
        >{#each w.plan.shots.filter((s) => s.id !== w.id) as s}<option value={s.id}
            >{s.id} · {s.description}</option
          >{/each}</select
      ></label
    >
  </details>
  <details open={draft.critical}>
    <summary>Critical protection and coverage</summary><label class="check"
      ><input type="checkbox" bind:checked={draft.critical} />Protect critical shot</label
    ><label>Criticality reason<input bind:value={draft.why} /></label><label
      >Fallback plan<input bind:value={draft.fallback} /></label
    ><label
      >Link coverage requirement<select
        aria-label="Link coverage requirement"
        bind:value={coverageId}
        ><option value="">Existing links</option
        >{#each w.plan.coverage.filter((c) => c.scene === draft?.scene) as c}<option value={c.id}
            >{c.category}</option
          >{/each}</select
      ></label
    >
    {#if initial.s?.critical && (!draft.critical || priority.indexOf(draft.priority) > priority.indexOf(initial.s.priority))}<p
      >
        Impacted coverage · {impacts
          .map(
            (r) =>
              w.impact(r, w.id) +
              ' (' +
              (r.eligible.filter((id) => id !== w.id).join(', ') || 'sole candidate') +
              ')',
          )
          .join(', ') || 'None'}
      </p>
      {@render confirmImpact()}{/if}
  </details>
  <button class="primary" onclick={save}>Save specification</button>{/if}
{#snippet confirmImpact()}<label
    >Decision rationale<textarea aria-label="Impact rationale" bind:value={reason}
    ></textarea></label
  ><label class="check"
    ><input aria-label="Confirm impact" type="checkbox" bind:checked={confirmed} />I reviewed the
    affected shots and coverage.</label
  >{/snippet}
