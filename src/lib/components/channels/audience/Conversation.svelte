<script lang="ts">
  import {
    MessagesSquare,
    ScrollText,
    Send,
    History,
    ShieldCheck,
    Undo2,
    Redo2,
    Lock,
    MessageSquareText,
  } from 'lucide-svelte';
  import type { Panel, Mode } from '$lib/channels/audience/view';
  import { clock, platforms } from '$lib/channels/audience/view';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import { category, type Draft } from '$lib/channels/audience/domain';
  import { thread } from '$lib/channels/audience/registry';
  import {
    eligibility,
    edit,
    save,
    reviewDraft,
    authorize,
    rehearse,
    reconcile,
    thanks,
    arabic,
  } from '$lib/channels/audience/response';
  let { c, i, scope, go, flash, mode }: Panel & { mode: Mode } = $props();
  const store = channelsWorkspace();
  let tab = $state('Thread Context'),
    revealed = $state(false),
    pending = $state(false);
  let t = $derived(thread(c, i)),
    e = $derived(c.edits[i.id]),
    g = $derived(eligibility(scope, c, i)),
    review = $derived(mode === 'Response Review');
  let receipts = $derived(c.attempts.filter((x) => x.interaction === i.id));
  function change(value: Partial<Draft>) {
    edit(c, i, value);
  }
  async function assess(approve: boolean) {
    pending = true;
    try {
      const ok = await reviewDraft(
        scope,
        c,
        i,
        approve,
        () => store.activeWorkspaceId === scope.ws && store.community === c,
      );
      if (store.community === c && store.activeWorkspaceId === scope.ws)
        flash(
          ok
            ? approve
              ? 'Review recorded. Authorization is a separate step.'
              : 'Returned for revision.'
            : 'Context changed. Inspect this conversation again.',
        );
    } catch {
      flash('Unable to lock the draft. Review remains pending.');
    } finally {
      pending = false;
    }
  }
</script>

<section class="au-card au-work">
  <div class="au-row">
    <h2><MessagesSquare />Conversation Workbench</h2>
    <span class="au-chip au-push" dir="ltr">{i.id} · r{i.revision}</span>
  </div>
  <div class="au-box">
    <div class="au-row">
      <b class="au-brand" data-platform={i.platformId}>{platforms[i.platformId]}</b><b>{i.kind}</b
      ><small>{i.visibility}</small><small class="au-push">{clock(i.observed)}</small>
    </div>
    {#if !g}<p>{i.availability} · content and dependent drafts unavailable.</p>
    {:else if i.visibility === 'Private' && !revealed}<button onclick={() => (revealed = true)}
        ><Lock />View private inquiry locally</button
      >
    {:else}
      <p class="au-message" dir="auto">{i.body}</p>
      <div class="au-row">
        <span class="au-avatar">{i.actor.slice(-2)}</span><strong><bdi>{i.actor}</bdi></strong><span
          class="au-chip">{category(c, i)}</span
        >{#if i.visibility === 'Private'}<button onclick={() => (revealed = false)}>Conceal</button
          >{/if}
      </div>
    {/if}
  </div>
  {#if e && g}
    <div class="au-row au-subtabs">
      {#each ['Thread Context', 'Previous Replies', 'Internal Notes'] as name}<button
          aria-pressed={tab === name}
          onclick={() => (tab = name)}>{name}</button
        >{/each}
    </div>
    <div class="au-thread">
      {#if tab === 'Internal Notes'}<textarea
          aria-label="Internal notes"
          placeholder="Local only · excluded from handoffs"
          dir="auto"
          value={e.draft.notes}
          oninput={(ev) => change({ notes: ev.currentTarget.value })}></textarea>
      {:else}
        {#each tab === 'Previous Replies' ? t.outgoing : t.members.filter((x) => x.id !== i.id) as x}
          <div class="au-reply">
            <span class="au-avatar">{x.actor.slice(-2)}</span>
            <div>
              <b><bdi>{x.actor}</bdi></b> · <span dir="ltr">{clock(x.observed)}</span>
              <p dir="auto">{x.visibility === 'Public' || revealed ? x.body : 'Restricted'}</p>
            </div>
          </div>
        {:else}<p class="au-muted">
            {tab === 'Previous Replies'
              ? 'No native outgoing reply imported.'
              : 'No other messages in this sample.'}
          </p>{/each}
        {#if tab === 'Previous Replies'}{#each t.receipts as r}<p>
              {r.id} · Simulated {r.outcome}
            </p>{/each}{/if}
      {/if}
      {#if t.gaps.length}<p class="amber">{t.gaps.join(' · ')}</p>{/if}
    </div>
    {#if mode === 'Conversation Review'}
      <div class="au-box">
        <h3><History />Conversation snapshot</h3>
        <p>
          {t.members.map((x) => x.id + '@' + x.revision).join(' · ')} · {t.gaps.length
            ? 'Incomplete'
            : 'Complete fixture'}
        </p>
        <p>
          Native namespace · {i.objectNamespace} / {i.externalInteractionId} · {i.destinationChannelRef}
          · parent {i.parent ?? 'root'}
        </p>
        {#each i.prior as r}<p dir="auto">
            r{r.revision} · {i.visibility === 'Public' ? r.body : 'Restricted'}
          </p>{/each}
        <div class="au-row">
          <select
            aria-label="Local classification"
            value={category(c, i)}
            onchange={(ev) =>
              change({ classification: ev.currentTarget.value as Draft['classification'] })}
            >{#each ['Question', 'Example request', 'Correction report', 'Topic request', 'Disagreement', 'Accessibility', 'Source request', 'Possible spam', 'Privacy', 'Unclear'] as k}<option
                >{k}</option
              >{/each}</select
          >
          <select
            aria-label="Review owner"
            value={e.owner}
            onchange={(ev) => {
              e.owner = ev.currentTarget.value;
              e.authorization = null;
              e.revision++;
            }}><option>Community editor</option><option>Evidence reviewer</option></select
          >
          <button aria-pressed={e.watch} onclick={() => (e.watch = !e.watch)}>Watch locally</button>
        </div>
      </div>
    {/if}
    <div class="au-row">
      <h3>
        <MessageSquareText />{i.visibility === 'Private' ? 'Private' : 'Public'}
        {e.occurrence} Draft
      </h3>
      <button
        class="au-push"
        aria-label="Undo draft edit"
        disabled={!e.undo.length}
        onclick={() => edit(c, i, 'Undo')}><Undo2 /></button
      >
      <button
        aria-label="Redo draft edit"
        disabled={!e.redo.length}
        onclick={() => edit(c, i, 'Redo')}><Redo2 /></button
      >
    </div>
    <textarea
      class="au-compose"
      dir="auto"
      aria-label="Response draft"
      placeholder="Write a reply for review. Keep the original qualifications."
      value={e.draft.body}
      oninput={(ev) => change({ body: ev.currentTarget.value })}></textarea>
    <div class="au-row">
      {#if g.ctx.quote}<button
          onclick={() => change({ body: g!.ctx.quote, evidence: g!.ctx.evidence, locale: 'en' })}
          ><ScrollText />Use description</button
        >{/if}
      <button
        onclick={() => change({ body: e.draft.locale === 'ar' ? arabic : thanks, evidence: null })}
        >Clarify</button
      >
      <button
        class="au-push"
        disabled={e.saved === e.revision}
        onclick={() => {
          save(c, i);
          flash('Saved local draft r' + e.revision);
        }}>Save draft</button
      >
      {#if !review}<button class="au-primary" onclick={() => go('Response Review')}
          >Review response <Send /></button
        >{/if}
    </div>
    {#if mode === 'Community Focus' && g.ctx.evidence}
      <div class="au-line">
        <span><ScrollText />Available source</span><strong>{g.ctx.evidence}</strong>
      </div>
    {/if}
    <small
      >r{e.revision} · {e.saved === e.revision ? 'Saved' : 'Local edit'} · {g.approved
        ? 'Reviewed'
        : g.review && g.review.material !== g.material
          ? 'Stale review'
          : 'Human review required'} · {g.cap.reason}</small
    >
    {#if review}
      <div class="au-row">
        <select
          aria-label="Response mode"
          value={e.draft.mode}
          onchange={(ev) => change({ mode: ev.currentTarget.value as Draft['mode'] })}
          ><option>Manual</option><option>Direct</option><option>Private</option></select
        >
        <select
          aria-label="Reply language"
          value={e.draft.locale}
          onchange={(ev) => change({ locale: ev.currentTarget.value as Draft['locale'] })}
          ><option>en</option><option>ar</option></select
        >
        <span>To {e.draft.recipient} · {i.destinationChannelRef}</span>
        <button
          onclick={() => {
            e.alternative = e.draft.locale === 'ar' ? arabic : thanks;
            e.revision++;
            e.authorization = null;
          }}>Simulate AI draft</button
        >
      </div>
      {#if e.alternative}<div class="au-box">
          <p>Competing proposal · {e.alternative}</p>
          <div class="au-row">
            <button
              onclick={() => {
                e.alternative = null;
                e.revision++;
              }}>Keep human draft</button
            ><button
              onclick={() => {
                save(c, i);
                change({ body: e.alternative ?? '', evidence: null });
                e.alternative = null;
                e.revision++;
              }}>Use proposal</button
            >
          </div>
        </div>{/if}
      <div class="au-two">
        <div class="au-box">
          <h3><ShieldCheck />Response review</h3>
          <p>Evidence · {e.draft.evidence ?? 'No citation'} · {g.ctx.status}</p>
          <p>
            Only the exact attributed description or the clarification template can pass this demo.
            Check tone, factual support, commitments and privacy.
          </p>
          <p class="amber">{g.gates.join(' · ') || 'Manual rehearsal eligible'}</p>
          <div class="au-row">
            <button
              class="au-primary"
              disabled={pending || !!g.blockers.length || g.approved}
              onclick={() => assess(true)}>Approve draft</button
            ><button disabled={pending} onclick={() => assess(false)}>Return for edits</button>
          </div>
        </div>
        <div class="au-box">
          <h3>Eligibility clock · {g.window.status}</h3>
          <p>
            {g.window.id ?? 'Unknown policy'} · {g.window.start ?? 'No qualifying event'} → {g
              .window.expires ?? '—'}
          </p>
          <p>
            {g.window.remaining === null
              ? 'No countdown'
              : Math.ceil(g.window.remaining / 60000) + ' min left'} · simulated {c.now}
          </p>
          <p>
            {g.cap.snapshot?.id ?? 'No snapshot'} · {g.cap.validation.outcome} · {g.decision.effect}
          </p>
          <p>
            Read comments · {g.cap.canRead ? 'Granted' : 'Unavailable'} · {g.cap.read?.id ??
              'No snapshot'}
          </p>
          <p>
            {e.authorization
              ? 'Authorization expires ' + e.authorization.expires
              : 'Manual preparation requires separate approval.'}
          </p>
          <button
            disabled={!g.approved || g.authorized || !!g.blockers.length}
            onclick={() => authorize(scope, c, i)}>Authorize manual handoff</button
          >
        </div>
      </div>
      <div class="au-row">
        <button class="au-primary" disabled={!g.canAct} onclick={() => rehearse(scope, c, i, false)}
          >Simulate manual receipt</button
        ><button disabled={!g.canAct} onclick={() => rehearse(scope, c, i, true)}
          >Simulate lost response</button
        ><small>Nothing is sent.</small>
      </div>
      {#if g.pending}<div class="au-row amber">
          Reconcile fixture
          <button onclick={() => reconcile(c, g!.pending!.id, true)}>Matching reply found</button
          ><button onclick={() => reconcile(c, g!.pending!.id, false)}>Confirmed absent</button>
        </div>{/if}
      {#each receipts as a}<div class="au-box">
          <b>{a.id} · {a.occurrence} · attempt {a.number} · r{a.draftRevision}</b>
          <p>{a.reviewRef} · {a.authorizationRef} · {a.at}</p>
          {#each t.receipts.filter((x) => x.attempt === a.id) as r}<p>
              {r.id} · {r.origin} · {r.outcome} · {r.external ?? 'No external proof'}
            </p>{/each}
        </div>{/each}
      <details>
        <summary>Compare saved drafts and reviews ({e.history.length})</summary>
        {#each e.history as h}<div class="au-box">
            <b
              >r{h.revision} · {h.draft.locale} · {h.draft.mode} · {h.draft.evidence ??
                'No citation'}</b
            >
            <p dir="auto">{h.draft.body}</p>
            <p>
              Changed since save · {Object.keys(h.draft)
                .filter((k) => h.draft[k as keyof Draft] !== e.draft[k as keyof Draft])
                .join(', ') || 'None'}
            </p>
          </div>{/each}
        {#each e.reviews as r}<p>
            {r.id} · {r.reviewer} · r{r.revision} · {r.outcome} · {r.reasons.join(' · ')} · SHA-256 {r.digest}
          </p>{/each}
      </details>
    {/if}
  {:else}
    {#each receipts as a}<p>
        {a.id} · {c.receipts.filter((x) => x.attempt === a.id).at(-1)?.outcome} · retained attempt metadata
        only
      </p>{/each}
  {/if}
</section>
