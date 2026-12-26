<script lang="ts">
  import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-svelte';
  import type { HomeActivityItem, HomeWeeklyDigest } from '$lib/workspaces/home-command-center';

  let {
    activity,
    sinceAway,
    weeklyDigest,
    personalWins,
  }: {
    activity: readonly HomeActivityItem[];
    sinceAway: {
      readonly available: boolean;
      readonly checkpointIso: string | null;
      readonly items: readonly HomeActivityItem[];
    };
    weeklyDigest: HomeWeeklyDigest;
    personalWins: {
      readonly hasEvidence: boolean;
      readonly decisionsReviewed: number;
      readonly integrityChecks: number;
      readonly scheduleCommits: number;
      readonly reviewStreakDays: number;
    };
  } = $props();

  // Optional on-demand Workspace Theater (strictly read-only chronological replay of recorded events)
  let theaterOpen = $state(false);
  let theaterIdx = $state(0);
  let theaterPlaying = $state(false);

  // Chronological oldest -> newest for replay
  let chronological = $derived([...activity].reverse());
  let currentFrame = $derived(
    chronological[Math.min(theaterIdx, Math.max(0, chronological.length - 1))] ?? null,
  );

  $effect(() => {
    if (!theaterOpen || !theaterPlaying || chronological.length <= 1) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const intervalMs = reduced ? 1600 : 900;
    const timer = setInterval(() => {
      if (theaterIdx + 1 >= chronological.length) {
        theaterPlaying = false;
      } else {
        theaterIdx += 1;
      }
    }, intervalMs);
    return () => clearInterval(timer);
  });

  function toggleTheater() {
    theaterOpen = !theaterOpen;
    theaterPlaying = false;
    theaterIdx = Math.max(0, chronological.length - 1);
  }
</script>

<section class="vp-panel vp-panel-body" aria-label="Activity Mirror and Weekly Digest">
  <div class="vp-head">
    <h2>Activity Mirror &amp; Weekly Digest</h2>
    <div class="vp-actions">
      <span class="vp-chip tabular">
        {weeklyDigest.startDay} → {weeklyDigest.endDay} ({weeklyDigest.displayZone})
      </span>
      {#if chronological.length > 0}
        <button
          type="button"
          class="vp-secondary compact-btn"
          aria-expanded={theaterOpen}
          onclick={toggleTheater}
        >
          {theaterOpen ? 'Close Theater' : 'Workspace Theater'}
        </button>
      {/if}
    </div>
  </div>

  <div class="act-summary-bar">
    <span class="vp-chip tabular">7d recorded: {weeklyDigest.movedCount}</span>
    <span class="vp-chip tabular">Verified decisions: {weeklyDigest.verifiedDecisionsCount}</span>
    <span class="vp-chip tabular">Open blockers: {weeklyDigest.openBlockersCount}</span>
    {#if personalWins.hasEvidence}
      <span class="vp-chip tabular">{personalWins.decisionsReviewed} review receipt(s)</span>
      <span class="vp-chip tabular">{personalWins.integrityChecks} contract check(s)</span>
      <span class="vp-chip tabular">{personalWins.scheduleCommits} schedule commit(s)</span>
      {#if personalWins.reviewStreakDays > 0}
        <span class="vp-chip tabular">{personalWins.reviewStreakDays}-day review streak</span>
      {/if}
    {/if}
  </div>

  <div class="vp-banner" role="status">
    {#if !sinceAway.available}
      <span>
        <strong>Since you were away:</strong> First recorded visit in this browser — showing current-session
        timestamped events only.
      </span>
    {:else if sinceAway.items.length > 0}
      <span dir="auto">
        <strong
          >Since your last visit ({sinceAway.checkpointIso?.slice(0, 16).replace('T', ' ')} UTC):</strong
        >
        {sinceAway.items.length} recorded event(s) — latest: {sinceAway.items[0].title}.
      </span>
    {:else}
      <span>
        <strong>Since your last visit:</strong> No new timestamped events recorded since
        {sinceAway.checkpointIso?.slice(0, 16).replace('T', ' ')} UTC.
      </span>
    {/if}
  </div>

  {#if theaterOpen && currentFrame}
    <div class="theater-box" role="region" aria-label="Workspace Theater recorded replay">
      <div class="vp-head">
        <h3>Workspace Theater (read-only recorded replay)</h3>
        <span class="vp-chip tabular">Event {theaterIdx + 1} / {chronological.length}</span>
      </div>
      <div class="theater-frame">
        <div class="vp-actions">
          <span class="vp-chip">{currentFrame.sourceOwner}</span>
          <span class="vp-chip">{currentFrame.evidenceKind}</span>
          <time class="tabular" datetime={currentFrame.timestampIso}
            >{currentFrame.timestampIso}</time
          >
        </div>
        <strong dir="auto">{currentFrame.title}</strong>
        <p class="vp-note" dir="auto">{currentFrame.detail}</p>
      </div>
      <div class="theater-controls">
        <button
          type="button"
          class="vp-secondary compact-btn"
          disabled={theaterIdx <= 0}
          aria-label="Previous recorded event"
          onclick={() => {
            theaterPlaying = false;
            theaterIdx = Math.max(0, theaterIdx - 1);
          }}
        >
          <ChevronLeft size={14} />
        </button>
        <button
          type="button"
          class="vp-secondary compact-btn"
          aria-label={theaterPlaying ? 'Pause replay' : 'Play replay'}
          onclick={() => (theaterPlaying = !theaterPlaying)}
        >
          {#if theaterPlaying}<Pause size={14} />{:else}<Play size={14} />{/if}
          <span>{theaterPlaying ? 'Pause' : 'Play'}</span>
        </button>
        <button
          type="button"
          class="vp-secondary compact-btn"
          disabled={theaterIdx >= chronological.length - 1}
          aria-label="Next recorded event"
          onclick={() => {
            theaterPlaying = false;
            theaterIdx = Math.min(chronological.length - 1, theaterIdx + 1);
          }}
        >
          <ChevronRight size={14} />
        </button>
        <input
          type="range"
          min="0"
          max={Math.max(0, chronological.length - 1)}
          aria-label="Replay event timeline position"
          bind:value={theaterIdx}
        />
        {#if currentFrame.href}
          <a class="vp-secondary compact-btn" href={currentFrame.href}>Open source</a>
        {/if}
      </div>
      <p class="vp-note">
        Displays recorded audit and evidence timestamps only. Does not restore or reconstruct
        earlier workspace state snapshots.
      </p>
    </div>
  {/if}

  {#if activity.length}
    <div class="act-list" role="list" aria-label="Recorded timestamped activity">
      {#each activity.slice(0, 10) as ev (ev.id)}
        <div class="vp-row" role="listitem">
          <span class="vp-chip">{ev.kind}</span>
          <span class="vp-chip" data-evidence={ev.evidenceKind}>{ev.evidenceKind}</span>
          <span class="vp-grow">
            <strong dir="auto">{ev.title}</strong>
            <small dir="auto"
              >{ev.detail} ·
              <time class="tabular" datetime={ev.timestampIso}>{ev.localDay}</time></small
            >
          </span>
          {#if ev.href}
            <a class="vp-secondary" href={ev.href}>
              <span>Open</span>
              <ArrowRight size={14} />
            </a>
          {/if}
        </div>
      {/each}
    </div>
  {:else}
    <p class="vp-empty">
      No timestamped activity recorded yet. Real entries appear as contracts are audited, approvals
      reviewed, Calendar windows committed, or delivery evidence recorded.
    </p>
  {/if}
</section>

<style>
  .act-summary-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 10px;
  }
  .theater-box {
    margin: 12px 0;
    padding: 12px;
    border: 1px solid var(--vp-hair);
    border-radius: 10px;
    background: light-dark(var(--bg-overlay), #0d1f28);
    display: grid;
    gap: 10px;
  }
  .theater-box h3 {
    margin: 0;
    font-size: 13.5px;
  }
  .theater-frame {
    display: grid;
    gap: 4px;
  }
  .theater-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .theater-controls input[type='range'] {
    flex: 1 1 160px;
  }
  .compact-btn {
    padding: 4px 9px;
    font-size: 12px;
  }
  .tabular {
    font-variant-numeric: tabular-nums;
  }
</style>
