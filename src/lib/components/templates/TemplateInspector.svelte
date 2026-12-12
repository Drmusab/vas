<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type {
    TemplateInput,
    TemplateInspectorTab,
    TemplateOverride,
    TemplateRightsOperation,
  } from '$lib/templates/models';
  import {
    LIBRARY_ASSET_PICKER_OPTIONS,
    RIGHTS_OPERATIONS,
    type TemplatesStore,
  } from '$lib/templates/workspace.svelte';
  import TemplatePosterPreview from './TemplatePosterPreview.svelte';

  let { store }: { store: TemplatesStore } = $props();

  let inputError = $state('');
  let customColorDraft = $state('#FF00AA');

  const TABS: readonly { id: TemplateInspectorTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'inputs', label: 'Inputs' },
    { id: 'compatibility', label: 'Compat' },
    { id: 'dependencies', label: 'Deps' },
    { id: 'brand', label: 'Brand' },
    { id: 'usage', label: 'Usage' },
  ];

  function capPillClass(status: string): string {
    if (status === 'compatible') return 'ok';
    if (status === 'requires-dependencies') return 'warn';
    if (status === 'not-verified') return 'info';
    return 'bad';
  }

  function rightsPillClass(status: string): string {
    if (status === 'allowed') return 'ok';
    if (status === 'documented') return 'info';
    if (status === 'requires-review' || status === 'unknown') return 'warn';
    return 'bad';
  }

  function depPillClass(status: string): string {
    if (status === 'available') return 'ok';
    if (status === 'offline' || status === 'not-verified') return 'warn';
    return 'bad';
  }

  function applyOverride(override: TemplateOverride) {
    const res = store.setSandboxOverride(override);
    inputError = res.accepted ? '' : (res.error ?? 'Override rejected.');
  }

  function getFieldEffectiveValue(field: TemplateInput): unknown {
    return store.selectedEffectiveInputs.valuesByKey[field.key] ?? field.defaultValue;
  }

  function hasSandboxOverride(key: string): boolean {
    return store.selectedSandboxOverrides.some((o) => o.key === key);
  }

  let frameRatioClass = $derived(
    store.selectedVariant?.aspectRatio === '9:16'
      ? 'ratio-916'
      : store.selectedVariant?.aspectRatio === '1:1'
        ? 'ratio-11'
        : '',
  );
</script>

<section class="tpl-card" aria-label="Template Inspector">
  <div class="tpl-card-head">
    <span class="tpl-card-title">
      <Icon name="clipboard" size={14} />
      Template Inspector
    </span>
    {#if store.selectedDefinition}
      <span class="tpl-pill muted">{store.selectedDefinition.id}</span>
    {/if}
  </div>

  {#if !store.selectedDefinition || !store.selectedVersion}
    <div class="tpl-card-body">
      <p style="font-size: 11.5px; color: #8da9b7;">
        Select a template from the gallery to inspect its contract, dependencies, compatibility, and
        instances.
      </p>
    </div>
  {:else}
    {@const def = store.selectedDefinition}
    {@const ver = store.selectedVersion}
    <div class="tpl-card-body">
      <!-- Live Parameter Preview Sandbox / Poster Stage -->
      <div class="tpl-sandbox-stage">
        <div class="tpl-sandbox-frame {frameRatioClass}">
          <TemplatePosterPreview
            definition={def}
            version={ver}
            aspectRatio={store.selectedVariant?.aspectRatio ?? '16:9'}
            effectiveValues={store.selectedEffectiveInputs.valuesByKey}
          />
        </div>
      </div>

      <!-- Title, Master Read-Only Badge & Variant Selector -->
      <div
        style="display: flex; align-items: flex-start; justify-content: space-between; gap: 8px;"
      >
        <div style="min-width: 0;">
          <h2 style="font-size: 14px; font-weight: 600; color: #edf8fa; line-height: 1.2;">
            {def.name}
          </h2>
          <p style="font-size: 10.5px; color: #87a8b8; margin-top: 2px;">
            {ver.versionLabel} · Schema v{ver.schemaVersion} · {ver.lifecycle}
          </p>
        </div>
        <span class="tpl-pill warn" title="Master templates are immutable from the catalog">
          <Icon name="shield" size={10} />
          Master (Read-Only)
        </span>
      </div>

      <!-- Version & Variant quick pickers -->
      <div style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center;">
        <select
          class="tpl-select"
          aria-label="Inspected template version"
          value={ver.id}
          onchange={(e) => {
            inputError = '';
            store.selectVersion(e.currentTarget.value);
          }}
        >
          {#each store.selectedVersions as v (v.id)}
            <option value={v.id}>
              {v.versionLabel} ({v.lifecycle}{v.id === def.currentPublishedVersionId
                ? ' · Current'
                : ''})
            </option>
          {/each}
        </select>

        {#if store.selectedVariants.length > 0}
          <div
            style="display: inline-flex; gap: 4px; flex-wrap: wrap;"
            role="group"
            aria-label="Aspect ratio variants"
          >
            {#each store.selectedVariants as variant (variant.id)}
              <button
                type="button"
                class="tpl-btn sm"
                class:active={store.selectedVariant?.id === variant.id}
                onclick={() => store.selectVariant(variant.id)}
              >
                {variant.aspectRatio}
              </button>
            {/each}
          </div>
        {/if}
      </div>

      <!-- 6 Contextual Inspector Tabs -->
      <div class="tpl-tabs" role="tablist" aria-label="Template inspector sections">
        {#each TABS as tab (tab.id)}
          <button
            type="button"
            role="tab"
            class="tpl-tab-btn"
            class:active={store.inspectorTab === tab.id}
            aria-selected={store.inspectorTab === tab.id}
            onclick={() => (store.inspectorTab = tab.id)}
          >
            {tab.label}
          </button>
        {/each}
      </div>

      <!-- TAB 1: OVERVIEW -->
      {#if store.inspectorTab === 'overview'}
        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Template DNA Passport</span>
            <span class="tpl-pill {ver.engine === 'vas-native' ? 'ok' : 'bad'}">
              {ver.engine}
            </span>
          </div>
          <div class="tpl-kv-list">
            <div class="tpl-kv">
              <span class="tpl-kv-k">Template ID</span>
              <span class="tpl-kv-v">{def.id}</span>
            </div>
            <div class="tpl-kv">
              <span class="tpl-kv-k">Owner Module</span>
              <span class="tpl-kv-v">{def.ownerModule}</span>
            </div>
            <div class="tpl-kv">
              <span class="tpl-kv-k">Artifact Kind</span>
              <span class="tpl-kv-v">{def.artifactKind}</span>
            </div>
            <div class="tpl-kv">
              <span class="tpl-kv-k">Version / Schema</span>
              <span class="tpl-kv-v">{ver.versionLabel} / Schema {ver.schemaVersion}</span>
            </div>
            <div class="tpl-kv">
              <span class="tpl-kv-k">Master–Instance</span>
              <span class="tpl-kv-v"
                >Master (Read-Only) · {store.selectedImpact?.totalInstances ?? 0} pinned</span
              >
            </div>
            <div class="tpl-kv">
              <span class="tpl-kv-k">Brand Lock</span>
              <span class="tpl-kv-v">
                {store.selectedBrandPolicy
                  ? `${store.selectedBrandPolicy.name} (${store.selectedBrandPolicy.revisionId})`
                  : 'None'}
              </span>
            </div>
            <div class="tpl-kv">
              <span class="tpl-kv-k">Rights ({store.rightsOperation})</span>
              <span class="tpl-kv-v">
                <span
                  class="tpl-pill {rightsPillClass(
                    store.selectedRightsEvaluation?.status ?? 'unknown',
                  )}"
                >
                  {store.selectedRightsEvaluation?.status ?? 'unknown'}
                </span>
              </span>
            </div>
            {#if ver.compositionRef}
              <div class="tpl-kv">
                <span class="tpl-kv-k">Composition Ref</span>
                <span class="tpl-kv-v"
                  >{ver.compositionRef.entityId}@{ver.compositionRef.revisionId}</span
                >
              </div>
            {/if}
            {#if ver.packageAssetRef}
              <div class="tpl-kv">
                <span class="tpl-kv-k">Package Asset Ref</span>
                <span class="tpl-kv-v"
                  >{ver.packageAssetRef.assetId} ({ver.packageAssetRef.assetVersionId})</span
                >
              </div>
            {/if}
          </div>
        </div>

        <!-- Version Stack & Publish Draft (Scenario B) -->
        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Version Stack ({store.selectedVersions.length})</span>
            <span style="font-size: 9.5px; color: #83a3b3;"
              >Pinned instances never auto-migrate</span
            >
          </div>
          {#each store.selectedVersions as v (v.id)}
            <div
              style="display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 5px 6px; border-radius: 6px; border: 1px solid {v.id ===
              ver.id
                ? '#3f8f88'
                : '#1b303c'}; background: {v.id === ver.id ? '#112e34' : '#0b1821'};"
            >
              <button
                type="button"
                style="background: none; border: none; color: inherit; text-align: left; cursor: pointer; flex: 1; min-width: 0;"
                onclick={() => store.selectVersion(v.id)}
              >
                <div style="font-size: 11px; font-weight: 600; color: #e4f4f8;">
                  {v.versionLabel}
                  <span style="font-weight: 400; color: #88a9b8;">(Schema {v.schemaVersion})</span>
                </div>
                <div style="font-size: 9.5px; color: #8aaab9;">{v.changeSummary}</div>
              </button>
              <div style="display: flex; align-items: center; gap: 4px;">
                <span
                  class="tpl-pill {v.lifecycle === 'published'
                    ? 'ok'
                    : v.lifecycle === 'draft'
                      ? 'info'
                      : v.lifecycle === 'deprecated'
                        ? 'warn'
                        : 'muted'}"
                >
                  {v.lifecycle}
                </span>
                {#if v.lifecycle === 'draft'}
                  <button
                    type="button"
                    class="tpl-btn sm primary"
                    onclick={() => store.publishDraftVersion(v.id)}
                  >
                    Publish
                  </button>
                {/if}
              </div>
            </div>
          {/each}
        </div>

        {#if store.selectedVersionComparison && store.selectedVersionComparison.valid && store.selectedVersionComparison.changes.length > 0}
          <div class="tpl-subbox">
            <div class="tpl-subbox-title">
              <span>
                Contract Diff ({store.selectedVersionComparison.source?.versionLabel} →
                {store.selectedVersionComparison.target?.versionLabel})
              </span>
              {#if store.selectedVersionComparison.breakingCount > 0}
                <span class="tpl-pill bad">
                  {store.selectedVersionComparison.breakingCount} breaking
                </span>
              {:else}
                <span class="tpl-pill ok">Compatible</span>
              {/if}
            </div>
            {#each store.selectedVersionComparison.changes as change (change.key + change.classification)}
              <div class="tpl-finding {change.breaking ? 'blocking' : 'info'}">
                <strong>{change.classification}</strong>: {change.summary}
              </div>
            {/each}
          </div>
        {/if}

        <!-- Quick Action Footer -->
        <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px;">
          <button
            type="button"
            class="tpl-btn primary"
            onclick={() => {
              const res = store.createSimulatedInstance();
              if (!res.created) store.inspectorTab = 'compatibility';
            }}
          >
            <Icon name="plus" size={12} />
            Instantiate (Pinned)
          </button>
          <button
            type="button"
            class="tpl-btn"
            disabled={!store.selectedImpact || store.selectedImpact.totalInstances === 0}
            onclick={() => store.openMigrationLab()}
          >
            <Icon name="workflow" size={12} />
            Preview Upgrade
          </button>
          <button type="button" class="tpl-btn" onclick={() => (store.portableOpen = true)}>
            <Icon name="file" size={12} />
            Portable Manifest
          </button>
          <button
            type="button"
            class="tpl-btn"
            onclick={() => store.openStudioHandoff('instantiate')}
          >
            <Icon name="external" size={12} />
            Open in Studio
          </button>
        </div>

        <!-- TAB 2: INPUTS & PARAMETER SANDBOX -->
      {:else if store.inspectorTab === 'inputs'}
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px;">
          <span style="font-size: 11px; color: #9fc0ce;">
            Parameter Sandbox ({ver.inputSchema.length} schema inputs)
          </span>
          {#if store.selectedSandboxOverrides.length > 0}
            <button
              type="button"
              class="tpl-btn sm"
              onclick={() => {
                inputError = '';
                store.resetAllSandboxOverrides();
              }}
            >
              Reset All ({store.selectedSandboxOverrides.length})
            </button>
          {/if}
        </div>

        {#if ver.engine !== 'vas-native'}
          <div class="tpl-finding blocking">
            <strong>Native Configuration Unsupported ({ver.engine})</strong>: Preview poster is
            shown for reference only. Parameters cannot be edited or instantiated natively in VAS
            frontend.
          </div>
        {:else if ver.inputSchema.length === 0}
          <div class="tpl-finding info">
            This template exposes zero configurable instance inputs.
          </div>
        {:else}
          <div class="tpl-finding info">
            Sandbox overrides preview locally without mutating Master defaults. Use <strong
              >Create Pinned Instance</strong
            > below to snapshot an independent instance.
          </div>

          {#if inputError}
            <div class="tpl-finding blocking" role="alert">
              <strong>Validation Rejected:</strong>
              {inputError}
            </div>
          {/if}

          {#each ver.inputSchema as field (field.key)}
            {@const currentVal = getFieldEffectiveValue(field)}
            {@const isOverridden = hasSandboxOverride(field.key)}
            {@const isLocked = !field.editable || Boolean(field.lockedByBrand)}
            <div class="tpl-field" data-input-field={field.key}>
              <div class="tpl-field-head">
                <span>
                  {field.label}
                  {#if field.required}<span style="color: #f8b4b4;">*</span>{/if}
                </span>
                <div style="display: inline-flex; gap: 4px; align-items: center;">
                  {#if isLocked}
                    <span class="tpl-pill warn">Brand-Locked</span>
                  {/if}
                  {#if isOverridden}
                    <button
                      type="button"
                      class="tpl-btn sm"
                      onclick={() => {
                        inputError = '';
                        store.resetSandboxInput(field.key);
                      }}
                    >
                      Reset
                    </button>
                  {/if}
                </div>
              </div>

              {#if field.type === 'text'}
                {#if field.multiline}
                  <textarea
                    class="tpl-textarea"
                    rows="2"
                    disabled={isLocked}
                    aria-label={field.label}
                    value={typeof currentVal === 'string' ? currentVal : ''}
                    oninput={(e) =>
                      applyOverride({
                        key: field.key,
                        type: 'text',
                        value: e.currentTarget.value,
                      })}></textarea>
                {:else}
                  <input
                    class="tpl-input"
                    type="text"
                    disabled={isLocked}
                    aria-label={field.label}
                    value={typeof currentVal === 'string' ? currentVal : ''}
                    oninput={(e) =>
                      applyOverride({
                        key: field.key,
                        type: 'text',
                        value: e.currentTarget.value,
                      })}
                  />
                {/if}
                {#if field.maxLength}
                  <span style="font-size: 9.5px; color: #7ea0b0;">
                    {typeof currentVal === 'string' ? currentVal.length : 0} / {field.maxLength} chars
                  </span>
                {/if}
              {:else if field.type === 'number'}
                <div style="display: flex; align-items: center; gap: 8px;">
                  <input
                    type="range"
                    style="flex: 1;"
                    disabled={isLocked}
                    aria-label="{field.label} slider"
                    min={field.min ?? 0}
                    max={field.max ?? 100}
                    step={field.step ?? 1}
                    value={typeof currentVal === 'number' ? currentVal : 0}
                    oninput={(e) =>
                      applyOverride({
                        key: field.key,
                        type: 'number',
                        value: Number(e.currentTarget.value),
                      })}
                  />
                  <span
                    style="font-size: 11px; color: #d9f1f5; font-variant-numeric: tabular-nums;"
                  >
                    {currentVal}{field.unit ? ` ${field.unit}` : ''}
                  </span>
                </div>
              {:else if field.type === 'color'}
                {#if store.selectedBrandPolicy && field.allowedTokenIds && field.allowedTokenIds.length > 0}
                  <div class="tpl-swatch-row">
                    {#each store.selectedBrandPolicy.approvedColors.filter( (c) => field.allowedTokenIds?.includes(c.id) ) as tok (tok.id)}
                      <button
                        type="button"
                        class="tpl-swatch"
                        class:active={currentVal === tok.hex}
                        disabled={isLocked}
                        onclick={() =>
                          applyOverride({ key: field.key, type: 'color', value: tok.hex })}
                      >
                        <span class="tpl-swatch-dot" style="background: {tok.hex};"></span>
                        {tok.label}
                      </button>
                    {/each}
                  </div>
                  <div style="display: flex; align-items: center; gap: 6px; margin-top: 4px;">
                    <input
                      class="tpl-input"
                      style="flex: 1;"
                      type="text"
                      aria-label="Test unapproved hex color for {field.label}"
                      bind:value={customColorDraft}
                    />
                    <button
                      type="button"
                      class="tpl-btn sm"
                      onclick={() =>
                        applyOverride({
                          key: field.key,
                          type: 'color',
                          value: customColorDraft,
                        })}
                    >
                      Test Hex
                    </button>
                  </div>
                {:else}
                  <input
                    class="tpl-input"
                    type="text"
                    disabled={isLocked}
                    aria-label={field.label}
                    value={typeof currentVal === 'string' ? currentVal : '#54CAB8'}
                    onchange={(e) =>
                      applyOverride({
                        key: field.key,
                        type: 'color',
                        value: e.currentTarget.value,
                      })}
                  />
                {/if}
              {:else if field.type === 'boolean'}
                <label
                  style="display: inline-flex; align-items: center; gap: 6px; font-size: 11px;"
                >
                  <input
                    type="checkbox"
                    disabled={isLocked}
                    checked={Boolean(currentVal)}
                    onchange={(e) =>
                      applyOverride({
                        key: field.key,
                        type: 'boolean',
                        value: e.currentTarget.checked,
                      })}
                  />
                  <span>{currentVal ? 'Enabled' : 'Disabled'}</span>
                </label>
              {:else if field.type === 'enum'}
                <select
                  class="tpl-select"
                  disabled={isLocked}
                  aria-label={field.label}
                  value={typeof currentVal === 'string' ? currentVal : ''}
                  onchange={(e) =>
                    applyOverride({
                      key: field.key,
                      type: 'enum',
                      value: e.currentTarget.value,
                    })}
                >
                  {#each field.options as opt (opt.value)}
                    <option value={opt.value}>{opt.label}</option>
                  {/each}
                </select>
              {:else if field.type === 'asset-ref'}
                {@const assetVal = currentVal as { assetId?: string } | undefined}
                <select
                  class="tpl-select"
                  disabled={isLocked}
                  aria-label={field.label}
                  value={assetVal?.assetId ?? ''}
                  onchange={(e) => {
                    const found = LIBRARY_ASSET_PICKER_OPTIONS.find(
                      (o) => o.ref.assetId === e.currentTarget.value,
                    );
                    if (found) {
                      applyOverride({
                        key: field.key,
                        type: 'asset-ref',
                        value: found.ref,
                      });
                    }
                  }}
                >
                  <option value="">Select Library Asset Ref...</option>
                  {#each LIBRARY_ASSET_PICKER_OPTIONS.filter( (o) => field.allowedMediaTypes.includes(o.mediaType) ) as opt (opt.ref.assetId)}
                    <option value={opt.ref.assetId}>{opt.label}</option>
                  {/each}
                </select>
              {/if}

              {#if field.description}
                <span style="font-size: 9.5px; color: #7e9fb0;">{field.description}</span>
              {/if}
            </div>
          {/each}

          <button
            type="button"
            class="tpl-btn primary"
            onclick={() => store.createSimulatedInstance()}
          >
            <Icon name="plus" size={12} />
            Create Pinned Instance from Sandbox
          </button>
        {/if}

        <!-- TAB 3: COMPATIBILITY & CAPABILITY MATRIX -->
      {:else if store.inspectorTab === 'compatibility' && store.selectedPreflight}
        {@const pre = store.selectedPreflight}
        {@const compatStatus = store.selectedCompatibilityStatus}
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px;">
          <span
            class="tpl-pill {compatStatus === 'compatible'
              ? 'ok'
              : compatStatus === 'requires-dependencies'
                ? 'warn'
                : 'bad'}"
          >
            Status: {compatStatus}
          </span>
          <span style="font-size: 10px; color: #83a3b3;">
            {pre.blockingCount} blocking · {pre.warningCount} warning(s)
          </span>
        </div>

        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Capability Matrix (7 Dimensions)</span>
          </div>
          <div class="tpl-cap-grid">
            {#each pre.capabilities as cap (cap.capability)}
              <div class="tpl-cap-cell">
                <div
                  style="display: flex; align-items: center; justify-content: space-between; gap: 4px;"
                >
                  <span
                    style="font-size: 10.5px; font-weight: 600; text-transform: capitalize; color: #e2f2f6;"
                  >
                    {cap.capability}
                  </span>
                  <span class="tpl-pill {capPillClass(cap.status)}">{cap.status}</span>
                </div>
                <span style="font-size: 9.5px; color: #88a8b7; line-height: 1.3;">
                  Basis: {cap.basis}{cap.findingIds.length > 0
                    ? ` · ${cap.findingIds.length} finding(s)`
                    : ''}
                </span>
              </div>
            {/each}
          </div>
        </div>

        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Preflight Findings ({pre.findings.length})</span>
          </div>
          {#if pre.findings.length === 0}
            <div class="tpl-finding info">
              Zero compatibility or dependency blockers for {store.activeProject?.name ??
                'current project'}.
            </div>
          {:else}
            {#each pre.findings as f (f.id)}
              <div class="tpl-finding {f.severity}">
                <div><strong>[{f.code}]</strong> {f.message}</div>
                {#if f.suggestedResolution}
                  <div style="margin-top: 3px; opacity: 0.9;">
                    Suggested: {f.suggestedResolution}
                  </div>
                {/if}
              </div>
            {/each}
          {/if}
        </div>

        <!-- TAB 4: DEPENDENCIES & CYCLE DETECTION -->
      {:else if store.inspectorTab === 'dependencies' && store.selectedDepGraph}
        {@const depGraph = store.selectedDepGraph}
        <div
          style="display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap;"
        >
          <span class="tpl-pill {depGraph.cycle.hasCycle ? 'bad' : 'ok'}">
            {depGraph.cycle.hasCycle ? 'Cycle Detected (Blocked)' : 'Acyclic Graph OK'}
          </span>
          <span style="font-size: 10px; color: #87a8b7;">
            Inventory rev: {store.dataset.inventory.revision}
          </span>
        </div>

        {#if depGraph.cycle.hasCycle}
          <div class="tpl-finding blocking">
            <strong>Circular Nested Template Dependency:</strong>
            <div>{depGraph.cycle.cyclePath.join(' → ')}</div>
          </div>
        {/if}

        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Resolved Dependencies ({depGraph.items.length})</span>
            <span style="font-size: 9.5px; color: #87a8b7;">No OS font/plugin auto-install</span>
          </div>
          {#if depGraph.items.length === 0}
            <p style="font-size: 11px; color: #8ba8b6;">No declared dependencies.</p>
          {:else}
            {#each depGraph.items as item (item.dependency.id)}
              <div class="tpl-field">
                <div class="tpl-field-head">
                  <span>{item.dependency.requirement.displayName}</span>
                  <span class="tpl-pill {depPillClass(item.status)}">{item.status}</span>
                </div>
                <div style="font-size: 10px; color: #8daab8;">
                  Kind: <strong>{item.dependency.requirement.kind}</strong> ·
                  {item.dependency.required ? 'Required' : 'Optional'} · Redistribution:
                  <strong>{item.dependency.redistributionRights}</strong>
                </div>
                <div style="font-size: 10px; color: #b5d1dc;">{item.reason}</div>
                {#if item.status !== 'available' && item.dependency.approvedAlternativeId}
                  <button
                    type="button"
                    class="tpl-btn sm primary"
                    style="align-self: flex-start; margin-top: 3px;"
                    onclick={() => store.applyApprovedDependencyAlternative(item.dependency.id)}
                  >
                    Review &amp; Apply Substitute: {item.dependency.approvedAlternativeLabel}
                  </button>
                {/if}
              </div>
            {/each}
          {/if}
        </div>

        <!-- TAB 5: BRAND POLICY & CONTEXTUAL RIGHTS -->
      {:else if store.inspectorTab === 'brand'}
        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Brand Policy (Read-Only Reference)</span>
            {#if store.selectedBrandPolicy}
              <span
                class="tpl-pill {store.selectedBrandPolicy.status === 'active' ? 'ok' : 'warn'}"
              >
                {store.selectedBrandPolicy.status}
              </span>
            {/if}
          </div>
          {#if !store.selectedBrandPolicy}
            <p style="font-size: 11px; color: #8ba8b6;">
              No Brand Policy attached to this template version.
            </p>
          {:else}
            <div style="font-size: 11px; font-weight: 600; color: #e6f5f8;">
              {store.selectedBrandPolicy.name} ({store.selectedBrandPolicy.id}@{store
                .selectedBrandPolicy.revisionId})
            </div>
            <div class="tpl-swatch-row">
              {#each store.selectedBrandPolicy.approvedColors as col (col.id)}
                <span class="tpl-swatch" style="cursor: default;">
                  <span class="tpl-swatch-dot" style="background: {col.hex};"></span>
                  {col.label} ({col.hex})
                </span>
              {/each}
            </div>
            <ul style="margin: 2px 0 0 14px; font-size: 10.5px; color: #a7c6d3; line-height: 1.4;">
              {#each store.selectedBrandPolicy.rules as rule (rule)}
                <li>{rule}</li>
              {/each}
            </ul>
            <p style="font-size: 9.5px; color: #7e9fb0;">
              Canonical Brand Policies are owned by the Brand Owner module. Templates validates
              overrides locally without editing brand rules.
            </p>
          {/if}
        </div>

        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Contextual Rights Preflight (11 Operations)</span>
          </div>
          <label
            style="display: flex; flex-direction: column; gap: 4px; font-size: 10.5px; color: #9fc0ce;"
          >
            <span>Evaluate Rights for Operation:</span>
            <select
              class="tpl-select"
              aria-label="Evaluate rights operation"
              value={store.rightsOperation}
              onchange={(e) =>
                (store.rightsOperation = e.currentTarget.value as TemplateRightsOperation)}
            >
              {#each RIGHTS_OPERATIONS as op (op.value)}
                <option value={op.value}>{op.label}</option>
              {/each}
            </select>
          </label>

          {#if store.selectedRightsEvaluation}
            {@const r = store.selectedRightsEvaluation}
            <div
              class="tpl-finding {r.status === 'allowed' || r.status === 'documented'
                ? 'info'
                : r.status === 'requires-review' || r.status === 'unknown'
                  ? 'warning'
                  : 'blocking'}"
            >
              <div
                style="display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 4px;"
              >
                <strong>{r.operation}</strong>
                <span class="tpl-pill {rightsPillClass(r.status)}">{r.status}</span>
              </div>
              {#each r.reasons as reason (reason)}
                <div>{reason}</div>
              {/each}
              {#if store.selectedLicense}
                <div style="margin-top: 4px; font-size: 9.5px; opacity: 0.9;">
                  License: {store.selectedLicense.licenseType} · Proof: {store.selectedLicense
                    .proofRef ?? 'None'} · Expires: {store.selectedLicense.expiresAt ??
                    'Unspecified'}
                </div>
              {/if}
            </div>
          {/if}
        </div>

        <!-- TAB 6: USAGE, INSTANCES & LINEAGE -->
      {:else if store.inspectorTab === 'usage' && store.selectedImpact}
        {@const impact = store.selectedImpact}
        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Real Pinned Instances ({impact.totalInstances})</span>
            {#if impact.upgradeCandidateCount > 0}
              <span class="tpl-pill warn">{impact.upgradeCandidateCount} update available</span>
            {/if}
          </div>
          {#if impact.instanceRows.length === 0}
            <p style="font-size: 11px; color: #8ba8b6;">
              Zero active Studio instances currently reference this template.
            </p>
          {:else}
            {#each impact.instanceRows as row (row.instance.id)}
              <div class="tpl-field" data-instance-row={row.instance.id}>
                <div class="tpl-field-head">
                  <span>{row.instance.id} · {row.instance.locationLabel}</span>
                  <span class="tpl-pill {row.inSync ? 'ok' : row.breakingUpgrade ? 'bad' : 'warn'}">
                    {row.versionLabel}
                  </span>
                </div>
                <div style="font-size: 10px; color: #8daab8;">
                  Rev {row.instance.revision} · {row.driftLabel} · {row.instance.overrides.length} override(s)
                </div>
                <div style="display: flex; flex-wrap: wrap; gap: 5px; margin-top: 3px;">
                  {#if row.upgradeAvailable}
                    <button
                      type="button"
                      class="tpl-btn sm primary"
                      onclick={() => store.openMigrationLab(row.instance.id)}
                    >
                      Migrate →
                    </button>
                  {/if}
                  <button
                    type="button"
                    class="tpl-btn sm"
                    onclick={() =>
                      store.openStudioHandoff('detach', def.id, row.instance.pinnedVersionId)}
                  >
                    Propose Detach
                  </button>
                </div>
              </div>
            {/each}
          {/if}
        </div>

        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Planned Usages ({impact.plannedUsages.length})</span>
            <span class="tpl-pill muted">Not Instantiated</span>
          </div>
          {#if impact.plannedUsages.length === 0}
            <p style="font-size: 10.5px; color: #8ba8b6;">
              No planned references in Storyboard / Blueprint / Series Studio.
            </p>
          {:else}
            {#each impact.plannedUsages as p (p.id)}
              <div class="tpl-kv">
                <span class="tpl-kv-k">{p.module} ({p.entityId})</span>
                <span class="tpl-kv-v">{p.label}</span>
              </div>
            {/each}
          {/if}
        </div>

        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Detached Studio Compositions ({impact.detachedCompositions.length})</span>
            <span class="tpl-pill muted">Lineage Only</span>
          </div>
          {#if impact.detachedCompositions.length === 0}
            <p style="font-size: 10.5px; color: #8ba8b6;">No detached compositions recorded.</p>
          {:else}
            {#each impact.detachedCompositions as det (det.compositionId)}
              <div class="tpl-kv">
                <span class="tpl-kv-k">{det.compositionId}@{det.compositionRevisionId}</span>
                <span class="tpl-kv-v">{det.label} (from {det.originVersionId})</span>
              </div>
            {/each}
          {/if}
        </div>
      {/if}
    </div>
  {/if}
</section>
