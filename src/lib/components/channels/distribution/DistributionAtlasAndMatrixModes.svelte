<script lang="ts">
  import { ALL_COMMUNICATION_PURPOSES } from '$lib/channels/domain';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  let { mode }: { mode: 'atlas' | 'matrix' } = $props();
  const store = channelsWorkspace();

  let showAtlasTableAlt = $state(false);

  const atlasLayerTitles: { layer: 0 | 1 | 2 | 3 | 4 | 5; label: string }[] = [
    { layer: 0, label: '1. Source Story' },
    { layer: 1, label: '2. Content Family' },
    { layer: 2, label: '3. Variant Bindings' },
    { layer: 3, label: '4. Purposes (6)' },
    { layer: 4, label: '5. Destinations' },
    { layer: 5, label: '6. Intents' },
  ];

  function toggleBatchVariant(revId: string) {
    if (store.v29BatchSelectedVariantRevs.includes(revId)) {
      store.v29BatchSelectedVariantRevs = store.v29BatchSelectedVariantRevs.filter(
        (id) => id !== revId,
      );
    } else {
      store.v29BatchSelectedVariantRevs = [...store.v29BatchSelectedVariantRevs, revId];
    }
  }

  function toggleBatchSlot(slotId: string) {
    if (store.v29BatchSelectedSlotIds.includes(slotId)) {
      store.v29BatchSelectedSlotIds = store.v29BatchSelectedSlotIds.filter((id) => id !== slotId);
    } else {
      store.v29BatchSelectedSlotIds = [...store.v29BatchSelectedSlotIds, slotId];
    }
  }
</script>

{#if mode === 'atlas'}
  <!-- Section 8: 6-Layer Narrative Distribution Atlas -->
  <div class="flex flex-col gap-3">
    <section class="chn-panel flex flex-col gap-2.5" aria-label="Narrative Distribution Atlas">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            Narrative Distribution Atlas ({store.v29AtlasGraph.nodes.length} Nodes · {store
              .v29AtlasGraph.edges.length} Semantic Relationships)
          </h2>
          <p class="text-xs text-slate-400">
            Approved Story &rarr; Content Family &rarr; Version-Pinned Bindings &rarr; Communication
            Purposes &rarr; Channel Destinations &rarr; Immutable Intents. Read-only planning
            projection (not an executable workflow builder).
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            class="chn-btn text-[10px]"
            onclick={() => (showAtlasTableAlt = !showAtlasTableAlt)}
          >
            {showAtlasTableAlt ? '6-Layer Atlas View' : 'Accessible Table View'}
          </button>
          <button
            type="button"
            class="chn-btn px-2 py-0.5 text-[10px]"
            onclick={() => (store.v29AtlasZoom = Math.max(80, store.v29AtlasZoom - 10))}
          >
            -
          </button>
          <span class="text-[10px] text-slate-400">{store.v29AtlasZoom}%</span>
          <button
            type="button"
            class="chn-btn px-2 py-0.5 text-[10px]"
            onclick={() => (store.v29AtlasZoom = Math.min(120, store.v29AtlasZoom + 10))}
          >
            +
          </button>
          <button
            type="button"
            class="chn-btn px-2 py-0.5 text-[10px]"
            onclick={() => {
              store.v29AtlasPurposeFilter = 'all';
              store.v29AtlasDestinationFilter = 'all';
              store.v29AtlasLocaleFilter = 'all';
              store.v29AtlasWaveFilter = 'all';
              store.v29AtlasZoom = 100;
            }}
          >
            Reset Filters
          </button>
        </div>
      </div>

      <!-- 8.4 Atlas Contextual Filters -->
      <div
        class="grid grid-cols-2 gap-1.5 border-t border-slate-800 pt-2 text-[11px] sm:grid-cols-4"
      >
        <select
          aria-label="Filter atlas by communication purpose"
          class="chn-select"
          bind:value={store.v29AtlasPurposeFilter}
        >
          <option value="all">All 6 Purposes</option>
          {#each ALL_COMMUNICATION_PURPOSES as p (p)}
            <option value={p}>Purpose: {p}</option>
          {/each}
        </select>

        <select
          aria-label="Filter atlas by destination"
          class="chn-select"
          bind:value={store.v29AtlasDestinationFilter}
        >
          <option value="all">All Destinations</option>
          {#each store.v28VisibleDestinations as dest (dest.id)}
            <option value={dest.id}>{dest.v28Code} · {dest.displayName}</option>
          {/each}
        </select>

        <select
          aria-label="Filter atlas by locale"
          class="chn-select"
          bind:value={store.v29AtlasLocaleFilter}
        >
          <option value="all">All Locales (BCP 47)</option>
          <option value="en-US">en-US (English Global)</option>
          <option value="ar-IQ">ar-IQ (Arabic MENA)</option>
        </select>

        <select
          aria-label="Filter atlas by distribution wave"
          class="chn-select"
          bind:value={store.v29AtlasWaveFilter}
        >
          <option value="all">All 6 Waves</option>
          {#each store.v29PlanWaves as w (w.id)}
            <option value={w.id}>{w.code} ({w.purpose})</option>
          {/each}
        </select>
      </div>

      {#if showAtlasTableAlt}
        <div class="chn-table-wrap">
          <table class="chn-table">
            <thead>
              <tr>
                <th>From Entity</th>
                <th>Relationship</th>
                <th>To Entity</th>
                <th>Context</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {#each store.v29AtlasGraph.edges as edge (edge.id)}
                {@const fromNode = store.v29AtlasGraph.nodes.find((n) => n.id === edge.fromNodeId)}
                {@const toNode = store.v29AtlasGraph.nodes.find((n) => n.id === edge.toNodeId)}
                <tr>
                  <td class="font-medium text-slate-200">{fromNode?.label ?? edge.fromNodeId}</td>
                  <td><code class="text-teal-300">{edge.relationship}</code></td>
                  <td class="font-medium text-slate-200">{toNode?.label ?? edge.toNodeId}</td>
                  <td class="text-slate-400">{edge.label}</td>
                  <td>
                    <span
                      class="chn-badge {edge.status === 'active'
                        ? 'chn-badge-pass'
                        : edge.status === 'blocked'
                          ? 'chn-badge-block'
                          : 'chn-badge-warn'}"
                    >
                      {edge.status}
                    </span>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <div
          class="grid grid-cols-1 gap-2 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 md:grid-cols-3 xl:grid-cols-6"
          style="font-size: {Math.round((11 * store.v29AtlasZoom) / 100)}px"
        >
          {#each atlasLayerTitles as col (col.layer)}
            <div class="flex min-w-[140px] flex-col gap-1.5">
              <span class="text-[10px] font-semibold tracking-wider text-teal-300 uppercase">
                {col.label}
              </span>
              {#each store.v29AtlasGraph.nodes.filter((n) => n.layerIndex === col.layer) as node (node.id)}
                <button
                  type="button"
                  class="chn-card-interactive py-1.5"
                  class:selected={node.linkedBindingId !== null &&
                    node.linkedBindingId === store.v29SelectedBinding?.revisionId}
                  onclick={() => {
                    if (node.linkedBindingId) {
                      store.selectV29Binding(node.linkedBindingId);
                    }
                  }}
                >
                  <div class="flex items-center justify-between gap-1">
                    <strong class="truncate text-[11px] text-slate-100" title={node.label}>
                      {node.label}
                    </strong>
                  </div>
                  <div class="truncate text-[10px] text-slate-400">{node.subtitle}</div>
                  <div class="mt-1 flex flex-wrap gap-1">
                    <span
                      class="chn-badge text-[9px] {node.statusTone === 'pass'
                        ? 'chn-badge-pass'
                        : node.statusTone === 'block'
                          ? 'chn-badge-block'
                          : node.statusTone === 'warn'
                            ? 'chn-badge-warn'
                            : 'chn-badge-conn'}"
                    >
                      {node.statusBadge}
                    </span>
                    {#if node.hasStaleDependency}
                      <span class="chn-badge chn-badge-warn text-[9px]">Stale Rev</span>
                    {/if}
                  </div>
                </button>
              {/each}
            </div>
          {/each}
        </div>
      {/if}
    </section>

    <!-- Compact Wave & Coverage Strip inside Atlas View -->
    <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <section class="chn-panel flex flex-col gap-2" aria-label="Distribution Waves Overview">
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-semibold text-slate-100">
            6-Wave Relative Sequencing ({store.v29CycleResult.hasCycle
              ? 'CYCLE BLOCKED'
              : 'Acyclic Verified'})
          </h3>
          <button
            type="button"
            class="text-[11px] text-teal-300 underline"
            onclick={() => (store.v29Mode = 'waves')}
          >
            Inspect Dependencies &rarr;
          </button>
        </div>
        <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-3 text-[11px]">
          {#each store.v29PlanWaves as wave (wave.id)}
            {@const waveBindings = store.v29PlanBindings.filter(
              (b) => b.waveRef === wave.id && b.assignmentState === 'assigned',
            )}
            <div class="chn-card py-1.5">
              <div class="flex items-center justify-between">
                <strong class="text-slate-100">{wave.code}</strong>
                <span class="chn-badge text-[9px]">{waveBindings.length} bind</span>
              </div>
              <div class="truncate text-[10px] text-slate-400">{wave.purpose}</div>
            </div>
          {/each}
        </div>
      </section>

      <section class="chn-panel flex flex-col gap-2" aria-label="Narrative Coverage Overview">
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-semibold text-slate-100">
            Narrative Obligation Coverage (Defined Denominator)
          </h3>
          <button
            type="button"
            class="text-[11px] text-teal-300 underline"
            onclick={() => (store.v29Mode = 'coverage')}
          >
            Open Gap Inspector &rarr;
          </button>
        </div>
        {#if store.v29MasterVsSupportingCoverage}
          <div class="grid grid-cols-3 gap-1.5 text-[11px]">
            <div class="chn-card py-1.5">
              <div class="text-[10px] text-slate-400">Master (Reviewed)</div>
              <strong class="text-emerald-300">
                {store.v29MasterVsSupportingCoverage.masterReviewed.displayLabel}
              </strong>
            </div>
            <div class="chn-card py-1.5">
              <div class="text-[10px] text-slate-400">Supporting (Reviewed)</div>
              <strong class="text-teal-300">
                {store.v29MasterVsSupportingCoverage.supportingReviewed.displayLabel}
              </strong>
            </div>
            <div class="chn-card py-1.5">
              <div class="text-[10px] text-slate-400">Entire Plan (Planned)</div>
              <strong class="text-sky-300">
                {store.v29MasterVsSupportingCoverage.entirePlanned.displayLabel}
              </strong>
            </div>
          </div>
        {/if}
      </section>
    </div>
  </div>
{:else}
  <!-- Sections 9, 14 & 18: Variant Routing Matrix, Batch Assignment, Platform Preview, Redundancy & Substitution -->
  <div class="flex flex-col gap-3">
    <section class="chn-panel flex flex-col gap-2.5" aria-label="Variant Routing Matrix">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            Capability-Aware Variant Routing Matrix (Destination &times; Format Slots)
          </h2>
          <p class="text-xs text-slate-400">
            Columns preserve exact Connected Channels V28 destination identities (e.g., CH-001
            Long-Form vs CH-001 Shorts Surface vs CH-001B Secondary Shorts). Assignment,
            Preparation, Review, Eligibility, and Delivery remain independent dimensions.
          </p>
        </div>
      </div>

      <div class="chn-table-wrap">
        <table class="chn-table">
          <thead>
            <tr>
              <th>Variant</th>
              {#each store.dataset.v29Distribution.matrixSlots as slot (slot.slotId)}
                <th>
                  <div>{slot.v28Code} · {slot.destinationLabel}</div>
                  <div class="font-normal text-teal-300 normal-case">{slot.formatLabel}</div>
                </th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each store.v29ContentFamily as variant (variant.revisionId)}
              <tr>
                <td class="whitespace-nowrap">
                  <div class="font-semibold text-slate-100">{variant.id}</div>
                  <div
                    class="max-w-[180px] truncate text-[10px] text-slate-400"
                    dir={variant.textDirection}
                  >
                    {variant.title}
                  </div>
                </td>
                {#each store.dataset.v29Distribution.matrixSlots as slot (slot.slotId)}
                  {@const binding = store.v29PlanBindings.find(
                    (b) =>
                      b.contentVariantRevisionRef === variant.revisionId &&
                      b.destinationChannelRef === slot.destinationChannelRef &&
                      b.platformFormatRef === slot.formatProfileRef &&
                      b.assignmentState === 'assigned',
                  )}
                  <td>
                    {#if binding}
                      {@const res = store.v29BindingResolutions.get(binding.revisionId)}
                      <button
                        type="button"
                        class="flex flex-col gap-0.5 rounded border px-1.5 py-1 text-start text-[10px] {store
                          .v29SelectedBinding?.revisionId === binding.revisionId
                          ? 'border-teal-400 bg-teal-950/40'
                          : 'border-slate-700 bg-slate-900/60'}"
                        onclick={() => store.selectV29Binding(binding.revisionId)}
                      >
                        <span class="font-mono font-semibold text-slate-100">
                          {binding.id} ({binding.waveRef ?? '—'})
                        </span>
                        <span
                          class="chn-badge text-[9px] {res?.eligibility === 'eligible'
                            ? 'chn-badge-pass'
                            : res?.eligibility === 'blocked'
                              ? 'chn-badge-block'
                              : 'chn-badge-warn'}"
                        >
                          {res?.eligibility ?? 'unknown'} · {binding.intendedDeliveryMode}
                        </span>
                        <span class="text-[9px] text-slate-400">Rev: {binding.reviewState}</span>
                      </button>
                    {:else}
                      <span class="text-[10px] text-slate-600">—</span>
                    {/if}
                  </td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <!-- 9.5 Batch Assignment Sandbox (Never silently skips failed/duplicate items!) -->
    <section class="chn-panel flex flex-col gap-2.5" aria-label="Batch Assignment Preview">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-xs font-semibold text-slate-100">
            Batch Destination Assignment Sandbox (Zero Silent Skipping · Shared Asset Reuse)
          </h3>
          <p class="text-[11px] text-slate-400">
            Select variants and target destination+format slots to preview per-binding capability,
            format, and duplicate-occurrence outcomes before staging draft bindings.
          </p>
        </div>
        <button
          type="button"
          class="chn-btn chn-btn-primary"
          onclick={() => store.commitV29BatchAssignment()}
        >
          Confirm Valid Draft Assignments ({store.v29BatchPreview.filter(
            (p) =>
              p.outcome === 'ready-to-stage-draft' || p.outcome === 'conditional-manual-or-prep',
          ).length}/{store.v29BatchPreview.length})
        </button>
      </div>

      <div class="grid gap-2 md:grid-cols-2 text-xs">
        <div class="chn-card flex flex-col gap-1">
          <strong class="text-[11px] text-slate-200">1. Select Source Family Variants</strong>
          <div class="flex flex-wrap gap-1.5">
            {#each store.v29ContentFamily as v (v.revisionId)}
              <label class="chn-badge cursor-pointer">
                <input
                  type="checkbox"
                  checked={store.v29BatchSelectedVariantRevs.includes(v.revisionId)}
                  onchange={() => toggleBatchVariant(v.revisionId)}
                />
                <span>{v.id} ({v.formatCategory})</span>
              </label>
            {/each}
          </div>
        </div>

        <div class="chn-card flex flex-col gap-1">
          <strong class="text-[11px] text-slate-200"
            >2. Select Target Destination + Format Slots</strong
          >
          <div class="flex flex-wrap gap-1.5">
            {#each store.dataset.v29Distribution.matrixSlots as slot (slot.slotId)}
              <label class="chn-badge cursor-pointer">
                <input
                  type="checkbox"
                  checked={store.v29BatchSelectedSlotIds.includes(slot.slotId)}
                  onchange={() => toggleBatchSlot(slot.slotId)}
                />
                <span>{slot.v28Code} · {slot.formatLabel}</span>
              </label>
            {/each}
          </div>
        </div>
      </div>

      {#if store.v29BatchPreview.length > 0}
        <div class="chn-table-wrap">
          <table class="chn-table">
            <thead>
              <tr>
                <th>Variant Revision</th>
                <th>Destination &amp; Format</th>
                <th>Outcome</th>
                <th>Diagnostic Explanation</th>
              </tr>
            </thead>
            <tbody>
              {#each store.v29BatchPreview as item (`${item.variantRevisionRef}:${item.destinationChannelRef}:${item.formatProfileRef}`)}
                <tr>
                  <td class="font-mono text-slate-200">{item.variantRevisionRef}</td>
                  <td>{item.destinationChannelRef} · {item.formatProfileRef}</td>
                  <td>
                    <span
                      class="chn-badge {item.outcome === 'ready-to-stage-draft'
                        ? 'chn-badge-pass'
                        : item.outcome === 'conditional-manual-or-prep'
                          ? 'chn-badge-warn'
                          : 'chn-badge-block'}"
                    >
                      {item.outcome}
                    </span>
                  </td>
                  <td class="text-slate-300">{item.explanation}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>

    <!-- 14.4 Illustrative Platform Preview + 18.1/18.2 Redundancy & Channel Substitution -->
    <div class="grid gap-3 lg:grid-cols-2">
      <section class="chn-panel flex flex-col gap-2" aria-label="Illustrative Platform Preview">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-xs font-semibold text-slate-100">
            Platform Preview Workbench · {store.v29SelectedBinding?.id ?? 'None'}
          </h3>
          <span class="chn-badge chn-badge-warn">
            Illustrative format preview — not verified native platform rendering
          </span>
        </div>
        {#if store.v29SelectedBinding && store.v29SelectedBindingVariant}
          {@const fmt = store.dataset.formatProfiles.find(
            (f) => f.id === store.v29SelectedBinding!.platformFormatRef,
          )}
          <div class="chn-card flex flex-col gap-1.5 text-xs">
            <div class="flex items-center justify-between text-[11px] text-slate-400">
              <span>Format: <strong class="text-slate-200">{fmt?.displayName}</strong></span>
              <span
                >Aspect: <code>{fmt?.aspectRatio}</code> · Locale:
                <code>{store.v29SelectedBinding.locale}</code></span
              >
            </div>
            <div
              class="rounded border border-dashed border-slate-700 bg-slate-950/70 p-3"
              dir={store.v29SelectedBindingVariant.textDirection}
            >
              <div class="font-semibold text-slate-100">
                {store.v29SelectedBindingVariant.title}
              </div>
              <p class="mt-1 text-[11px] text-slate-300">
                {store.v29SelectedBindingVariant.variantStatement}
              </p>
            </div>
            <div class="text-[10px] text-slate-400">
              Safe Area: {fmt?.safeAreaGuidance} · Link Rule: {fmt?.linkPlacementRule}
            </div>
          </div>
        {/if}
      </section>

      <section
        class="chn-panel flex flex-col gap-2"
        aria-label="Channel Substitution and Redundancy"
      >
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-xs font-semibold text-slate-100">
            Channel Substitution &amp; Overlap Diagnostics
          </h3>
          <button
            type="button"
            class="chn-btn chn-btn-warn text-[10px]"
            onclick={() => store.runV29ScenarioD_DirectCapabilityLossAndSubstitution()}
          >
            Scenario D: Simulate CH-002 Direct Loss
          </button>
        </div>

        {#if store.v29SubstitutionCandidates.length > 0}
          <div class="flex flex-col gap-1 text-[11px]">
            {#each store.v29SubstitutionCandidates.slice(0, 3) as sub (`${sub.proposedDestinationChannelRef}:${sub.proposedFormatProfileRef}:${sub.proposedDeliveryMode}`)}
              <div class="chn-card flex items-center justify-between gap-2 py-1.5">
                <div>
                  <div class="font-medium text-slate-100">
                    &rarr; {sub.proposedDestinationChannelRef} ({sub.proposedDeliveryMode})
                  </div>
                  <div class="text-[10px] text-slate-400">
                    +{sub.additionalEffortHours}h · Publishing review required
                  </div>
                </div>
                {#if sub.proposedDestinationChannelRef === store.v29SelectedBinding?.destinationChannelRef}
                  <button
                    type="button"
                    class="chn-btn text-[10px]"
                    onclick={() =>
                      store.updateV29BindingDraft(store.v29SelectedBinding!.revisionId, {
                        intendedDeliveryMode: sub.proposedDeliveryMode,
                        reviewState: 'under-review',
                      })}
                  >
                    Propose {sub.proposedDeliveryMode} Route
                  </button>
                {/if}
              </div>
            {/each}
          </div>
        {/if}

        <div class="border-t border-slate-800 pt-1.5 text-[10px] text-slate-400">
          Overlap Findings: {store.v29RedundancyFindings.length} (multi-locale and multi-destination pairs
          preserved as complementary; zero auto-deletion).
        </div>
      </section>
    </div>
  </div>
{/if}
