<script lang="ts">
  import {
    BookOpenCheck,
    ShieldCheck,
    Lightbulb,
    ShieldHalf,
    RefreshCw,
    ChevronRight,
  } from 'lucide-svelte';
  import { book, bookRef, message, open, stamp, columns } from '$lib/channels/operations/domain';
  import {
    approve,
    changePhase,
    edit,
    nextEffect,
    issuePassport,
    revoke,
    startStep,
    finishStep,
    reviewGate,
    recurrence,
    reviseBook,
    advance,
  } from '$lib/channels/operations/actions';
  import {
    nextPhase,
    evaluateRecoveryAuthorization,
    validateRecoveryPrerequisites,
  } from '$lib/channels/operations/safety';
  import type { Props } from '$lib/channels/operations/selectors';
  import Reconciliation from './Reconciliation.svelte';
  let props: Props = $props();
  let { q, s, x, a, small } = $derived(props);
  let pinned = $derived(book(q, x)),
    latest = $derived(s.books.findLast((b) => b.kind === pinned?.kind));
  let next = $derived(nextPhase[x.phase]);
  let effect = $derived(nextEffect(q, x));
  let auth = $derived(evaluateRecoveryAuthorization(q, x, 'probe'));
  let ready = $derived(validateRecoveryPrerequisites(q, x, effect));
  let closed = $derived(x.phase === 'Closed');
  let steps = $derived([
    [
      'Contain affected work',
      closed || ['Contained', 'Remediating', 'Restored', 'Verifying'].includes(x.phase),
    ],
    ['Authorize pinned scope', closed || auth.ok],
    ['Check route and permission', closed || !!x.probe],
    [x.op ? 'Reconcile and restore' : 'Restore service', closed || !!x.completed],
    ['Verify and close', closed],
  ] as const);
</script>

{#if s.mode === 'Reconciliation'}<Reconciliation {...props} />
{:else}
  <section class="op-card runbook half">
    <div class="op-row">
      <h2><BookOpenCheck />Recovery Runbook</h2>
      <span class="op-chip right">{x.book}</span>
    </div>
    <b>{x.id} · {x.phase}</b>
    {#each steps as row, i}
      <div class="op-pair">
        <span>{i + 1} · {row[0]}</span><b data-state={row[1] ? 'Pass' : 'Pending'}
          >{row[1] ? 'Done' : steps.findIndex((z) => !z[1]) === i ? 'In review' : 'Pending'}</b
        >
      </div>
    {/each}
    {#if small}<button class="primary" onclick={() => open(s, 'Recovery')}
        >Open recovery <ChevronRight /></button
      >
    {:else if x.mergedInto}<p>Recovery belongs to {x.mergedInto}.</p>
    {:else if closed}
      <p>Closed {stamp(x.closed)} · prior observations are retained on recurrence.</p>
      <div class="op-row">
        <button onclick={() => message(s, recurrence(q, x))}>Simulate recurrence</button><button
          class="primary"
          onclick={() => open(s, 'Postmortem')}>Draft postmortem</button
        >
      </div>
    {:else}
      <label
        >Containment proposal · {x.channel} / {columns[x.cap]}<textarea
          aria-label="Containment proposal"
          disabled={!!x.running}
          value={x.draft.plan}
          onchange={(e) => edit(q, x, { plan: e.currentTarget.value })}></textarea></label
      >
      <div class="op-row">
        <button disabled={!x.undo.length || !!x.running} onclick={() => edit(q, x, 'Undo')}
          >Undo</button
        ><button disabled={!x.redo.length || !!x.running} onclick={() => edit(q, x, 'Redo')}
          >Redo</button
        ><small>Changing scope resets authority.</small>
      </div>
      <p>
        {x.responsibleOwner} · {pinned?.kind} procedure · {pinned?.window} min observation. Hold affected
        work on failure. Escalate uncertain receipts to Publishing and denied scope to Connected Channels.
      </p>
      <div class="op-box">
        <b data-state={auth.ok ? 'Pass' : 'Pending'}>{auth.reason}</b>
        {#if x.grant}<p>
            {x.grant.id} · {x.grant.reviewer} · {stamp(x.grant.issued)} – {stamp(x.grant.expires)}
          </p>
          <small>{x.grant.effects.join(' · ')}</small>{/if}
        {#if x.phase === 'Remediating'}<p>
            Next step · {effect} · {x.running ? 'In progress' : ready.ok ? 'Eligible' : 'Blocked'}
          </p>
          <p>{ready.reason}</p>
          <small
            >Only simulated evidence will be recorded. A failed retry consumes one attempt.
            Reassessing retains receipts and budget usage.</small
          >{/if}
        {#if x.failure}<p class="warn">{x.failure} · Recheck the evidence or reassess.</p>{/if}
      </div>
      <div class="op-row">
        {#if ['Contained', 'Restored', 'Remediating', 'Verifying'].includes(x.phase) && !x.running}<button
            onclick={() => message(s, approve(q, x))}
            >{x.grant ? 'Renew approval' : 'Approve scoped plan'}</button
          >{/if}
        {#if x.phase === 'Remediating'}
          {#if x.running}<button class="primary" onclick={() => message(s, finishStep(q, x))}
              >Complete simulated step</button
            ><button onclick={() => message(s, finishStep(q, x, true))}
              >Simulate step failure</button
            >{#if x.running === 'retry'}<button
                onclick={() => message(s, finishStep(q, x, 'timeout'))}
                >Simulate lost response</button
              >{/if}
          {:else}<button class="primary" onclick={() => message(s, startStep(q, x, effect))}
              >Start {effect}</button
            >{/if}
          {#if x.op}<button onclick={() => open(s, 'Reconciliation')}>Open reconciliation</button
            >{/if}
          {#if x.gaps.length}<button onclick={() => open(s, 'Reliability')}>Review backfill</button
            >{/if}
        {:else if next && next !== 'Closed'}{@const target = next}<button
            class="primary"
            onclick={() => message(s, changePhase(q, x, target))}>Move to {target}</button
          >{/if}
        {#if ['Remediating', 'Verifying', 'Restored'].includes(x.phase)}<button
            onclick={() => message(s, changePhase(q, x, 'Investigating'))}
            >Return to investigation</button
          >{/if}
      </div>
      <details>
        <summary>Step permissions and evidence · {x.book}</summary>
        {#each pinned?.steps ?? [] as step}<div class="op-box">
            <b>{step.effect} · {step.condition}</b><span>{step.impact} · {step.receipt}</span><small
              >Stop on {step.stop.toLowerCase()}. Retain containment and request owner review.</small
            >
          </div>{/each}
      </details>
      <details>
        <summary>Procedure revisions · pinned {x.book}</summary>
        <p>
          Latest available · {latest ? bookRef(latest) : 'Unknown'} · {latest?.window} min. Adopting a
          revision requires new approval and fresh checks.
        </p>
        <div class="op-row">
          <button onclick={() => message(s, reviseBook(q, x))}>Simulate new revision</button>
          <button
            disabled={latest === pinned || !!x.running}
            onclick={() => message(s, reviseBook(q, x, true))}>Adopt latest revision</button
          >
        </div>
      </details>
    {/if}
  </section>
  <section class="op-card gate half">
    <h2><ShieldCheck />Recovery Verification Gate</h2>
    {#each a.checks as c}
      {#if small}<div class="op-pair">
          <span>{c.name}</span><b data-state={c.result}>{c.result}</b>
        </div>
      {:else}<details>
          <summary
            ><span data-state={c.result}>{c.result}</span> · {c.name} · {c.mandatory
              ? 'Required'
              : 'Excluded'}</summary
          >
          <p>{c.code} · {c.method}. {c.reason}</p>
          <small>{stamp(c.time)} · {c.proof.join(' · ') || 'No receipt'}</small>
        </details>{/if}
    {:else}<p>Historical review · PROOF-4525. Individual samples unavailable.</p>{/each}
    <p data-state={closed ? 'Pass' : 'Pending'}>
      {closed
        ? 'Verified closure'
        : a.issues.length
          ? a.issues.length + ' mandatory checks open'
          : a.closure.reason}
    </p>
    {#if !small && !closed}<p>
        Restoration · {stamp(x.restored)}. Wait {pinned?.window} minutes before final review. Fresh observations
        last 60 minutes and the closure review lasts 30 minutes.
      </p>
      <div class="op-row">
        <button onclick={() => message(s, advance(q, 15))}>Advance 15 minutes</button>
        <button onclick={() => message(s, reviewGate(q, x))}>Record verification</button>
        <button class="primary" onclick={() => message(s, changePhase(q, x, 'Closed'))}
          >Close incident</button
        >
      </div>
      {#if x.review}<p>{x.review.id} · {stamp(x.review.at)} · {x.review.reviewer}</p>{/if}{/if}
    {#if !small}<button onclick={() => open(s, 'Incident Focus')}>Review evidence history</button
      >{/if}
  </section>
  <section class="op-card advisor half">
    <h2><Lightbulb />Reliability Advisor</h2>
    {#each a.advice.slice(0, small ? 3 : undefined) as item}
      <button class="op-action" onclick={() => open(s, item.mode)}
        ><b>{item.label}</b><small>{item.why}</small>{#if !small}<small
            >{x.id} r{x.revision} · {item.owner} review required · {item.limit} · {item.refs.join(
              ', ',
            )}</small
          >{/if}</button
      >
    {/each}<small>Local rules · Human review required</small>
    {#if !small}<details>
        <summary>Capability gaps</summary>
        <p>
          No qualified incident recovery skill or provider execution contract is linked. Local
          runbooks simulate checks only. Refer missing adapter tests to Evolution Lab and permission
          changes to Governance.
        </p>
      </details>{/if}
  </section>
  <section class="op-card passport half">
    <h2><ShieldHalf />Partial Recovery Passport</h2>
    <b data-state={a.passport.ok ? 'Pass' : 'Pending'}
      >{a.passport.ok ? 'Limited access' : a.passport.code}</b
    >
    <p>{a.passport.reason}</p>
    <div class="op-pair">Scope <b>Audience reads</b></div>
    <div class="op-pair">Expires <b>{stamp(x.passport?.expires ?? null)}</b></div>
    {#if !small}<p>
        {x.channel} · No releases eligible. No write or scheduling permission. A failed check, expiry
        or scope change ends limited access. Full restoration needs separate verification.
      </p>
      {#if x.passport}<p>
          {x.passport.id} · r{x.passport.incidentRevision} · {x.passport.proof} · {x.passport.grant}
        </p>{/if}
      {#if !closed}<div class="op-row">
          <button onclick={() => message(s, issuePassport(q, x))}>Issue limited read permit</button
          ><button
            disabled={!x.passport || x.passport.revoked}
            onclick={() => message(s, revoke(q, x))}>Revoke permit</button
          >
        </div>{/if}{/if}
  </section>
{/if}
<section class="op-card retry half">
  <h2><RefreshCw />Retry Safety Passport</h2>
  <b data-state={a.retry.ok ? 'Pass' : 'Pending'}
    >{a.retry.ok ? 'Eligible · limited' : a.retry.code}</b
  >
  <p>{a.retry.reason}</p>
  {#if x.op}<div class="op-pair">Retries used <b>{x.attempts.length} / {x.op.budget}</b></div>
    <div class="op-pair">Cooldown <b>{x.cooldown > s.now ? stamp(x.cooldown) : 'Clear'}</b></div>
    {#if !small}<p>
        Deduplication · {x.op.contract ?? 'No guaranteed contract'} · {x.channel} · {x.op
          .releasePackageRevisionRef}
      </p>
      <p>
        Duplicate risk · {a.outcome.unknown
          ? 'High'
          : a.retry.ok
            ? 'Limited to isolated preview'
            : 'Do not resubmit'}. Automatic retries off. Stop on mismatch or loss of authority.
      </p>
      <small>{a.retry.refs.join(' · ')}</small>{/if}
    {#if s.mode !== 'Reconciliation'}<button onclick={() => open(s, 'Reconciliation')}
        >Inspect outcome</button
      >{/if}
  {/if}
</section>
