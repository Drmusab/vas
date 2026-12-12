<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import {
    copy,
    review,
    reassess,
    recordIntent,
    defer,
    reviewCause,
    editRepair,
    approveRepair,
    rejectRepair,
    handoff,
    refreshRepair,
    applyOperation,
    event,
    finding,
    stamp,
  } from '$lib/story-diagnostics/domain';
  import {
    adapters,
    councils,
    mockReport,
    parseCandidates,
    importCandidates,
    exportQA,
  } from '$lib/story-diagnostics/adapters';
  import { ruleDefinitions, proposalIssues } from '$lib/story-diagnostics/rules';
  import {
    causeStates,
    debtStates,
    destinations,
    display,
    span,
    type CandidateReport,
    type Disposition,
    type Repair,
  } from '$lib/story-diagnostics/models';
  import type { DiagnosticsWorkspace } from '$lib/story-diagnostics/workspace.svelte';
  let { w }: { w: DiagnosticsWorkspace } = $props();
  let dialog: HTMLDialogElement;
  const initial = untrack(() => ({
    owner: w.f.ownerModule,
    proposal: w.p ? copy(w.p) : undefined,
    report: mockReport(w.data, w.modal === 'council' ? Number(w.modalId) : 0, w.f.id),
    compare: w.repairs.slice(0, 3).map((p) => p.id),
  }));
  let note = $state(''),
    intention = $state(''),
    condition = $state(''),
    owner = $state(initial.owner),
    causeState = $state<(typeof causeStates)[number]>('accepted-for-planning'),
    debtState = $state<(typeof debtStates)[number]>('deferred');
  let p = $state<Repair | undefined>(initial.proposal);
  let reportText = $state(initial.report),
    report = $state<CandidateReport | null>(null);
  let compareIds = $state(initial.compare);
  let receipt = $derived(w.data.receipts.find((r) => r.id === w.modalId));
  let existingDebt = $derived(w.data.debt.find((d) => d.id === w.modalId));
  let titles: Record<string, string> = {
    confirmed: 'Confirm diagnosis',
    dismissed: 'Dismiss finding',
    reopened: 'Reopen finding',
    'repair-proposed': 'Send finding to Repair Lab',
    intent: 'Preserve an intentional choice',
    defer: 'Add diagnostic debt',
    owner: 'Assign review owner',
    reassess: 'Reassess source references',
    cause: 'Review root-cause hypothesis',
    causes: 'Compare root-cause hypotheses',
    repair: 'Edit repair proposal',
    diff: 'Repair preview — source remains unchanged',
    compare: 'Compare repair alternatives',
    approve: 'Approve a local repair draft',
    reject: 'Reject repair draft',
    handoff: 'Handoff Preview — Not Sent',
    'handoff-record': 'Handoff Preview — Not Sent',
    receipt: 'Sandbox verification receipt',
    history: 'Review and decision history',
    anchors: 'Source anchors',
    anchor: 'Inspect source anchor',
    dependency: 'Inspect dependency',
    skill: 'Skill descriptor',
    rules: 'Local rule catalog',
    run: 'Local diagnostic review',
    import: 'Import diagnostic candidates',
    council: 'Simulated council candidate',
    export: 'Export local QA report',
    regression: 'Review a sandbox regression',
    debt: 'Diagnostic debt record',
    policy: 'Queue ranking policy',
  };
  onMount(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => previous?.focus();
  });
  function close() {
    dialog.close();
    w.modal = '';
    w.error = '';
  }
  function perform(
    fn: Parameters<typeof w.act>[0],
    message = 'Local review recorded.',
    history = true,
  ) {
    if (w.act(fn, message, history)) close();
  }
  function saveReview() {
    perform((d) => review(d, w.f.id, w.modal as Disposition, note));
  }
  function preview(r: Repair) {
    const draft = copy(w.r);
    try {
      applyOperation(draft, r.operation);
      return draft.units;
    } catch {
      return [];
    }
  }
  function parse() {
    try {
      report = parseCandidates(w.data, reportText);
      w.error = '';
    } catch (e) {
      report = null;
      w.error = e instanceof Error ? e.message : String(e);
    }
  }
  function download() {
    const blob = new Blob([JSON.stringify(exportQA(w.data), null, 2)], {
        type: 'application/json',
      }),
      url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = 'vas-story-diagnostics-' + w.data.id + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    w.message = 'Exported the local QA report.';
  }
  async function file(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    if (!f) return;
    if (f.size > 250000) {
      w.error = 'Report exceeds 250 KB.';
      return;
    }
    reportText = await f.text();
    report = null;
  }
</script>

<dialog
  bind:this={dialog}
  class="sd-dialog"
  aria-labelledby="sd-dialog-title"
  onkeydown={(e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  }}
  oncancel={(e) => {
    e.preventDefault();
    close();
  }}
>
  <header>
    <div>
      <small>{w.f.id} · {w.r.id}</small>
      <h2 id="sd-dialog-title">{titles[w.modal] ?? w.modal}</h2>
    </div>
    <button aria-label="Close Story Diagnostics dialog" onclick={close}>✕</button>
  </header>
  <div class="sd-dialog-content">
    {#if ['confirmed', 'dismissed', 'reopened', 'repair-proposed'].includes(w.modal)}
      <p><strong>{w.f.title}</strong><br />{display(w.f.status)} → {display(w.modal)}</p>
      <label
        >Review rationale<textarea
          aria-label="Review rationale"
          bind:value={note}
          placeholder="Describe the evidence and reason for this decision."></textarea></label
      ><button class="sd-primary" onclick={saveReview}>Record decision</button>
    {:else if w.modal === 'owner'}
      <label>Review owner<input aria-label="Review owner" bind:value={owner} /></label><label
        >Assignment rationale<textarea aria-label="Review rationale" bind:value={note}
        ></textarea></label
      ><button
        class="sd-primary"
        onclick={() =>
          perform((d) => {
            if (!owner.trim()) throw Error('Review owner is required.');
            const f = finding(d, w.f.id),
              before = f.ownerModule;
            f.ownerModule = owner;
            f.reviewRevision++;
            event(d, f, 'finding', f.id, before, owner, note);
          })}>Assign owner</button
      >
    {:else if w.modal === 'reassess'}
      <p>
        Compare the captured revision <b>{w.f.targetRevisionId}</b> with <b>{w.r.id}</b>.
        Reassessment captures the current anchor versions and reopens the finding for review.
      </p>
      {#each w.f.sourceAnchorIds as id}<article class="sd-note">
          <strong
            >{id} · captured v{w.f.sourceVersions[id]} / current v{w.r.catalog[id]?.revision ??
              'unavailable'}</strong
          >
          <p dir="auto">{w.r.catalog[id]?.summary ?? 'Source unavailable'}</p>
        </article>{/each}<label
        >Reassessment rationale<textarea aria-label="Review rationale" bind:value={note}
        ></textarea></label
      ><button
        class="sd-primary"
        onclick={() =>
          perform(
            (d) => reassess(d, w.f.id, note),
            'Reassessed source anchors. Existing proposals still require an explicit refresh.',
          )}>Capture current references</button
      >
    {:else if w.modal === 'intent'}
      <p>
        This exception applies only to <b>{w.f.title}</b> in {w.f.targetEntityId}. It does not
        dismiss related factual or source-support findings.
      </p>
      <label
        >Creative intention<input aria-label="Creative intention" bind:value={intention} /></label
      ><label>Rationale<textarea aria-label="Review rationale" bind:value={note}></textarea></label
      ><label
        >Reconsider when<input aria-label="Reconsider condition" bind:value={condition} /></label
      ><button
        class="sd-primary"
        onclick={() => perform((d) => recordIntent(d, w.f.id, intention, note, condition))}
        >Record intentional exception</button
      >
    {:else if w.modal === 'defer'}
      <label
        >Debt status<select aria-label="Debt status" bind:value={debtState}
          >{#each debtStates.filter((s) => s !== 'closed' && s !== 'intentional') as status}<option
              value={status}>{display(status)}</option
            >{/each}</select
        ></label
      ><label>Reason<textarea aria-label="Review rationale" bind:value={note}></textarea></label
      ><label
        >Revisit condition<input aria-label="Reconsider condition" bind:value={condition} /></label
      >
      <p>No arbitrary due date is assigned. A source revision change triggers reconsideration.</p>
      <button
        class="sd-primary"
        onclick={() => perform((d) => defer(d, w.f.id, debtState, note, condition))}
        >Record debt</button
      >
    {:else if w.modal === 'debt' && existingDebt}
      <dl class="sd-properties">
        {#each Object.entries(existingDebt) as [key, value]}<div>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>{/each}
      </dl>
      <label
        >Review rationale<textarea aria-label="Review rationale" bind:value={note}
        ></textarea></label
      ><button
        onclick={() =>
          perform(
            (d) =>
              defer(d, existingDebt!.findingId, 'closed', note, existingDebt!.revisitCondition),
            'Closed the debt record; the canonical finding retains its disposition.',
          )}>Close debt record</button
      ><button onclick={() => (w.modal = 'defer')}>Revise debt</button>
    {:else if w.modal === 'cause'}
      {@const h = w.causes.find((h) => h.id === w.modalId)}{#if h}<h3>{h.title}</h3>
        <p>{h.rationale}</p>
        <p>
          Supporting anchors: {h.supportingAnchorIds.join(', ')}<br />Contradicting anchors: {h.contradictingAnchorIds.join(
            ', ',
          ) || 'None supplied'}
        </p>
        <label
          >Hypothesis status<select aria-label="Hypothesis status" bind:value={causeState}
            >{#each causeStates as s}<option value={s}>{display(s)}</option>{/each}</select
          ></label
        ><label
          >Review rationale<textarea aria-label="Review rationale" bind:value={note}
          ></textarea></label
        ><button
          class="sd-primary"
          onclick={() => perform((d) => reviewCause(d, h.id, causeState, note))}
          >Record hypothesis review</button
        >{/if}
    {:else if w.modal === 'causes'}
      <div class="sd-compare">
        {#each w.causes as h}<article>
            <h3>{h.title}</h3>
            <span class="sd-badge">{display(h.status)}</span>
            <p>{h.rationale}</p>
            <p>
              Support: {h.supportingAnchorIds.join(', ') || 'None'}<br />Counterevidence: {h.contradictingAnchorIds.join(
                ', ',
              ) || 'None'}
            </p>
            <p>{h.reviewNote || 'Awaiting human review.'}</p>
            <button
              onclick={() => {
                w.cause = h.id;
                w.open('cause', h.id);
              }}>Review this cause</button
            >
          </article>{/each}
      </div>
    {:else if w.modal === 'repair' && p}
      <label>Proposal title<input aria-label="Proposal title" bind:value={p.title} /></label><label
        >Requested change<textarea aria-label="Requested change" bind:value={p.summary}
        ></textarea></label
      ><label
        >Rationale<textarea aria-label="Proposal rationale" bind:value={p.rationale}
        ></textarea></label
      >
      <div class="sd-form-grid">
        <label
          >Destination<select aria-label="Handoff destination" bind:value={p.targetModule}
            >{#each destinations as s}<option>{s}</option>{/each}</select
          ></label
        ><label
          >Operation<select aria-label="Repair operation" bind:value={p.operation.kind}
            >{#each ['append', 'replace', 'setup', 'payoff', 'context', 'attribute', 'reorder', 'evidence', 'intent'] as s}<option
                >{s}</option
              >{/each}</select
          ></label
        ><label
          >Target unit<select aria-label="Repair target unit" bind:value={p.operation.unitId}
            >{#each w.r.units as u}<option value={u.id}>{u.title}</option>{/each}</select
          ></label
        ><label
          >Planning hypothesis<select aria-label="Planning hypothesis" bind:value={p.causeId}
            ><option value={null}>Unassigned</option>{#each w.causes as h}<option value={h.id}
                >{h.title}</option
              >{/each}</select
          ></label
        >
      </div>
      <label
        >Proposed wording<textarea
          aria-label="Proposed wording"
          dir="auto"
          bind:value={p.operation.text}></textarea></label
      ><label
        >Reference ID<input
          aria-label="Repair reference ID"
          bind:value={p.operation.referenceId}
          placeholder="Required for context, evidence or payoff operations"
        /></label
      ><label
        >Proposed position (zero based)<input
          aria-label="Repair position"
          type="number"
          min="0"
          max={w.r.units.length - 1}
          bind:value={p.operation.position}
        /></label
      ><small
        >Editing invalidates previous approval. A stale proposal requires a separate refresh after
        finding reassessment.</small
      ><button
        class="sd-primary"
        onclick={() =>
          perform(
            (d) =>
              editRepair(d, p!.id, {
                title: p!.title,
                summary: p!.summary,
                rationale: p!.rationale,
                operation: $state.snapshot(p!.operation),
                targetModule: p!.targetModule,
                causeId: p!.causeId,
              }),
            'Saved a local draft; source wording unchanged.',
          )}>Save proposal</button
      >
    {:else if w.modal === 'diff' && p}
      <h3>{p.title} · v{p.version}</h3>
      <p>{p.summary}</p>
      <div class="sd-compare">
        <article>
          <h4>Source snapshot · read only</h4>
          {#each w.r.units.filter((u) => u.id === p?.operation.unitId || (p?.operation.kind === 'setup' && u.id === w.r.units[0].id)) as u}<strong
              >{u.title}</strong
            >
            <p dir="auto">{u.text}</p>
            <small>Anchors: {u.anchorIds.join(', ')}</small>{/each}
        </article>
        <article class="sd-proposed">
          <h4>Hypothetical proposal · {p.operation.kind}</h4>
          {#each preview(p).filter((u) => u.id === p?.operation.unitId || (p?.operation.kind === 'setup' && u.id === w.r.units[0].id)) as u}<strong
              >{u.title}</strong
            >
            <p dir="auto">{u.text}</p>
            <small
              >Context: {u.requiredContextIds.join(', ') || 'None required'} · Payoff: {u.payoffId ||
                'Unassigned'} · Anchors: {u.anchorIds.join(', ')}</small
            >{/each}
        </article>
      </div>
      <p><b>Rationale:</b> {p.rationale}</p>
      <p><b>Does not solve:</b> {p.doesNotSolve}</p>
      <p>
        <b>Risks:</b>
        {p.risks.join(' ')}<br /><b>Uncertainty:</b>
        {p.uncertainties.join(' ')}<br /><b>Evidence required:</b>
        {p.evidenceRequired.join(', ')}
      </p>
      <button onclick={() => w.open('repair')}>Edit this proposal</button>
    {:else if w.modal === 'compare'}
      <p>
        Select two or three alternatives to compare. Costs and risks are editorial estimates, not
        model confidence scores.
      </p>
      <div class="sd-tags">
        {#each w.repairs as r}<label
            ><input
              type="checkbox"
              checked={compareIds.includes(r.id)}
              disabled={!compareIds.includes(r.id) && compareIds.length >= 3}
              onchange={(e) =>
                (compareIds = e.currentTarget.checked
                  ? [...compareIds, r.id]
                  : compareIds.filter((id) => id !== r.id))}
            />{r.title}</label
          >{/each}
      </div>
      <div class="sd-compare">
        {#each w.repairs.filter((r) => compareIds.includes(r.id)) as r}<article>
            <h3>{r.title}</h3>
            <p>{r.summary}</p>
            <dl class="sd-properties">
              <div>
                <dt>Scope / destination</dt>
                <dd>{r.scope} · {r.targetModule}</dd>
              </div>
              <div>
                <dt>Hypothesis</dt>
                <dd>{w.causes.find((h) => h.id === r.causeId)?.title ?? 'Unassigned'}</dd>
              </div>
              <div>
                <dt>Risks</dt>
                <dd>{r.risks.join(' ')}</dd>
              </div>
              <div>
                <dt>Uncertainty</dt>
                <dd>{r.uncertainties.join(' ')}</dd>
              </div>
              <div>
                <dt>Cannot solve</dt>
                <dd>{r.doesNotSolve}</dd>
              </div>
              <div>
                <dt>Evidence needed</dt>
                <dd>{r.evidenceRequired.join(' ')}</dd>
              </div>
            </dl>
            <button
              onclick={() => {
                w.proposal = r.id;
                w.open('diff');
              }}>Inspect alternative</button
            >
          </article>{/each}
      </div>
    {:else if (w.modal === 'approve' || w.modal === 'reject') && p}
      <h3>{p.title} · v{p.version}</h3>
      <p>{p.summary}</p>
      <p>
        Human approval applies to this proposal version. It authorizes a local handoff preview; it
        does not apply or verify a production change.
      </p>
      {#if proposalIssues(w.data, p).length}<p class="sd-error">
          {proposalIssues(w.data, p).join(' ')}
        </p>
        <label
          >Refresh rationale<textarea aria-label="Refresh rationale" bind:value={condition}
          ></textarea></label
        ><button
          onclick={() => {
            if (
              w.act(
                (d) => refreshRepair(d, p!.id, condition),
                'Refreshed the draft source capture.',
              )
            )
              p = copy(w.p!);
          }}>Refresh proposal references</button
        >{/if}<label
        >Decision rationale<textarea aria-label="Review rationale" bind:value={note}
        ></textarea></label
      ><button
        class="sd-primary"
        onclick={() =>
          perform((d) =>
            w.modal === 'approve' ? approveRepair(d, p!.id, note) : rejectRepair(d, p!.id, note),
          )}>{w.modal === 'approve' ? 'Approve proposal' : 'Reject proposal'}</button
      >
    {:else if w.modal === 'handoff' && p}
      <h3>{p.title} → {p.targetModule}</h3>
      <p>{p.summary}</p>
      <p>
        Capture finding {w.f.id}, proposal v{p.version}, source {p.targetRevisionId}, approval and
        matching sandbox receipts. No destination data will be modified.
      </p>
      <ul>
        {#each proposalIssues(w.data, p) as issue}<li>{issue}</li>{/each}
      </ul>
      <button
        class="sd-primary"
        onclick={() => {
          if (
            w.act((d) => handoff(d, p!.id), 'Handoff Preview — Not Sent. Awaiting a real revision.')
          )
            w.open('handoff-record', w.data.handoffs.at(-1)!.id);
        }}>Create handoff preview</button
      >
    {:else if w.modal === 'handoff-record'}
      <h3>Handoff Preview — Not Sent</h3>
      <pre>{JSON.stringify(
          w.data.handoffs.find((h) => h.id === w.modalId),
          null,
          2,
        )}</pre>
    {:else if w.modal === 'receipt' && receipt}
      <div class="sd-receipt-heading">
        <span
          class="sd-badge"
          data-tone={receipt.outcome === 'passed-local-checks' ? 'good' : 'medium'}
          >{display(receipt.outcome)}</span
        ><strong>Sandbox only · awaiting actual revision</strong>
      </div>
      <p>
        {receipt.baselineRevisionId} → {receipt.evaluatedRevisionId} · {receipt.repairProposalId} v{receipt.proposalVersion}
      </p>
      <p>
        Original condition: <b>{display(receipt.originalResult)}</b>. New regressions:
        <b>{receipt.newRegressionFindingIds.length}</b>. Other unresolved findings: {receipt
          .unresolvedFindingIds.length}.
      </p>
      <table>
        <thead
          ><tr><th>Rule / target</th><th>Before</th><th>After</th><th>Explanation</th></tr></thead
        ><tbody
          >{#each [...new Set([...receipt.before, ...receipt.after].map((r) => r.key))] as key}{@const before =
              receipt.before.find((r) => r.key === key)}{@const after = receipt.after.find(
              (r) => r.key === key,
            )}<tr
              ><td>{key}</td><td>{before?.result ?? 'not triggered'}</td><td
                >{after?.result ?? 'not triggered'}</td
              ><td>{after?.explanation ?? before?.explanation}</td></tr
            >{/each}</tbody
        >
      </table>
      <ul>
        {#each receipt.limitations as text}<li>{text}</li>{/each}
      </ul>
      <p>Reviewer: {receipt.reviewerDecision}</p>
      <label
        >Receipt review note<textarea aria-label="Review rationale" bind:value={note}
        ></textarea></label
      ><button
        onclick={() =>
          perform(
            (d) => {
              if (!note.trim()) throw Error('Review rationale is required.');
              const r = d.receipts.find((r) => r.id === receipt!.id)!;
              r.reviewerDecision = note;
              event(
                d,
                finding(d, r.findingId),
                'verification',
                r.id,
                'not reviewed',
                'reviewed',
                note,
              );
            },
            'Recorded receipt review without resolving the production finding.',
            false,
          )}>Record receipt review</button
      ><button
        onclick={() => {
          w.choose(receipt!.findingId);
          w.open('reopened');
        }}>Request renewed finding review</button
      >
    {:else if w.modal === 'history'}
      {#each w.data.events.filter((e) => e.findingId === w.f.id).toReversed() as e}<article
          class="sd-note"
        >
          <strong>{e.kind} · {e.previousStatus} → {e.nextStatus}</strong>
          <p>{e.rationale}</p>
          <small
            >{e.id} · {e.reviewerId} · {e.recordedAt} · {e.targetRevisionId} · entity v{e.entityVersion}</small
          >
        </article>{/each}{#if !w.data.events.some((e) => e.findingId === w.f.id)}<p>
          No review decisions recorded for this finding.
        </p>{/if}
    {:else if w.modal === 'anchors' || w.modal === 'anchor'}
      {#each w.modal === 'anchor' ? [w.modalId] : w.f.sourceAnchorIds as id}{@const s =
          w.r.catalog[id]}
        <article class="sd-note">
          <h3>{id}</h3>
          <span class="sd-badge">{s?.available ? s.classification : 'Source unavailable'}</span
          >{#if s}<p dir="auto">{s.summary}</p>
            <p>{s.owner} · v{s.revision} · {s.range ? span(s.range) : 'No source interval'}</p>
            <small
              >{s.snapshotOnly
                ? 'Illustrative snapshot; no live production record.'
                : 'Reference to an existing workspace fixture.'}</small
            >{#if s.href && !s.snapshotOnly}<a href={s.href}>Open owning workspace ↗</a>{/if}{/if}
        </article>{/each}
    {:else if w.modal === 'dependency'}
      {@const dep = w.deps.find((d) => d.id === w.modalId)}{#if dep}<h3>{dep.targetLabel}</h3>
        <p>{dep.explanation}</p>
        <p>{dep.sourceEntityId} → {dep.targetEntityId}</p>
        <span class="sd-badge">{dep.basis}</span>
        <p>
          {dep.relation === 'hypothesized'
            ? 'Potential impact only. Production feasibility and affected assets require owner review.'
            : 'Explicitly linked within this fixture. A live production record is not available.'}
        </p>{/if}
    {:else if w.modal === 'skill'}
      {@const a = adapters.find((a) => a.id === w.modalId)}{#if a}<h3>{a.name}</h3>
        <p>{a.description}</p>
        <p><strong>{a.diagnosticRole}</strong> · {a.category}</p>
        <p>Sample recommendation: {a.example}</p>
        <dl class="sd-properties">
          <div>
            <dt>Registry</dt>
            <dd>{a.registryStatus}</dd>
          </div>
          <div>
            <dt>Lifecycle</dt>
            <dd>{a.stage}</dd>
          </div>
          <div>
            <dt>Runtime</dt>
            <dd>{a.runtime}</dd>
          </div>
          <div>
            <dt>Inputs / outputs</dt>
            <dd>{a.inputTypes.join(', ')} → {a.output}</dd>
          </div>
        </dl>
        <p>{a.limitations}</p>
        <details>
          <summary>Referenced scripts ({a.scripts.length}) — not executed</summary>
          <ul>
            {#each a.scripts as script}<li>{script}</li>{/each}
          </ul>
        </details>{/if}
    {:else if w.modal === 'rules'}
      <table>
        <thead><tr><th>Rule</th><th>Check</th><th>Scope and limitation</th></tr></thead><tbody
          >{#each ruleDefinitions as [id, title, description]}<tr
              ><td>{id}</td><td>{title}</td><td>{description}</td></tr
            >{/each}</tbody
        >
      </table>
      <p>
        QA11 is enforced at decision time. Artistic coherence, factual support, audiovisual
        continuity and audience comprehension are not automatically verified.
      </p>
    {:else if w.modal === 'run'}
      {@const run = w.data.runs.at(-1)}{#if run}<p>
          {run.id} · {run.revisionId} · {run.results.filter((r) => r.result === 'triggered').length} triggered
          rules · {run.results.filter((r) => r.result === 'not-testable').length} not testable
        </p>
        <table>
          <thead><tr><th>Rule</th><th>Outcome</th><th>Explanation</th></tr></thead><tbody
            >{#each run.results as r}<tr
                ><td>{r.key}</td><td>{r.result}</td><td>{r.explanation}</td></tr
              >{/each}</tbody
          >
        </table>
        <p>
          Rule outputs are review observations. They do not overwrite canonical findings or create
          duplicate decisions.
        </p>{/if}
    {:else if w.modal === 'import' || w.modal === 'council'}
      {#if w.modal === 'council'}<p>
          <b>{councils[Number(w.modalId)][0]}</b> · Authored mock response, no AI runtime. Equivalent
          suggestions are deduplicated; conflicting interpretations are retained for review.
        </p>{/if}
      <p>
        Version 1 report, matching workspace / project / source revision. Imported statuses and
        approvals are ignored; all candidates begin suspected with unknown evidence strength.
      </p>
      <label
        >Import JSON file<input
          type="file"
          accept=".json,application/json"
          aria-label="Import diagnostic JSON file"
          onchange={file}
        /></label
      ><label
        >Candidate report<textarea
          class="sd-code-input"
          aria-label="Diagnostic report JSON"
          bind:value={reportText}
          oninput={() => (report = null)}></textarea></label
      ><button onclick={parse}>Validate report</button>
      {#if report}<div class="sd-note">
          <strong
            >{report.candidates.length} accepted · {report.duplicates.length} duplicates · {report
              .conflicts.length} alternatives · {report.rejected.length} rejected</strong
          >{#each report.rejected as s}<p>{s}</p>{/each}{#each report.duplicates as s}<p>
              Duplicate: {s.candidate} → {s.canonicalId}; no evidence-strength increase.
            </p>{/each}{#each report.conflicts as s}<p>
              Alternative to {s.canonicalId}: {s.reason}
            </p>{/each}{#each report.candidates as c}<p>
              {c.title} · {c.category} · {c.severity}
            </p>{/each}
        </div>
        <button
          disabled={!report.candidates.length}
          class="sd-primary"
          onclick={() =>
            perform(
              (d) => importCandidates(d, parseCandidates(d, reportText)),
              'Imported unapproved candidates into the diagnosis queue.',
            )}>Import validated candidates</button
        >{/if}
    {:else if w.modal === 'export'}
      <p>
        Download the findings, source snapshots, hypotheses, proposals, decisions, debt, sandbox
        receipts and handoff previews as JSON. This file contains local fixture content and your
        review notes.
      </p>
      <p>
        {w.data.findings.length} findings · {w.data.events.length} review events · {w.data.receipts
          .length} receipts · {w.data.handoffs.length} unsent previews
      </p>
      <button class="sd-primary" onclick={download}>Download QA JSON</button>
      <details>
        <summary>Export preview</summary>
        <pre>{JSON.stringify(exportQA(w.data), null, 2)}</pre>
      </details>
    {:else if w.modal === 'regression'}
      {@const reg = w.data.regressions.find((r) => r.id === w.modalId)}{#if reg}<h3>
          {reg.rule.ruleId} · {reg.status}
        </h3>
        <p>{reg.rule.explanation}</p>
        <p>This belongs to a hypothetical draft. It is not a production finding.</p>
        <label
          >Regression review<textarea aria-label="Review rationale" bind:value={note}
          ></textarea></label
        ><button
          onclick={() =>
            perform(
              (d) => {
                if (!note.trim()) throw Error('Review rationale is required.');
                const r = d.regressions.find((r) => r.id === reg.id)!;
                r.status = 'reviewed';
                r.rationale = note;
                const receipt = d.receipts.find((c) => c.id === r.receiptId)!;
                event(
                  d,
                  finding(d, receipt.findingId),
                  'verification',
                  r.id,
                  'open',
                  'reviewed',
                  note,
                );
              },
              'Reviewed the sandbox regression; underlying check result retained.',
              false,
            )}>Record regression review</button
        >{/if}
    {:else if w.modal === 'policy'}
      <p>
        Default priority sorts critical, high, medium, then low severity. Within a severity it sorts
        by diagnostic evidence strength, then stable finding ID. Alternative sorts explicitly use
        evidence strength, confirmed dependency count, or last review time.
      </p>
      <p>
        Potential effects do not count as confirmed dependencies. Correlated skill output never
        increases evidence strength. Creative importance is not reduced to a single score.
      </p>
    {/if}
    {#if w.error}<p class="sd-error" role="alert">{w.error}</p>{/if}
  </div>
  <footer>
    <small>Local review · {stamp().slice(0, 10)}</small><button onclick={close}>Close</button>
  </footer>
</dialog>
