<script lang="ts">
  import { untrack } from 'svelte';
  import { CalendarDays, X } from 'lucide-svelte';
  import { modal } from '$lib/components/shared/modal';
  import {
    bookingKinds,
    type CalendarAlternativeSlot,
    type CalendarBookingInput,
    type CalendarBookingRef,
    type CalendarBookingKind,
    type CalendarDistributionScheduleInput,
    type CalendarScheduleImpactPreview,
    type CalendarSchedulingWindow,
    type DistributionRequestProjection,
  } from '$lib/calendar/model';
  import { parseCalendarDay, resolveWallDateTime } from '$lib/calendar/time';
  import { canEdit, type CatalogState, type Workspace } from '$lib/workspaces/catalog';

  let {
    workspace,
    catalog,
    day,
    displayZone,
    booking = null,
    proposalRequest = null,
    previewImpact,
    previewProposal,
    onclose,
    onsave,
    onpropose,
    oncancelbooking,
  }: {
    workspace: Workspace;
    catalog: CatalogState;
    day: string;
    displayZone: string;
    booking?: CalendarSchedulingWindow | null;
    proposalRequest?: DistributionRequestProjection | null;
    previewImpact?: (
      input: CalendarBookingInput,
      ref?: CalendarBookingRef,
    ) => CalendarScheduleImpactPreview;
    previewProposal?: (input: CalendarDistributionScheduleInput) => CalendarScheduleImpactPreview;
    onclose: () => void;
    onsave: (
      input: CalendarBookingInput,
      ref?: CalendarBookingRef,
      preview?: CalendarScheduleImpactPreview,
    ) => void;
    onpropose?: (
      input: CalendarDistributionScheduleInput,
      preview?: CalendarScheduleImpactPreview,
    ) => void;
    oncancelbooking: (ref: CalendarBookingRef) => void;
  } = $props();

  const initial = untrack(() => ({ booking, proposalRequest, day, displayZone }));
  const original = initial.booking;
  const reqTarget = initial.proposalRequest;
  const fixed = original?.schedule.kind === 'fixed-instant' ? original.schedule : null;
  const ref: CalendarBookingRef | undefined = original
    ? {
        workspaceId: original.workspaceId,
        projectId: original.projectId,
        windowId: original.id,
        expectedRevision: original.revision,
      }
    : undefined;
  let title = $state(original?.title ?? reqTarget?.title ?? '');
  let kind = $state<CalendarBookingKind>(original?.bookingKind ?? 'Video production');
  let projectId = $state(original?.projectId ?? reqTarget?.scope.projectId ?? '');
  let date = $state(fixed?.localIso.slice(0, 10) ?? initial.day);
  let start = $state(fixed?.localIso.slice(11, 16) ?? '09:00');
  let zone = $state(fixed?.schedulingZone ?? reqTarget?.channelTimezone ?? initial.displayZone);
  let duration = $state<number | undefined>(
    original?.permittedWindow && fixed
      ? Math.round(
          (Date.parse(original.permittedWindow.endUtcIso) - Date.parse(fixed.utcIso)) / 60_000,
        )
      : 60,
  );
  let occurrence = $state<'' | 'earlier' | 'later'>(
    fixed && fixed.disambiguation !== 'unique' ? fixed.disambiguation : '',
  );
  let error = $state('');
  let confirmCancel = $state(false);

  let projects = $derived(
    catalog.projects.filter(
      (project) => project.workspaceId === workspace.workspaceId && canEdit(catalog, project),
    ),
  );
  let resolution = $derived.by(() => {
    const parsed = parseCalendarDay(date);
    const parts = /^(\d{2}):(\d{2})$/.exec(start);
    if (!parsed || !parts) return null;
    return resolveWallDateTime(
      { ...parsed, hour: Number(parts[1]), minute: Number(parts[2]) },
      zone,
    );
  });

  let impactPreview = $derived.by<CalendarScheduleImpactPreview | null>(() => {
    if (!title.trim() || !date || !start || !zone) return null;
    if (reqTarget && previewProposal) {
      return previewProposal({
        workspaceId: workspace.workspaceId,
        projectId: reqTarget.scope.projectId,
        calendarRequestRef: reqTarget.calendarRequestRef ?? reqTarget.id,
        intentId: reqTarget.intentId,
        waveRef: reqTarget.waveRef,
        channelRef: reqTarget.channelRef,
        title,
        day: date,
        time: start,
        zone,
        durationMinutes: duration ?? 0,
        ...(occurrence ? { disambiguation: occurrence } : {}),
        expectedPlanRevisionRef: reqTarget.planRevisionRef,
        expectedBindingRevisionRef: reqTarget.bindingRevisionRef,
      });
    }
    if (!reqTarget && previewImpact) {
      return previewImpact(
        {
          workspaceId: workspace.workspaceId,
          projectId: projectId || null,
          title,
          kind,
          day: date,
          time: start,
          zone,
          durationMinutes: duration ?? 0,
          ...(occurrence ? { disambiguation: occurrence } : {}),
        },
        ref,
      );
    }
    return null;
  });

  let showPreviewBox = $derived(
    Boolean(
      impactPreview &&
      (impactPreview.validation.hardBlockers.length > 0 ||
        impactPreview.validation.advisoryWarnings.length > 0 ||
        impactPreview.validation.unknowns.length > 0 ||
        impactPreview.invalidatedAuthorizationIds.length > 0 ||
        impactPreview.suggestedAlternatives.length > 0 ||
        Boolean(reqTarget)),
    ),
  );

  function applyAlternative(alt: CalendarAlternativeSlot) {
    date = alt.day;
    start = alt.time;
    zone = alt.zone;
    occurrence = '';
    error = '';
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    error = '';
    try {
      if (reqTarget && onpropose) {
        onpropose(
          {
            workspaceId: workspace.workspaceId,
            projectId: reqTarget.scope.projectId,
            calendarRequestRef: reqTarget.calendarRequestRef ?? reqTarget.id,
            intentId: reqTarget.intentId,
            waveRef: reqTarget.waveRef,
            channelRef: reqTarget.channelRef,
            title,
            day: date,
            time: start,
            zone,
            durationMinutes: duration ?? 0,
            ...(occurrence ? { disambiguation: occurrence } : {}),
            expectedPlanRevisionRef: reqTarget.planRevisionRef,
            expectedBindingRevisionRef: reqTarget.bindingRevisionRef,
          },
          impactPreview ?? undefined,
        );
        return;
      }
      onsave(
        {
          workspaceId: workspace.workspaceId,
          projectId: projectId || null,
          title,
          kind,
          day: date,
          time: start,
          zone,
          durationMinutes: duration ?? 0,
          ...(occurrence ? { disambiguation: occurrence } : {}),
        },
        ref,
        impactPreview ?? undefined,
      );
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unable to save the booking.';
    }
  }

  function cancelBooking() {
    if (!ref) return;
    if (!confirmCancel) {
      confirmCancel = true;
      return;
    }
    try {
      oncancelbooking(ref);
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unable to cancel the booking.';
    }
  }
</script>

<dialog use:modal oncancel={onclose} aria-labelledby="booking-heading" class="booking-dialog">
  <header>
    <div class="booking-heading">
      <span class="booking-icon"><CalendarDays size={20} /></span>
      <div>
        <h2 id="booking-heading">
          {reqTarget
            ? 'Propose publication window'
            : original
              ? 'Edit booking'
              : 'Book a video or activity'}
        </h2>
        <p dir="auto">
          {reqTarget
            ? `${workspace.name} · Distribution request ${reqTarget.calendarRequestRef ?? reqTarget.source.entityId} (proposal only)`
            : `${workspace.name} · Appears in global calendar`}
        </p>
      </div>
    </div>
    <button type="button" class="vp-secondary close" aria-label="Close booking" onclick={onclose}>
      <X size={18} />
    </button>
  </header>
  <form onsubmit={submit}>
    <label>
      Booking title
      <input
        aria-label="Booking title"
        bind:value={title}
        placeholder="e.g. Record the next episode"
        required
      />
    </label>
    <div class="booking-fields">
      {#if !reqTarget}
        <label>
          Activity
          <select aria-label="Activity" bind:value={kind}>
            {#each bookingKinds as option (option)}<option value={option}>{option}</option>{/each}
          </select>
        </label>
        <label>
          Linked project (optional)
          <select
            aria-label="Linked project"
            bind:value={projectId}
            onchange={() => {
              if (!title.trim())
                title = projects.find((project) => project.projectId === projectId)?.title ?? '';
            }}
          >
            <option value="">Workspace activity</option>
            {#each projects as project (project.projectId)}
              <option value={project.projectId}>{project.title}</option>
            {/each}
          </select>
        </label>
      {/if}
      <label>
        Date
        <input
          type="date"
          aria-label="Booking date"
          bind:value={date}
          oninput={() => (occurrence = '')}
          required
        />
      </label>
      <label>
        Start time
        <input
          type="time"
          aria-label="Start time"
          bind:value={start}
          oninput={() => (occurrence = '')}
          required
        />
      </label>
      <label>
        Duration (minutes)
        <input
          type="number"
          min="1"
          step="1"
          aria-label="Duration in minutes"
          bind:value={duration}
          required
        />
      </label>
      <label>
        Time zone
        <input
          aria-label="Time zone"
          bind:value={zone}
          oninput={() => (occurrence = '')}
          required
          placeholder="Asia/Baghdad"
        />
      </label>
    </div>
    {#if resolution?.kind === 'ambiguous'}
      <label>
        This local time occurs twice. Choose the occurrence.
        <select aria-label="Time occurrence" bind:value={occurrence} required>
          <option value="">Select occurrence</option>
          <option value="earlier">Earlier · UTC{resolution.candidates[0].offsetLabel}</option>
          <option value="later">Later · UTC{resolution.candidates[1].offsetLabel}</option>
        </select>
      </label>
    {:else if resolution?.kind === 'nonexistent'}
      <p class="booking-error" role="alert">
        This local time does not exist in {resolution.zone} (DST spring-forward gap). Choose a valid time
        such as {resolution.previousValid.localIso.slice(11, 16)} or {resolution.nextValid.localIso.slice(
          11,
          16,
        )}.
      </p>
    {:else if resolution?.kind === 'invalid-zone'}
      <p class="booking-error" role="alert">
        Invalid IANA time zone "{resolution.zone}". Enter a valid zone such as UTC, Asia/Baghdad, or
        America/New_York.
      </p>
    {/if}

    {#if showPreviewBox && impactPreview}
      <section class="impact-preview" aria-label="Schedule impact preview">
        <div class="impact-head">
          <strong>Schedule impact preview</strong>
          <span class="impact-badge" class:blocked={!impactPreview.canCommit}>
            {impactPreview.canCommit ? 'Ready to commit' : 'Blocked'}
          </span>
        </div>
        {#each impactPreview.validation.hardBlockers as item (item.code + item.summary)}
          <p class="impact-row block" role="alert">{item.summary}</p>
        {/each}
        {#each impactPreview.validation.advisoryWarnings as item (item.code + item.summary)}
          <p class="impact-row warn">{item.summary}</p>
        {/each}
        {#each impactPreview.validation.unknowns as item (item.code + item.summary)}
          <p class="impact-row unknown">{item.summary}</p>
        {/each}
        {#if impactPreview.invalidatedAuthorizationIds.length > 0}
          <p class="impact-row warn">
            Will invalidate authorizations: {impactPreview.invalidatedAuthorizationIds.join(', ')}.
          </p>
        {/if}
        {#if impactPreview.suggestedAlternatives.length > 0}
          <div class="impact-alts">
            <span>Suggested alternatives (require confirmation):</span>
            {#each impactPreview.suggestedAlternatives as alt (alt.startUtcIso)}
              <button
                type="button"
                class="vp-secondary alt-btn"
                onclick={() => applyAlternative(alt)}
              >
                Use {alt.label}
              </button>
            {/each}
          </div>
        {/if}
        {#if reqTarget || impactPreview.affectedReleaseRevisionRefs.length > 0}
          <p class="impact-note">{impactPreview.atomicityNotice}</p>
        {/if}
      </section>
    {/if}

    <p class="booking-note">
      {reqTarget
        ? 'Creates a proposed canonical window only. Separate explicit confirmation and Publishing authorization remain required.'
        : 'This reserves time on your creative calendar. It does not publish content or trigger execution.'}
    </p>
    {#if confirmCancel}<p class="booking-warning">Remove this booking from both calendars?</p>{/if}
    {#if error}<p class="booking-error" role="alert">{error}</p>{/if}
    <footer>
      {#if original && !reqTarget}
        <button type="button" class="vp-danger-ghost" onclick={cancelBooking}>
          {confirmCancel ? 'Confirm cancellation' : 'Cancel booking'}
        </button>
      {/if}
      <span class="booking-spacer"></span>
      <button type="button" class="vp-secondary" onclick={onclose}>Close</button>
      <button type="submit" class="vp-primary">
        {reqTarget ? 'Propose window' : original ? 'Save changes' : 'Create booking'}
      </button>
    </footer>
  </form>
</dialog>

<style>
  .booking-dialog {
    color: var(--text-primary);
    background: light-dark(var(--bg-elevated), #11232d);
    border: 1px solid light-dark(var(--border), #365360);
    border-radius: 14px;
    width: min(540px, 94vw);
    max-height: 92dvh;
    margin: auto;
    padding: 20px;
    overflow-y: auto;
    box-shadow: 0 24px 80px #0008;
  }
  .booking-dialog::backdrop {
    background: light-dark(oklch(0.54 0.02 235 / 0.722), #040d13b8);
  }
  header,
  .booking-heading,
  footer {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  header {
    justify-content: space-between;
    margin-bottom: 18px;
  }
  h2 {
    font-size: 19px;
    font-weight: 650;
  }
  .booking-heading p,
  .booking-note {
    color: var(--text-muted);
    font-size: 12px;
  }
  .booking-icon {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border: 1px solid light-dark(oklch(0.62 0.06 181.4), #2c635a);
    border-radius: 9px;
    color: light-dark(oklch(0.45 0.097 179.6), #76d7c4);
    background: light-dark(var(--bg-overlay), #153b3c);
    flex-shrink: 0;
  }
  form,
  label {
    display: grid;
    gap: 9px;
    min-width: 0;
  }
  form {
    gap: 14px;
  }
  label {
    color: var(--text-primary);
    font-size: 12px;
    font-weight: 550;
    gap: 5px;
  }
  input,
  select {
    min-width: 0;
    width: 100%;
    height: 37px;
    color: var(--text-primary);
    background: light-dark(var(--bg-elevated), #0b1b25);
    border: 1px solid light-dark(var(--border), #344b59);
    border-radius: 6px;
    padding: 7px 9px;
    font-size: 13px;
  }
  input:focus-visible,
  select:focus-visible {
    outline: 2px solid #76d7c4;
    outline-offset: 1px;
  }
  .booking-fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .impact-preview {
    display: grid;
    gap: 7px;
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #2e4b58);
    background: light-dark(var(--bg-elevated), #0b1c26);
    font-size: 12px;
  }
  .impact-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .impact-badge {
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 11px;
    color: light-dark(oklch(0.45 0.074 182), #9fe7da);
    background: light-dark(var(--bg-overlay), #17403b);
  }
  .impact-badge.blocked {
    color: light-dark(oklch(0.45 0.062 32.1), #f6c2b7);
    background: light-dark(var(--bg-overlay), #362529);
  }
  .impact-row {
    margin: 0;
    padding: 6px 8px;
    border-radius: 5px;
    line-height: 1.35;
  }
  .impact-row.block {
    color: light-dark(oklch(0.45 0.062 32.1), #f6c2b7);
    background: light-dark(var(--bg-overlay), #362529);
  }
  .impact-row.warn {
    color: light-dark(oklch(0.45 0.08 87.3), #f0d79d);
    background: light-dark(var(--bg-overlay), #332c19);
  }
  .impact-row.unknown {
    color: var(--text-primary);
    background: light-dark(var(--bg-overlay), #172a36);
  }
  .impact-alts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    color: var(--text-primary);
    font-size: 11px;
  }
  .alt-btn {
    padding: 4px 8px;
    font-size: 11px;
  }
  .impact-note {
    margin: 0;
    color: var(--text-muted);
    font-size: 11px;
  }
  footer {
    margin-top: 4px;
    flex-wrap: wrap;
  }
  .booking-spacer {
    flex: 1;
  }
  .booking-error,
  .booking-warning {
    padding: 9px;
    border-radius: 6px;
    color: light-dark(oklch(0.45 0.062 32.1), #f6c2b7);
    background: light-dark(var(--bg-overlay), #362529);
    font-size: 12px;
  }
  @media (max-width: 480px) {
    .booking-fields {
      grid-template-columns: 1fr;
    }
  }
</style>
