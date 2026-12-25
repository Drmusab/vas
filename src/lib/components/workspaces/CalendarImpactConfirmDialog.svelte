<script lang="ts">
  import { AlertTriangle, CheckCircle2, Clock3, ShieldAlert, X } from 'lucide-svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { CalendarAlternativeSlot, CalendarScheduleImpactPreview } from '$lib/calendar/model';
  import { convertInstantToZones } from '$lib/calendar/time';

  let {
    title,
    subtitle,
    confirmLabel = 'Confirm schedule change',
    preview,
    displayZone,
    error = '',
    onclose,
    onconfirm,
    onselectalternative,
  }: {
    title: string;
    subtitle: string;
    confirmLabel?: string;
    preview: CalendarScheduleImpactPreview;
    displayZone: string;
    error?: string;
    onclose: () => void;
    onconfirm: () => void;
    onselectalternative?: (alt: CalendarAlternativeSlot) => void;
  } = $props();

  function formatScheduleSummary(
    schedule: CalendarScheduleImpactPreview['previousSchedule'],
  ): string {
    if (!schedule) return 'Unscheduled';
    if (schedule.kind === 'date-only') return `${schedule.day} (date-only)`;
    if (schedule.kind === 'unscheduled') return 'Unscheduled';
    const utcIso = schedule.kind === 'fixed-instant' ? schedule.utcIso : schedule.selectedUtcIso;
    if (!utcIso) {
      const wallLabel = schedule.kind === 'fixed-instant' ? schedule.localIso : schedule.wallIso;
      return `${wallLabel} (${schedule.schedulingZone} · unresolved)`;
    }
    const conv = convertInstantToZones(utcIso, [displayZone, 'UTC']);
    const primary = conv[0];
    const utc = conv[1];
    if (!primary || !primary.localIso) return utcIso;
    const utcSuffix =
      utc && utc.localIso && primary.zone !== 'UTC' ? ` · ${utc.localIso.slice(11, 16)}Z` : '';
    return `${primary.localIso.slice(0, 16).replace('T', ' ')} ${primary.zone} (UTC${primary.offsetLabel ?? ''})${utcSuffix}`;
  }
</script>

<dialog
  use:modal
  oncancel={onclose}
  aria-labelledby="cal-impact-title"
  class="impact-confirm-dialog"
>
  <header>
    <div>
      <h2 id="cal-impact-title">{title}</h2>
      <p dir="auto">{subtitle}</p>
    </div>
    <button
      type="button"
      class="vp-secondary close"
      aria-label="Close impact preview"
      onclick={onclose}
    >
      <X size={17} />
    </button>
  </header>

  <div class="impact-body">
    <div class="impact-status-row">
      <span class="impact-pill" class:blocked={!preview.canCommit}>
        {#if preview.canCommit}
          <CheckCircle2 size={14} /> Ready to commit
        {:else}
          <ShieldAlert size={14} /> Blocked — cannot commit
        {/if}
      </span>
      <span class="impact-op">{preview.operation}</span>
    </div>

    <dl class="impact-diff" aria-label="Schedule before and after">
      <div>
        <dt>Current schedule</dt>
        <dd class="tabular">{formatScheduleSummary(preview.previousSchedule)}</dd>
      </div>
      <div>
        <dt>Proposed schedule</dt>
        <dd class="tabular">{formatScheduleSummary(preview.proposedSchedule)}</dd>
      </div>
    </dl>

    {#if preview.validation.hardBlockers.length > 0}
      <section class="impact-group block" role="alert" aria-label="Blocking validation issues">
        <h3><ShieldAlert size={14} /> Hard blockers ({preview.validation.hardBlockers.length})</h3>
        <ul>
          {#each preview.validation.hardBlockers as item (item.code + item.summary)}
            <li>
              <strong>{item.code}</strong>: {item.summary}
              {#if item.remediation}<small>{item.remediation}</small>{/if}
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if preview.invalidatedAuthorizationIds.length > 0}
      <section class="impact-group warn" aria-label="Affected authorizations">
        <h3>
          <AlertTriangle size={14} /> Authorizations that will be invalidated ({preview
            .invalidatedAuthorizationIds.length})
        </h3>
        <p class="tabular">
          {preview.invalidatedAuthorizationIds.join(', ')} — fresh human authorization will be required
          before handoff.
        </p>
      </section>
    {/if}

    {#if preview.affectedReleaseRevisionRefs.length > 0 || preview.affectedDependencyRefs.length > 0}
      <section class="impact-group info" aria-label="Affected references">
        <h3><Clock3 size={14} /> Affected references</h3>
        {#if preview.affectedReleaseRevisionRefs.length > 0}
          <p>
            Release revisions: <code class="tabular"
              >{preview.affectedReleaseRevisionRefs.join(', ')}</code
            >
          </p>
        {/if}
        {#if preview.affectedDependencyRefs.length > 0}
          <p>
            Dependencies: <code class="tabular">{preview.affectedDependencyRefs.join(', ')}</code>
          </p>
        {/if}
      </section>
    {/if}

    {#if preview.validation.advisoryWarnings.length > 0}
      <section class="impact-group warn" aria-label="Advisory warnings">
        <h3>
          <AlertTriangle size={14} /> Advisory warnings ({preview.validation.advisoryWarnings
            .length})
        </h3>
        <ul>
          {#each preview.validation.advisoryWarnings as item (item.code + item.summary)}
            <li>{item.summary}</li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if preview.validation.unknowns.length > 0}
      <section class="impact-group info" aria-label="Unknown data notices">
        <h3>Unknown / unverified constraints ({preview.validation.unknowns.length})</h3>
        <ul>
          {#each preview.validation.unknowns as item (item.code + item.summary)}
            <li>{item.summary}</li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if preview.suggestedAlternatives.length > 0 && onselectalternative}
      <section class="impact-alts" aria-label="Validated alternative slots">
        <h3>Suggested alternatives (explicit selection required)</h3>
        <div class="alt-list">
          {#each preview.suggestedAlternatives as alt (alt.startUtcIso)}
            <button
              type="button"
              class="vp-secondary alt-choice"
              onclick={() => onselectalternative?.(alt)}
            >
              <span class="tabular">{alt.label}</span>
              <small>{alt.reason}</small>
            </button>
          {/each}
        </div>
      </section>
    {/if}

    <p class="atomicity-note">{preview.atomicityNotice}</p>
    {#if error}<p class="impact-error" role="alert">{error}</p>{/if}
  </div>

  <footer>
    <button type="button" class="vp-secondary" onclick={onclose}>Cancel</button>
    <button type="button" class="vp-primary" disabled={!preview.canCommit} onclick={onconfirm}>
      {confirmLabel}
    </button>
  </footer>
</dialog>

<style>
  .impact-confirm-dialog {
    color: var(--text-primary);
    background: light-dark(var(--bg-elevated), #11232d);
    border: 1px solid light-dark(var(--border), #365360);
    border-radius: 14px;
    width: min(560px, 94vw);
    max-height: 90dvh;
    margin: auto;
    padding: 18px 20px;
    overflow-y: auto;
  }
  .impact-confirm-dialog::backdrop {
    background: rgb(5 12 18 / 72%);
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
    margin-bottom: 14px;
  }
  header h2 {
    margin: 0;
    font-size: 17px;
  }
  header p {
    margin: 4px 0 0;
    font-size: 12.5px;
    color: var(--text-muted);
  }
  .close {
    padding: 6px;
  }
  .impact-body {
    display: grid;
    gap: 12px;
  }
  .impact-status-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .impact-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 600;
    padding: 4px 10px;
    border-radius: 999px;
    color: light-dark(oklch(0.4 0.1 174), #7ae3c8);
    background: light-dark(oklch(0.94 0.03 174), #133534);
    border: 1px solid light-dark(oklch(0.72 0.08 174), #2d6a62);
  }
  .impact-pill.blocked {
    color: light-dark(oklch(0.45 0.14 22), #ffb4bc);
    background: light-dark(oklch(0.95 0.03 22), #3b1c22);
    border-color: light-dark(oklch(0.7 0.12 22), #84414d);
  }
  .impact-op {
    font-size: 11px;
    color: var(--text-muted);
    font-family: var(--font-mono, ui-monospace, monospace);
  }
  .impact-diff {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin: 0;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid light-dark(var(--border), #28414e);
    background: light-dark(var(--bg-overlay), #0d1c25);
  }
  .impact-diff dt {
    font-size: 11px;
    color: var(--text-muted);
    margin-bottom: 4px;
  }
  .impact-diff dd {
    margin: 0;
    font-size: 12.5px;
    font-weight: 560;
    overflow-wrap: anywhere;
  }
  .tabular {
    font-variant-numeric: tabular-nums;
  }
  .impact-group {
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid light-dark(var(--border), #28414e);
    display: grid;
    gap: 6px;
    font-size: 12.5px;
  }
  .impact-group h3 {
    margin: 0;
    font-size: 12.5px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .impact-group ul {
    margin: 0;
    padding-inline-start: 18px;
    display: grid;
    gap: 4px;
  }
  .impact-group li small {
    display: block;
    color: var(--text-muted);
  }
  .impact-group.block {
    border-color: light-dark(oklch(0.7 0.12 22), #7a3b47);
    background: light-dark(oklch(0.96 0.02 22), #2d171d);
  }
  .impact-group.warn {
    border-color: light-dark(oklch(0.72 0.08 82), #6e5730);
    background: light-dark(oklch(0.96 0.02 82), #282114);
  }
  .impact-group.info {
    background: light-dark(var(--bg-overlay), #0f202a);
  }
  .impact-alts {
    display: grid;
    gap: 8px;
  }
  .impact-alts h3 {
    margin: 0;
    font-size: 12.5px;
  }
  .alt-list {
    display: grid;
    gap: 6px;
  }
  .alt-choice {
    justify-content: flex-start;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    text-align: start;
    white-space: normal;
  }
  .alt-choice small {
    font-size: 11px;
    color: var(--text-muted);
    font-weight: 400;
  }
  .atomicity-note {
    margin: 0;
    font-size: 11.5px;
    color: var(--text-muted);
    line-height: 1.5;
  }
  .impact-error {
    margin: 0;
    padding: 8px 10px;
    border-radius: 8px;
    font-size: 12.5px;
    color: light-dark(oklch(0.45 0.14 22), #ffb4bc);
    background: light-dark(oklch(0.96 0.02 22), #361920);
    border: 1px solid light-dark(oklch(0.7 0.12 22), #7c3c48);
  }
  footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid light-dark(var(--border), #243b46);
  }
  @media (max-width: 560px) {
    .impact-diff {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
