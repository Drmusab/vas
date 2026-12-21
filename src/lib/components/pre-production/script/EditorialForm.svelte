<script lang="ts">
  import { untrack } from 'svelte';
  import {
    findBlock,
    uid,
    intentions,
    statuses,
    type Intent,
    type Status,
  } from '$lib/script/models';
  import { fresh, meaning, reattach } from '$lib/script/integrity';
  import { applyProposal, restoreOriginal, linkSource, stale, review } from '$lib/script/editing';
  import { textDiff } from '$lib/compare-versions/compare';
  import type { ScriptWorkspace } from '$lib/script/workspace.svelte';
  let { w }: { w: ScriptWorkspace } = $props();
  const initial = untrack(() => ({
    p: w.activeProposal,
    a: w.block?.anchors.find((a) => a.id === w.detail),
    range: w.range,
    source: w.sources[0]?.id ?? '',
    mode: w.dialog,
  }));
  let intent = $state<Intent>(initial.p?.intention ?? 'Improve clarity'),
    after = $state(initial.p?.after ?? ''),
    note = $state(''),
    status = $state<Status>('In Review'),
    target = $state(initial.source),
    start = $state(initial.range?.[0] ?? initial.a?.start ?? 0),
    end = $state(initial.range?.[1] ?? initial.a?.end ?? 0);
  let patch = $derived(w.activeProposal);
  let issues = $derived(
    patch && w.block ? meaning(patch.before, after, w.d.terms, w.block.anchors) : [],
  );
  function done(ok: boolean) {
    if (ok) w.close();
  }
  function generate() {
    if (w.propose(intent)) {
      after = w.activeProposal?.after ?? '';
      note = '';
    }
  }
  function choose(id: string) {
    w.selectedProposal = id;
    after = w.activeProposal?.after ?? '';
    intent = w.activeProposal?.intention ?? 'Improve clarity';
    note = '';
  }
  function patchAction(action: string) {
    const id = patch?.id;
    if (!id) return;
    const ok = w.change((d) => {
      const p = d.proposals.find((p) => p.id === id)!;
      if (action === 'restore') {
        restoreOriginal(d, p);
        return;
      }
      if (!['Proposed', 'Kept for review'].includes(p.outcome))
        throw Error('This proposal is already closed.');
      p.after = after;
      if (action === 'accept') applyProposal(d, p, note);
      else if (action === 'reject') {
        review(d, p, 'Rejected', note);
        p.outcome = 'Rejected';
      } else {
        if (!p.after.trim()) throw Error('Enter proposed wording.');
        if (p.status !== 'Needs Review')
          review(d, p, 'Needs Review', note || 'Kept the proposal for editorial review.');
        p.outcome = 'Kept for review';
      }
    });
    if (ok) w.close();
  }
  function picked(el: HTMLTextAreaElement) {
    start = el.selectionStart;
    end = el.selectionEnd;
  }
</script>

{#if w.dialog === 'Rewrite proposal' && w.block}
  <label
    >Rewrite intention<select aria-label="Rewrite intention" bind:value={intent}
      >{#each intentions as v}<option>{v}</option>{/each}</select
    ></label
  ><button onclick={generate}>Generate sample suggestion</button>
  {#if w.d.proposals.some((p) => p.blockId === w.block?.id)}<label
      >Block proposals<select
        aria-label="Block proposals"
        value={patch?.id}
        onchange={(e) => choose(e.currentTarget.value)}
        >{#each w.d.proposals.filter((p) => p.blockId === w.block?.id) as p}<option value={p.id}
            >{p.intention} · {p.outcome} · text r{p.textRevision}</option
          >{/each}</select
      ></label
    >{/if}
  {#if patch}<small
      >{patch.id} · {patch.blockId} · captured r{patch.textRevision} · {patch.outcome}</small
    >
    <div class="sc-diff-pair">
      <article>
        <small>Before</small>
        <p dir="auto">{patch.before}</p>
      </article>
      <label
        >Proposed wording<textarea
          aria-label="Proposed wording"
          dir="auto"
          rows="5"
          bind:value={after}
          disabled={!['Proposed', 'Kept for review'].includes(patch.outcome)}></textarea></label
      >
    </div>
    <details open>
      <summary>Wording changes</summary>
      <p dir="auto">
        {#each textDiff(patch.before, after) as f}{#if f.type === 'removed'}<del>{f.text}</del
            >{:else if f.type === 'added'}<ins>{f.text}</ins>{:else}{f.text}{/if}{/each}
      </p>
    </details>
    <p>{patch.rationale}</p>
    {#if after === patch.before && patch.outcome === 'Proposed'}<p>
        This sample keeps the original wording. Edit the proposed passage to prepare a change.
      </p>{/if}
    {#if stale(w.d, patch) && patch.outcome !== 'Accepted'}<p class="sc-error">
        Stale proposal · the block or draft has changed.
      </p>{/if}{#if issues.length}<ul class="sc-warnings">
        {#each issues as msg}<li>{msg}</li>{/each}
      </ul>{/if}
    <label
      >Editorial rationale<textarea aria-label="Rewrite rationale" bind:value={note}
      ></textarea></label
    >
    <div class="sc-actions">
      {#if ['Proposed', 'Kept for review'].includes(patch.outcome)}<button
          class="sc-primary"
          disabled={stale(w.d, patch) || !after.trim() || after === patch.before}
          onclick={() => patchAction('accept')}>Accept patch</button
        ><button onclick={() => patchAction('keep')}>Keep for review</button><button
          onclick={() => patchAction('reject')}>Reject proposal</button
        >{:else if patch.outcome === 'Accepted'}<button onclick={() => patchAction('restore')}
          >Restore original</button
        >{/if}
    </div>
  {/if}
{:else if w.dialog === 'Evidence links' && w.block}{#each w.block.links as l}<button
      class="sc-record"
      onclick={() => w.open('Source record', l.target)}
      ><strong>{l.target} · {l.relation}</strong><small>{l.revision} · {fresh(l, w.sources)}</small
      ></button
    >{:else}<p>No evidence linked to this block.</p>{/each}<button
    disabled={w.readOnly}
    onclick={() => w.open('Link evidence')}>Link a reference</button
  >
{:else if w.dialog === 'Source record'}{@const s = w.sources.find(
    (s) => s.id === w.detail,
  )}{@const l = w.block?.links.find((l) => l.target === w.detail)}{#if s}<small
      >Local reference preview · {s.module}</small
    >
    <h3>{s.title}</h3>
    <p dir="auto" class="sc-quote">{s.excerpt}</p>
    <p>
      {s.id} · source {s.revision} · linked {l?.revision ?? '—'} · {l
        ? fresh(l, w.sources)
        : 'Unlinked'}
    </p>{:else}<p>Source unavailable · {w.detail}</p>{/if}
{:else if w.dialog === 'Link evidence' && w.block}<label
    >Source or narrative reference<select aria-label="Reference target" bind:value={target}
      >{#each w.sources as s}<option value={s.id}>{s.id} · {s.title}</option>{/each}</select
    ></label
  >
  <label
    >Select a passage to anchor this reference, or leave the selection empty for a block link.<textarea
      aria-label="Passage for evidence"
      dir="auto"
      rows="4"
      readonly
      value={w.block.text}
      onselect={(e) => picked(e.currentTarget)}></textarea></label
  ><small>{end > start ? w.block.text.slice(start, end) : 'Whole block'}</small>
  <button
    class="sc-primary"
    onclick={() =>
      done(
        w.change((d) => {
          const s = w.sources.find((s) => s.id === target);
          if (!s?.available) throw Error('Choose an available local reference.');
          linkSource(findBlock(d, w.block!.id), s, end > start ? [start, end] : undefined);
        }),
      )}>Attach reference</button
  >
{:else if w.dialog === 'Review anchor' && w.block}{@const a = w.block.anchors.find(
    (a) => a.id === w.detail,
  )}{#if a}<h3>{a.kind} · {a.state}</h3>
    <p dir="auto">Captured passage · {a.expected}</p>
    <small>{a.id} · text r{a.textRevision} · {a.status}</small>
    <label
      >Select the replacement passage<textarea
        readonly
        aria-label="Reanchor passage"
        dir="auto"
        rows="5"
        value={w.block.text}
        onselect={(e) => picked(e.currentTarget)}></textarea></label
    >
    <div class="sc-two">
      <label>Start offset<input aria-label="Anchor start" type="number" bind:value={start} /></label
      ><label>End offset<input aria-label="Anchor end" type="number" bind:value={end} /></label>
    </div>
    <p dir="auto">{w.block.text.slice(start, end)}</p>
    <div class="sc-actions">
      <button
        onclick={() =>
          done(
            w.change((d) => {
              const b = findBlock(d, w.block!.id);
              reattach(
                b,
                b.anchors.find((v) => v.id === a.id)!,
                start,
                end,
              );
            }),
          )}>Attach to selected span</button
      ><button onclick={() => w.open('Editorial review', a.id)}>Review anchor status</button>
    </div>{/if}
{:else if w.dialog === 'Editorial review'}{@const t = w.target(w.d, w.detail)}{#if t}<small
      >{t.id} · currently {t.status}</small
    ><label
      >Editorial decision<select aria-label="Editorial decision" bind:value={status}
        >{#each statuses as s}<option>{s}</option>{/each}</select
      ></label
    ><label
      >Review rationale<textarea aria-label="Review rationale" bind:value={note}></textarea></label
    ><button class="sc-primary" onclick={() => done(w.record(t.id, status, note))}
      >Record decision</button
    ><button onclick={() => w.open('Review history', t.id)}>Decision history</button>{/if}
{:else if w.dialog === 'Comments'}<h3>{w.detail}</h3>
  {#each w.d.comments.filter((c) => c.target === w.detail) as c}<div class="sc-record">
      <p dir="auto">{c.text}</p>
      <button
        disabled={w.readOnly}
        onclick={() =>
          w.change((d) => {
            const comment = d.comments.find((v) => v.id === c.id)!;
            comment.resolved = !comment.resolved;
          })}>{c.resolved ? 'Reopen comment' : 'Resolve comment'}</button
      >
    </div>{:else}<small>No comments yet.</small>{/each}{#if !w.readOnly}<label
      >New comment<textarea aria-label="New comment" bind:value={note}></textarea></label
    ><button
      onclick={() => {
        if (
          w.change((d) => {
            if (!note.trim()) throw Error('Enter a comment.');
            d.comments.push({
              id: uid('COM'),
              target: w.detail,
              text: note.trim(),
              resolved: false,
            });
          })
        )
          note = '';
      }}>Add comment</button
    >{/if}<button onclick={() => w.open('Review history', w.detail)}>Decision history</button>
{:else if w.dialog === 'Review history'}{#each w.d.events.filter((e) => e.target === w.detail) as event}<article
      class="sc-record"
    >
      <strong>{event.before} → {event.after}</strong>
      <p>{event.rationale}</p>
      {#if event.warnings?.length}<ul>
          {#each event.warnings as warning}<li>{warning}</li>{/each}
        </ul>{/if}
      <small>{event.reviewer} · {event.at} · revision {event.revision} · {event.draftId}</small>
    </article>{:else}<p>No editorial decisions for this target.</p>{/each}
{/if}
