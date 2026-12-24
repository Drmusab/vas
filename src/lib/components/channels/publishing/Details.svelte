<script lang="ts">
  import {
    History as HistoryIcon,
    Fingerprint,
    ScanLine,
    MonitorPlay,
    Send,
    ClipboardCheck,
    FileCheck,
    BookOpen,
    TriangleAlert,
    Lock,
    ChevronRight,
    Archive,
    ChevronDown,
    Plus,
    Download,
    RotateCcw,
    RotateCw,
  } from 'lucide-svelte';
  import { calendarRepository } from '$lib/calendar/repository.svelte';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import { productionSession } from '$lib/integration/session';
  import { diff, material, type Payload, type Visibility } from '$lib/channels/publishing/contract';
  import { expected, progress } from '$lib/channels/publishing/evidence';
  import {
    type Row,
    risks,
    edit,
    saveDraft,
    travel,
    restoreLocked,
    lock,
    authorize,
    dispatch,
    deliver,
    observe,
    partialFixture,
    reconcileComponent,
    recordDecision,
    replayReceipt,
    passport,
    propose,
    escalate,
    corrections,
    decideProposal,
    correctionPreview,
    type Correction,
  } from '$lib/channels/publishing/repository';
  import { researchSkills } from '$lib/ai-system/registry.generated';
  import Artwork from './Artwork.svelte';
  let {
    row,
    rows,
    mode,
    open,
    flash,
    current,
    clear,
    choose,
  }: {
    row: Row;
    rows: Row[];
    mode: string;
    open: (m: string) => void;
    flash: (m: string) => void;
    current: () => boolean;
    clear: () => void;
    choose: (x: Row) => void;
  } = $props();
  const appSession = productionSession(),
    calendarRepo = calendarRepository(appSession),
    s = channelsWorkspace(appSession),
    d = s.dataset,
    ws = s.activeWorkspaceId;
  let { item, p, r, flow, checks, report, attempt, authority } = $derived(row);
  let board = $derived(mode === 'Release Board'),
    detailed = $derived(!board);
  let baseline = $derived(item.history.filter((x) => x.id !== r.id).at(-1));
  let changes = $derived(baseline ? diff(material(baseline.payload), material(p)) : []);
  let busy = $state(false),
    dry = $state(false),
    extra = $state(false);
  type CorrectionDraft = { action: Correction; reason: string; change: string };
  let proposalDraft = $state<CorrectionDraft>({
    action: 'Change visibility',
    reason: '',
    change: '',
  });
  let priorDrafts = $state<CorrectionDraft[]>([]),
    laterDrafts = $state<CorrectionDraft[]>([]);
  let capability = $derived(correctionPreview(d, row, proposalDraft.action));
  function changeProposal(patch: Partial<CorrectionDraft>) {
    priorDrafts.push({ ...proposalDraft });
    proposalDraft = { ...proposalDraft, ...patch };
    laterDrafts = [];
  }
  function restoreProposal(redo: boolean) {
    const from = redo ? laterDrafts : priorDrafts,
      to = redo ? priorDrafts : laterDrafts;
    const state = from.pop();
    if (state) {
      to.push({ ...proposalDraft });
      proposalDraft = state;
    }
  }
  let external = $state(''),
    when = $state(d.evaluationClockIso),
    confirmed = $state(false),
    support = $state(''),
    destination = $state(''),
    visibility = $state<Visibility>('public');
  const visibilities: Visibility[] = ['public', 'unlisted', 'restricted', 'subscribers-only'];

  const skills = researchSkills.filter((x) =>
    [
      'video-preflight-checklist-skill',
      'generated-media-review-skill',
      'content-calendar',
      'caption-generator-skill',
      'hashtag-strategy-skill',
      'short-form-repurposing-skill',
      'story-based-cta-skill',
      'post-publish-optimization-skill',
    ].includes(x.id),
  );
  let pass = $derived(passport(d, item));
  let lastBytes = $derived(row.log.findLast((e) => e.total !== null));
  let amount = $derived(progress(lastBytes?.bytes ?? null, lastBytes?.total ?? null));
  let missing = $derived(checks.blockers.find((c) => c.gate !== 'Authorization'));
  let manual = $derived((row.occupied ? attempt?.dispatch.route : p.route) === 'manual');
  let identity = $derived(p.intent.destinationChannelRef);
  let records = $derived(rows.flatMap((x) => x.records.map((record) => ({ x, record }))));

  let checkedFields = $derived(
    report?.fields ??
      Object.entries(expected(r)).map(([key, value]) => ({
        key,
        expected: value,
        observed: null,
        result: 'Unknown',
        required: false,
        method: 'Pending',
      })),
  );
  let required = $derived(checkedFields.filter((f) => f.required));
  let disposition = $derived(
    flow.afterCancel ? 'Completed after cancellation request' : flow.state,
  );
  const steps = {
    dispatching: 'uploading',
    uploading: 'upload complete',
    'upload complete': 'processing',
  } as const;
  let advance = $derived(steps[flow.state as keyof typeof steps]);
  function run(fn: () => unknown, message: string) {
    try {
      if (!current() || busy) return;
      if (s.readOnly) {
        flash('Project is read-only. Resume it before modifying releases.');
        return;
      }
      fn();
      clear();
      choose(row);
      flash(message);
    } catch (e) {
      flash(String(e));
    }
  }
  async function draft(patch: Parameters<typeof edit>[1]) {
    if (busy) return;
    if (s.readOnly) {
      flash('Project is read-only. Resume it before editing draft releases.');
      return;
    }
    const target = item,
      old = r,
      wasLocked = item.locked;
    busy = true;
    try {
      const next = await edit(target, patch, d.evaluationClockIso);
      if (!current() || target !== item || old !== target.head || target.locked !== wasLocked)
        return;
      if (wasLocked) {
        target.head = next;
        target.locked = false;
        target.undo = [];
        target.redo = [];
      } else saveDraft(target, next);
      dry = false;
      clear();
      choose(row);
      flash('Draft saved · historical approvals and delivery evidence preserved.');
    } catch (e) {
      flash(String(e));
    } finally {
      busy = false;
    }
  }
  function download(data: unknown, name: string) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    );
    a.download = name + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function go(x: Row) {
    clear();
    choose(x);
    open('Verification');
  }
  function human(value: unknown) {
    return value == null ? '—' : Array.isArray(value) ? value.join(', ') || 'None' : String(value);
  }
  let shared = $derived(
    rows.filter(
      (x) =>
        x.records.length &&
        x.p.intent.sourceRevisionRefs.some((ref) => p.intent.sourceRevisionRefs.includes(ref)),
    ),
  );
</script>

{#snippet chip(value: string, ok: boolean, warn = false)}
  <span class="pub-badge" class:success={ok} class:warn={!ok && warn}>{value}</span>
{/snippet}
{#snippet title(name: string, target: string, Icon: typeof Fingerprint)}
  <div class="pub-title">
    <h2><Icon />{name}</h2>
    {#if board}<button aria-label={'Open ' + target} onclick={() => open(target)}
        ><ChevronRight /></button
      >{/if}
  </div>
{/snippet}
{#snippet pair(key: string, val: string)}
  <div class="pub-pair"><span>{key}</span><b dir="auto">{val}</b></div>
{/snippet}
{#snippet preview()}
  <section class="pub-box">
    {@render title('Publication Preview', 'Publication Preview', MonitorPlay)}
    <div class="pub-preview">
      <Artwork />
      <div>
        <strong dir="auto">{p.metadata.title}</strong><small>{item.label} · {p.intent.locale}</small
        ><small>{p.intent.platformFormatRef}</small>
      </div>
    </div>
    {@render pair('Destination', identity)}
    {@render pair('Account', p.account)}
    {@render pair('Visibility', p.visibility)}
    {@render pair('Audience', p.audience)}
    {#if detailed}
      {#if p.format.kind === 'thread'}<p class="pub-callout">
          {item.simulation
            ? 'The recovery exercise covers five posts. The original title refers to six.'
            : 'Ordered segment evidence is missing.'}
        </p>{/if}
      {@render pair('External identity', p.externalChannel ?? 'Unverified')}
      {@render pair('Source', p.intent.sourceRevisionRefs.join(', '))}
      {@render pair('Variant', p.intent.contentVariantRevisionRef)}
      {@render pair('Metadata', p.metadata.id)}
      <h3>Caption</h3>
      <p dir="auto">{p.metadata.caption || 'Unavailable'}</p>
      <p dir="auto" class="pub-copy">{p.metadata.description}</p>
      <p dir="auto">{p.metadata.hashtags.join(' ')}</p>
      <p dir="auto">{p.metadata.ctaText} {p.metadata.ctaUrl ?? ''}</p>
      {@render pair('Disclosures', human(p.disclosures))}
      {@render pair('Assets', p.media.map((m) => m.ref).join(', '))}
      <details>
        <summary>Format & source contract</summary>
        <pre>{JSON.stringify({ format: p.format, intent: p.intent }, null, 2)}</pre>
      </details>
    {/if}
  </section>
{/snippet}
{#snippet fingerprint()}
  <section class="pub-box">
    {@render title('Release Fingerprint', 'Approval Review', Fingerprint)}
    {@render pair('Package', r.id)}
    <div class="pub-pair">
      <span>SHA-256</span><code title={r.fingerprint}
        >{r.fingerprint.slice(0, 10)}…{r.fingerprint.slice(-7)}</code
      >
    </div>
    {@render pair('Revision', item.locked ? 'Locked' : 'Draft')}
    {@render pair('Route', p.route)}
    <div class="pub-pair">
      <span>Authority</span>{@render chip(authority, authority === 'Applicable', true)}
    </div>
    {#if detailed}
      <code class="pub-hash">{r.fingerprint}</code>
      <small>vas.release/1 · Calculated locally · Payload identity only</small>
      {@render pair('Occurrence', p.occurrence)}
      {@render pair('Handoff', p.intent.id)}
      {@render pair('Action', row.action)}
      {@render pair('Governance', row.auth?.governanceAuthorizationRef ?? 'No authorization')}
      {@render pair('Expires', row.auth?.expiresAt ?? '—')}
      {@render pair('Calendar', p.window.ref ?? p.intent.calendarRequestRef ?? 'Immediate fixture')}
      {@render pair('Window', p.window.open + ' → ' + p.window.end)}
      {@render pair('Owner', p.window.owner + ' · ' + p.window.zone)}
      <small
        >No scheduler runs in this rehearsal. A local hold leaves active delivery unchanged.</small
      >
      <h3>Material changes</h3>
      {#each changes as c}<p>{c.path}</p>
        <del>{c.before}</del> → <ins>{c.after}</ins>{:else}<small
          >{baseline ? 'Same material fields' : 'No previous revision'}</small
        >{/each}
      <details>
        <summary>Locked versions ({item.history.length})</summary>
        {#each item.history as h}<p>{h.id} · {h.fingerprint}</p>
          <button onclick={() => download(h, h.id)}>Inspect JSON</button>{/each}
        {#each d.authorizations.filter( (a) => item.history.some((h) => a.releaseRevisionRef === h.id) ) as a}<p
          >
            {a.id} · {a.releaseRevisionRef} · {a.releaseFingerprint}
          </p>{/each}
      </details>
    {/if}
    <div class="pub-callout">
      <Lock /> Material edits require a new review. {row.occupied
        ? 'Earlier delivery locks still apply.'
        : ''}
    </div>
    <div class="pub-actions">
      {#if item.locked}<button
          disabled={busy}
          onclick={() => {
            open('Release Assembly');
            void draft({});
          }}>New draft revision</button
        >
      {:else}<button
          class="primary"
          disabled={busy || !checks.contentReady || row.occupied}
          onclick={() =>
            run(
              () => lock(d, item, ws, { canonicalWindows: calendarRepo.windows }),
              'Revision locked. Review the action separately.',
            )}>Lock revision</button
        >{/if}
      {#if mode === 'Approval Review' && item.locked}
        <button
          class="primary"
          disabled={busy ||
            row.occupied ||
            !!missing ||
            authority === 'Applicable' ||
            ['Expired approval', 'Revoked approval'].includes(item.risk)}
          onclick={() =>
            run(
              () => authorize(d, item, ws, { canonicalWindows: calendarRepo.windows }),
              'Simulated Governance binding recorded for this revision.',
            )}>Simulate {row.action} authorization</button
        >
      {:else if !board}<button onclick={() => open('Approval Review')}>Review approval</button>{/if}
    </div>
  </section>
{/snippet}
{#snippet editor()}
  <section class="pub-box">
    <h2><Archive />Release Assembly</h2>
    {#if item.locked}<p>The reviewed payload is frozen. Branch a draft to change the release.</p>
    {:else}
      <div class="pub-actions">
        {#if r.previous}<button
            disabled={busy}
            onclick={() =>
              run(
                () => restoreLocked(item),
                'Draft discarded. Restored the pinned revision and retained its evidence.',
              )}>Discard draft</button
          >{/if}
        <button disabled={busy || !item.undo.length} onclick={() => travel(item)}
          ><RotateCcw />Undo</button
        ><button disabled={busy || !item.redo.length} onclick={() => travel(item, true)}
          ><RotateCw />Redo</button
        >
      </div>
      <fieldset disabled={busy}>
        <label
          >Visibility<select
            aria-label="Draft visibility"
            value={p.visibility}
            onchange={(e) => draft({ visibility: e.currentTarget.value as Visibility })}
            >{#each visibilities as v}<option>{v}</option>{/each}</select
          ></label
        >
        <label
          >Delivery route<select
            aria-label="Delivery route"
            value={p.route}
            onchange={(e) => {
              const route = e.currentTarget.value as Payload['route'];
              void draft({
                route,
                window: { ...p.window, owner: route === 'manual' ? 'manual' : 'local' },
              });
            }}><option>direct</option><option>manual</option><option>assisted</option></select
          ></label
        >
        <label
          >Draft caption proposal<textarea
            dir="auto"
            value={p.metadata.caption}
            onchange={(e) => draft({ metadata: { ...p.metadata, caption: e.currentTarget.value } })}
          ></textarea></label
        >
        <button
          onclick={() => {
            const metadata = d.metadataSnapshots.find((x) => x.id === p.intent.metadataRevisionRef);
            if (metadata) void draft({ metadata });
          }}
          disabled={!d.metadataSnapshots.some((x) => x.id === p.intent.metadataRevisionRef)}
          >Restore pinned metadata</button
        >
      </fieldset>
      <p>Caption changes require Distribution review. A destination change needs a new binding.</p>
      <button
        onclick={() =>
          download(
            { owner: 'Distribution', draft: r.id, caption: p.metadata.caption, source: p.intent },
            'metadata-proposal',
          )}>Export review proposal</button
      >
    {/if}
    <label>Internal note<textarea dir="auto" bind:value={item.note}></textarea></label>
    <small>Notes stay outside the release fingerprint.</small>
  </section>
{/snippet}
{#snippet gate()}
  <section class="pub-box">
    {@render title('Preflight Evidence Gate', 'Preflight', ClipboardCheck)}
    <div class="pub-actions">
      {@render chip(
        checks.contentReady ? 'Content ready' : 'Content blocked',
        checks.contentReady,
        true,
      )}{@render chip(
        row.eligible ? 'Dispatch eligible' : row.occupied ? 'Operation recorded' : 'Dispatch held',
        row.eligible,
      )}
    </div>
    {#if board}
      {#each [...checks.blockers, ...checks.rows.filter((x) => !checks.blockers.includes(x))].slice(0, 6) as check}<div
          class="pub-pair"
        >
          <span>{check.gate}</span>{@render chip(check.outcome, check.outcome === 'pass', true)}
        </div>{/each}
      <button class="pub-link" onclick={() => open('Preflight')}
        >All {checks.rows.length} checks →</button
      >
    {:else}
      {#each checks.rows as check}<details>
          <summary
            >{check.gate} · {check.mandatory ? 'Required' : 'Optional'}
            {@render chip(check.outcome, check.outcome === 'pass', true)}</summary
          >
          <p>{check.reason} · {check.code}</p>
          <small
            >{check.revision} · {check.evaluatedAt} · {check.evidence.join(' / ')}
            {check.validUntil ? ' · Valid until ' + check.validUntil : ''}</small
          >
          <p>{check.owner} · {check.remedy}</p>
        </details>{/each}
    {/if}
  </section>
{/snippet}
{#snippet controls()}
  <section class="pub-box">
    <h2><ScanLine /> Rehearsal controls</h2>
    <label
      >Fixture condition<select aria-label="Fixture condition" bind:value={item.risk}
        >{#each risks as risk}<option>{risk}</option>{/each}</select
      ></label
    >
    <div class="pub-actions">
      <button onclick={() => (item.held = !item.held)}
        >{item.held ? 'Release hold' : 'Hold dispatch'}</button
      ><button onclick={() => (dry = !dry)}>{dry ? 'Hide rehearsal' : 'Run rehearsal'}</button>
    </div>
    {#if item.risk === 'Missed deadline' || checks.blockers.some((c) => c.gate === 'Schedule')}
      <p class="pub-callout">
        Schedule held. Calendar review and fresh authorization required for a changed window.
      </p>
      <button
        onclick={() =>
          download(
            {
              owner: 'Calendar',
              revision: r.id,
              current: p.window,
              reason: 'Request a reviewed replacement window',
              dispatch: false,
            },
            'calendar-review',
          )}>Export Calendar request</button
      >
    {/if}
    {#if dry}
      {@render pair('Local structure', 'SHA-256 calculated')}
      {@render pair(
        'Fixture gates',
        checks.blockers.length
          ? 'Blocked · ' + checks.blockers.map((x) => x.gate).join(', ')
          : 'Passed in fixture',
      )}
      {@render pair('Verification', p.intent.platformFormatRef + ' · proof-1')}
      <p>
        Media acceptance, remote authority and actual publication remain untested. No attempt
        created.
      </p>
    {/if}
    <details>
      <summary>Skill references · {skills.length}</summary>
      <p>Historical Skills Map metadata only. Execution and certification unavailable.</p>
      {#each skills as skill}<small
          >{skill.id} · {skill.registryStatus} · {skill.scriptCount} scripts</small
        >{/each}
    </details>
    {#if p.format.kind === 'thread' && item.simulation && !item.attempts.length}<button
        onclick={() =>
          run(
            () => partialFixture(d, item, ws),
            'Loaded historical partial thread. No dispatch performed.',
          )}>Load partial thread fixture</button
      >{/if}
  </section>
{/snippet}
{#snippet session()}
  <section class="pub-box">
    {@render title('Delivery Session', 'Delivery', Send)}
    {@render pair('Attempt', attempt?.id ?? 'No attempt')}
    {@render pair('Session', attempt?.remote ?? (manual ? 'Manual' : '—'))}
    {@render pair('Delivery', disposition)}
    {#if amount !== null}<label
        >Simulated upload · {amount}%<progress value={amount} max="100"></progress></label
      ><small>{lastBytes?.bytes} / {lastBytes?.total} bytes</small>{:else}<small
        >Byte progress unavailable</small
      >{/if}
    {#if attempt}
      {@render pair('Pinned release', attempt.revision.id)}
      {@render pair('Last event', flow.last?.observed.slice(11, 19) + ' UTC')}
      {#if detailed}
        {@render pair('Started', attempt.dispatch.clock)}
        {@render pair('Destination', attempt.revision.payload.intent.destinationChannelRef)}
        {@render pair('Route', attempt.dispatch.route)}
        {@render pair(
          'Cancellation',
          attempt.dispatch.route === 'direct' ? 'Simulated request only' : 'Unsupported',
        )}
        {@render pair('Next action', row.next)}
        <code class="pub-hash">{attempt.revision.fingerprint}</code>
        {@render pair('Adapter', attempt.dispatch.adapter ?? 'Manual')}
        {@render pair('Trace', attempt.trace)}
        {@render pair('Key', attempt.operation)}
        <small>Local claim only · External idempotency and resumability unverified</small>
        <details>
          <summary>Attempt history ({item.attempts.length})</summary>{#each item.attempts as a}<p>
              {a.id} · {a.revision.fingerprint} · {a.dispatch.authorization}
            </p>
            <button onclick={() => download(a, a.id)}>Dispatch evidence</button>{/each}
        </details>
      {/if}
    {/if}
    <div class="pub-actions">
      {#if !row.occupied}
        <button
          class="primary"
          disabled={!row.eligible || busy}
          onclick={() =>
            run(
              () => dispatch(d, item, ws, { canonicalWindows: calendarRepo.windows }),
              'Simulated attempt recorded.',
            )}
          >{row.action === 'retry'
            ? 'Simulate retry'
            : manual
              ? 'Prepare manual handoff'
              : 'Simulate dispatch'}</button
        >
      {:else if row.stage === 'Processing'}
        {#if advance}<button
            class="primary"
            onclick={() => run(() => deliver(d, item, ws, advance), 'Simulation advanced')}
            >Advance to {advance}</button
          >{/if}
        {#if flow.state === 'processing' || flow.state === 'cancel requested'}<button
            class="primary"
            onclick={() => run(() => observe(d, item, ws), 'Synthetic observation recorded.')}
            >Simulate completion</button
          >{/if}
        {#if flow.state === 'cancel requested'}<button
            onclick={() =>
              run(() => deliver(d, item, ws, 'cancelled'), 'Synthetic cancellation acknowledged')}
            >Confirm cancellation fixture</button
          >
        {:else if detailed}
          <button
            disabled={attempt?.dispatch.route !== 'direct'}
            onclick={() =>
              run(
                () => deliver(d, item, ws, 'cancel requested'),
                'Cancellation requested. Await evidence.',
              )}>Request cancellation</button
          >
          <button
            onclick={() =>
              run(
                () => deliver(d, item, ws, 'failed'),
                'Failure reported. Reconcile before retry.',
              )}>Simulate failure</button
          >
        {/if}
        <button
          onclick={() =>
            run(
              () => deliver(d, item, ws, 'unknown'),
              'Response lost. Dispatch and fallback locked.',
            )}>Simulate response loss</button
        >
      {:else if board}<button
          onclick={() => open(row.stage === 'Manual' ? 'Delivery' : 'Verification')}
          >{row.next}</button
        >{/if}
    </div>
    {#if !row.eligible && !row.occupied}<p>{row.next} · {missing?.reason ?? authority}</p>{/if}
    {#if flow.afterCancel}<div class="pub-callout">
        Completion arrived after cancellation. Exposure remains possible.
      </div>{/if}
  </section>
{/snippet}
{#snippet manualPanel()}
  <section class="pub-box">
    <h2><BookOpen />Manual Publishing Passport</h2>
    {#if missing}<p class="pub-callout">New handoff blocked · {missing.reason}</p>{/if}
    {@render pair('Revision', pass.revision + (pass.locked ? ' · Locked' : ' · Draft preview'))}
    {@render pair('Destination', identity + ' · ' + pass.payload.visibility)}
    <details>
      <summary>Manifest contents</summary>
      <code class="pub-hash">{pass.fingerprint}</code>
      {@render pair('Account', pass.payload.account)}
      {@render pair('Schedule', pass.payload.window.ref ?? pass.payload.window.open)}
      {@render pair('Metadata', pass.payload.metadata.id)}
      <p dir="auto">{pass.payload.metadata.caption || 'No reviewed caption available'}</p>
      {@render pair('Disclosures', pass.payload.disclosures.join(', ') || 'None listed')}
      {@render pair(
        'Rights evidence',
        pass.payload.intent.rightsEvidenceRefs.join(', ') || 'Missing',
      )}
      <p>Generated files · {pass.available.join(', ')}</p>
      <p>Required confirmation · {pass.confirmation.join(', ')}</p>
    </details>
    {@render pair('Format', p.intent.platformFormatRef + ' · ' + p.intent.locale)}
    {@render pair('Owner', pass.assignee)}
    <p>{pass.instructions}</p>
    <small
      >Media excluded · {pass.missingFiles.join(', ')}. Missing in fixture · {pass.unavailableInFixture.join(
        ', ',
      ) || 'None'}</small
    >
    <div class="pub-actions">
      <button onclick={() => download(pass, 'release-manifest')}
        ><Download /> Export manifest</button
      >
      {#if flow.state === 'manual handoff'}<button
          onclick={() =>
            run(() => deliver(d, item, ws, 'acknowledged'), 'Simulated handoff acknowledged')}
          >Acknowledge handoff</button
        >{/if}
    </div>
    {#if flow.state === 'acknowledged'}
      <label
        >Reported channel ID<input
          aria-label="Reported channel ID"
          bind:value={destination}
          placeholder={identity}
        /></label
      >
      <label>External ID (optional)<input bind:value={external} /></label>
      <label>Publication time (UTC)<input bind:value={when} /></label>
      <label
        >Reported visibility<select bind:value={visibility}
          >{#each visibilities as v}<option>{v}</option>{/each}</select
        ></label
      >
      <label
        >Supporting reference<input aria-label="Supporting reference" bind:value={support} /></label
      >
      <label class="pub-actions"
        ><input type="checkbox" bind:checked={confirmed} />I attest to this simulated completion</label
      >
      <button
        class="primary"
        disabled={!confirmed}
        onclick={() =>
          run(
            () =>
              deliver(d, item, ws, 'attested', {
                values: { destination, visibility, externalId: external.trim(), publishedAt: when },
                support,
              }),
            'User attestation only. Independent proof pending.',
          )}>Record manual confirmation</button
      >
    {/if}
  </section>
{/snippet}
{#snippet proofPanel()}
  <section class="pub-box">
    {@render title('Publication Proof', 'Verification', FileCheck)}
    <div class="pub-actions">
      {@render chip(
        flow.conflict
          ? 'Conflicting evidence'
          : row.verifiedObservation && !row.hasProof
            ? 'Prior revision verified'
            : (report?.outcome ?? 'Publication unconfirmed'),
        row.hasProof,
        true,
      )}<small>{report?.origin ?? 'No observation'} · Synthetic</small>
    </div>
    {#if attempt && attempt.revision.id !== r.id}<p>
        Evidence applies to {attempt.revision.id} only
      </p>{/if}
    <div class="pub-scroll">
      <table>
        <thead><tr><th>Field</th><th>Expected</th><th>Observed</th><th>Result</th></tr></thead
        ><tbody>
          {#each board ? checkedFields.slice(0, 5) : checkedFields as f}
            <tr
              ><td
                >{f.key}{f.required ? ' *' : ''}{#if detailed}<small>{f.method}</small>{/if}</td
              ><td dir="auto">{human(f.expected)}</td><td dir="auto">{human(f.observed)}</td><td
                >{f.result}</td
              ></tr
            >
          {/each}</tbody
        >
      </table>
    </div>
    <small
      >{report?.scope.id ?? p.intent.platformFormatRef + ' · proof-1'} · {required.length
        ? required.length + ' required fields · '
        : ''}Remote media bytes unobservable</small
    >
    {#if report}<button onclick={() => download(report, 'publication-proof')}>Proof JSON</button
      >{/if}
    {#if row.analyze}<button onclick={() => download(row.analyze, 'analyze-reference')}
        >Analyze handoff</button
      >{/if}
  </section>
{/snippet}
{#snippet registry()}
  <section class="pub-box">
    <h2><Archive />Publication Registry · {records.length}</h2>
    <div class="pub-scroll">
      <table>
        <thead><tr><th>Time UTC</th><th>Release</th><th>External ID</th><th>Proof</th></tr></thead
        ><tbody>
          {#each records as { x, record }}
            <tr
              ><td>{record.publishedAt?.slice(11, 19) ?? 'Unknown'}</td><td
                ><button onclick={() => go(x)}>{x.item.label}</button><small
                  >{record.releasePackageRevisionRef}</small
                ></td
              ><td
                >{record.externalPublicationId ?? 'Unknown'}<small
                  >{record.destinationChannelRef}</small
                ></td
              ><td
                >{x.flow.conflict
                  ? 'Reconcile'
                  : (x.report?.outcome ?? record.verificationState)}</td
              ></tr
            >
          {:else}<tr><td colspan="4">No reported publications.</td></tr>{/each}
        </tbody>
      </table>
    </div>
    <details>
      <summary>Current release lineage</summary>
      <pre>{JSON.stringify(
          {
            records: row.records,
            source: p.intent.sourceRevisionRefs,
            assets: p.media,
            attempts: item.attempts.map((a) => a.id),
            reports: item.reports.map((a) => a.outcome),
            proposals: item.proposals,
            reviews: item.proposalReviews,
          },
          null,
          2,
        )}</pre>
    </details>
  </section>
{/snippet}
{#snippet recovery()}
  <section class="pub-box">
    <h2><TriangleAlert />Reconciliation</h2>
    {#if row.occupied}
      <p>
        {flow.conflict
          ? 'Contradictory evidence. Escalate suspected duplicates.'
          : 'Dispatch and manual fallback locked for this occurrence.'}
      </p>
      {#if flow.state === 'partial'}
        <p>
          Preserve confirmed posts. Full replay blocked. New delivery requires separate
          authorization.
        </p>
        {#each row.units as unit}
          <details>
            <summary>Post {unit.index} · {unit.status}</summary>
            <small
              >{unit.operation} · {unit.receipt ?? 'No receipt'} · {unit.externalId ??
                'No external ID'}</small
            >
          </details>
        {/each}
        {#if row.units.some((u) => u.status.startsWith('Unknown'))}<button
            onclick={() =>
              run(() => reconcileComponent(d, item, ws), 'Existing post linked. No replay.')}
            >Simulate finding existing post</button
          >{/if}
      {/if}
    {:else}<p>
        {flow.retry
          ? 'Prior failure resolved. Review a separate retry authorization.'
          : 'No outstanding operation.'}
      </p>{/if}
    <div class="pub-actions">
      {#if ['observed', 'unknown', 'attested', 'failed'].includes(flow.state) && !flow.conflict}
        <button
          onclick={() =>
            run(
              () =>
                observe(d, item, ws, {
                  externalId: row.records[0]?.externalPublicationId || 'SYN-' + item.id,
                }),
              'Fixture evaluated against the pinned scope.',
            )}>Simulate matching observation</button
        >
        <button
          onclick={() =>
            run(
              () =>
                observe(d, item, ws, {
                  visibility: p.visibility === 'public' ? 'unlisted' : 'public',
                }),
              'Visibility discrepancy recorded.',
            )}>Simulate mismatch</button
        >
      {/if}
      {#if ['unknown', 'failed'].includes(flow.state)}
        <button
          disabled={flow.conflict || !!row.records.length}
          onclick={() =>
            run(
              () =>
                deliver(d, item, ws, 'absence confirmed', { support: 'FIXTURE-FAILURE-CONFIRMED' }),
              'Confirmed failure. Retry requires separate review.',
            )}>Confirm failure fixture</button
        >
      {/if}
      {#if flow.state === 'observed'}
        <button
          onclick={() =>
            run(
              () => observe(d, item, ws, { externalId: 'ALT-' + item.events.length }),
              'Inspect duplicate identities.',
            )}>Simulate duplicate publication</button
        >
        <button
          onclick={() =>
            run(
              () => deliver(d, item, ws, 'withdrawn', { values: flow.observation?.values }),
              'Withdrawal observed. Prior history retained.',
            )}>Load withdrawal observation</button
        >
      {/if}
      {#if attempt}
        <button
          onclick={() => run(() => recordDecision(d, item, ws), 'Reconciliation review logged.')}
          >Record review</button
        >
        <button
          onclick={() =>
            run(() => escalate(d, item, ws), 'Incident added to simulated Operations.')}
          >Send to Operations</button
        >
        <a href="/channels/operations">Operations</a>
      {/if}
    </div>
    {#each item.reconciliations.slice(-3) as review}<p>
        {review.decision}<small>{review.attempt} · {review.reviewer}</small>
      </p>{/each}
    <h3>Batch recovery preview</h3>
    {#each rows as x}
      <details>
        <summary>{x.item.id} · {x.verifiedObservation ? 'Preserve · verified' : x.next}</summary>
        <p>
          {x.item.label} · {x.flow.state} · {x.occupied
            ? 'Replay locked'
            : x.eligible
              ? 'Eligible in fixture'
              : 'Held for review'}
        </p>
        <small
          >Prerequisites · {x.p.intent.dependencyRefs.join(', ') || 'None'} · {x.checks.blockers
            .map((f) => f.gate)
            .join(', ') || 'No open gates'}</small
        >
      </details>{/each}
  </section>
{/snippet}
{#snippet ledger()}
  <section class="pub-box">
    <h2><HistoryIcon />Evidence ledger · {item.events.length}</h2>
    {#each item.events.toReversed() as event}
      <details>
        <summary>{event.observed.slice(11, 19)} · {event.kind} · {event.origin}</summary>
        <pre>{JSON.stringify(event, null, 2)}</pre>
      </details>
    {/each}
    {#if attempt}
      <div class="pub-actions">
        <button
          onclick={() => run(() => replayReceipt(d, item, ws, false), 'Duplicate receipt ignored.')}
          >Replay receipt</button
        ><button
          onclick={() =>
            run(() => replayReceipt(d, item, ws, true), 'Older observation retained in history.')}
          >Inject delayed receipt</button
        >
      </div>
    {/if}
  </section>
{/snippet}
{#snippet correction()}
  <section class="pub-box">
    <h2><TriangleAlert />Correction proposal</h2>
    <div class="pub-actions">
      <button disabled={!priorDrafts.length} onclick={() => restoreProposal(false)}>Undo</button>
      <button disabled={!laterDrafts.length} onclick={() => restoreProposal(true)}>Redo</button>
    </div>
    <label
      >Action<select
        value={proposalDraft.action}
        onchange={(e) => changeProposal({ action: e.currentTarget.value as Correction })}
        >{#each corrections as option}<option>{option}</option>{/each}</select
      ></label
    >
    {@render pair('Capability', capability.support)}
    <small
      >{capability.capability ?? 'No applicable snapshot'} · {capability.operation ??
        'Review'}</small
    >
    <label
      >Trigger and evidence<textarea
        aria-label="Trigger and evidence"
        dir="auto"
        value={proposalDraft.reason}
        onchange={(e) => changeProposal({ reason: e.currentTarget.value })}></textarea></label
    >
    <label
      >Proposed change<textarea
        aria-label="Proposed change"
        dir="auto"
        value={proposalDraft.change}
        onchange={(e) => changeProposal({ change: e.currentTarget.value })}></textarea></label
    >
    <p>
      Review linked releases · {shared.map((x) => x.r.id).join(', ') || 'No reported publications'}
    </p>
    <p>
      Separate authorization and platform support required. Withdrawal cannot erase previous
      exposure.
    </p>
    <button
      disabled={!row.records.length}
      onclick={() =>
        run(
          () =>
            propose(d, item, ws, proposalDraft.action, proposalDraft.reason, proposalDraft.change),
          'Proposal stored locally. No remote action.',
        )}><Plus />Prepare correction proposal</button
    >
    {#each item.proposals as proposal}
      {@const review = item.proposalReviews.find((x) => x.id === proposal.id)}
      <div class="pub-callout">
        {proposal.action} · {review?.state ?? proposal.state} · {proposal.change}
      </div>
      <small
        >{proposal.id} · {proposal.preview.support} · {proposal.affected.join(', ')} · {proposal.reason}</small
      >
      {#if !review}
        <button
          onclick={() =>
            run(
              () => decideProposal(d, item, ws, proposal.id, 'Reviewed'),
              'Review recorded. Authorization remains separate.',
            )}>Review for separate authorization</button
        >
        <button
          onclick={() =>
            run(() => decideProposal(d, item, ws, proposal.id, 'Rejected'), 'Rejection recorded.')}
          >Reject</button
        >
      {/if}
    {/each}
  </section>
{/snippet}
<div class="pub-details" class:expanded={detailed}>
  {#if board}
    {@render preview()}{@render fingerprint()}{@render gate()}{@render session()}
  {:else if mode === 'Release Assembly'}
    {@render editor()}{@render fingerprint()}{@render gate()}
  {:else if mode === 'Publication Preview' || mode === 'Approval Review'}
    {@render preview()}{@render fingerprint()}{@render gate()}
  {:else if mode === 'Preflight'}
    {@render gate()}{@render controls()}{@render fingerprint()}
  {:else if mode === 'Delivery'}
    {@render session()}{#if manual}{@render manualPanel()}{:else}{@render recovery()}{/if}{@render controls()}
  {:else if mode === 'Verification'}
    {@render proofPanel()}{@render recovery()}{@render ledger()}
  {:else}
    {@render correction()}{@render proofPanel()}{@render ledger()}
  {/if}
</div>
{#if board || mode === 'Verification' || mode === 'Delivery'}
  <div class="pub-dock">
    {#if board}
      {@const pending = rows.find((x) => x.stage === 'Manual')}
      {@render proofPanel()}
      {#if manual}{@render manualPanel()}{:else if pending}
        <section class="pub-box">
          <h2><BookOpen />Manual Publishing Passport</h2>
          {@render pair('Release', pending.r.id + ' · ' + pending.item.label)}
          {@render pair('Destination', pending.p.intent.destinationChannelRef)}
          {@render pair('Confirmation', 'Pending')}
          <p>{pending.checks.blockers[0]?.reason ?? 'Record evidence after manual delivery.'}</p>
          <button
            onclick={() => {
              clear();
              choose(pending);
              open('Delivery');
            }}>Inspect handoff <ChevronRight /></button
          >
        </section>
      {/if}
    {:else if mode === 'Delivery'}{@render ledger()}{/if}
    {@render registry()}
  </div>
{/if}
<div class="pub-footer">
  <small
    >{item.simulation
      ? 'REL-024 · AI Agents Series S02 · Separate historical rehearsal with synthetic approvals and dependencies'
      : 'Distribution handoff · Current workspace checks'} · {p.intent.distributionPlanRevisionRef} ·
    {p.intent.contentVariantRevisionRef}</small
  >
  <button onclick={() => (extra = !extra)} aria-expanded={extra}
    >Review guidance <ChevronDown /></button
  >
</div>
{#if extra}
  <section class="pub-box">
    <h3>{r.id} · {row.next}</h3>
    <p>
      {flow.conflict
        ? 'Review conflicting receipts with Operations before further delivery.'
        : missing
          ? missing.reason + ' · ' + missing.owner + ' · ' + missing.remedy
          : row.occupied
            ? 'Preserve this operation and compare independent publication evidence before any further action.'
            : 'Verify the current fingerprint and authorization to avoid delivery to an unintended account.'}
    </p>
    <small
      >Evidence · {missing?.evidence.join(' / ') || flow.last?.id || r.fingerprint}. Human review
      required. You can hold future dispatch while investigating.</small
    >
  </section>
{/if}
