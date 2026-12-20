<script lang="ts">
  import { GitFork, ShieldCheck, Undo2, Redo2 } from 'lucide-svelte';
  import {
    originality,
    destinations,
    known,
    type Destination,
  } from '$lib/channels/competitors/domain';
  import {
    adapt,
    editDraft,
    stagePacket,
    evaluateCreativeTransferConstraints,
  } from '$lib/channels/competitors/transfer';
  import { go, type Props } from '$lib/channels/competitors/selectors';
  let { c, m }: Props = $props();
  const fields = [
    ['mechanism', 'Original mechanism'],
    ['adaptation', 'Adaptation and differentiation'],
    ['audience', 'Target audience'],
    ['format', 'Format'],
    ['constraints', 'Positioning, feasibility and evidence limits'],
    ['assets', 'Original assets required'],
    ['experiment', 'Validation experiment'],
  ] as const;
  const destinationList = Object.keys(destinations).filter((x): x is Destination =>
    Object.hasOwn(destinations, x),
  );
</script>

<div class="cp-transfer">
  <section class="cp-card">
    <div class="cp-row">
      <h2><GitFork />Creative Transfer Lab</h2>
      <button class="push" disabled={!c.undo.length} onclick={() => editDraft(c, 'Undo')}
        ><Undo2 />Undo</button
      >
      <button disabled={!c.redo.length} onclick={() => editDraft(c, 'Redo')}><Redo2 />Redo</button>
    </div>
    {#if c.draft}
      {@const x = c.draft}
      <p>{x.pattern} r{x.patternRevision} · {x.run} · draft hypothesis · {x.signal}</p>
      <div class="cp-fields">
        {#each fields as [key, label]}
          <label
            >{label}<textarea
              aria-label={label}
              dir="auto"
              value={x[key]}
              oninput={(ev) => editDraft(c, { [key]: ev.currentTarget.value })}></textarea></label
          >{/each}
        <label
          >Receiving module<select
            aria-label="Receiving module"
            value={x.destination}
            onchange={(ev) => {
              const target = ev.currentTarget.value;
              if (known(destinationList, target)) editDraft(c, { destination: target });
            }}
            >{#each destinationList as target}<option>{target}</option>{/each}</select
          ></label
        >
      </div>
      <p>
        Supporting · {x.support.join(', ') || 'Missing'} · Contradictory · {x.counter.join(', ') ||
          'Missing'}
      </p>
      <p>{destinations[x.destination]}. No external media or wording transfers automatically.</p>
      {#if c.observations.some((o) => o.id === 'LOCAL')}<label
          ><input
            type="checkbox"
            checked={x.extra.includes('LOCAL')}
            onchange={(ev) =>
              editDraft(c, {
                extra: ev.currentTarget.checked
                  ? [...x.extra, 'LOCAL']
                  : x.extra.filter((id) => id !== 'LOCAL'),
              })}
          /> Include LOCAL evidence to test the sharing restriction</label
        >{/if}
    {:else}<p>
        Choose an abstract mechanism and examine both strong and weak examples. Drafts remain local.
      </p>
      {#if m.pattern && m.run}<button onclick={() => adapt(c, m)}
          >Start with {m.pattern.p.name}</button
        >{/if}{/if}
    <button onclick={() => go(c, 'Patterns')}>Review pattern evidence</button>
  </section>
  {#if c.draft}
    {@const x = c.draft}
    <section class="cp-card">
      <h2><ShieldCheck />Originality review</h2>
      <p>
        Check each decision against the proposed execution. Editing the proposal resets review. This
        checklist provides no legal clearance.
      </p>
      {#each originality as item}<label class="cp-tick"
          ><input
            type="checkbox"
            checked={x.checks.includes(item)}
            onchange={(ev) =>
              editDraft(c, {
                checks: ev.currentTarget.checked
                  ? [...x.checks, item]
                  : x.checks.filter((v) => v !== item),
              })}
          />{item}</label
        >{/each}
      {#each evaluateCreativeTransferConstraints(c, x) as issue}<small class="amber">{issue}</small
        >{/each}
      <button class="primary" onclick={() => stagePacket(c)}>Build intelligence packet</button>
    </section>{/if}
</div>
