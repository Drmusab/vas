<script lang="ts">
  import { untrack } from 'svelte';
  import type { Workspace } from '$lib/key-moments/workspace.svelte';
  import { addCandidate } from '$lib/key-moments/fixtures';
  import { roles, span, type Role } from '$lib/key-moments/models';
  let { w }: { w: Workspace } = $props();
  let p = $derived(w.project),
    passages = $derived(
      Object.values(p.records).filter((r) => r.kind === 'transcript' && r.available && r.range),
    );
  let id = $state(
      untrack(
        () => passages.find((r) => r.id === w.moment.segments[1])?.id ?? passages[0]?.id ?? '',
      ),
    ),
    title = $state(''),
    role = $state<Role>('Other');
  let initial = untrack(() => p.records[id]?.range ?? { startMs: 0, endMs: 0 });
  let start = $state(initial.startMs),
    end = $state(initial.endMs);
  function add(mock: boolean) {
    let newId = '';
    const ok = w.edit((p) => {
      if (mock && p.imported) throw Error('Fixture candidate already imported.');
      const source = mock ? passages[0] : p.records[id];
      const range = mock ? source.range! : { startMs: start, endMs: end };
      newId = addCandidate(
        p,
        mock ? 'Opening setup · imported passage' : title,
        mock ? 'Explanation' : role,
        range,
        source.id,
        mock ? 'Imported candidate' : 'Manual mark',
      ).id;
      if (mock) p.imported = true;
    }, 'Candidate added locally.');
    if (ok) {
      w.reset();
      w.select(newId);
      w.panel = null;
    }
  }
</script>

<h3>Simulated candidate import</h3>
{#if passages[0]}<div class="km-inset">
    <strong>Opening setup · imported passage</strong>
    <p>{passages[0].summary}</p>
    <small>{passages[0].id} · {span(passages[0].range!)}</small>
  </div>
  <button class="button" disabled={p.imported} onclick={() => add(true)}
    >{p.imported ? 'Fixture already imported' : 'Import fixture candidate'}</button
  >{/if}
<h3>Manual source mark</h3>
{#if !passages.length}<p>No available transcript passages.</p>{:else}<label
    >Transcript passage<select
      aria-label="Transcript passage"
      value={id}
      onchange={(e) => {
        id = e.currentTarget.value;
        start = p.records[id].range!.startMs;
        end = p.records[id].range!.endMs;
      }}
      >{#each passages as r}<option value={r.id}>{r.id} · {span(r.range!)}</option>{/each}</select
    ></label
  >
  <blockquote dir="auto">{p.records[id].summary}</blockquote>
  <label>Title<input aria-label="Candidate title" bind:value={title} /></label><label
    >Role<select bind:value={role}
      >{#each roles as r}<option>{r}</option>{/each}</select
    ></label
  >
  <div class="km-pair">
    <label>Start (ms)<input type="number" bind:value={start} /></label><label
      >End (ms)<input type="number" bind:value={end} /></label
    >
  </div>
  <button class="button primary" disabled={!title.trim()} onclick={() => add(false)}
    >Create manual candidate</button
  >{/if}
