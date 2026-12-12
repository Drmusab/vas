<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { DependencyImpactReport, DownstreamModule, InspectorTab } from '$lib/library/models';
  import { effectiveFileAvailability, formatBytes } from '$lib/library/storage';
  import type { LibraryStore } from '$lib/library/workspace.svelte';

  let { store }: { store: LibraryStore } = $props();

  const tabs: { id: InspectorTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'versions', label: 'Versions' },
    { id: 'rights', label: 'Rights' },
    { id: 'storage', label: 'Storage' },
    { id: 'dependencies', label: 'Dependencies' },
    { id: 'activity', label: 'Activity' },
  ];

  // Local metadata editor fields synced cleanly when selected asset changes
  let editingMeta = $state(false);
  let draftName = $state('');
  let draftTags = $state('');
  let draftDesc = $state('');
  let draftNotes = $state('');

  // Version creation draft
  let creatingVersion = $state(false);
  let newVersionSummary = $state('');

  // File copy/move target
  let transferTargetStorageId = $state('');

  function startMetaEdit() {
    if (!store.selectedEntry) return;
    draftName = store.selectedEntry.asset.displayName;
    draftTags = store.selectedEntry.asset.tags.join(', ');
    draftDesc = store.selectedEntry.metadata?.description ?? '';
    draftNotes = store.selectedEntry.metadata?.notes ?? '';
    editingMeta = true;
  }

  function saveMetaEdit(event: SubmitEvent) {
    event.preventDefault();
    if (!store.selectedAsset) return;
    store.updateAssetMetadata(store.selectedAsset.id, {
      displayName: draftName,
      tags: draftTags.split(','),
      description: draftDesc,
      notes: draftNotes,
    });
    editingMeta = false;
  }

  function submitNewVersion(event: SubmitEvent) {
    event.preventDefault();
    if (!store.selectedAsset || !newVersionSummary.trim()) return;
    store.createSimulatedVersion(store.selectedAsset.id, newVersionSummary);
    newVersionSummary = '';
    creatingVersion = false;
  }

  const handoffModules: DownstreamModule[] = [
    'Media Intelligence',
    'Studio',
    'Storyboard',
    'Shot List',
    'Research Lab',
    'Blueprint',
    'Runway',
    'Readiness',
    'Channels',
  ];

  let selectedIndex = $derived(
    store.filteredAssets.findIndex((e) => e.asset.id === store.selectedAsset?.id),
  );
</script>

<section class="lib-card" aria-label="Asset Inspector">
  <header class="lib-card-head">
    <span class="lib-card-title"><Icon name="shield" size={14} />Asset Inspector</span>
    <div class="flex items-center gap-1.5">
      <span class="text-[10px] text-[#83a3b2]">
        {selectedIndex >= 0 ? `${selectedIndex + 1} / ${store.filteredAssets.length}` : '—'}
      </span>
      <button
        type="button"
        class="icon-button"
        aria-label="Previous asset"
        onclick={() => store.stepSelectedAsset(-1)}
      >
        <Icon name="left" size={13} />
      </button>
      <button
        type="button"
        class="icon-button"
        aria-label="Next asset"
        onclick={() => store.stepSelectedAsset(1)}
      >
        <Icon name="arrow" size={13} />
      </button>
    </div>
  </header>

  {#if !store.selectedEntry || !store.selectedAsset}
    <div class="lib-card-body">
      <p class="text-[11px] text-[#8daab8]">
        Select an asset in the browser to inspect its canonical identity.
      </p>
    </div>
  {:else}
    {@const entry = store.selectedEntry}
    {@const asset = store.selectedAsset}
    {@const approval = store.selectedAssetApprovals[0]}

    <!-- Asset Header Summary -->
    <div class="flex items-center gap-2.5 border-b border-[#1c303b] bg-[#0a1821] px-3 py-2.5">
      {#if asset.thumbnailPath}
        <img
          src={asset.thumbnailPath}
          alt=""
          class="h-11 w-16 rounded border border-[#2a4552] object-cover"
        />
      {:else}
        <div
          class="grid h-11 w-16 place-items-center rounded border border-[#2a4552] bg-[#0e2430] text-[#66d6c4]"
        >
          <Icon name={asset.mediaType === 'audio' ? 'radio' : 'folder'} size={18} />
        </div>
      {/if}
      <div class="min-w-0 flex-1">
        <div
          class="truncate text-xs font-semibold text-[#eaf6f8]"
          dir={entry.metadata?.direction ?? 'auto'}
        >
          {asset.displayName}
        </div>
        <div class="text-[10px] text-[#82a3b2]">
          {asset.mediaType.toUpperCase()} · {entry.metadata?.technical.containerFormat ?? 'FILE'}
          {#if entry.metadata?.technical.resolution}
            · {entry.metadata.technical.resolution}
          {/if}
        </div>
        <div class="mt-1 flex flex-wrap gap-1">
          <span class="lib-pill info">{store.activeVersion?.versionLabel ?? 'v1'}</span>
          <span
            class="lib-pill {entry.availability === 'online'
              ? 'teal'
              : entry.availability === 'offline'
                ? 'warn'
                : 'danger'}"
          >
            {entry.availability}
          </span>
          <span
            class="lib-pill {entry.integrity === 'verified'
              ? 'teal'
              : entry.integrity === 'mismatch'
                ? 'danger'
                : 'warn'}"
          >
            Integrity: {entry.integrity}
          </span>
        </div>
      </div>
    </div>

    <!-- Contextual Inspector Tabs (NO Sidebar route bloat) -->
    <div class="lib-tabs" role="tablist" aria-label="Asset Inspector sections">
      {#each tabs as tab (tab.id)}
        <button
          type="button"
          role="tab"
          aria-selected={store.inspectorTab === tab.id}
          class="lib-tab-btn"
          class:active={store.inspectorTab === tab.id}
          onclick={() => (store.inspectorTab = tab.id)}
        >
          {tab.label}
        </button>
      {/each}
    </div>

    <div class="lib-card-body">
      {#if store.inspectorTab === 'overview'}
        <!-- Asset Identity Passport -->
        <div class="lib-subbox" aria-label="Asset Passport">
          <div class="flex items-center justify-between gap-2">
            <strong class="text-[11px] text-[#def0f4]">Asset Passport</strong>
            <span class="lib-pill">{asset.lifecycleState}</span>
          </div>
          <dl class="lib-kv">
            <dt>Asset ID</dt>
            <dd class="font-mono text-[10px]">{asset.id}</dd>
            <dt>Original File</dt>
            <dd class="font-mono text-[10px]">{entry.metadata?.originalFilename ?? '—'}</dd>
            <dt>Current Version</dt>
            <dd>{entry.currentVersion?.versionLabel ?? 'v1'} ({asset.currentVersionId})</dd>
            <dt>Approved Ver.</dt>
            <dd>
              {#if approval}
                <span class="lib-pill teal">{approval.assetVersionId}</span>
                <span class="block text-[9.5px] text-[#84a4b3]">{approval.contextLabel}</span>
              {:else}
                None recorded
              {/if}
            </dd>
            <dt>Provenance</dt>
            <dd>{entry.provenance?.source ?? 'Unknown provenance'}</dd>
            <dt>Renditions</dt>
            <dd>{store.selectedAssetRenditions.length} linked rendition(s)</dd>
            <dt>Availability</dt>
            <dd>{entry.availability} (separate from integrity)</dd>
            <dt>Integrity</dt>
            <dd>{entry.integrity}</dd>
            <dt>Context Rights</dt>
            <dd>
              <span
                class="lib-pill {store.selectedRightsEvaluation?.status === 'CLEARED_FOR_USE'
                  ? 'teal'
                  : store.selectedRightsEvaluation?.status === 'DOCUMENTED'
                    ? 'info'
                    : store.selectedRightsEvaluation?.status === 'UNKNOWN'
                      ? 'warn'
                      : 'danger'}"
              >
                {store.selectedRightsEvaluation?.status ?? 'UNKNOWN'}
              </span>
            </dd>
            <dt>Usage Refs</dt>
            <dd>{entry.usageSummary.usages.length} reference(s)</dd>
            <dt>Created / Mod.</dt>
            <dd>{asset.createdAt.slice(0, 10)} / {asset.updatedAt.slice(0, 10)}</dd>
          </dl>
        </div>

        <!-- Local Editable Metadata -->
        <div class="lib-subbox">
          <div class="flex items-center justify-between">
            <strong class="text-[11px]">Metadata &amp; Collections</strong>
            {#if !editingMeta}
              <button type="button" class="button" onclick={startMetaEdit}>Edit Metadata</button>
            {/if}
          </div>

          {#if editingMeta}
            <form class="flex flex-col gap-2" onsubmit={saveMetaEdit}>
              <label class="lib-field">
                Display Name (canonical Asset ID stays unchanged)
                <input aria-label="Edit display name" required bind:value={draftName} />
              </label>
              <label class="lib-field">
                Tags (comma-separated)
                <input aria-label="Edit tags" bind:value={draftTags} />
              </label>
              <label class="lib-field">
                Description
                <textarea rows="2" bind:value={draftDesc}></textarea>
              </label>
              <label class="lib-field">
                Notes
                <textarea rows="2" bind:value={draftNotes}></textarea>
              </label>
              <div class="flex gap-2">
                <button type="submit" class="button primary">Save Metadata</button>
                <button type="button" class="button" onclick={() => (editingMeta = false)}>
                  Cancel
                </button>
              </div>
            </form>
          {:else}
            <p class="text-[11px] text-[#bfd6e0]" dir={entry.metadata?.direction ?? 'auto'}>
              {entry.metadata?.description}
            </p>
            {#if entry.metadata?.notes}
              <p class="text-[10px] text-[#85a4b3]">Note: {entry.metadata.notes}</p>
            {/if}
            <div class="flex flex-wrap gap-1">
              {#each asset.tags as tag (tag)}
                <span class="lib-pill">{tag}</span>
              {/each}
            </div>
            <div class="pt-1">
              <div class="mb-1 text-[10px] text-[#83a3b2]">
                Collection Membership (references only):
              </div>
              <div class="flex flex-wrap gap-1.5">
                {#each store.workspaceCollections as col (col.id)}
                  {@const member = entry.collectionIds.includes(col.id)}
                  <label
                    class="flex cursor-pointer items-center gap-1 rounded border border-[#223946] bg-[#0b1821] px-2 py-0.5 text-[10px]"
                  >
                    <input
                      type="checkbox"
                      checked={member}
                      onchange={() => store.toggleCollectionMembership(asset.id, col.id)}
                    />
                    <span>{col.name}</span>
                  </label>
                {/each}
              </div>
            </div>
          {/if}
        </div>

        <!-- Safe Lifecycle Actions (No ambiguous Delete) -->
        <div class="lib-subbox">
          <strong class="text-[11px]">Safe Lifecycle Actions</strong>
          <div class="flex flex-wrap gap-1.5">
            {#if asset.lifecycleState !== 'archived'}
              <button
                type="button"
                class="button"
                onclick={() => store.applyLifecycleState(asset.id, 'archive')}
              >
                Archive Asset
              </button>
            {/if}
            {#if asset.lifecycleState !== 'retired'}
              <button
                type="button"
                class="button"
                onclick={() => store.applyLifecycleState(asset.id, 'retire')}
              >
                Retire Asset
              </button>
            {/if}
            {#if asset.lifecycleState !== 'active'}
              <button
                type="button"
                class="button primary"
                onclick={() => store.applyLifecycleState(asset.id, 'restore')}
              >
                Restore Active
              </button>
            {/if}
            <button
              type="button"
              class="button"
              disabled
              title="Permanent canonical deletion is unavailable in frontend-only mode"
            >
              Delete Canonical Record (Unavailable)
            </button>
          </div>
          <p class="text-[9.5px] text-[#7f9dac]">
            Archive and Retire preserve canonical Asset ID, versions, rights, and downstream
            references.
          </p>
        </div>
      {:else if store.inspectorTab === 'versions'}
        <!-- Version Stack & Renditions -->
        <div class="flex items-center justify-between gap-2">
          <strong class="text-[11px]">Version Stack ({store.selectedAssetVersions.length})</strong>
          <button type="button" class="button" onclick={() => (creatingVersion = !creatingVersion)}>
            + Register Simulated Version
          </button>
        </div>

        {#if creatingVersion}
          <form class="lib-subbox teal" onsubmit={submitNewVersion}>
            <label class="lib-field">
              New Version Summary (Simulated — pinned downstream versions remain untouched)
              <input
                aria-label="New version summary"
                placeholder="e.g. Color grade pass v4"
                required
                bind:value={newVersionSummary}
              />
            </label>
            <div class="flex gap-1.5">
              <button type="submit" class="button primary">Register Version (Sim)</button>
              <button type="button" class="button" onclick={() => (creatingVersion = false)}>
                Cancel
              </button>
            </div>
          </form>
        {/if}

        <div class="flex flex-col gap-1.5">
          {#each store.selectedAssetVersions as ver (ver.id)}
            {@const isCurrent = ver.id === asset.currentVersionId}
            {@const isInspected = ver.id === store.activeVersion?.id}
            {@const pinnedBy = entry.usageSummary.usages.filter(
              (u) =>
                u.versionBinding.kind === 'pinned' && u.versionBinding.assetVersionId === ver.id,
            )}
            <div class="lib-subbox {isInspected ? 'teal' : ''}">
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <button
                  type="button"
                  class="text-button font-semibold text-[#e2f2f6]"
                  onclick={() => (store.selectedVersionId = ver.id)}
                >
                  {ver.versionLabel} · {ver.id}
                </button>
                <div class="flex items-center gap-1">
                  {#if isCurrent}
                    <span class="lib-pill teal">Current</span>
                  {:else}
                    <button
                      type="button"
                      class="button"
                      onclick={() => store.setCurrentVersion(asset.id, ver.id)}
                    >
                      Set Current
                    </button>
                  {/if}
                </div>
              </div>
              <p class="text-[10.5px] text-[#bfd5df]">{ver.summary}</p>
              <div class="flex flex-wrap items-center gap-2 text-[9.5px] text-[#7c9ca9]">
                <span>Created {ver.createdAt.slice(0, 10)}</span>
                {#if ver.parentVersionId}
                  <span>Parent: <code>{ver.parentVersionId}</code></span>
                {/if}
                {#if pinnedBy.length > 0}
                  <span class="lib-pill info"
                    >Pinned by {pinnedBy.map((p) => p.entityId).join(', ')}</span
                  >
                {/if}
              </div>
            </div>
          {/each}
        </div>

        <!-- Linked Renditions -->
        <div class="lib-subbox">
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <strong class="text-[11px]">Renditions ({store.selectedAssetRenditions.length})</strong>
            {#if store.activeVersion}
              <button
                type="button"
                class="button"
                onclick={() =>
                  store.simulateRegenerateRendition(
                    asset.id,
                    store.activeVersion!.id,
                    asset.mediaType === 'audio' ? 'waveform' : 'proxy',
                  )}
              >
                Simulate {asset.mediaType === 'audio' ? 'Waveform' : 'Proxy'}
              </button>
            {/if}
          </div>
          {#each store.selectedAssetRenditions as rnd (rnd.rendition.id)}
            <div class="flex flex-col gap-0.5 border-t border-[#1c303b] pt-1.5 text-[10px]">
              <div class="flex items-center justify-between gap-1">
                <span class="font-medium text-[#d7ebf0]">{rnd.rendition.label}</span>
                <span class="lib-pill {rnd.staleForCurrentVersion ? 'warn' : 'teal'}">
                  {rnd.staleForCurrentVersion ? 'Stale Source Version' : 'Current Version'}
                </span>
              </div>
              <span class="text-[#81a0af]">
                Source: <code>{rnd.rendition.sourceVersionId}</code> · {rnd.rendition.formatLabel} ·
                {rnd.reachable ? 'Reachable' : 'Unavailable'}
              </span>
            </div>
          {:else}
            <p class="text-[10px] text-[#83a3b2]">
              No derived renditions registered (proxies/thumbnails never replace canonical
              originals).
            </p>
          {/each}
        </div>
      {:else if store.inspectorTab === 'rights'}
        <!-- Contextual Rights Evaluator -->
        <div class="lib-subbox" aria-label="Rights and Provenance Evaluator">
          <div class="flex items-center justify-between gap-2">
            <strong class="text-[11px]">Contextual Rights Evaluation</strong>
            {#if store.selectedRightsEvaluation}
              <span
                class="lib-pill {store.selectedRightsEvaluation.status === 'CLEARED_FOR_USE'
                  ? 'teal'
                  : store.selectedRightsEvaluation.status === 'DOCUMENTED'
                    ? 'info'
                    : store.selectedRightsEvaluation.status === 'UNKNOWN'
                      ? 'warn'
                      : 'danger'}"
              >
                {store.selectedRightsEvaluation.status}
              </span>
            {/if}
          </div>

          <div class="grid grid-cols-2 gap-2">
            <label class="lib-field">
              Context Project
              <select
                aria-label="Rights context project"
                value={store.rightsProjectId}
                onchange={(e) => store.applyProjectRightsContext(e.currentTarget.value)}
              >
                {#each store.workspaceProjects as proj (proj.id)}
                  <option value={proj.id}>{proj.name}</option>
                {/each}
              </select>
            </label>
            <label class="lib-field">
              Intended Use
              <select
                aria-label="Rights intended use"
                value={store.rightsIntendedUse}
                onchange={(e) => (store.rightsIntendedUse = e.currentTarget.value)}
              >
                <option value="editorial-documentary">Editorial Documentary</option>
                <option value="internal-education">Internal Education</option>
                <option value="commercial-broadcast">Commercial Broadcast</option>
                <option value="educational-tutorial">Educational Tutorial</option>
                <option value="branding-promo">Branding / Promo</option>
              </select>
            </label>
            <label class="lib-field">
              Platform
              <input aria-label="Rights platform" bind:value={store.rightsPlatform} />
            </label>
            <label class="lib-field">
              Evaluation Date
              <input
                aria-label="Rights evaluation date"
                type="date"
                bind:value={store.rightsEvaluationDate}
              />
            </label>
          </div>

          <label class="flex items-center gap-2 text-[10.5px] text-[#bfd7e2]">
            <input
              type="checkbox"
              aria-label="Commercial distribution context"
              bind:checked={store.rightsCommercialUse}
            />
            <span>Commercial distribution / public monetization</span>
          </label>

          {#if store.selectedRightsEvaluation}
            <ul class="m-0 list-disc pl-4 text-[10.5px] text-[#c7dce5]">
              {#each store.selectedRightsEvaluation.reasons as reason (reason)}
                <li>{reason}</li>
              {/each}
            </ul>
            {#if store.selectedRightsEvaluation.restrictions.length > 0}
              <div class="text-[10px] text-[#f3cf7c]">
                Restrictions: {store.selectedRightsEvaluation.restrictions.join(' · ')}
              </div>
            {/if}
          {/if}
          <p class="text-[9.5px] text-[#7c9ca9]">
            Library tracks asset rights and contextual eligibility only. Readiness retains final
            project publication authorization.
          </p>
        </div>

        <!-- Provenance & License Records -->
        <div class="lib-subbox">
          <strong class="text-[11px]">Provenance</strong>
          {#if entry.provenance}
            <dl class="lib-kv">
              <dt>Origin Kind</dt>
              <dd><span class="lib-pill info">{entry.provenance.originKind}</span></dd>
              <dt>Source</dt>
              <dd>{entry.provenance.source}</dd>
              <dt>Creator / Owner</dt>
              <dd>{entry.provenance.creatorOrOwner}</dd>
              <dt>Acquisition</dt>
              <dd>{entry.provenance.acquisitionMethod} ({entry.provenance.acquisitionDate})</dd>
              {#if entry.provenance.attributionRequirement}
                <dt>Attribution</dt>
                <dd>{entry.provenance.attributionRequirement}</dd>
              {/if}
            </dl>
          {/if}
        </div>

        <div class="lib-subbox">
          <strong class="text-[11px]"
            >Attached Licenses ({store.selectedAssetLicenses.length})</strong
          >
          {#each store.selectedAssetLicenses as lic (lic.id)}
            <div class="border-t border-[#1c303b] pt-1.5 text-[10px]">
              <div class="font-medium text-[#ddf0f5]">{lic.licenseType}</div>
              <div class="text-[#88a7b6]">
                Scopes: {lic.allowedScopes.join(', ')}
                {#if lic.expiresAt}
                  · Expires {lic.expiresAt}
                {/if}
                {#if lic.proofRef}
                  · Proof: <code>{lic.proofRef}</code>
                {/if}
              </div>
            </div>
          {:else}
            <p class="text-[10px] text-[#f0cf7d]">
              No license records attached — contextual evaluation always resolves to UNKNOWN.
            </p>
          {/each}
        </div>
      {:else if store.inspectorTab === 'storage'}
        <!-- Storage Resilience Map for Active Version -->
        {#if store.selectedAssetResilience}
          {@const res = store.selectedAssetResilience}
          <div
            class="lib-subbox {res.severity === 'critical'
              ? 'danger'
              : res.severity === 'warning'
                ? 'warn'
                : 'teal'}"
            aria-label="Storage Resilience Summary"
          >
            <div class="flex items-center justify-between gap-2">
              <strong class="text-[11px]"
                >Storage Resilience ({store.activeVersion?.versionLabel})</strong
              >
              <span class="lib-pill">{res.category}</span>
            </div>
            <p class="text-[10.5px]">{res.headline}</p>
            <div class="flex flex-wrap gap-1.5 text-[10px]">
              <span class="lib-pill">Originals: {res.totalOriginals}</span>
              <span class="lib-pill">Reachable: {res.reachableOriginals}</span>
              <span class="lib-pill">Verified: {res.verifiedOriginals}</span>
              <span class="lib-pill">Reachable+Verified: {res.reachableAndVerifiedOriginals}</span>
              <span class="lib-pill">Domains: {res.distinctFailureDomains}</span>
              <span class="lib-pill">Proxies: {res.reachableProxyCount}</span>
            </div>
            {#each res.warnings as warn (warn)}
              <p class="text-[10px] text-[#f2d384]">• {warn}</p>
            {/each}
          </div>
        {/if}

        <!-- Target Storage Selector for Simulated Copy/Move -->
        <label class="lib-field">
          Target storage for simulated copy / move
          <select aria-label="Target storage location" bind:value={transferTargetStorageId}>
            <option value="">Choose destination storage...</option>
            {#each store.workspaceStorage as loc (loc.id)}
              <option value={loc.id}>
                {loc.displayName} ({loc.connectivity})
              </option>
            {/each}
          </select>
        </label>

        {#if store.transferPlanPreview && store.transferPlanPreview.assetId === asset.id}
          {@const plan = store.transferPlanPreview}
          <div
            class="lib-subbox {plan.blocked ? 'danger' : 'teal'}"
            aria-label="Transfer plan preflight"
          >
            <strong class="text-[11px]">
              Preflight: Simulated {plan.action.toUpperCase()} ({plan.fileInstanceId})
            </strong>
            <div class="text-[10px]">
              Remaining originals: {plan.remainingOriginals} · Reachable: {plan.remainingReachableOriginals}
              · Verified: {plan.remainingVerifiedOriginals}
            </div>
            {#each plan.errors as err (err)}
              <p class="text-[10.5px] text-[#f9adb5]">Blocked: {err}</p>
            {/each}
            {#each plan.warnings as warn (warn)}
              <p class="text-[10px] text-[#f0d080]">Warning: {warn}</p>
            {/each}
            <div class="flex gap-1.5 pt-1">
              <button
                type="button"
                class="button primary"
                disabled={plan.blocked}
                onclick={() => store.commitSimulatedTransferPlan()}
              >
                Confirm Simulated {plan.action}
              </button>
              <button
                type="button"
                class="button"
                onclick={() => (store.transferPlanPreview = null)}
              >
                Dismiss
              </button>
            </div>
          </div>
        {/if}

        <!-- Physical File Instances -->
        <div class="flex flex-col gap-1.5">
          {#each store.selectedAssetFiles as fi (fi.id)}
            {@const loc = store.workspaceStorage.find((s) => s.id === fi.storageLocationId)}
            {@const eff = effectiveFileAvailability(fi, loc)}
            {@const verId =
              fi.owner.kind === 'original'
                ? fi.owner.assetVersionId
                : (store.activeVersion?.id ?? asset.currentVersionId)}
            <div class="lib-subbox">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <strong class="text-[10.5px] text-[#dff0f4]">
                  {loc?.displayName ?? fi.storageLocationId}
                </strong>
                <div class="flex gap-1">
                  <span class="lib-pill {fi.owner.kind === 'original' ? 'teal' : 'info'}">
                    {fi.owner.kind}
                  </span>
                  <span
                    class="lib-pill {eff === 'online'
                      ? 'teal'
                      : eff === 'offline'
                        ? 'warn'
                        : 'danger'}"
                  >
                    {eff}
                  </span>
                  <span class="lib-pill {fi.integrityState === 'verified' ? 'teal' : 'warn'}">
                    {fi.integrityState}
                  </span>
                </div>
              </div>
              <div class="font-mono text-[9.5px] text-[#95b5c3]">{fi.relativePath}</div>
              <div class="text-[9.5px] text-[#7c9ca9]">
                {formatBytes(fi.sizeBytes)} · SHA-256: {fi.sha256
                  ? `${fi.sha256.slice(0, 12)}…`
                  : 'none'}
              </div>
              <div class="flex flex-wrap gap-1 pt-0.5">
                <button
                  type="button"
                  class="button"
                  onclick={() => store.requestSimulatedIntegrityCheck(fi.id)}
                >
                  Verify (Sim)
                </button>
                <button
                  type="button"
                  class="button"
                  onclick={() =>
                    store.previewFileTransferOrRemoval(
                      asset.id,
                      verId,
                      fi.id,
                      'copy',
                      transferTargetStorageId ||
                        store.workspaceStorage.find((s) => s.id !== fi.storageLocationId)?.id,
                    )}
                >
                  Copy Plan
                </button>
                <button
                  type="button"
                  class="button"
                  onclick={() =>
                    store.previewFileTransferOrRemoval(asset.id, verId, fi.id, 'remove')}
                >
                  Remove Copy
                </button>
              </div>
            </div>
          {/each}
        </div>

        <!-- Historical Verification Receipts -->
        <div class="lib-subbox">
          <strong class="text-[11px]"
            >Verification Receipts ({store.selectedAssetReceipts.length})</strong
          >
          {#each store.selectedAssetReceipts as rec (rec.id)}
            <div class="border-t border-[#1c303b] pt-1 text-[10px]">
              <div class="flex justify-between">
                <span><code>{rec.id}</code> ({rec.result})</span>
                <span class="lib-pill">Simulated</span>
              </div>
              <p class="text-[#8aa8b6]">{rec.note}</p>
            </div>
          {:else}
            <p class="text-[10px] text-[#83a3b2]">No verification receipts recorded yet.</p>
          {/each}
        </div>
      {:else if store.inspectorTab === 'dependencies'}
        <!-- Usage Dependencies & Blast Radius -->
        <div class="lib-subbox" aria-label="Usage Dependencies">
          <strong class="text-[11px]">
            Usage Dependencies ({entry.usageSummary.usages.length})
          </strong>
          {#each entry.usageSummary.usages as u (u.id)}
            <div class="border-t border-[#1c303b] pt-1.5 text-[10px]">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <span class="font-medium text-[#dff0f4]"
                  >{u.module} · <code>{u.entityId}</code></span
                >
                <span
                  class="lib-pill {u.brokenReason
                    ? 'danger'
                    : u.versionBinding.kind === 'pinned'
                      ? 'teal'
                      : 'info'}"
                >
                  {u.brokenReason
                    ? 'Broken Ref'
                    : u.versionBinding.kind === 'pinned'
                      ? `Pinned ${u.versionBinding.assetVersionId}`
                      : 'Follow Current'}
                </span>
              </div>
              {#if u.contextLabel}
                <div class="text-[#8ba9b8]">{u.contextLabel}</div>
              {/if}
              {#if u.brokenReason}
                <div class="text-[#f5a7af]">{u.brokenReason}</div>
              {/if}
            </div>
          {:else}
            <p class="text-[10px] text-[#83a3b2]">
              No linked downstream references recorded in local fixtures.
            </p>
          {/each}
        </div>

        <!-- Dependency Blast Radius Simulator -->
        <div class="lib-subbox" aria-label="Dependency Blast Radius">
          <strong class="text-[11px]">Dependency Blast Radius</strong>
          <label class="lib-field">
            Simulated Operation Impact
            <select
              aria-label="Blast radius operation"
              value={store.impactOperation}
              onchange={(e) =>
                (store.impactOperation = e.currentTarget
                  .value as DependencyImpactReport['operation'])}
            >
              <option value="change-current-version">Change Current Version</option>
              <option value="replace-media">Replace Media</option>
              <option value="move-file">Move File Instance</option>
              <option value="remove-file">Remove File Instance</option>
              <option value="archive">Archive Asset</option>
              <option value="retire">Retire Asset</option>
              <option value="remove-rendition">Remove Rendition</option>
              <option value="change-rights">Change Rights Info</option>
              <option value="relink">Simulated Relink</option>
            </select>
          </label>
          {#if store.selectedImpactReport}
            {@const imp = store.selectedImpactReport}
            <div class="flex flex-wrap gap-1 text-[10px]">
              <span class="lib-pill warn">Affected: {imp.directlyAffected.length}</span>
              <span class="lib-pill teal">Pinned Safe: {imp.pinnedUnaffected.length}</span>
              <span class="lib-pill info">Stale Index: {imp.staleIndexReferences.length}</span>
              <span class="lib-pill">Studio: {imp.affectedStudioReferences.length}</span>
              {#if imp.transitiveAffectedIds.length > 0}
                <span class="lib-pill">Transitive: {imp.transitiveAffectedIds.join(', ')}</span>
              {/if}
            </div>
            {#each imp.requiredConfirmations as conf (conf)}
              <p class="text-[10px] text-[#eed186]">• {conf}</p>
            {/each}
            <p class="text-[9.5px] text-[#7c9ca9]">{imp.unknownCoverageWarnings[0]}</p>
          {/if}
        </div>

        <!-- Non-Destructive Cross-Module Handoff Previews -->
        <div class="lib-subbox">
          <strong class="text-[11px]">Cross-Module Handoff Previews (UI-Only)</strong>
          <div class="flex flex-wrap gap-1.5">
            {#each handoffModules as mod (mod)}
              <button type="button" class="button" onclick={() => store.openHandoffPreview(mod)}>
                {mod}
              </button>
            {/each}
          </div>
        </div>
      {:else}
        <!-- Activity & Immutable Receipts -->
        <div class="lib-subbox">
          <strong class="text-[11px]">Local Session Activity (In-Memory)</strong>
          {#each store.workspaceActivity.filter((a) => !a.assetId || a.assetId === asset.id) as act (act.id)}
            <div class="border-t border-[#1c303b] pt-1 text-[10px]">
              <div class="text-[#d3e7ef]">{act.label}</div>
              <div class="text-[#7d9dab]">
                {act.timestamp} · {act.kind}
                {act.simulated ? '· Simulated' : ''}
              </div>
            </div>
          {:else}
            <p class="text-[10px] text-[#83a3b2]">No local activity recorded yet.</p>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</section>
