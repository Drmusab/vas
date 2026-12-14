<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();
</script>

<section
  class="ais-panel space-y-2.5 text-xs"
  aria-label="Skills and Tools V22 Contextual Bottom Dock"
>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="skt22-mode-btn"
        aria-pressed={store.skillsBottomDockTab === 'vertical-slice'}
        onclick={() => {
          store.skillsBottomDockOpen = true;
          store.skillsBottomDockTab = 'vertical-slice';
        }}
      >
        <Icon name="sparkles" size={13} />
        <span>Section 28 Vertical Slice ({store.skillsV22SliceStep}/16)</span>
      </button>

      <button
        type="button"
        class="skt22-mode-btn"
        aria-pressed={store.skillsBottomDockTab === 'passport'}
        onclick={() => {
          store.skillsBottomDockOpen = true;
          store.skillsBottomDockTab = 'passport';
        }}
      >
        <Icon name="shield" size={13} />
        <span>Qualification Summary</span>
      </button>

      <button
        type="button"
        class="skt22-mode-btn"
        aria-pressed={store.skillsBottomDockTab === 'genome-diff'}
        onclick={() => {
          store.skillsBottomDockOpen = true;
          store.skillsBottomDockTab = 'genome-diff';
        }}
      >
        <Icon name="git-compare" size={13} />
        <span>Genome Diff &amp; Consumers</span>
      </button>

      <button
        type="button"
        class="skt22-mode-btn"
        aria-pressed={store.skillsBottomDockTab === 'packs'}
        onclick={() => {
          store.skillsBottomDockOpen = true;
          store.skillsBottomDockTab = 'packs';
        }}
      >
        <Icon name="layers" size={13} />
        <span>Capability Packs ({store.capabilityPacks.length})</span>
      </button>
    </div>

    <button
      type="button"
      class="ais-btn py-0.5 px-2 text-[11px]"
      onclick={() => (store.skillsBottomDockOpen = !store.skillsBottomDockOpen)}
    >
      {store.skillsBottomDockOpen ? 'Collapse Dock' : 'Expand Dock'}
    </button>
  </div>

  {#if store.skillsBottomDockOpen}
    {#if store.skillsBottomDockTab === 'vertical-slice'}
      <div class="ais-panel-elevated space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong class="text-slate-100">
              Section 28 End-to-End Vertical Slice: Generated Media Review (Steps 1–16)
            </strong>
            <div class="text-[11px] text-slate-400">
              Steps through identity → package → contracts → local validation → missing reference
              failure → qualification → local draft → genome diff → pinned consumers → image
              resolution → video scope rejection &amp; Gap Report → qualified video alternative.
            </div>
          </div>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              class="ais-btn ais-btn-primary"
              disabled={store.skillsV22SliceStep >= 16}
              onclick={() => store.advanceSkillsV22VerticalSlice()}
            >
              Advance Slice Step ({store.skillsV22SliceStep}/16)
            </button>
            <button
              type="button"
              class="ais-btn"
              onclick={() => store.resetSkillsV22VerticalSlice()}
            >
              Reset Slice
            </button>
          </div>
        </div>

        <div
          class="max-h-36 space-y-1 overflow-y-auto rounded border border-[#2b3c4b] bg-[#0b1118] p-2 font-mono text-[11px] text-slate-200"
        >
          {#each store.skillsV22SliceLog as entry (entry)}
            <div>{entry}</div>
          {/each}
        </div>
      </div>
    {:else if store.skillsBottomDockTab === 'passport'}
      <div class="ais-panel-elevated grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {#each store.selectedCapabilityReadinessV22.checks as chk (chk.id)}
          <div class="rounded border border-[#2b3c4b] bg-[#0b1118] p-2">
            <div class="flex items-center justify-between gap-1">
              <span class="truncate font-semibold text-slate-200">{chk.label}</span>
              <span
                class="ais-badge {chk.outcome === 'pass'
                  ? 'ais-badge-verified'
                  : chk.outcome === 'not-applicable'
                    ? 'ais-badge-muted'
                    : 'ais-badge-approval'}"
              >
                {chk.outcome}
              </span>
            </div>
            <div class="mt-1 line-clamp-2 text-[10px] text-slate-400">{chk.reason}</div>
          </div>
        {/each}
      </div>
    {:else if store.skillsBottomDockTab === 'genome-diff'}
      <div class="ais-panel-elevated space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="text-slate-100">
            Genome Diff ({store.capabilityGenomeDiffReport.baselineRevisionId} →
            {store.capabilityGenomeDiffReport.candidateRevisionId}) ·
            {store.capabilityGenomeDiffReport.overallClassification.toUpperCase()}
          </strong>
          <span class="text-[11px] text-slate-400">
            Input: {store.capabilityGenomeDiffReport.inputCompatibility} · Output:
            {store.capabilityGenomeDiffReport.outputCompatibility} · Invalidates Cert:
            {store.capabilityGenomeDiffReport.invalidatesCertification}
          </span>
        </div>
        <div class="grid gap-2 md:grid-cols-3">
          {#each store.capabilityConsumerImpactReport.visibleImpacts as imp (imp.binding.id)}
            <div class="rounded border border-[#2b3c4b] bg-[#0b1118] p-2">
              <div class="font-semibold text-slate-200">{imp.binding.consumerLabel}</div>
              <div class="text-[11px] text-amber-300">{imp.compatibility}</div>
              <div class="mt-0.5 text-[11px] text-slate-400">{imp.reason}</div>
            </div>
          {/each}
        </div>
      </div>
    {:else if store.skillsBottomDockTab === 'packs'}
      <!-- Reference-Only Capability Packs & Composer (Section 23) -->
      <div class="ais-panel-elevated space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong class="text-slate-100">
              Reference-Only Capability Packs &amp; Composer (Never an Executable Workflow Graph)
            </strong>
            <div class="text-[11px] text-slate-400">
              Groups version-pinned capability references for handoff to Agents V21 or Creative
              Workflows V12 without assigning execution order.
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <select
              aria-label="Select capability pack"
              class="ais-select"
              value={store.selectedCapabilityPackId}
              onchange={(e) =>
                (store.selectedCapabilityPackId = (e.currentTarget as HTMLSelectElement).value)}
            >
              {#each store.capabilityPacks as pk (pk.id)}
                <option value={pk.id}>{pk.name} ({pk.members.length} refs)</option>
              {/each}
            </select>

            <select
              aria-label="Select pack handoff destination"
              class="ais-select"
              value={store.packHandoffDestination}
              onchange={(e) => {
                const dest = (e.currentTarget as HTMLSelectElement).value as
                  'Agents V21' | 'Creative Workflows V12';
                store.packHandoffDestination = dest;
                store.packHandoffTargetId =
                  dest === 'Agents V21' ? 'AGT-014' : 'wf-sc03-visual-pack';
              }}
            >
              <option value="Agents V21">Target: Agents V21 (AGT-014)</option>
              <option value="Creative Workflows V12">Target: Creative Workflows V12</option>
            </select>

            <button
              type="button"
              class="ais-btn ais-btn-primary"
              onclick={() => store.stagePackHandoffProposal()}
            >
              Stage Reference Handoff
            </button>
          </div>
        </div>

        <div class="grid gap-2 md:grid-cols-2">
          <div class="rounded border border-[#2b3c4b] bg-[#0b1118] p-2 space-y-1">
            <div class="font-semibold text-[#2dd4bf]">{store.selectedCapabilityPack.name}</div>
            <p class="text-slate-300">{store.selectedCapabilityPack.purpose}</p>
            <div class="text-[11px] text-slate-400">
              Gaps: {store.selectedCapabilityPack.coverageGaps.join(' ') || 'None declared'}
            </div>
          </div>
          <div class="rounded border border-[#2b3c4b] bg-[#0b1118] p-2 space-y-1">
            <div class="font-semibold text-slate-200">Pinned Capability Members</div>
            {#each store.selectedCapabilityPack.members as mem (mem.capabilityRevisionRef.entityId)}
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-mono text-[#2dd4bf]">
                  {mem.capabilityRevisionRef.entityId}@{mem.capabilityRevisionRef.revisionId}
                </span>
                <span class="text-slate-400">{mem.roleLabel} ({mem.requirement})</span>
              </div>
            {/each}
          </div>
        </div>

        {#if store.lastPackHandoffSummary}
          <div
            class="rounded border border-[#2dd4bf]/40 bg-[#2dd4bf]/10 px-2.5 py-1.5 text-[11px] text-[#99f6e4]"
          >
            {store.lastPackHandoffSummary}
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</section>
