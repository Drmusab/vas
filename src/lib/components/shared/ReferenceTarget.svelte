<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import { productionSession } from '$lib/integration/session';
  import { readLink } from '$lib/integration/links';
  import { researchSpaces } from '$lib/integration/research-spaces.svelte';
  import { storySpaces } from '$lib/integration/story-spaces.svelte';
  import { productionSpaces } from '$lib/integration/production-spaces.svelte';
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
      const portalWs = findWorkspace(registry.data, r.workspaceId);
      const portalProj = portalWs
        ? findProject(registry.data, { workspaceId: portalWs.workspaceId, projectId: r.projectId })
        : undefined;
      const isPortalDeepLink = Boolean(
        portalWs &&
        !portalWs.archived &&
        portalProj &&
        !portalProj.archived &&
        to.url.searchParams.has('project'),
      );
      if (kind === 'section' || kind === 'block') {
        const targetScript = isPortalDeepLink ? registry.scriptFor(session, portalProj!) : c.script;
        const s = targetScript.d.sections.find(
          (s) => s.id === id || s.blocks.some((b) => b.id === id),
        );
        if (s) {
          targetScript.resetFilters();
          targetScript.select(s.id, kind === 'block' ? id : undefined);
        }
      }
      if (kind === 'panel') {
        const targetBoard = isPortalDeepLink
          ? productionSpaces(session).storyboardFor(portalWs!, portalProj!)
          : c.board;
        targetBoard.resetFilters();
        targetBoard.select(id);
      }
      if (kind === 'shot') {
        const targetShots = isPortalDeepLink
          ? productionSpaces(session).shotListFor(portalWs!, portalProj!)
          : c.shots;
        if (!isPortalDeepLink) targetShots.switch('valley');
        const shot = targetShots.plan.shots.find((s) => s.id === id);
        if (shot) {
          targetShots.chooseScene(shot.scene);
          targetShots.reset();
          targetShots.select(id);
        }
      }
      if (['requirement', 'package', 'deliverable'].includes(kind)) {
        const targetBp = isPortalDeepLink
          ? productionSpaces(session).blueprintFor(portalWs!, portalProj!)
          : c.blueprint;
        if (!isPortalDeepLink && targetBp.session !== 'documentary')
          targetBp.switchProject('documentary');
        targetBp.switchView(
          kind === 'package'
            ? 'Work packages'
            : kind === 'deliverable'
              ? 'Deliverables'
              : 'Requirements',
        );
        targetBp.select(id);
      }
      if (kind === 'item') {
        const targetRw = isPortalDeepLink
          ? productionSpaces(session).runwayFor(portalWs!, portalProj!)
          : c.runway;
        targetRw.locate(id);
      }
      if (kind === 'schedule') {
        const targetRw = isPortalDeepLink
          ? productionSpaces(session).runwayFor(portalWs!, portalProj!)
          : c.runway;
        targetRw.open('Revision history');
      }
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
