<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { Workspace } from '$lib/key-moments/workspace.svelte';
  import { inspect, preferred, freshness } from '$lib/key-moments/domain';
  import { display, span, seconds } from '$lib/key-moments/models';
  let { w }: { w: Workspace } = $props();
  let m = $derived(w.moment),
    flags = $derived(inspect(w.project, m));
</script>

<div class="km-passport" data-passport={m.id}>
  <div class="km-heading">
    <h2><Icon name="file" />Moment Passport</h2>
    <small>{m.id}</small>
  </div>
  <h3>{m.title}</h3>
  <dl class="km-facts">
    <dt>Source range</dt>
    <dd>{span(m.range)} · {seconds(m.range)}s</dd>
    <dt>Editorial role</dt>
    <dd>{m.role}</dd>
    <dt>Review status</dt>
    <dd><span class={'km-status ' + m.status}>{display(m.status)}</span></dd>
    <dt>Source freshness</dt>
    <dd>
      <button class="km-link" onclick={() => w.open('trust')}>{freshness(w.project, m)} ↗</button>
    </dd>
  </dl>
  <section>
    <h4>Why this moment matters</h4>
    <p>{m.meaning}</p>
  </section>
  <section>
    <h4>Context requirement</h4>
    <p>{m.requirements[0]?.text ?? 'Inspect the surrounding passage before reuse.'}</p>
    {#if flags.length}<button class="km-link km-warn" onclick={() => w.open('cuts')}
        >{flags.length} review {flags.length === 1 ? 'finding' : 'findings'} ↗</button
      >{/if}
  </section>
  <details>
    <summary>Source anchors & editorial use</summary>
    <p>{m.purpose} · {m.contribution}</p>
    <small>{m.origin} · review revision {m.revision} · preferred {preferred(m).name}</small
    >{#each Object.entries(m.refs) as [id, rev]}<p>
        <b>{w.project.records[id]?.kind ?? 'Missing reference'}</b> · {id} · v{rev}<br />{w.project
          .records[id]?.available
          ? w.project.records[id].summary
          : 'Unavailable'}
      </p>{/each}
  </details>
  <div class="km-actions km-pass-actions">
    <button class="button primary" onclick={() => w.open('review')}
      ><Icon name="check" size={14} />Review decision</button
    ><button class="button" onclick={() => w.open('handoff')}
      ><Icon name="send" size={13} />Handoff draft</button
    >
  </div>
</div>
