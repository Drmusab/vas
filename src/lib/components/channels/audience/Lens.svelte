<script lang="ts">
  import {
    Link2,
    Sparkles,
    FileText,
    ShieldQuestion,
    GitFork,
    Lightbulb,
    ChevronRight,
  } from 'lucide-svelte';
  import { researchSkills } from '$lib/ai-system/registry.generated';
  import Artwork from '../publishing/Artwork.svelte';
  import type { Panel } from '$lib/channels/audience/view';
  import { minutes } from '$lib/channels/audience/view';
  import { publication } from '$lib/channels/audience/context';
  import { attention, recommended } from '$lib/channels/audience/registry';
  import { category } from '$lib/channels/audience/domain';
  let { scope, c, i, compact, go }: Panel & { compact: boolean } = $props();
  let ctx = $derived(publication(scope, i)),
    a = $derived(attention(c, i)),
    k = $derived(category(c, i));
</script>

<div class="au-stack">
  <section class="au-card">
    <div class="au-row">
      <h2><Link2 />Content Context Lens</h2>
      {#if compact}<button
          class="au-push"
          aria-label="Inspect content context"
          onclick={() => go('Content Context')}><ChevronRight /></button
        >{/if}
    </div>
    {#if ctx.pinned}
      <div class="au-cover">
        <Artwork />
        <div>
          <small>Related publication · {ctx.record?.id}</small>
          <h3>{ctx.pinned.payload.metadata.title}</h3>
          <span class="au-chip">{ctx.status} · {ctx.pinned.id}</span>
        </div>
      </div>
      {#if ctx.duration !== null}<div class="au-row">
          <span>00:00</span>
          <div class="au-track"></div>
          {minutes(ctx.duration)} <small>Duration · no media</small>
        </div>{/if}
    {:else}<p class="amber">{ctx.status} · {i.publicationRef ?? 'No explicit publication ID'}</p>
      <p>No verified source excerpt is available for this interaction.</p>{/if}
    <div class="au-line">
      <span>Viewer time</span><strong class:amber={ctx.second !== null}
        >{ctx.explicit ?? ''} {ctx.time}</strong
      >
    </div>
    <div class="au-line">
      <span>Source revision</span><b>{ctx.sources.join(', ') || 'Unresolved'}</b>
    </div>
    <div class="au-line">
      <span>Release claims</span><b
        >{ctx.pinned?.payload.metadata.includedClaimIds.join(', ') || '—'}</b
      >
    </div>
    {#if !compact}
      <p>
        Candidate publications · {ctx.refs.join(', ') || 'None'} · exact external ID {i.externalPublicationId ??
          'unavailable'}
      </p>
      <p>
        Expected {i.expectedRevision ?? 'unknown'} · registry {ctx.record
          ?.releasePackageRevisionRef ?? 'unresolved'} · verified {ctx.record?.lastVerifiedAt ??
          '—'}
      </p>
      <p>
        {ctx.story?.title} · latest story {ctx.story?.latestAvailableRevisionId ?? '—'} · {ctx
          .pinned?.payload.intent.distributionPlanRevisionRef}
      </p>
      <p>Assets · {ctx.pinned?.payload.intent.assetRevisionRefs.join(', ') || '—'}</p>
      <div class="au-box">
        <h3><FileText />Published wording · {ctx.evidence ?? 'no current evidence'}</h3>
        <p>{ctx.quote}</p>
        <p>{ctx.pinned?.payload.metadata.includedQualifications.join(' ')}</p>
      </div>
      <p>
        Claim IDs describe the release. No individual claim or media segment has been verified
        against the viewer’s statement.
      </p>
      <a href="/channels/publishing">Inspect Publishing records →</a>
    {/if}
  </section>
  <section class="au-card">
    <h2><Sparkles />Community Advisor</h2>
    <small>Fixture guidance · human review required</small>
    <button class="au-advice" onclick={() => go('Response Review')}
      ><ShieldQuestion />{a.unknown
        ? 'Reconcile first. An earlier attempt has no result.'
        : a.answered
          ? 'Review prior responses to avoid a duplicate.'
          : ctx.current
            ? 'Check the wording against the published description.'
            : 'Hold factual claims until a source is reviewed.'}<span class="au-chip amber"
        >{a.priority}</span
      ></button
    >
    <button class="au-advice" onclick={() => go('Feedback Bridge')}
      ><GitFork />Review for {recommended(k)} · {a.reason}<ChevronRight /></button
    >
    <button class="au-advice" onclick={() => go('Conversation Review')}
      ><Lightbulb />{i.visibility === 'Private'
        ? 'Keep identifying details local.'
        : k === 'Disagreement'
          ? 'Retain criticism and investigate the explanation.'
          : ctx.explicit
            ? 'Check the timestamp before proposing a correction.'
            : 'Read the full thread before drafting.'}<ChevronRight /></button
    >
    {#if !compact}
      <details>
        <summary>Recommendation basis & Skills Map</summary>
        <p>
          {i.id} r{i.revision} · {a.reason} · {ctx.evidence ?? 'No supported citation'}. Alternative
          actions include local notes and a watch flag. Recheck when the thread changes or retention
          expires on {i.retainUntil}.
        </p>
        {#each researchSkills.filter( (x) => ['story-comment-mining-skill', 'loyalty-loop-architect-skill', 'topic-from-daily-pain-skill', 'audience-sentiment-simulator-skill', 'story-analytics-feedback-skill'].includes(x.id) ) as skill}
          <p>{skill.id} · {skill.registryStatus} · metadata only</p>
        {/each}
      </details>
      <p>
        Untrusted input · no AI context transfer or memory promotion. Signals from one viewer cannot
        establish demand.
      </p>{/if}
  </section>
</div>
