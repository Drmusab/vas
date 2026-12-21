<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import { productionSession } from '$lib/integration/session';
  import { readLink } from '$lib/integration/links';
  import { researchSpaces } from '$lib/integration/research-spaces.svelte';
  import { storySpaces } from '$lib/integration/story-spaces.svelte';
  import { resolve } from '$lib/integration/review';
  import { findProject, findWorkspace } from '$lib/workspaces/catalog';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  const session = productionSession();
  const registry = workspaceRegistry(session);
  let message = $state(''),
    serial = 0;
  afterNavigate(async ({ to }) => {
    const token = ++serial;
    message = '';
    if (!to) return;
    try {
      const r = readLink(to.url);
      if (!r) return;
      const { Connections } = await import('$lib/integration/owners.svelte');
      if (token !== serial) return;
      const c = new Connections(session),
        kind = r.entityType,
        id = r.entityId;
      if (kind === 'source' || kind === 'claim') {
        if (r.workspaceId === 'vas-workspace') c.research.hydrate();
      }
      if (
        (kind === 'section' || kind === 'block') &&
        (r.workspaceId === 'VAS'
          ? ['valley', 'tutorial', 'blank']
          : r.workspaceId === 'vas-workspace'
            ? ['ct', 'vsa']
            : []
        ).includes(r.projectId)
      )
        c.script.switchProject(r.projectId);
      if (
        kind === 'panel' &&
        r.workspaceId === 'VAS' &&
        ['valley', 'tutorial'].includes(r.projectId)
      )
        c.board.switch(r.projectId);
      const state = resolve(c.rows(r), r);
      if (state === 'Missing reference' || state === 'Invalid reference')
        throw Error(state + ' · ' + id + ' in ' + r.workspaceId + ' / ' + r.projectId);
      if (kind === 'source' || kind === 'claim') {
        const spaces = researchSpaces(session);
        spaces.open(r.workspaceId, r.projectId);
        const targetResearch = spaces.find(r.workspaceId);
        if (targetResearch.data.projects.some((p) => p.id === r.projectId)) {
          targetResearch.switchProject(r.projectId);
        }
        if (kind === 'source') targetResearch.selectSource(id);
        else targetResearch.selectClaim(id);
      }
      if (kind === 'beat') {
        const ws = findWorkspace(registry.data, r.workspaceId);
        const proj = ws
          ? findProject(registry.data, { workspaceId: ws.workspaceId, projectId: r.projectId })
          : undefined;
        if (ws && !ws.archived && proj && !proj.archived && to.url.searchParams.has('project')) {
          storySpaces(session).narrativeFor(ws, proj).selectBeat(id);
        } else {
          c.narrative.switchDataset('narrative-' + r.projectId);
          c.narrative.selectBeat(id);
        }
      }
      if (kind === 'section' || kind === 'block') {
        const s = c.script.d.sections.find((s) => s.id === id || s.blocks.some((b) => b.id === id));
        if (s) {
          c.script.resetFilters();
          c.script.select(s.id, kind === 'block' ? id : undefined);
        }
      }
      if (kind === 'panel') {
        c.board.resetFilters();
        c.board.select(id);
      }
      if (kind === 'shot') {
        c.shots.switch('valley');
        const shot = c.shots.plan.shots.find((s) => s.id === id)!;
        c.shots.chooseScene(shot.scene);
        c.shots.reset();
        c.shots.select(id);
      }
      if (['requirement', 'package', 'deliverable'].includes(kind)) {
        if (c.blueprint.session !== 'documentary') c.blueprint.switchProject('documentary');
        c.blueprint.switchView(
          kind === 'package'
            ? 'Work packages'
            : kind === 'deliverable'
              ? 'Deliverables'
              : 'Requirements',
        );
        c.blueprint.select(id);
      }
      if (kind === 'item') c.runway.locate(id);
      if (kind === 'schedule') c.runway.open('Revision history');
      message = state + ' · ' + r.module + ' · ' + id + ' @ ' + r.revisionId;
    } catch (e) {
      message = e instanceof Error ? e.message : 'Reference unavailable.';
    }
  });
</script>

{#if message}<p class="pp-reference-status" role="status">{message}</p>{/if}

<style>
  .pp-reference-status {
    padding: 0.55rem 0.85rem;
    margin: 0;
    color: var(--text, #e2f0f2);
    background: var(--panel, #10222b);
    border-bottom: 1px solid var(--border, #38535c);
    overflow-wrap: anywhere;
  }
</style>
