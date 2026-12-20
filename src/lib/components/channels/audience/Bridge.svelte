<script lang="ts">
  import {
    GitFork,
    FlaskConical,
    BookOpen,
    Lightbulb,
    Clapperboard,
    ChartColumn,
    Compass,
  } from 'lucide-svelte';
  import type { Panel } from '$lib/channels/audience/view';
  import {
    targets,
    category,
    type Target,
    type FeedbackEvidencePacket,
  } from '$lib/channels/audience/domain';
  import { projection, capture, resolutionRef, transition } from '$lib/channels/audience/feedback';
  import { edit } from '$lib/channels/audience/response';
  import { recommended } from '$lib/channels/audience/registry';
  let { scope, c, i, compact, go, flash }: Panel & { compact: boolean } = $props();
  let reviewed = $state('');
  const links = [
    ['Research Lab', FlaskConical],
    ['Story Intelligence', BookOpen],
    ['Idea Lab', Lightbulb],
    ['Studio Hub', Clapperboard],
    ['Analyze → Audience', ChartColumn],
    ['Strategy', Compass],
  ] as const;
  let e = $derived(c.edits[i.id]),
    packets = $derived(c.packets.filter((p) => p.interaction === i.id));
  let excerpt = $derived(e && projection(c, i, e.draft.target)),
    key = $derived(JSON.stringify([i.id, i.revision, e?.revision, c.records.length]));
  function next(
    p: FeedbackEvidencePacket,
    step: Parameters<typeof transition>[3],
    ref: string | null = null,
  ) {
    const ok = transition(scope, c, p, step, ref);
    if (ok && step === 'Follow-up') {
      go('Response Review');
      flash('Follow-up draft only · new review required.');
      return;
    }
    flash(
      ok
        ? p.id + ' · ' + p.stage + ' · simulated locally'
        : 'Held · check the thread, resolution reference and privacy review.',
    );
  }
</script>

<section class="au-card">
  <h2><GitFork />Creative Feedback Bridge</h2>
  {#if e}
    {#if compact}
      <div class="au-bridge">
        <div class="au-targets">
          {#each links as [name, Icon]}<button
              onclick={() => {
                edit(c, i, { target: name });
                go('Feedback Bridge');
              }}><Icon />{name.replace(' → Audience', '')}</button
            >{/each}
        </div>
        <div class="au-stack">
          <b>Feedback Evidence Packet</b><span>{i.id} · {category(c, i)}</span><span
            >Suggested · {recommended(category(c, i))}</span
          ><small>{packets[0]?.stage ?? 'Observation only'}</small>
          <button onclick={() => go('Feedback Bridge')}>Prepare packet</button>
        </div>
      </div>
    {:else}
      <div class="au-row">
        <label
          >Destination <select
            aria-label="Packet destination"
            value={e.draft.target}
            onchange={(ev) => edit(c, i, { target: ev.currentTarget.value as Target })}
            >{#each Object.keys(targets) as target}<option>{target}</option>{/each}</select
          ></label
        >
        <button disabled={!e.undo.length} onclick={() => edit(c, i, 'Undo')}>Undo</button><button
          disabled={!e.redo.length}
          onclick={() => edit(c, i, 'Redo')}>Redo</button
        >
      </div>
      <div class="au-box">
        <h3>
          {i.visibility === 'Private'
            ? 'Redacted excerpt · Story Intelligence only'
            : 'Observation'} · {i.id} r{i.revision}
        </h3>
        <p dir="auto">{excerpt || 'No permitted projection for this destination. Hold locally.'}</p>
        <p>
          Proposed review · {targets[e.draft.target]}. One comment cannot establish a fact or
          audience trend.
        </p>
        <p>
          Source · {i.publicationRef ?? 'Unresolved'} · {i.expectedRevision ?? 'No revision'} · retention
          until {i.retainUntil}
        </p>
        {#if i.visibility === 'Public'}<select
            aria-label="Contradicting observation"
            value={e.draft.counter ?? ''}
            onchange={(ev) => edit(c, i, { counter: ev.currentTarget.value || null })}
            ><option value="">No counter-observation selected</option>
            {#each c.records.filter((x) => x.id !== i.id && x.visibility === 'Public' && projection(c, x, e.draft.target)) as x}<option
                value={x.id}>{x.id} · {x.category}</option
              >{/each}</select
          >
          {#if e.draft.counter}<p>
              {c.records.find((x) => x.id === e.draft.counter)?.body}
            </p>{/if}{/if}
      </div>
      <label
        ><input
          type="checkbox"
          disabled={!excerpt}
          checked={reviewed === key}
          onchange={(ev) => (reviewed = ev.currentTarget.checked ? key : '')}
        /> I reviewed context, permitted use, redaction and destination.</label
      >
      <button
        class="au-primary"
        disabled={!excerpt || reviewed !== key}
        onclick={() => {
          const packet = capture(scope, c, i, e.draft.target, reviewed === key, e.draft.counter);
          reviewed = '';
          flash(packet ? 'Local packet · ' + packet.id : 'Packet held for review');
        }}>Create feedback packet</button
      >
    {/if}
  {/if}
  {#if !compact}
    <h3>Resolution tracker · local handoff previews</h3>
    {#each packets as p}
      {@const ref = resolutionRef(scope, c, p)}
      <div class="au-box">
        <h3>{p.id} r{p.revision} · {p.target} · {p.stage}</h3>
        <p>{p.observation} {p.interpretation}</p>
        <p>{p.privacy} · {p.coverage}</p>
        <p>
          {p.publishedRevision ?? 'Unresolved publication'} · {p.sources.join(', ')} · counter {p.counter ??
            '—'}
        </p>
        {#if p.resolution}<p>
            {p.resolution.ref} · {p.resolution.explanation} · {p.resolution.reviewer} · {p
              .resolution.at}
          </p>{/if}
        <div class="au-row">
          {#if p.stage === 'Proposed'}<button onclick={() => next(p, 'Route')}>Stage handoff</button
            >
          {:else if p.stage === 'Routed'}<button onclick={() => next(p, 'Accept')}
              >Simulate acceptance</button
            ><button onclick={() => next(p, 'Decline')}>Decline · outside scope</button>
          {:else if p.stage === 'Accepted'}<span class="amber">Investigation pending</span>
            {#if ref}<button onclick={() => next(p, 'Resolve', ref)}
                >Record reviewed reference · {ref}</button
              >{/if}
            <button onclick={() => next(p, 'Insufficient evidence')}
              >Close · insufficient evidence</button
            >
          {:else if p.stage === 'Resolved'}<button
              disabled={i.visibility === 'Private' || p.resolution?.followUp}
              onclick={() => next(p, 'Follow-up')}>Prepare follow-up</button
            >
            <button onclick={() => next(p, 'Reopen')}>Reopen review</button>
          {/if}
          {#if p.stage !== 'Invalidated'}<button onclick={() => next(p, 'Withdraw')}
              >Withdraw projection</button
            >{/if}
        </div>
      </div>
    {:else}<p>No packets for this interaction.</p>{/each}
  {/if}
</section>
