<script lang="ts">
  import { ShieldCheck, LockKeyhole, Flag, UserCheck, MessagesSquare } from 'lucide-svelte';
  import type { Panel } from '$lib/channels/audience/view';
  import { eligibility, edit } from '$lib/channels/audience/response';
  import { category, type Draft } from '$lib/channels/audience/domain';
  import { moderate, moderationPreview } from '$lib/channels/audience/feedback';
  let { scope, c, i, compact, go }: Panel & { compact: boolean } = $props();
  let g = $derived(eligibility(scope, c, i)),
    e = $derived(c.edits[i.id]);
</script>

<section class="au-card">
  <h2><ShieldCheck />Moderation & Response Safety</h2>
  {#if g && e}
    <div class="au-line">
      <span><Flag />Moderation</span><b>{e.moderation?.state ?? category(c, i)}</b>
    </div>
    <div class="au-line"><span><LockKeyhole />Privacy</span><b>{i.visibility} · local only</b></div>
    <div class="au-line">
      <span><MessagesSquare />Collision guard</span><b
        >{g.pending
          ? 'Unknown outcome'
          : e.alternative
            ? 'Draft conflict'
            : g.t.outgoing.length || g.receipt?.outcome === 'Confirmed'
              ? 'Prior reply'
              : e.moderation &&
                  e.moderation.action !== 'Retain' &&
                  e.moderation.state !== 'Rejected'
                ? 'Moderation hold'
                : 'No local conflict'}</b
      >
    </div>
    <div class="au-line">
      <span><UserCheck />Review</span><b class="amber"
        >{g.approved ? 'Reviewed' : 'Human review required'}</b
      >
    </div>
    <div class="au-line"><span>Capability</span><b>{g.cap.reason}</b></div>
    {#if compact}<button onclick={() => go('Moderation Review')}>Inspect safety</button>
    {:else}
      {@const preview = moderationPreview(c, i)}
      <p>
        Demo conduct policy v1 · {i.id} · r{i.revision}. Retain disagreement. A sarcastic remark or
        criticism alone does not establish abuse.
      </p>
      <p dir="auto">{i.visibility === 'Public' ? i.body : 'Restricted private interaction'}</p>
      <div class="au-row">
        <select
          aria-label="Moderation disposition"
          value={e.draft.disposition}
          onchange={(ev) =>
            edit(c, i, { disposition: ev.currentTarget.value as Draft['disposition'] })}
          ><option>Retain</option><option>Escalate</option><option>Hide</option><option
            >Delete</option
          ></select
        >
        <label
          ><input
            type="checkbox"
            checked={e.draft.broad}
            onchange={(ev) => edit(c, i, { broad: ev.currentTarget.checked })}
          /> Preview all public items</label
        >
      </div>
      <textarea
        aria-label="Moderation rationale"
        value={e.draft.reason}
        placeholder="Describe the behavior, evidence and possible alternative interpretations"
        oninput={(ev) => edit(c, i, { reason: ev.currentTarget.value })}></textarea>
      <p>
        {preview.affected.length} affected · {preview.protectedCount} disagreement or correction reports.
        {preview.explanation}. Remote actions unavailable.
      </p>
      <div class="au-row">
        <button
          disabled={preview.blocked || e.moderation?.state === 'Proposed'}
          onclick={() => moderate(c, i, 'Proposed')}>Propose local review</button
        >
        {#if e.moderation && e.moderation.state !== 'Rejected'}<button
            disabled={e.moderation.revision !== i.revision}
            onclick={() => moderate(c, i, 'Reviewed')}>Record review</button
          ><button onclick={() => moderate(c, i, 'Rejected')}>Reject proposal</button>{/if}
        <button disabled={!e.undo.length} onclick={() => edit(c, i, 'Undo')}>Undo</button><button
          disabled={!e.redo.length}
          onclick={() => edit(c, i, 'Redo')}>Redo</button
        >
      </div>
      {#if e.moderation}<p>
          r{e.moderation.revision} · {e.moderation.action} · {e.moderation.state} · {e.moderation
            .reason}
        </p>{/if}
      <p>
        Local demo retention until {i.retainUntil}. AI processing and external enforcement are
        unavailable.
      </p>
    {/if}
  {:else}<p>Content unavailable · actions disabled.</p>{/if}
</section>
