<script lang="ts">
  import { onMount } from 'svelte';
  import { X, ShieldCheck, Download, Undo2, Redo2 } from 'lucide-svelte';
  import { examples, type Example } from '$lib/readiness/repository';
  import { templates, people, type Template } from '$lib/readiness/models';
  import { advisors, registrySnapshot } from '$lib/readiness/advisors';
  import { importPackage } from '$lib/readiness/intake';
  import { policyDiff } from '$lib/readiness/engine';
  import { download, time, type Workspace } from '$lib/readiness/workspace.svelte';
  import { scopeSummary } from '$lib/readiness/repository';
  import Navigator from './Navigator.svelte';
  import Inspector from './Inspector.svelte';
  import Badge from './Badge.svelte';
  let { w }: { w: Workspace } = $props();
  let el: HTMLDialogElement;
  let confirmed = $state(false),
    user = $state(''),
    reason = $state(''),
    change = $state('Rename script description'),
    example = $state<Example>('Editorial review'),
    bp = $state(''),
    rw = $state(''),
    past = $state(''),
    skill = $state('');
  let v = $derived(w.snapshot),
    s = $derived(v.session),
    d = $derived(s.draft);
  let receipt = $derived(w.repo.inputs.receipts.find((r) => r.id === w.receipt)),
    row = $derived(w.row),
    isImport = $derived(v.t.id === 'PACKAGE');
  let proposed = $derived(
    w.dialog === 'Policy workshop' && !isImport ? w.repo.previewPolicy(v.t) : null,
  );
  let passport = $derived(
    w.dialog === 'Gate passport' ? w.repo.passport(v.t, w.passportId || undefined) : null,
  );
  let selectedPolicy = $derived(s.policies.find((p) => p.version === past) ?? s.policies.at(-2));
  let descriptorList = $derived(advisors(v.live.rows)),
    descriptor = $derived(descriptorList.find((a) => a.id === skill) ?? descriptorList[0]);
  let history = $derived(w.events);
  onMount(() => {
    const opener = document.activeElement;
    el.showModal();
    return () => {
      el?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  });
  function act(fn: () => void, msg: string) {
    if (w.run(fn, msg)) {
      confirmed = false;
      user = '';
      reason = '';
    }
  }
  function toggle(id: string, checked: boolean) {
    w.edit({ allowed: checked ? [...d.allowed, id] : d.allowed.filter((i) => i !== id) });
    confirmed = false;
  }
  async function file(which: string, f: File | undefined) {
    if (!f) return;
    try {
      if (f.size > 3000000) throw Error('Choose a manifest under 3 MB.');
      const text = await f.text();
      if (which === 'bp') bp = text;
      else rw = text;
    } catch (e) {
      w.error = e instanceof Error ? e.message : 'Unable to read file.';
    }
  }
</script>

<dialog
  bind:this={el}
  class="rd-dialog"
  class:drawer={w.dialog === 'Decision inspector' || w.dialog === 'Gate navigator'}
  oncancel={(e) => {
    e.preventDefault();
    w.close();
  }}
  aria-labelledby="rd-dialog-heading"
>
  <header>
    <div>
      <small>Production Plan / Readiness · {v.t.id}</small>
      <h2 id="rd-dialog-heading">{w.dialog}</h2>
    </div>
    <button aria-label="Close Readiness dialog" onclick={() => w.close()}><X /></button>
  </header>
  <div class="rd-dialog-body">
    {#if w.dialog === 'Decision inspector'}<Inspector {w} />
    {:else if w.dialog === 'Gate navigator'}<Navigator {w} />
    {:else if w.dialog === 'Requirement details' && row}<div class="rd-detail-title">
        <h3>{row.rule.title}</h3>
        <Badge value={row.status} />
      </div>
      <p>{row.reason}</p>
      <dl class="rd-dl">
        <dt>Policy rule</dt>
        <dd>{v.p.id} / {row.rule.id}</dd>
        <dt>Rationale</dt>
        <dd>{row.rule.purpose}</dd>
        <dt>Source</dt>
        <dd>{row.rule.module} · {row.rule.entity} @ {row.revision}</dd>
        <dt>Scope</dt>
        <dd>{row.rule.scope}</dd>
        <dt>Validation</dt>
        <dd>{row.rule.method}</dd>
        <dt>Criticality</dt>
        <dd>{row.rule.criticality} · {row.rule.waivable ? 'Waivable' : 'Non-waivable'}</dd>
        <dt>Freshness period</dt>
        <dd>{row.rule.maxAgeHours} h</dd>
        <dt>Verified</dt>
        <dd>{time(row.verified)} UTC</dd>
      </dl>
      {#each row.receiptIds as id}<button onclick={() => w.inspectReceipt(id)}>{id} ↗</button
        >{/each}
      {#if row.blocks}<button onclick={() => w.open('Blocker resolution')}>Inspect blocker</button
        >{/if}
      {#if row.rule.waivable && row.status !== 'Passed' && row.status !== 'Waived'}<button
          onclick={() => {
            w.edit({ waiverRule: row!.rule.id });
            w.open('Waiver review');
          }}>Review scoped waiver</button
        >{/if}
    {:else if w.dialog === 'Evidence receipt' && receipt}<h3>{receipt.id}</h3>
      <Badge value={receipt.result} />
      <p>{receipt.detail}</p>
      <dl class="rd-dl">
        <dt>Provenance</dt>
        <dd>{receipt.provenance}</dd>
        <dt>Source</dt>
        <dd>{receipt.module} · {receipt.entity}</dd>
        <dt>Source revision</dt>
        <dd>{receipt.revision}</dd>
        <dt>Project / scope</dt>
        <dd>{receipt.project} / {receipt.scope}</dd>
        <dt>Verified at</dt>
        <dd>{receipt.verified}</dd>
        <dt>Explicit expiry</dt>
        <dd>{receipt.expires ?? 'Policy freshness period'}</dd>
        <dt>Evidence type</dt>
        <dd>{receipt.type} · {receipt.category}</dd>
      </dl>
      <h3>Linked requirements</h3>
      {#each v.live.rows.filter((r) => r.receiptIds.includes(receipt!.id)) as r}<button
          onclick={() => w.inspect(r.rule.id)}>{r.rule.title} →</button
        >{/each}
      <details>
        <summary>Material fields at verification</summary>
        <pre>{receipt.fingerprint}</pre>
      </details>
    {:else if w.dialog === 'Authorization review'}<div class="rd-detail-title">
        <h3>{v.t.title}</h3>
        <Badge value={v.status} />
      </div>
      <p>{v.p.name} v{v.p.version} · {v.live.outcome}</p>
      {#if s.request}<h3>Requested scope</h3>
        <p>{scopeSummary(s.request.scope, v.t)}</p>
        <p><b>Prohibited</b> · {s.request.scope.prohibited.map((id) => w.label(id)).join(', ')}</p>
        <p>Valid until {time(s.request.expires)} UTC · {s.request.reason}</p>
        <h3>Local approval roles</h3>
        {#each v.p.roles as role}<div class="rd-listline">
            <span>{role}</span><strong
              >{s.request.approvals.some((a) => a.role === role)
                ? 'Signed'
                : 'Awaiting signature'}</strong
            >
          </div>{/each}
        <label
          >Simulated reviewer<select aria-label="Local reviewer" bind:value={user}
            ><option value="">Choose an identity</option>{#each people as u}<option value={u.id}
                >{u.name} · {u.role}</option
              >{/each}</select
          ></label
        >
        <label
          >Reason for rejection, if applicable<input
            aria-label="Rejection reason"
            bind:value={reason}
          /></label
        >
        <label class="rd-check"
          ><input type="checkbox" aria-label="Confirm local sign-off" bind:checked={confirmed} />I
          reviewed this target, policy, evidence and exact scope.</label
        >
        <button
          class="rd-primary"
          disabled={!confirmed || !user}
          onclick={() => act(() => w.repo.sign(v.t, user, confirmed), 'Local approval recorded.')}
          ><ShieldCheck />Record local approval</button
        >
        <button
          disabled={!confirmed || !user || !reason.trim()}
          onclick={() =>
            act(() => w.repo.sign(v.t, user, confirmed, true, reason), 'Authorization rejected.')}
          >Reject request</button
        >
      {:else}
        {#if v.current}<p class="rd-success">
            {v.a?.id} · {v.a?.approvals.map((a) => a.role).join(', ')} · signed {time(
              v.a?.at ?? '',
            )} UTC
          </p>
          <button onclick={() => w.passport()}>Inspect signed passport</button>{/if}
        <fieldset>
          <legend>Proposed operations</legend>{#each v.t.operations as o}<label class="rd-check"
              ><input
                aria-label={o.label}
                type="checkbox"
                checked={d.allowed.includes(o.id) && v.live.scope.allowed.includes(o.id)}
                disabled={!v.live.scope.allowed.includes(o.id)}
                onchange={(e) => toggle(o.id, e.currentTarget.checked)}
              />{o.label}<small>{o.scopes.join(', ')}</small></label
            >{/each}
        </fieldset>
        <p class="rd-alert">
          Prohibited · {v.live.scope.prohibited.map((id) => w.label(id)).join(', ')}
        </p>
        <label
          >Review note<textarea
            aria-label="Review rationale"
            value={d.note}
            oninput={(e) => w.edit({ note: e.currentTarget.value })}
            placeholder="Record why this scope is appropriate"></textarea></label
        >
        <label class="rd-check"
          ><input type="checkbox" aria-label="Confirm scope review" bind:checked={confirmed} />I
          reviewed the restrictions and the required roles.</label
        >
        <button
          class="rd-primary"
          disabled={!confirmed ||
            !d.note.trim() ||
            !v.live.outcome.startsWith('Eligible') ||
            v.changes.length > 0 ||
            v.status === 'Expired' ||
            v.status === 'STALE'}
          onclick={() =>
            act(() => w.repo.request(v.t, d.allowed, d.note, confirmed), 'Review request created.')}
          >Request authorization</button
        >
        {#if v.changes.length || v.status === 'Expired' || v.status === 'STALE'}<button
            onclick={() => w.rerun()}>Re-evaluate gate</button
          >{/if}
      {/if}
    {:else if w.dialog === 'Gate passport' && passport}<div class="rd-detail-title">
        <h3>{passport.id}</h3>
        <Badge value={passport.validity} />
      </div>
      <dl class="rd-dl">
        <dt>Project / target</dt>
        <dd>{passport.project} / {passport.target}</dd>
        <dt>Decision</dt>
        <dd>{passport.authorization}</dd>
        <dt>Policy / evaluation</dt>
        <dd>{passport.policy} v{passport.version} · {passport.evaluation}</dd>
        <dt>Eligibility</dt>
        <dd>{passport.outcome}</dd>
        <dt>Signatures</dt>
        <dd>
          {passport.approvers.map((a) => a.label + ' · ' + a.role).join(', ') ||
            'Awaiting local approval'}
        </dd>
        <dt>Restrictions</dt>
        <dd>
          {(passport.scope ?? passport.proposedScope).prohibited
            .map((id) => w.label(id))
            .join(', ')}
        </dd>
        <dt>Permitted</dt>
        <dd>{passport.scope ? scopeSummary(passport.scope, v.t) : 'Unsigned'}</dd>
        <dt>Expiry</dt>
        <dd>{passport.expires ?? '—'}</dd>
      </dl>
      <details>
        <summary>Evidence, revisions and original scope</summary>
        <pre>{JSON.stringify(passport, null, 2)}</pre>
      </details>
      <button onclick={() => download(passport!.id + '.json', JSON.stringify(passport, null, 2))}
        ><Download />Export passport JSON</button
      >
    {:else if w.dialog === 'Blocker resolution'}<p>Required unblock actions · dependency ordered</p>
      {#each w.actions as b}<article class:highlight={b.rules.includes(w.rule)}>
          <div class="rd-detail-title">
            <h3>{b.action}</h3>
            <Badge value={b.severity} />
          </div>
          <p>{b.owner} · {b.entities.join(', ')} · {b.status}</p>
          <p>{b.trigger}</p>
          {#if b.dependencies.length}<small>Prerequisites · {b.dependencies.join(', ')}</small
            >{/if}{#each b.rules as id}<button onclick={() => w.inspect(id)}
              >Inspect {id} rule</button
            >{/each}
        </article>{:else}<p>No open corrective actions.</p>{/each}
    {:else if w.dialog === 'Change monitor'}<h3>Material change review</h3>
      <p>
        {v.changes.length
          ? v.changes.map((c) => c.reason).join(' · ')
          : 'No new material change since the latest evaluation.'}
      </p>
      {#each v.changes as f}<article>
          <strong>{f.entities.join(', ')}</strong>
          <p>{f.action}</p>
          <small>{f.receipts.join(', ')}</small>
        </article>{/each}
      {#if !isImport}<label
          >Local fixture change<select aria-label="Fixture change" bind:value={change}
            >{#each ['Rename script description', 'Revise approved script', 'Revise Blueprint contract', 'Revise Runway schedule', 'Revoke archive clearance', 'Supply fixture clearance', 'Add conflicting rights receipt', 'Remove Studio capability snapshot'] as c}<option
                >{c}</option
              >{/each}</select
          ></label
        ><button
          onclick={() =>
            act(
              () => w.repo.simulate(change),
              'Fixture change observed. Historical receipts retained.',
            )}>Observe fixture change</button
        >{/if}
      <button
        onclick={() => act(() => w.repo.advance(49), 'Simulation clock advanced by 49 hours.')}
        >Advance clock 49 h</button
      ><button onclick={() => w.rerun()}>Re-evaluate gate</button>
      <h3>Contradictions</h3>
      {#if history.find((e) => e.event === 'Evidence changed')?.detail === 'Rename script description'}<p
        >
          Cosmetic change · the description changed. The script's material fields were preserved.
        </p>{/if}
      {#each v.live.contradictions as f}<article>
          <strong>{f.reason}</strong>
          <p>{f.action}</p>
          <small>{f.receipts.join(', ')}</small>
        </article>{:else}<p>No conflicting evidence detected.</p>{/each}
    {:else if w.dialog === 'Waiver review'}<h3>Scoped policy exception</h3>
      <label
        >Waivable rule<select
          aria-label="Waivable requirement"
          value={d.waiverRule}
          onchange={(e) => w.edit({ waiverRule: e.currentTarget.value })}
          >{#each v.live.rows.filter((r) => r.rule.waivable && r.rule.criticality !== 'Hard stop') as r}<option
              value={r.rule.id}>{r.rule.title} · {r.rule.scope}</option
            >{/each}</select
        ></label
      ><label
        >Local reviewer<select aria-label="Waiver reviewer" bind:value={user}
          ><option value="">Choose</option>{#each people as u}<option value={u.id}
              >{u.name} · {u.role}</option
            >{/each}</select
        ></label
      ><label
        >Exception rationale<textarea
          aria-label="Waiver rationale"
          value={d.waiverReason}
          oninput={(e) => w.edit({ waiverReason: e.currentTarget.value })}></textarea></label
      ><label
        >Validity in hours<input
          aria-label="Waiver validity"
          type="number"
          min="1"
          max={v.p.validityHours}
          value={d.waiverHours}
          oninput={(e) => w.edit({ waiverHours: e.currentTarget.valueAsNumber })}
        /></label
      ><label class="rd-check"
        ><input aria-label="Confirm waiver" type="checkbox" bind:checked={confirmed} />Record the
        exception for this scope and evidence revision.</label
      ><button
        disabled={!confirmed || !user}
        onclick={() =>
          act(
            () => w.repo.waive(v.t, user, confirmed),
            'Exception recorded. Re-evaluate before sign-off.',
          )}>Record scoped waiver</button
      >
    {:else if w.dialog === 'Policy workshop'}<h3>{v.p.name} v{v.p.version}</h3>
      {#if proposed}<label
          >Production template<select
            aria-label="Policy template"
            value={d.template}
            onchange={(e) => w.edit({ template: e.currentTarget.value as Template })}
            >{#each templates as x}<option>{x}</option>{/each}</select
          ></label
        >
        <label class="rd-check"
          ><input
            type="checkbox"
            checked={d.conditional}
            onchange={(e) => w.edit({ conditional: e.currentTarget.checked })}
          />Permit independently verified restricted scopes</label
        ><label class="rd-check"
          ><input
            type="checkbox"
            checked={d.extraReview}
            onchange={(e) => w.edit({ extraReview: e.currentTarget.checked })}
          />Require additional safety sign-off</label
        >
        <h3>Dry run · {proposed.evaluation.outcome}</h3>
        <p>
          {proposed.evaluation.rows.length} rules · {proposed.evaluation.scope.allowed.length} eligible
          operations · affects {v.t.title}
        </p>
        {#each proposed.diff as line}<p>{line}</p>{:else}<p>
            Draft matches the active policy.
          </p>{/each}
        <label class="rd-check"
          ><input
            type="checkbox"
            aria-label="Confirm policy revision"
            bind:checked={confirmed}
          />Apply this revision to this gate and review previous decisions.</label
        ><button
          disabled={!confirmed || !proposed.diff.length}
          onclick={() =>
            act(
              () => w.repo.applyPolicy(v.t, confirmed),
              'New policy revision recorded. Re-evaluate this gate.',
            )}>Apply policy revision</button
        >
      {:else}<p>This intake gate uses the fixed compiled-package policy.</p>{/if}
      <h3>Revision history</h3>
      <select aria-label="Historical policy" bind:value={past}
        ><option value="">Select revision</option>{#each s.policies as p}<option value={p.version}
            >{p.version} · {p.template}</option
          >{/each}</select
      >{#if selectedPolicy}<h3>v{selectedPolicy.version} → v{v.p.version}</h3>
        {#each policyDiff(selectedPolicy, v.p) as line}<p>{line}</p>{:else}<p>
            No rule differences.
          </p>{/each}
        <details>
          <summary>Inspect versioned rules</summary>
          <pre>{JSON.stringify(selectedPolicy, null, 2)}</pre>
        </details>{/if}
    {:else if w.dialog === 'Decision audit'}{#each history as e}<article>
          <div class="rd-detail-title">
            <h3>{e.event}</h3>
            <small>{e.id}</small>
          </div>
          <p>{e.detail}</p>
          <small>{time(e.at)} UTC · {e.actor} · v{e.revision}</small>
          <p>{e.refs.join(' · ')}</p>
        </article>{/each}
    {:else if w.dialog === 'Handoff preview'}{#if v.current}<h3>{v.t.title} · {v.a?.decision}</h3>
        <pre>{JSON.stringify(w.repo.preview(v.t), null, 2)}</pre>
        <button
          onclick={() =>
            download(v.a!.id + '-handoff.json', JSON.stringify(w.repo.preview(v.t), null, 2))}
          >Download handoff preview</button
        >{:else}<p>Handoff unavailable · {v.status}. A current signed scope is required.</p>
        <button onclick={() => w.open('Authorization review')}>Review authorization</button
        >{/if}{#if v.live.probe}<h3>Receiving capability report</h3>
        <p>{v.live.probe.revision} · {v.live.probe.deliverable}</p>
        <p>
          {v.live.probe.findings.join(' · ') ||
            'Media, assets, tracks, schema, audio, frame rate, resolution and required features match the supplied snapshot.'}
        </p>{/if}
    {:else if w.dialog === 'Local scenarios'}<label
        >Practice session<select aria-label="Local scenario" bind:value={example}
          >{#each examples as n}<option>{n}</option>{/each}</select
        ></label
      >
      <p>
        Each example keeps its own session history. The simulation clock opens on 13 November 2026.
      </p>
      <button onclick={() => w.switch(example)}>Open scenario</button>
      {#each w.importedSessions as name}<button onclick={() => w.reopenImport(name)}>{name}</button
        >{/each}
    {:else if w.dialog === 'Manifest intake'}<p>
        Open a separate internal review gate from a compiled Blueprint package and the matching
        approved Runway baseline. Export both to the Readiness destination.
      </p>
      <label
        >Blueprint manifest<input
          aria-label="Blueprint file"
          type="file"
          accept=".json,application/json"
          onchange={(e) => file('bp', e.currentTarget.files?.[0])}
        /><textarea
          aria-label="Blueprint manifest"
          bind:value={bp}
          placeholder="Paste Blueprint JSON"></textarea></label
      ><label
        >Runway manifest<input
          aria-label="Runway file"
          type="file"
          accept=".json,application/json"
          onchange={(e) => file('rw', e.currentTarget.files?.[0])}
        /><textarea aria-label="Runway manifest" bind:value={rw} placeholder="Paste Runway JSON"
        ></textarea></label
      ><button
        disabled={!bp.trim() || !rw.trim()}
        onclick={() =>
          w.run(
            () => w.import(importPackage(JSON.parse(bp), JSON.parse(rw), new Date().toISOString())),
            'Opened imported package review.',
          )}>Open package review</button
      >
    {:else if w.dialog === 'Planning assistance'}<h3>Registered advisory descriptors</h3>
      <p>
        Skills Map · {registrySnapshot.generated} · {registrySnapshot.totalSkills} descriptors · {registrySnapshot.totalFindings}
        audit findings
      </p>
      {#if descriptor}<label
          >Gate-specific descriptor<select
            aria-label="Advisory descriptor"
            value={descriptor.id}
            onchange={(e) => (skill = e.currentTarget.value)}
            >{#each descriptorList as item}<option value={item.id}>{item.name}</option
              >{/each}</select
          ></label
        >
        <p>{descriptor.description}</p>
        <article>
          <strong>Simulated review suggestion</strong>
          <p>{descriptor.result}</p>
          <small>{descriptor.entity} · {descriptor.receipts.join(', ') || 'Receipt missing'}</small>
        </article>
        <button onclick={() => w.inspect(descriptor!.rule)}>Inspect referenced rule</button
        >{:else}<p>No mapped descriptor for this gate.</p>{/if}
    {/if}
    {#if w.dialog === 'Authorization review' || w.dialog === 'Policy workshop' || w.dialog === 'Waiver review'}<div
        class="rd-draft-actions"
      >
        <button
          disabled={!s.past.length}
          onclick={() => {
            w.run(() => w.repo.undo(v.t));
            confirmed = false;
          }}><Undo2 />Undo draft</button
        ><button
          disabled={!s.future.length}
          onclick={() => {
            w.run(() => w.repo.undo(v.t, true));
            confirmed = false;
          }}><Redo2 />Redo draft</button
        >
      </div>{/if}
    {#if w.error}<p role="alert" class="rd-error">{w.error}</p>{/if}{#if w.notice}<p
        role="status"
        class="rd-notice"
      >
        {w.notice}
      </p>{/if}
  </div>
</dialog>
