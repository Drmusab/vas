<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import { formatCalendarDay, type AgendaEntry } from '$lib/workspaces/catalog';
  import { portalHref } from '$lib/workspaces/navigation';

  let {
    entries,
    showWorkspace = true,
    emptyText = 'No active dates scheduled. Add a review, recording, deadline, or publication target inside a project.',
  }: {
    entries: AgendaEntry[];
    showWorkspace?: boolean;
    emptyText?: string;
  } = $props();

  function agendaMeta(entry: AgendaEntry): string {
    const parts: string[] = [entry.milestone.kind];
    if (entry.milestone.note) parts.push(entry.milestone.note);
    if (showWorkspace) parts.push(entry.workspaceName);
    return parts.join(' · ');
  }
</script>

{#if entries.length}
  <div class="vp-agenda-list">
    {#each entries as entry (`${entry.workspaceId}:${entry.projectId}:${entry.milestone.id}`)}
      {@const day = formatCalendarDay(entry.milestone.date)}
      <a
        class="vp-agenda-row"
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
    border-top: 1px solid #20343f;
    color: #88a1b1;
    text-align: left;
  }
  .vp-agenda-row:hover strong {
    color: #75dbc9;
  }
  .vp-agenda-row strong {
    font-size: 14px;
    font-weight: 550;
    color: #e4eff1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .vp-agenda-row small {
    font-size: 12px;
    color: #96aebc;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
