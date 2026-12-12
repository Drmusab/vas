<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { TemplatesStore } from '$lib/templates/workspace.svelte';

  let { store }: { store: TemplatesStore } = $props();
</script>

<section class="tpl-dock-grid" aria-label="Template Health and Instance Impact Dock">
  <!-- Left: Template Health Dock -->
  <div class="tpl-card">
    <div class="tpl-card-head">
      <span class="tpl-card-title">
        <Icon name="shield" size={14} />
        Template Health Dock
      </span>
      <span style="font-size: 10px; color: #83a3b3;">
        Derived from {store.healthSummary.totalEvaluated} active workspace template(s)
      </span>
    </div>

    <div class="tpl-card-body">
      <div class="tpl-health-tiles">
        <button
          type="button"
          class="tpl-health-tile"
          onclick={() => store.jumpToHealthFilter('missing-dependencies')}
        >
          <span class="tpl-health-label">Missing Fonts</span>
          <span
            class="tpl-health-num"
            style="color: {store.healthSummary.missingFonts > 0 ? '#f9b4bb' : '#8ef2db'};"
          >
            {store.healthSummary.missingFonts}
          </span>
          <span class="tpl-health-sub">
            In {store.healthSummary.missingFontTemplates} template(s) · Resolve →
          </span>
        </button>

        <button
          type="button"
          class="tpl-health-tile"
          onclick={() => store.jumpToHealthFilter('missing-dependencies')}
        >
          <span class="tpl-health-label">Plugins &amp; Assets</span>
          <span
            class="tpl-health-num"
            style="color: {store.healthSummary.missingRequiredPlugins +
              store.healthSummary.offlineAssets >
            0
              ? '#f9d88b'
              : '#8ef2db'};"
          >
            {store.healthSummary.missingRequiredPlugins +
              store.healthSummary.missingOptionalPlugins +
              store.healthSummary.offlineAssets}
          </span>
          <span class="tpl-health-sub">
            {store.healthSummary.missingRequiredPlugins} req · {store.healthSummary.offlineAssets} offline
          </span>
        </button>

        <button
          type="button"
          class="tpl-health-tile"
          onclick={() => store.jumpToHealthFilter('update-available')}
        >
          <span class="tpl-health-label">Update Candidates</span>
          <span class="tpl-health-num" style="color: #8fd9fc;">
            {store.healthSummary.updateCandidates}
          </span>
          <span class="tpl-health-sub">
            {store.healthSummary.instancesBehind} pinned · {store.healthSummary.draftUpdates} draft
          </span>
        </button>

        <button
          type="button"
          class="tpl-health-tile"
          onclick={() => {
            store.clearFilters();
            store.sortBy = 'usage';
          }}
        >
          <span class="tpl-health-label">Usage Instances</span>
          <span class="tpl-health-num">{store.healthSummary.totalInstances}</span>
          <span class="tpl-health-sub">
            Across {store.healthSummary.templatesWithInstances} template(s)
          </span>
        </button>

        <button
          type="button"
          class="tpl-health-tile"
          onclick={() => store.jumpToHealthFilter('deprecated')}
        >
          <span class="tpl-health-label">Deprecated</span>
          <span
            class="tpl-health-num"
            style="color: {store.healthSummary.deprecatedCount > 0 ? '#f9d88b' : '#8ef2db'};"
          >
            {store.healthSummary.deprecatedCount}
          </span>
          <span class="tpl-health-sub">Marked for retirement</span>
        </button>

        <button
          type="button"
          class="tpl-health-tile"
          onclick={() => {
            store.clearFilters();
            store.compatibilityFilter = 'compatible';
          }}
        >
          <span class="tpl-health-label">Preflight Ready</span>
          <span class="tpl-health-num" style="color: #8ef2db;">
            {store.healthSummary.readyPercent}%
          </span>
          <span class="tpl-health-sub">
            {store.healthSummary.readyCount} / {store.healthSummary.totalEvaluated} ready
          </span>
        </button>
      </div>
    </div>
  </div>

  <!-- Right: Instance Impact for Selected Template -->
  <div class="tpl-card">
    <div class="tpl-card-head">
      <span class="tpl-card-title">
        <Icon name="network" size={14} />
        Instance Impact — {store.selectedDefinition?.name ?? 'None'}
      </span>
      <span class="tpl-pill muted">
        {store.dataset.migrationReceipts.length} receipt(s)
      </span>
    </div>

    <div class="tpl-card-body">
      {#if !store.selectedImpact || store.selectedImpact.instanceRows.length === 0}
        <p style="font-size: 11px; color: #8da9b7;">
          No active pinned instances for this template. Planned references ({store.selectedImpact
            ?.totalPlanned ?? 0}) are listed under the Inspector Usage tab.
        </p>
      {:else}
        <div style="overflow-x: auto;">
          <table class="tpl-table">
            <thead>
              <tr>
                <th>Usage Location</th>
                <th>Pinned</th>
                <th>Drift Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {#each store.selectedImpact.instanceRows as row (row.instance.id)}
                <tr>
                  <td>
                    <div style="font-weight: 500;">{row.instance.locationLabel}</div>
                    <div style="font-size: 9.5px; color: #7fa0b0;">
                      {row.instance.id} · rev {row.instance.revision}
                    </div>
                  </td>
                  <td>
                    <span class="tpl-pill muted">{row.versionLabel}</span>
                  </td>
                  <td>
                    <span
                      class="tpl-pill {row.inSync ? 'ok' : row.breakingUpgrade ? 'bad' : 'warn'}"
                    >
                      {row.inSync ? 'In Sync' : row.breakingUpgrade ? 'Breaking Update' : 'Behind'}
                    </span>
                  </td>
                  <td>
                    {#if row.upgradeAvailable}
                      <button
                        type="button"
                        class="tpl-btn sm primary"
                        onclick={() => store.openMigrationLab(row.instance.id)}
                      >
                        Migrate →
                      </button>
                    {:else}
                      <button
                        type="button"
                        class="tpl-btn sm"
                        onclick={() => (store.inspectorTab = 'usage')}
                      >
                        Inspect
                      </button>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </div>
  </div>
</section>
