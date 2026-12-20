<script lang="ts">
  import { ClipboardCheck, FlaskConical, FileClock } from 'lucide-svelte';
  import { message, stamp, type ProposalTarget } from '$lib/channels/operations/domain';
  import { draftKey, edit } from '$lib/channels/operations/actions';
  import {
    buildPostmortemProposal,
    reviewDraft,
    stage,
    followUp,
    targets,
  } from '$lib/channels/operations/review';
  import type { Props } from '$lib/channels/operations/selectors';
  let { q, x, s }: Props = $props();
  let target = $state<ProposalTarget>('AI System → Evolution Lab');
  let post = $derived(buildPostmortemProposal(q, x));
  let reviewed = $derived(x.reviewedDraft === draftKey(x));
  const fields = [
    ['summary', 'Incident summary'],
    ['worked', 'What worked'],
    ['failed', 'What failed and blind spots'],
    ['prevention', 'Preventive action or regression test'],
    ['owner', 'Follow-up owner'],
  ] as const;
</script>

{#if post}
  <section class="op-card half">
    <div class="op-row">
      <h2><ClipboardCheck />Operational postmortem</h2>
      <span class="op-chip">{x.id} · r{x.revision} · {reviewed ? 'Reviewed' : 'Draft'}</span>
    </div>
    <p>{x.phase} · {post.impact}</p>
    <details>
      <summary>Observations and hypotheses</summary>{#each post.facts as fact}<p>
          {fact}
        </p>{/each}{#each post.hypotheses as h}<p>{h}</p>{/each}
    </details>
    <details>
      <summary>Chronology and containment</summary>{#each post.chronology as line}<p>
          {line}
        </p>{/each}
    </details>
    <details>
      <summary>Verification and residual impact</summary>
      {#each post.verification as c}<p>{c.name} · {c.result} · {c.proof.join(', ')}</p>{:else}<p>
          See historical verification events.
        </p>{/each}
      <p>{post.gaps.join(' · ') || 'No recorded residual intervals'}</p>
    </details>
    {#each fields as f}<label
        >{f[1]}<textarea
          rows="2"
          aria-label={f[1]}
          value={x.draft[f[0]]}
          oninput={(e) => edit(q, x, { [f[0]]: e.currentTarget.value })}></textarea></label
      >{/each}
    <div class="op-row">
      <button disabled={!x.undo.length} onclick={() => edit(q, x, 'Undo')}>Undo</button><button
        disabled={!x.redo.length}
        onclick={() => edit(q, x, 'Redo')}>Redo</button
      >
      <button class="primary" onclick={() => message(s, reviewDraft(q, x))}
        >Review postmortem</button
      >
    </div>
  </section>
  <section class="op-card half">
    <h2><FlaskConical />Incident-to-Test proposal</h2>
    {#each Object.entries(post.test) as [field, value]}<div class="op-pair">
        <span>{field}</span><b
          >{Array.isArray(value) ? value.join(' · ') || 'None' : value || 'Pending'}</b
        >
      </div>{/each}
    <p>
      Review a closed incident before staging. Evolution Lab owns the benchmark, evaluation and
      adapter qualification. This creates a local preview only.
    </p>
    <div class="op-row">
      <select aria-label="Proposed recipient" bind:value={target}
        >{#each targets as owner}<option>{owner}</option>{/each}</select
      >
      <button class="primary" disabled={!reviewed} onclick={() => message(s, stage(q, x, target))}
        >Stage proposal</button
      >
    </div>
  </section>{/if}
<section class="op-card">
  <h2><FileClock />Local handoff history</h2>
  {#each s.proposals.filter((p) => p.ws === s.ws && p.incident === x.id) as p}
    <div class="op-box">
      <div class="op-row">
        <b>{p.title}</b><span>{p.target} · {p.owner} · {p.status}</span><small
          >{stamp(p.at)} · {p.id} · r{p.revision}</small
        >
        {#if p.status !== 'Follow-up scheduled' && s.proposals.findLast((r) => r.id === p.id) === p}
          <button onclick={() => message(s, followUp(q, x, p))}
            >{p.status === 'Proposed' ? 'Record local review' : 'Schedule local follow-up'}</button
          >{/if}
      </div>
      <details>
        <summary>Review payload</summary>
        <p>{p.body}</p>
        <small>{p.refs.join(', ')}</small>
      </details>
    </div>
  {:else}<p>No proposals staged for this incident.</p>{/each}
</section>
