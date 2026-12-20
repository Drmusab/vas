<script lang="ts">
  import {
    BookOpen,
    Lightbulb,
    FlaskConical,
    ShieldCheck,
    ChartColumn,
    Compass,
    GitFork,
    ArrowRight,
    Network,
  } from 'lucide-svelte';
  import { researchSkills } from '$lib/ai-system/registry.generated';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import { validateCompetitorObservation } from '$lib/channels/engine';
  import { can, evaluateSourcePolicy } from '$lib/channels/competitors/registry';
  import { actions, selectedPacket, date } from '$lib/channels/competitors/domain';
  import { adapt, transition, packetIssues } from '$lib/channels/competitors/transfer';
  import { go, type Props } from '$lib/channels/competitors/selectors';
  let { c, m, d, small }: Props = $props();
  const s = channelsWorkspace();
  const links = [
    ['Idea Lab', Lightbulb],
    ['Strategy', Compass],
    ['Analyze → Experiments', ChartColumn],
    ['Analyze → Learning', BookOpen],
    ['Research Lab', FlaskConical],
    ['Analyze → Opportunities', Network],
  ] as const;
  const skills = [
    'channel-positioning-uvp-skill',
    'trend-adaptation-skill',
    'creator-experimentation-learning-loop-skill',
  ];
  let packet = $derived(selectedPacket(c)),
    sources = $derived([...m.subjects, ...m.history]),
    obs = $derived(sources.find((o) => o.id === c.subject) ?? m.subjects[0]);
  let source = $state(''),
    note = $state(''),
    kind = $state<'packaging' | 'format' | 'frequency' | 'topic' | 'distribution'>('packaging');
  function record(test = false) {
    if (!m.owner) return;
    if (!test && (!source.trim() || !note.trim())) {
      c.notice = 'Provide a public reference and a dated observation.';
      return;
    }
    const result = s.addPublicCompetitorObservation({
      competitorRef: m.owner.id,
      category: test ? 'public-performance' : kind,
      observation: test ? 'Unsupported private CTR' : note.trim(),
      publicSourceUrl: test ? 'pub-url://demo/guard' : source.trim(),
      privateMetricClaimAttempted: test ? 'CTR' : undefined,
    });
    c.notice = result.summary;
    if (result.outcome === 'public-observation-valid') {
      source = '';
      note = '';
    }
  }
</script>

{#if !small && packet}
  {@const issues = packetIssues(c, packet)}
  <section class="cp-card">
    <div class="cp-row">
      <h2><GitFork />Competitive Intelligence Packet</h2>
      <span class="cp-label">{packet.id} · r{packet.revision}</span><b>{packet.status}</b>
    </div>
    <div class="cp-pair">
      <div class="cp-panel">
        <h3>{packet.source} → {packet.draft.destination}</h3>
        <p>
          {packet.draft.pattern} r{packet.draft.patternRevision} · {packet.draft.run} · {packet
            .draft.signal}
        </p>
        <p>{packet.draft.mechanism}</p>
        <p>{packet.draft.adaptation}</p>
        <p>{packet.draft.audience} · {packet.draft.format} · {packet.draft.assets}</p>
        <p>{packet.draft.experiment}</p>
        <b>{packet.action}</b>
        <small>{packet.limitations.join(' · ')}</small>
      </div>
      <div class="cp-panel">
        <h3>Review · {packet.reviewer ?? 'Pending'}</h3>
        <p>{packet.owners.join(', ')} · {packet.policies.join(', ')}</p>
        <p>
          For · {packet.draft.support.join(', ') || 'Missing'} · Against · {packet.draft.counter.join(
            ', ',
          ) || 'Missing'}
        </p>
        <details>
          <summary>Source chain and revision history</summary>
          <p>{packet.observations.join(', ')}</p>
          {#each c.packets.filter((x) => x.id === packet?.id) as x}<p>
              r{x.revision} · {x.status} · {x.draft.destination} · {x.draft.adaptation} · {x.validation.join(
                ', ',
              )}
            </p>{/each}
        </details>
        {#each issues as issue}<p role="status" class="amber">{issue}</p>{:else}<p class="good">
            Source and review requirements met
          </p>{/each}
      </div>
    </div>
    <div class="cp-row">
      <button onclick={() => go(c, 'Creative Transfer')}>Revise proposal</button>
      {#if packet.status === 'Draft'}<button
          disabled={!!issues.length}
          onclick={() => transition(d, c, 'Under review')}>Submit for review</button
        >
      {:else if packet.status === 'Under review'}<button
          disabled={!!issues.length}
          onclick={() => transition(d, c, 'Ready')}>Approve local packet</button
        >
      {:else if packet.status === 'Ready'}<button
          class="primary"
          disabled={!!issues.length}
          onclick={() => transition(d, c, 'Simulated handoff')}>Confirm simulated handoff</button
        >
      {:else if packet.status === 'Simulated handoff'}<button
          disabled={!!issues.length}
          onclick={() => transition(d, c, 'Accepted')}>Simulate acceptance</button
        >{/if}
      {#if ['Under review', 'Ready', 'Simulated handoff'].includes(packet.status)}<button
          onclick={() => transition(d, c, 'Returned')}>Return for revision</button
        >{/if}
      <small>Reference preview only · no experiment, lesson or decision created</small>
    </div>
    <details>
      <summary>All packet histories</summary>{#each c.packets as item}<p>
          {item.id} r{item.revision} · {item.status} · {item.draft.destination} · {item.action}
        </p>{/each}
    </details>
  </section>{/if}
<section class="cp-card cp-passport">
  <div class="cp-row">
    <h2><ShieldCheck />Coverage Passport</h2>
    {#if small}<button
        class="push"
        aria-label="Inspect provenance"
        onclick={() => go(c, 'Evidence & Handoffs')}><ArrowRight /></button
      >{/if}
  </div>
  <div class="cp-line">Public records<b>{m.visible.length} / {m.subjects.length}</b></div>
  {#if !small}<div class="cp-line">
      Available public counts<b>{m.availableCounts} / {m.subjects.length}</b>
    </div>{/if}
  <div class="cp-line">Tracked profiles<b>{m.tracked.length} / {m.people.length}</b></div>
  <div class="cp-line">Fresh observations<b>{m.fresh.length} / {m.visible.length}</b></div>
  <div class="cp-line">Eligible benchmarks<b>{m.eligible.length} / {m.results.length}</b></div>
  <div class="cp-line">Expired or hidden<b>{m.expired.length}</b></div>
  <div class="cp-line">Private analytics<b class="amber">Restricted</b></div>
  <small>Public sample only · market coverage unknown</small>
  {#if !small}
    <p>
      Freshness limit 21 days · CTR, watch time, retention, revenue, spend, conversions and audience
      overlap unavailable.
    </p>
    {#if obs}
      <select
        aria-label="Inspect observation"
        value={obs.id}
        onchange={(ev) => (c.subject = ev.currentTarget.value)}
        >{#each sources as o}<option value={o.id}>{o.id} · {o.policy}</option>{/each}</select
      >
      <div class="cp-panel">
        <h3>{obs.id} · {obs.policy} · {obs.classification}</h3>
        {#if can(c, obs, 'display')}<p>
            {obs.ref} · {obs.title} · {#if obs.context}{obs.context.value}{:else}{obs.availability} ·
              {obs.views ?? 'Unknown'} public views{/if}
          </p>
          <p>
            {obs.source} · observed {date(obs.observed)} · retrieved {date(obs.retrieved)} · simulated
            snapshot
          </p>{:else}<p>Expired or unavailable · payload withheld</p>{/if}
        <div class="cp-row">
          {#each actions as action}<span class="cp-label" class:amber={!can(c, obs, action)}
              >{action} · {evaluateSourcePolicy(c, obs, action)}</span
            >{/each}
        </div>
        <small
          >{c.policies.find((x) => x.id === obs.policy)?.terms ?? 'No policy'} · derived results require
          explicit computation permission.</small
        >
      </div>
    {/if}
  {/if}
</section>
<section class="cp-card cp-handoffs">
  <h2><GitFork />VAS Handoffs & Skill Bridges</h2>
  {#if m.pattern && m.run}
    <div class="cp-dests">
      {#each links as [name, Icon]}<button onclick={() => adapt(c, m, name)}
          ><Icon />{name.replace('Analyze → ', '')}</button
        >{/each}
    </div>
    <small>Draft from {m.pattern.p.id} · review required</small>
  {:else}<p>Review a pattern and freeze a cohort before drafting.</p>{/if}
  {#if small}<button onclick={() => go(c, 'Evidence & Handoffs')}
      >{packet?.status ?? 'Inspect evidence and skills'} <ArrowRight /></button
    >
  {:else}
    {#each skills as id}<p>
        {id} · {researchSkills.find((x) => x.id === id)?.registryStatus ?? 'Capability gap'}
      </p>{/each}
    <small
      >Registry metadata only. Runtime readiness unverified. No certified competitor comparison or
      confounder tool is bound. Deterministic local rules supply the demo.</small
    >
  {/if}
</section>
{#if !small}
  <section class="cp-card">
    <h2>Public observation ledger</h2>
    {#if m.owner}
      <p>
        Manual notes for {m.owner.displayName}. These unverified records stay outside quantitative
        cohorts.
      </p>
      <div class="cp-row">
        <select aria-label="Competitor observation category" bind:value={kind}
          >{#each ['packaging', 'format', 'frequency', 'topic', 'distribution'] as option}<option
              >{option}</option
            >{/each}</select
        >
        <input
          aria-label="Public source reference"
          placeholder="Public reference"
          bind:value={source}
        />
        <input
          aria-label="Competitor observation text"
          placeholder="Observation"
          bind:value={note}
        />
        <button onclick={() => record()}>Record Public Observation</button>
        <button onclick={() => record(true)}>Test Private CTR Claim (Must Block)</button>
      </div>
      {#each s.workspaceCompetitorObservations.filter((x) => x.competitorRef === m.owner?.id) as x}
        {@const status = validateCompetitorObservation({ observation: x, clockIso: c.now })}
        <p>
          {x.id} · {x.observedAt} · {status.outcome} · {x.observation} · {x.publicSourceRefs.join(
            ' · ',
          )}
        </p>{/each}
    {/if}
  </section>{/if}
