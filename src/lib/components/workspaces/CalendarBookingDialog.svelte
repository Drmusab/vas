<script lang="ts">
  import { untrack } from 'svelte';
  import { CalendarDays, X } from 'lucide-svelte';
  import { modal } from '$lib/components/shared/modal';
  import {
    bookingKinds,
    type CalendarBookingInput,
    type CalendarBookingRef,
    type CalendarBookingKind,
    type CalendarSchedulingWindow,
  } from '$lib/calendar/model';
  import { parseCalendarDay, resolveWallDateTime } from '$lib/calendar/time';
  import { canEdit, type CatalogState, type Workspace } from '$lib/workspaces/catalog';

  let {
    workspace,
    catalog,
    day,
    displayZone,
    booking = null,
    onclose,
    onsave,
    oncancelbooking,
  }: {
    workspace: Workspace;
    catalog: CatalogState;
    day: string;
    displayZone: string;
    booking?: CalendarSchedulingWindow | null;
    onclose: () => void;
    onsave: (input: CalendarBookingInput, ref?: CalendarBookingRef) => void;
    oncancelbooking: (ref: CalendarBookingRef) => void;
  } = $props();

  const initial = untrack(() => ({ booking, day, displayZone }));
  const original = initial.booking;
  const fixed = original?.schedule.kind === 'fixed-instant' ? original.schedule : null;
  const ref: CalendarBookingRef | undefined = original
    ? {
        workspaceId: original.workspaceId,
        projectId: original.projectId,
        windowId: original.id,
        expectedRevision: original.revision,
      }
    : undefined;
  let title = $state(original?.title ?? '');
  let kind = $state<CalendarBookingKind>(original?.bookingKind ?? 'Video production');
  let projectId = $state(original?.projectId ?? '');
  let date = $state(fixed?.localIso.slice(0, 10) ?? initial.day);
  let start = $state(fixed?.localIso.slice(11, 16) ?? '09:00');
  let zone = $state(fixed?.schedulingZone ?? initial.displayZone);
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

  function submit(event: SubmitEvent) {
    event.preventDefault();
    error = '';
    try {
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
        <h2 id="booking-heading">{original ? 'Edit booking' : 'Book a video or activity'}</h2>
        <p dir="auto">{workspace.name} · Appears in global calendar</p>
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
      <label>
        Activity
        <select aria-label="Activity" bind:value={kind}>
          {#each bookingKinds as option}<option value={option}>{option}</option>{/each}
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
    <p class="booking-note">
      This reserves time on your creative calendar. It does not publish content or trigger
      execution.
    </p>
    {#if confirmCancel}<p class="booking-warning">Remove this booking from both calendars?</p>{/if}
    {#if error}<p class="booking-error" role="alert">{error}</p>{/if}
    <footer>
      {#if original}
        <button type="button" class="vp-danger-ghost" onclick={cancelBooking}>
          {confirmCancel ? 'Confirm cancellation' : 'Cancel booking'}
        </button>
      {/if}
      <span class="booking-spacer"></span>
      <button type="button" class="vp-secondary" onclick={onclose}>Close</button>
      <button type="submit" class="vp-primary"
        >{original ? 'Save changes' : 'Create booking'}</button
      >
    </footer>
  </form>
</dialog>

<style>
  .booking-dialog {
    color: #e5eff1;
    background: #11232d;
    border: 1px solid #365360;
    border-radius: 14px;
    width: min(540px, 94vw);
    max-height: 92dvh;
    margin: auto;
    padding: 20px;
    overflow-y: auto;
    box-shadow: 0 24px 80px #0008;
  }
  .booking-dialog::backdrop {
    background: #040d13b8;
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
    color: #a1b7c5;
    font-size: 12px;
  }
  .booking-icon {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border: 1px solid #2c635a;
    border-radius: 9px;
    color: #76d7c4;
    background: #153b3c;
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
    color: #b9cfda;
    font-size: 12px;
    font-weight: 550;
    gap: 5px;
  }
  input,
  select {
    min-width: 0;
    width: 100%;
    height: 37px;
    color: #e5eff1;
    background: #0b1b25;
    border: 1px solid #344b59;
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
    color: #f6c2b7;
    background: #362529;
    font-size: 12px;
  }
  @media (max-width: 480px) {
    .booking-fields {
      grid-template-columns: 1fr;
    }
  }
</style>
