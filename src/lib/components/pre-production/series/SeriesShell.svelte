<script lang="ts">
  import { onMount, tick, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import Icon from '$lib/components/Icon.svelte';
  import { seriesViews } from '$lib/series/routes';
  import { isSeriesWorkspaceId } from '$lib/series/context';
  import type { SeriesStore } from '$lib/series/series.state.svelte';
  import type { seriesSpaces } from '$lib/integration/series-spaces.svelte';
  import { productionSession } from '$lib/integration/session';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import SeriesCouncil from './SeriesCouncil.svelte';
  import SeriesChangePreviewDialog from './SeriesChangePreviewDialog.svelte';
  import SeriesResearchDialog from './SeriesResearchDialog.svelte';
  import SeriesHandoffDialog from './SeriesHandoffDialog.svelte';
  let {
    store,
    children,
    spaces,
  }: {
    store: SeriesStore;
    children: Snippet;
    spaces: ReturnType<typeof seriesSpaces>;
  } = $props();
  showWorkspace(productionSession().workspaceLabel, () => store.data.workspace.name);
  let hydrated = $state(false),
    councilOpen = $state(false);
  let councilToggle: HTMLButtonElement;
  let current = $derived(
    seriesViews.find((v) => page.url.pathname.endsWith('/' + v.id)) ?? seriesViews[0],
  );
  let proposal = $derived(store.proposals.find((p) => p.id === store.selectedProposalId));
  let reference = $derived(store.references.find((r) => r.id === store.selectedReferenceId));
  let handoff = $derived(store.handoffs.find((h) => h.id === store.selectedHandoffId));
  let impact = $derived(store.impacts.find((i) => i.id === store.selectedImpactId));
  let previewOpen = $derived(Boolean(store.draftPreview || proposal || impact));
  function applyRouteContext(search: string) {
    if (!search) {
      spaces.appliedQuery = '';
      return;
    }
    if (search === spaces.appliedQuery) return;
    const params = new URLSearchParams(search);
    const workspace = params.get('workspace')?.trim();
    if (workspace && isSeriesWorkspaceId(workspace) && workspace !== store.data.workspace.id) {
      spaces.open(workspace);
      return;
    }
    spaces.appliedQuery = search;
    const warnings: string[] = [];
    if (workspace && !isSeriesWorkspaceId(workspace)) {
      warnings.push(
        `Requested workspace "${workspace}" is unavailable; showing ${store.data.workspace.name}.`,
      );
    }
    const series = params.get('series')?.trim();
    const season = params.get('season')?.trim();
    const episode = params.get('episode')?.trim();
    const canon = params.get('canon')?.trim();
    const thread = params.get('thread')?.trim();
    if (series) {
      if (store.data.series.some((item) => item.id === series)) {
        store.selectSeries(series);
      } else {
        warnings.push(
          `Requested series "${series}" is unavailable in ${store.data.workspace.name}.`,
        );
      }
    }
    if (season) {
      if (store.seasons.some((item) => item.id === season)) {
        store.selectSeason(season);
      } else {
        warnings.push(`Requested season "${season}" is unavailable in ${store.series.title}.`);
      }
    }
    if (episode) {
      if (
        store.data.episodes.some((item) => item.id === episode && item.seriesId === store.seriesId)
      ) {
        store.selectEpisode(episode);
      } else {
        const msg = `Requested episode "${episode}" is unavailable in ${store.series.title} (${store.data.workspace.name}). Choose an available episode rather than assuming the first episode matches.`;
        warnings.push(msg);
        store.clearInvalidEpisode(episode, warnings.join(' '));
        return;
      }
    }
    if (canon) {
      if (store.entries.some((item) => item.id === canon)) store.selectCanon(canon);
      else
        warnings.push(`Requested Bible entry "${canon}" is unavailable in ${store.series.title}.`);
    }
    if (thread) {
      if (store.threads.some((item) => item.id === thread)) store.selectThread(thread);
      else warnings.push(`Requested narrative thread "${thread}" is unavailable in this season.`);
    }
    if (warnings.length) {
      store.deepLinkNotice = warnings.join(' ');
    }
  }
  function switchWorkspace(next: 'vas-workspace' | 'medical-media') {
    spaces.appliedQuery = page.url.search;
    if (page.url.search) {
      void goto(page.url.pathname, { replaceState: true, noScroll: true, keepFocus: true });
    }
    spaces.open(next);
  }
  onMount(() => {
    store.hydrate();
    applyRouteContext(page.url.search);
    hydrated = true;
    councilOpen = false;
  });
  $effect(() => {
    if (hydrated) applyRouteContext(page.url.search);
  });
  $effect(() => {
    store.view = current.id;
    store.onNavigate = (view) => {
      void goto(seriesViews.find((v) => v.id === view)!.path, { noScroll: true });
    };
  });
  $effect(() => {
    if (hydrated) store.persist();
  });
  function closeCouncil() {
    councilOpen = false;
    councilToggle?.focus({ preventScroll: true });
  }
  function openCouncil() {
    councilOpen = true;
    void tick().then(() =>
      document
        .querySelector<HTMLButtonElement>('[aria-label="Close Series Council"]')
        ?.focus({ preventScroll: true }),
    );
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              schemaVersion: 1,
              activeSeriesId: store.seriesId,
              activeSeasonId: store.seasonId,
              data: store.data,
            },
            null,
            2,
          ),
        ],
        { type: 'application/json' },
      ),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vas-series-workspace.json';
    a.click();
    URL.revokeObjectURL(url);
  }
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape' && !previewOpen && !reference && !handoff && councilOpen) closeCouncil();
  }}
/>
<div class="series-studio" data-hydrated={hydrated} class:compact={store.density === 'compact'}>
  <header class="ss-heading studio-heading">
    <div>
      <span class="eyebrow">WORKSPACE · LIVING SERIES INTELLIGENCE</span>
      <h1>{current.label}</h1>
      <p>Editorial clarity, evidence-aware planning and continuity across episodes.</p>
    </div>
    <div class="ss-actions">
      <label class="density"
        >Workspace<select
          aria-label="Series workspace"
          value={store.data.workspace.id}
          onchange={(e) =>
            switchWorkspace(
              e.currentTarget.value === 'medical-media' ? 'medical-media' : 'vas-workspace',
            )}
          ><option value="vas-workspace">VAS Creative Workspace</option><option
            value="medical-media">Medical Media</option
          ></select
        ></label
      ><label class="density"
        >Density<select aria-label="Series density" bind:value={store.density}
          ><option value="comfortable">Comfortable</option><option value="compact">Compact</option
          ></select
        ></label
      ><button class="button" onclick={download}
        ><Icon name="download" size={14} />Export workspace</button
      ><button
        bind:this={councilToggle}
        class="button"
        aria-expanded={councilOpen}
        onclick={() => (councilOpen ? closeCouncil() : openCouncil())}
        ><Icon name="bot" size={16} />{councilOpen ? 'Close Council' : 'Series Council'}</button
      >
    </div>
  </header>
  <section class="panel series-context" aria-label="Active series context">
    <span class="series-mark"
      ><Icon name={store.series.domain === 'History' ? 'clock' : 'network'} size={28} /></span
    >
    <div class="context-identity">
      <label class="eyebrow" for="active-series">SERIES · {store.series.status}</label><select
        id="active-series"
        aria-label="Active series"
        value={store.seriesId}
        onchange={(e) => store.selectSeries(e.currentTarget.value)}
        >{#each store.data.series as s (s.id)}<option value={s.id}>{s.title}</option>{/each}</select
      >
      <p>{store.series.description}</p>
      <div class="ss-actions">
        {#each store.series.tags as tag, index (index)}<span class="tag">{tag}</span>{/each}
      </div>
    </div>
    <div class="season-context">
      <label for="active-season" class="eyebrow">SEASON CONTEXT</label><select
        id="active-season"
        aria-label="Active season"
        value={store.seasonId}
        onchange={(e) => store.selectSeason(e.currentTarget.value)}
        >{#each store.seasons as season (season.id)}<option value={season.id}>{season.title}</option
          >{/each}</select
      ><small
        >{store.episodes.length} episodes · {store.threads.length} threads · {store.entries.length} canon
        entries</small
      >
    </div>
  </section>
  <p class="studio-disclosure">
    <span class="tag">LOCAL PROTOTYPE</span>Illustrative editorial records. Research references are
    read-only; agent reviews use local rules.
  </p>
  {#if store.deepLinkNotice}
    <div class="ss-banner warn" role="status" aria-live="polite">
      <span><strong>Unavailable deep link:</strong> {store.deepLinkNotice}</span>
      <button class="button" onclick={() => (store.deepLinkNotice = '')}>Dismiss</button>
    </div>
  {/if}
  {#if store.returnToDraft}
    <div class="ss-banner" role="region" aria-label="Return to change draft">
      <span>
        Inspecting affected item from <strong>{store.returnToDraft.label}</strong>
      </span>
      <div class="ss-actions">
        <button class="button primary" onclick={() => store.restoreReturnToDraft()}>
          <Icon name="left" size={13} />Return to change preview
        </button>
        <button class="button" onclick={() => (store.returnToDraft = null)}>Dismiss</button>
      </div>
    </div>
  {/if}
  <div class="studio-layout" class:with-council={councilOpen}>
    <main class="studio-main" aria-label={current.label}>{@render children()}</main>
    {#if councilOpen}<div class="series-council-wrap">
        <SeriesCouncil {store} onclose={closeCouncil} />
      </div>{/if}
  </div>
  <footer class="studio-footer">
    <span
      >{store.storageAvailable
        ? 'Series state saved in this browser'
        : 'Session only · saved data preserved'}</span
    ><span>Stable editorial records · explicit reviewed changes</span>
  </footer>
</div>
<div role="status" aria-live="polite">
  {#if store.notice}<div class="ss-toast">
      <span>{store.notice}</span><button
        class="icon-button"
        aria-label="Dismiss Series message"
        onclick={() => (store.notice = '')}><Icon name="x" size={14} /></button
      >
    </div>{/if}
</div>
{#if store.draftPreview || proposal || impact}{#key store.draftPreview?.targetId ?? proposal?.id ?? impact?.id}<SeriesChangePreviewDialog
      {store}
      draft={store.draftPreview}
      {proposal}
      impactOnly={impact}
      onclose={() => {
        store.draftPreview = null;
        store.selectedProposalId = '';
        store.selectedImpactId = '';
      }}
    />{/key}{:else if reference}{#key reference.id}<SeriesResearchDialog
      {store}
      {reference}
      onclose={() => (store.selectedReferenceId = '')}
    />{/key}{:else if handoff}{#key handoff.id}<SeriesHandoffDialog
      {store}
      {handoff}
      onclose={() => (store.selectedHandoffId = '')}
    />{/key}{/if}

<style>
  .studio-heading {
    margin-bottom: 20px;
  }
  .studio-heading > div:first-child {
    min-width: 240px;
  }
  .density {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 10px;
    color: var(--muted);
  }
  select {
    color: var(--text);
    background: #11252f;
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 7px;
    min-width: 0;
    max-width: 100%;
    font-size: 11px;
  }
  .series-context {
    display: flex;
    gap: 18px;
    align-items: center;
    padding: 18px 20px;
  }
  .series-mark {
    background: #203b38;
    border: 1px solid #375d54;
    color: #8cbcab;
    display: grid;
    place-items: center;
    flex: 0 0 65px;
    height: 65px;
    border-radius: 12px;
  }
  .context-identity {
    flex: 1;
    min-width: 0;
  }
  .context-identity select {
    display: block;
    background: none;
    padding: 3px 0;
    border: 0;
    font-size: 17px;
    font-weight: 600;
    width: 100%;
    margin: 4px 0;
  }
  .context-identity p {
    color: var(--muted);
    font-size: 11px;
    margin: 4px 0 9px;
  }
  .season-context {
    width: 250px;
    flex-shrink: 0;
    border-left: 1px solid var(--border);
    padding-left: 20px;
  }
  .season-context select {
    display: block;
    width: 100%;
    margin: 8px 0;
  }
  .season-context small {
    font-size: 10px;
    color: var(--muted);
  }
  .studio-disclosure {
    display: flex;
    align-items: center;
    gap: 9px;
    color: var(--muted);
    font-size: 10px;
    margin: 14px 0 22px;
  }
  .studio-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
    align-items: start;
  }
  .studio-layout.with-council {
    grid-template-columns: minmax(0, 1fr) 330px;
  }
  .studio-main {
    min-width: 0;
  }
  .series-council-wrap {
    min-width: 0;
  }
  .studio-footer {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    color: var(--muted);
    font-size: 10px;
    border-top: 1px solid var(--border);
    padding: 18px 0;
    margin-top: 22px;
  }
  @media (max-width: 1599px) {
    .studio-layout.with-council {
      grid-template-columns: minmax(0, 1fr);
    }
    .series-council-wrap {
      position: fixed;
      right: 16px;
      top: 66px;
      width: min(370px, calc(100vw - 32px));
      max-height: calc(100dvh - 85px);
      overflow: auto;
      z-index: 50;
      box-shadow: 0 14px 65px #0009;
      border-radius: 10px;
    }
    .studio-heading {
      flex-wrap: wrap;
    }
    .season-context {
      width: 215px;
    }
  }
  @media (max-width: 1000px) {
    .series-mark {
      display: none;
    }
    .series-context {
      gap: 13px;
      padding: 15px;
    }
    .context-identity select {
      font-size: 15px;
    }
    .studio-disclosure {
      align-items: flex-start;
    }
    .season-context {
      width: 190px;
      padding-left: 12px;
    }
  }
  @media (max-width: 650px) {
    .series-context {
      flex-direction: column;
      align-items: stretch;
    }
    .season-context {
      width: 100%;
      padding-left: 0;
      border-left: 0;
      border-top: 1px solid var(--border);
      padding-top: 12px;
    }
  }
</style>
