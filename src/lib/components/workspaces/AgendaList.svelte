<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import { formatCalendarDay, type AgendaEntry } from '$lib/workspaces/catalog';
  import { portalHref } from '$lib/workspaces/navigation';
  import type { RunwayCalendarEntry } from '$lib/workspaces/runway-calendar';

  let {
    entries,
    runwayEntries = [],
    showWorkspace = true,
    emptyText = 'No active dates scheduled. Add a review, recording, deadline, or publication target inside a project.',
  }: {
    entries: AgendaEntry[];
    runwayEntries?: RunwayCalendarEntry[];
    showWorkspace?: boolean;
    emptyText?: string;
  } = $props();

  type CombinedEntry =
    | { kind: 'portal'; date: string; key: string; entry: AgendaEntry }
    | { kind: 'runway'; date: string; key: string; entry: RunwayCalendarEntry };

  let combined = $derived.by<CombinedEntry[]>(() => {
    const items: CombinedEntry[] = [
      ...entries.map((entry) => ({
        kind: 'portal' as const,
        date: entry.milestone.date,
        key: `portal:${entry.workspaceId}:${entry.projectId}:${entry.milestone.id}`,
        entry,
      })),
      ...runwayEntries.map((entry) => ({
        kind: 'runway' as const,
        date: entry.date,
        key: `runway:${entry.workspaceId}:${entry.projectId}:${entry.id}`,
        entry,
      })),
    ];
    return items.sort(
      (a, b) =>
        a.date.localeCompare(b.date) || (a.kind === b.kind ? 0 : a.kind === 'portal' ? -1 : 1),
    );
  });

  function agendaMeta(entry: AgendaEntry): string {
    const parts: string[] = [entry.milestone.kind];
    if (entry.milestone.note) parts.push(entry.milestone.note);
    if (showWorkspace) parts.push(entry.workspaceName);
    return parts.join(' · ');
  }

  function runwayMeta(entry: RunwayCalendarEntry): string {
    const parts: string[] = [entry.itemKind, entry.title, entry.note];
    if (showWorkspace) parts.push(entry.workspaceName);
    return parts.join(' · ');
  }
</script>

{#if combined.length}
  <div class="vp-agenda-list">
    {#each combined as item (item.key)}
      {@const day = formatCalendarDay(item.date)}
      {#if item.kind === 'portal'}
        {@const entry = item.entry}
        <a
          class="vp-agenda-row"
          data-agenda-source="portal"
          href={portalHref({ workspaceId: entry.workspaceId, projectId: entry.projectId })}
        >
          <time class="vp-date-tile" datetime={entry.milestone.date} title={day.full}>
            <span>{day.month}</span>
            <b>{day.day}</b>
          </time>
          <span class="vp-grow">
            <strong dir="auto">{entry.projectTitle}</strong>
            <small dir="auto">{agendaMeta(entry)}</small>
          </span>
          {#if entry.projectStatus === 'Paused'}
            <span class="vp-badge paused">Paused</span>
          {:else if entry.projectStatus === 'Draft'}
            <span class="vp-badge">Draft</span>
          {/if}
          <ChevronRight size={15} />
        </a>
      {:else}
        {@const entry = item.entry}
        <a
          class="vp-agenda-row vp-agenda-runway"
          data-agenda-source="runway"
          data-readonly="true"
          href={entry.runwayHref}
          title="Read-only Runway overlay — open Production Plan → Runway to edit schedules"
        >
          <time class="vp-date-tile" datetime={entry.date} title={day.full}>
            <span>{day.month}</span>
            <b>{day.day}</b>
          </time>
          <span class="vp-grow">
            <strong dir="auto">{entry.projectTitle}</strong>
            <small dir="auto">{runwayMeta(entry)}</small>
          </span>
          <span class="vp-chip runway">Runway</span>
          <span class="vp-chip">Read-only</span>
          <ChevronRight size={15} />
        </a>
      {/if}
    {/each}
  </div>
{:else}
  <p class="vp-empty">{emptyText}</p>
{/if}

<style>
  .vp-agenda-row {
    display: flex;
    align-items: center;
    gap: 13px;
    width: 100%;
    padding: 13px 0;
    border-top: 1px solid light-dark(var(--border-soft), #20343f);
    color: var(--text-muted);
    text-align: start;
  }
  .vp-agenda-row:hover strong {
    color: light-dark(oklch(0.45 0.1 180.9), #75dbc9);
  }
  .vp-agenda-row strong {
    font-size: 14px;
    font-weight: 550;
    color: var(--text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .vp-agenda-row small {
    font-size: 12px;
    color: var(--text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
