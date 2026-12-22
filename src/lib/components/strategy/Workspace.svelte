<script lang="ts">
  import { browser } from '$app/environment';
  import { page } from '$app/state';
  import { undoEconomics } from '$lib/strategy/commercial-revisions';
  import { undoPlan } from '$lib/strategy/intervention-review';
  import { onMount } from 'svelte';
  import { productionSession } from '$lib/integration/session';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';
  import { buildScopedStrategyEvidenceRef } from '$lib/analyze/scoped-release-evidence';
  import {
    resolveScopedWorkspaceContext,
    scopedWorkspaceHref,
  } from '$lib/integration/project-scope';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import { StrategyStore, scopes } from '$lib/strategy/workspace.svelte';
  import { channels } from '$lib/strategy/fixtures';
  import { ref, undo, doctrine, type Context } from '$lib/strategy/domain';
  import { evaluateDecisionFreshness } from '$lib/strategy/decisions';
  import Doctrine from './Doctrine.svelte';
  import Growth from './Growth.svelte';
  import '$lib/strategy/styles.css';
  let { growth }: { growth: boolean } = $props();
  const session = productionSession(),
    registry = workspaceRegistry(session),
    analyze = session.owner(AnalyzeWorkspaceStore),
    store = session.owner(StrategyStore);
  let source = $state<ReturnType<typeof channelsWorkspace> | null>(null),
    hydrated = $state(false),
    error = $state(''),
    log = $state(false);
  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedWorkspaceContext(registry.data, urlSearch));
  let isReadOnly = $derived(Boolean(scopeCtx.scoped && scopeCtx.project && !scopeCtx.editable));

  function start() {
    try {
      error = '';
      source = channelsWorkspace(session);
      if (!scopeCtx.scoped) {
        store.select(source.dataset, store.ws, store.channel);
      }
    } catch {
      error = 'The channel fixtures could not be read.';
    }
  }
  onMount(() => {
    hydrated = true;
    start();
  });

  let d = $derived(source?.dataset);
  let scopedEvidence = $derived(
    scopeCtx.scoped && source
      ? buildScopedStrategyEvidenceRef({
          workspaceId: scopeCtx.workspace.workspaceId,
          projectId: scopeCtx.project?.projectId ?? null,
          releaseRefs: source.listScopedReleaseEvidence(
            scopeCtx.workspace.workspaceId,
            scopeCtx.project?.projectId,
          ),
          hypotheses: analyze.data.v18Experiments.hypotheses,
          learningCandidates: analyze.data.v19Learning.candidates,
        })
      : null,
  );

  $effect(() => {
    if (!d) return;
    if (scopeCtx.scoped) {
      store.enterScopedWorkspace(d, {
        workspaceId: scopeCtx.workspace.workspaceId,
        workspaceName: scopeCtx.workspace.name,
        niche: scopeCtx.workspace.niche,
        projectId: scopeCtx.project?.projectId ?? null,
        projectTitle: scopeCtx.project?.title ?? null,
        readOnly: isReadOnly,
      });
    } else if (hydrated) {
      store.leaveScopedWorkspace(d);
    }
  });

  let available = $derived(d ? channels(d, store.ws) : []);
  let q = $derived<Context | null>(
    d && available.some((c) => c.id === store.channel) && store.desks[store.key]
      ? { d, s: store.desks[store.key] }
      : null,
  );
  let business = $derived(
    growth && q?.s.mode === 'Monetization & Economics' && !q.s.economy.episode,
  );
  let composer = $derived(growth && q?.s.mode === 'Growth Playbooks' && !q.s.books.brief);
  $effect(() => {
    session.workspaceLabel.set(
      scopeCtx.scoped
        ? scopeCtx.workspace.name
        : (scopes[store.ws as keyof typeof scopes] ?? store.scopedWorkspaceName),
    );
    return () => session.workspaceLabel.set('');
  });
</script>

<div
  class="strat"
  class:gp-active={composer}
  class:me-active={business}
  class:go-active={growth &&
    q?.s.mode === 'Growth Opportunities' &&
    q.s.allocation.view === 'Allocation'}
  data-ready={scopeCtx.scoped ? hydrated : !!q}
  data-scoped={scopeCtx.scoped}
  data-readonly={isReadOnly}
>
  {#if scopeCtx.scoped}
    {@const ev = scopedEvidence}
    <div
      class="st-row st-flash"
      role="status"
      data-scoped-banner="strategy"
      style="flex-wrap: wrap; justify-content: space-between; margin-bottom: 10px;"
    >
      <div>
        <strong>
          {scopeCtx.project
            ? `SESSION PROJECT · ${scopeCtx.project.title}`
            : `SESSION WORKSPACE · ${scopeCtx.workspace.name}`}
        </strong>
        <span>
          ({scopeCtx.workspace.name}{scopeCtx.project ? ` · ${scopeCtx.project.status}` : ''}) ·
          {available.length} channel{available.length === 1 ? '' : 's'} ·
          {ev?.releaseRefs.length ?? 0} canonical release{(ev?.releaseRefs.length ?? 0) === 1
            ? ''
            : 's'} · {ev?.hypothesisIds.length ?? 0} hypothes{(ev?.hypothesisIds.length ?? 0) === 1
            ? 'is'
            : 'es'} · {ev?.learningCandidateIds.length ?? 0} learning cand · 0 fabricated telemetry
        </span>
      </div>
      <div class="st-row" style="gap: 6px; flex-wrap: wrap;">
        <a
          class="st-pill"
          href={scopeCtx.project ? portalHref(scopeCtx.project) : portalHref(scopeCtx.workspace)}
        >
          {scopeCtx.project ? 'Project Overview' : 'Workspace Overview'}
        </a>
        <a
          class="st-pill"
          href={scopedWorkspaceHref('/channels/publishing', {
            workspaceId: scopeCtx.workspace.workspaceId,
            projectId: scopeCtx.project?.projectId,
          })}
        >
          Channels
        </a>
        <a
          class="st-pill"
          href={scopedWorkspaceHref('/analyze/overview', {
            workspaceId: scopeCtx.workspace.workspaceId,
            projectId: scopeCtx.project?.projectId,
          })}
        >
          Analytics
        </a>
        <a
          class="st-pill"
          href={scopedWorkspaceHref('/strategy/doctrine-positioning', {
            workspaceId: scopeCtx.workspace.workspaceId,
            projectId: scopeCtx.project?.projectId,
          })}
        >
          Doctrine &amp; Positioning
        </a>
        <a
          class="st-pill"
          href={scopedWorkspaceHref('/strategy/growth-monetization', {
            workspaceId: scopeCtx.workspace.workspaceId,
            projectId: scopeCtx.project?.projectId,
          })}
        >
          Growth &amp; Monetization
        </a>
        {#if q && ev && ev.releaseRefs.length > 0}
          <button
            type="button"
            disabled={isReadOnly}
            onclick={() =>
              store.recordScopedReleaseEvidenceReview({
                releaseRevisionId: ev.releaseRefs[0].releaseRevisionId,
                hypothesisIds: ev.hypothesisIds,
                learningCandidateIds: ev.learningCandidateIds,
              })}
          >
            Link Release Evidence to Strategy
          </button>
        {/if}
      </div>
    </div>
  {/if}

  <div class="st-mast">
    <svg viewBox="0 0 470 86" preserveAspectRatio="none" aria-hidden="true"
      ><defs
        ><radialGradient id="st-moon"
          ><stop stop-color="#20a7ba" stop-opacity=".7" /><stop
            offset="1"
            stop-color="#137390"
            stop-opacity="0"
          /></radialGradient
        ></defs
      >
      <ellipse cx="295" cy="51" rx="174" ry="75" fill="url(#st-moon)" /><path
        d="M277 11A33 33 0 0 1 298 67A34 34 0 0 0 277 11"
        fill="#61fffc"
      />
      <path
        d="M0 86L97 65 135 72 207 23 240 50 257 45 296 68 340 54 377 71 420 65 470 80V86Z"
        fill="#081721"
      />
      {#each Array(9) as _, i}<path
          d="M0 86L97 65 135 72 207 23 240 50 257 45 296 68 340 54 377 71 420 65 470 80"
          fill="none"
          stroke="#308295"
          stroke-width=".8"
          opacity={0.86 - i * 0.08}
          transform={'translate(' + (i % 2 ? -1 : 1) * i * 3 + ' ' + i * 3 + ')'}
        />{/each}</svg
    >
    <Icon name={growth ? 'chart' : 'target'} size={28} />
    <div>
      <h1>
        {growth
          ? q?.s.mode === 'Growth Opportunities'
            ? 'Growth Opportunities'
            : composer
              ? 'Growth Playbooks'
              : business
                ? 'Monetization & Economics'
                : 'Growth & Monetization'
          : 'Doctrine & Positioning'}
      </h1>
      <p>
        {growth
          ? q?.s.mode === 'Growth Opportunities'
            ? 'Allocate strategic time, protect the reserve and review commitments.'
            : composer
              ? 'Compose bounded interventions and review evidence before handoff.'
              : business
                ? 'Monthly portfolio · Synthetic assumptions · USD'
                : 'Evaluate evidence, test an intervention and review the cost.'
          : 'Define the channel’s strategic identity, editorial doctrine and market position.'}
      </p>
    </div>
    <div class="st-row st-push">
      <span class="st-pill">Simulation · local</span>
      {#if !scopeCtx.scoped}
        <select
          aria-label="Strategy workspace"
          value={store.ws}
          onchange={(e) => {
            if (d) store.select(d, e.currentTarget.value as keyof typeof scopes);
            log = false;
          }}
          >{#each Object.entries(scopes) as [id, name]}<option value={id}>{name}</option
            >{/each}</select
        >
      {/if}
      {#if d && available.length}<select
          aria-label="Strategy channel"
          value={store.channel}
          onchange={(e) => {
            if (d) store.select(d, store.ws, e.currentTarget.value);
            log = false;
          }}
          >{#each available as c}<option value={c.id} title={c.displayName}
              >{c.displayName.split(' — ').at(-1)?.split(' (')[0]}</option
            >{/each}</select
        >{/if}
    </div>
  </div>
  {#if error}<p role="alert">{error} <button onclick={start}>Retry</button></p>
  {:else if !d}<p role="status">Loading channel references…</p>
  {:else if q}
    {@const s = q.s}
    <div class="st-row st-toolbar">
      <strong>{ref(doctrine(s))}</strong><span class="st-good">Approved</span><small
        >{s.now.slice(0, 10)} · Session only</small
      >
      {#if s.draft.doc}<span class="st-pill">Doctrine draft v{s.draft.doc.revision}</span>{/if}
      <button
        class="st-push"
        disabled={isReadOnly ||
          !(business ? s.economy.undo : composer ? s.books.undo : s.undo).length}
        onclick={() => (business ? undoEconomics(s) : composer ? undoPlan(s) : undo(s))}
        >Undo</button
      ><button
        disabled={isReadOnly ||
          !(business ? s.economy.redo : composer ? s.books.redo : s.redo).length}
        onclick={() =>
          business ? undoEconomics(s, true) : composer ? undoPlan(s, true) : undo(s, true)}
        >Redo</button
      >
      <button onclick={() => (log = true)}
        ><Icon name="timeline" />Decision log ({s.log.length})</button
      >
    </div>
    {#if s.notice}<div role="status" class="st-row st-flash" class:st-bad={s.blocked}>
        {s.notice}<button
          class="st-push"
          aria-label="Dismiss notice"
          onclick={() => (s.notice = '')}>×</button
        >
      </div>{/if}
    {#key store.key}
      {#if growth}<Growth {q} />{:else}<Doctrine {q} />{/if}
    {/key}
    {@const latest = s.log.at(-1)}
    <button class="st-foot" onclick={() => (log = true)}
      ><Icon name="file" /><b>Decision Log</b><span class="st-pill">Latest</span>{latest?.kind} · {latest?.target}<small
        >{latest?.reason}</small
      ><span class="st-push">View log →</span></button
    >
    {#if log}<dialog use:modal onclose={() => (log = false)} aria-label="Decision ledger">
        <header>
          <h2>Strategic decision ledger</h2>
          <button onclick={() => (log = false)}>Close</button>
        </header>
        <p>{s.workspaceId} · {s.channelRef} · Fictional records in chronological order</p>
        {#each s.log as e}<div class="st-line">
            <small>{e.at.slice(0, 10)}</small><b>{e.kind} · {e.target}</b><span
              >{e.reason} <small>{e.refs.join(' · ')}</small></span
            >
          </div>{/each}
        {#each [...s.decisions, ...s.rejected, ...s.history, ...s.objectives] as r}
          <details>
            <summary
              >{ref(r)} · {r.status}
              {#if 'plan' in r}
                · {evaluateDecisionFreshness(q, r).reason}{/if}</summary
            >
            <pre>{JSON.stringify(r, null, 2)}</pre>
          </details>
        {/each}
      </dialog>{/if}
  {:else}<p class="st-card">
      {#if scopeCtx.scoped}
        No connected YouTube channel in {scopeCtx.workspace.name} yet. Create a credential-free local
        channel in Channels first — Strategy never substitutes foreign demo doctrine or fabricated economics.
      {:else}
        No accessible YouTube channels in this workspace. Choose another workspace to continue.
      {/if}
    </p>{/if}
</div>
