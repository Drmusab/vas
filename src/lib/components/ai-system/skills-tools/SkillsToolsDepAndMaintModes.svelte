<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { OwnershipResolutionAction } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const ownershipActions: readonly OwnershipResolutionAction[] = [
    'keep-separate',
    'refine-boundaries',
    'extract-shared-logic',
    'select-canonical-owner',
    'introduce-compatibility-alias',
    'propose-merge',
    'deprecate',
    'reject-merge',
  ];
</script>

{#if store.skillsWorkbenchMode === 'dependency'}
  <!-- DEPENDENCY INTELLIGENCE & BLAST RADIUS MODE (Section 17) -->
  <div class="space-y-3" aria-label="Capability Dependency Intelligence Workbench">
    <section class="ais-panel space-y-2.5 text-xs">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="network" size={16} />
            <span>
              Version-Aware Dependency Graph &amp; Cycle Guard · {store.selectedCapabilityDefinition
                .id}@{store.selectedCapabilityRevision.version}
            </span>
          </div>
          <p class="ais-panel-subtitle">
            Distinguishes engineering dependencies from workflow execution order. Only mandatory
            "requires" edges count as cycles — harmless reciprocal peer links are preserved.
          </p>
        </div>
        <span
          class="ais-badge {store.selectedCapabilityDependencyReport.allMandatorySatisfied
            ? 'ais-badge-verified'
            : 'ais-badge-blocked'}"
        >
          {store.selectedCapabilityDependencyReport.allMandatorySatisfied
            ? 'Mandatory Deps Resolved'
            : 'Blocked by Dependency'}
        </span>
      </div>

      <!-- Read-Only SVG Dependency Topology -->
      <svg
        viewBox="0 0 640 132"
        class="w-full rounded border border-[#2b3c4b] bg-[#0e1720] p-2"
        role="img"
        aria-label="Read-only version-pinned capability dependency graph"
      >
        <line x1="175" y1="42" x2="245" y2="66" stroke="#a78bfa" stroke-width="1.6" />
        <line x1="175" y1="94" x2="245" y2="66" stroke="#60a5fa" stroke-width="1.6" />
        <line x1="405" y1="66" x2="470" y2="40" stroke="#2dd4bf" stroke-width="1.6" />
        <line x1="405" y1="66" x2="470" y2="94" stroke="#38bdf8" stroke-width="1.6" />

        <rect x="12" y="18" width="163" height="44" rx="6" fill="#1a2936" stroke="#a78bfa" />
        <text x="93" y="37" text-anchor="middle" fill="#e2e8f0" font-size="10" font-weight="600">
          Pinned Consumers
        </text>
        <text x="93" y="52" text-anchor="middle" fill="#94a3b8" font-size="9">
          {store.selectedCapabilityExtendedBlastRadius.authorizedConsumers.length} authorized ·
          {store.selectedCapabilityExtendedBlastRadius.redactedForeignWorkspaceConsumerCount} redacted
        </text>

        <rect x="12" y="72" width="163" height="44" rx="6" fill="#1a2936" stroke="#60a5fa" />
        <text x="93" y="91" text-anchor="middle" fill="#e2e8f0" font-size="10" font-weight="600">
          Capability Packs
        </text>
        <text x="93" y="106" text-anchor="middle" fill="#94a3b8" font-size="9">
          {store.selectedCapabilityExtendedBlastRadius.affectedPackIds.length} reference pack(s)
        </text>

        <rect x="245" y="36" width="160" height="60" rx="6" fill="#121d28" stroke="#2dd4bf" />
        <text x="325" y="60" text-anchor="middle" fill="#2dd4bf" font-size="10" font-weight="700">
          {store.selectedCapabilityDefinition.id.slice(0, 25)}
        </text>
        <text x="325" y="78" text-anchor="middle" fill="#94a3b8" font-size="9">
          {store.selectedCapabilityRevision.version} (pinned snapshot)
        </text>

        <rect x="470" y="18" width="158" height="44" rx="6" fill="#1a2936" stroke="#2dd4bf" />
        <text x="549" y="37" text-anchor="middle" fill="#e2e8f0" font-size="10" font-weight="600">
          Declared Dependencies
        </text>
        <text x="549" y="52" text-anchor="middle" fill="#94a3b8" font-size="9">
          {store.selectedCapabilityDependencyReport.items.length} relationship(s)
        </text>

        <rect x="470" y="72" width="158" height="44" rx="6" fill="#1a2936" stroke="#38bdf8" />
        <text x="549" y="91" text-anchor="middle" fill="#e2e8f0" font-size="10" font-weight="600">
          Mandatory Cycle Check
        </text>
        <text x="549" y="106" text-anchor="middle" fill="#94a3b8" font-size="9">
          {store.mandatoryCycleReport.cycles.length} active cycle(s) in catalog
        </text>
      </svg>

      <!-- Accessible Dependency Table -->
      <div class="ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Relationship</th>
              <th>Target Entity &amp; Revision</th>
              <th>Target Kind</th>
              <th>Requirement</th>
              <th>Resolution Status</th>
              <th>Explanation</th>
            </tr>
          </thead>
          <tbody>
            {#each store.selectedCapabilityDependencyReport.items as item (item.dependency.id)}
              <tr>
                <td class="font-mono text-[#a78bfa]">{item.dependency.semanticKind}</td>
                <td class="font-mono text-slate-200">
                  {item.dependency.targetRef}{item.dependency.targetRevisionRef
                    ? `@${item.dependency.targetRevisionRef}`
                    : ''}
                </td>
                <td>{item.dependency.targetKind}</td>
                <td>{item.dependency.mandatory ? 'Required' : 'Optional / Peer'}</td>
                <td>
                  <span
                    class="ais-badge {item.status === 'resolved'
                      ? 'ais-badge-verified'
                      : item.blocking
                        ? 'ais-badge-blocked'
                        : 'ais-badge-approval'}"
                  >
                    {item.status}
                  </span>
                </td>
                <td class="text-slate-300">{item.explanation}</td>
              </tr>
            {:else}
              <tr>
                <td colspan="6" class="text-slate-400">
                  Zero explicit capability dependencies declared for this revision.
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      <!-- Mandatory Cycle Report vs Harmless Reciprocal Peer Distinction -->
      <div class="ais-panel-elevated space-y-1">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">Catalog Mandatory Dependency Cycle Detector</strong>
          <span class="ais-badge ais-badge-approval">
            {store.mandatoryCycleReport.cycles.length} mandatory cycle(s) detected
          </span>
        </div>
        <p class="text-[11px] text-slate-400">
          {store.mandatoryCycleReport.harmlessReciprocalNote}
        </p>
        {#each store.mandatoryCycleReport.cycles as cyc (cyc.join('->'))}
          <div class="font-mono text-rose-300">• BLOCKING CYCLE: {cyc.join(' → ')}</div>
        {/each}
      </div>
    </section>

    <!-- Workspace-Isolated Consumer Blast Radius -->
    <section class="ais-panel space-y-2 text-xs">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="shield" size={16} />
            <span>
              Authorized Capability Blast Radius (Pinned Consumers Remain Untouched on New Releases)
            </span>
          </div>
          <p class="ais-panel-subtitle">
            {store.selectedCapabilityExtendedBlastRadius.redactedForeignWorkspaceConsumerCount}
            foreign-workspace consumer binding(s) redacted under active workspace isolation.
          </p>
        </div>
      </div>

      <div class="grid gap-2 md:grid-cols-2">
        {#each store.selectedCapabilityExtendedBlastRadius.authorizedConsumers as cb (cb.id)}
          <div class="ais-panel-elevated space-y-1">
            <div class="flex items-center justify-between">
              <strong class="text-slate-100">{cb.consumerLabel}</strong>
              <span class="ais-badge ais-badge-cap">{cb.consumerKind}</span>
            </div>
            <div class="text-slate-300">
              Owner: {cb.ownerModule} · Consumer Rev:
              <span class="font-mono">{cb.consumerRevisionId}</span>
            </div>
            <div class="text-[11px] text-slate-400">
              Pinned Ref: <span class="font-mono"
                >{cb.pinnedCapabilityRef.entityId}@{cb.pinnedCapabilityRef.revisionId}</span
              >
              · Auto-Upgrade: <strong>false</strong>
            </div>
          </div>
        {:else}
          <div class="ais-panel-elevated text-slate-400">
            No authorized consumers in workspace {store.workspaceId} are pinned to this exact revision.
          </div>
        {/each}
      </div>
    </section>
  </div>
{:else}
  <!-- MAINTENANCE, OVERLAP RESOLUTION, GENOME DIFF & MIGRATION MODE (Sections 18–20, 24) -->
  <div class="space-y-3" aria-label="Audit Maintenance Overlap and Genome Diff Workbench">
    <!-- 1. 274-Finding Historical Audit Accounting & Prioritized Maintenance Queue (Section 20) -->
    <section class="ais-panel space-y-2.5 text-xs">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="warning" size={16} />
            <span>
              Audit &amp; Maintenance Intelligence ({store.normalizedSkillsMapAtlas
                .totalAccountedFindings}
              Snapshot Findings Accounted: 264 Categorized + 10 Unclassified in Snapshot)
            </span>
          </div>
          <p class="ais-panel-subtitle">
            Prioritizes findings by supply-chain risk, blocking contracts, and affected consumers —
            never by raw rule frequency alone.
          </p>
        </div>
      </div>

      <div class="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-7 text-[11px]">
        {#each store.normalizedSkillsMapAtlas.auditCategoryAccounting as cat (cat.rule)}
          <div class="ais-panel-elevated" title={cat.provenanceNote}>
            <div class="truncate font-mono font-semibold text-slate-200">{cat.rule}</div>
            <div class="mt-0.5 text-sm font-bold text-[#2dd4bf]">
              {cat.count}
              <span class="text-[10px] font-normal text-slate-400">({cat.sharePct}%)</span>
            </div>
          </div>
        {/each}
      </div>

      <div class="ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Capability</th>
              <th>Rule &amp; Problem Kind</th>
              <th>Priority / Applicability</th>
              <th>Evidence &amp; Remediation</th>
              <th>Review State</th>
            </tr>
          </thead>
          <tbody>
            {#each store.prioritizedAuditFindings as item (item.finding.id)}
              <tr>
                <td>
                  <button
                    type="button"
                    class="font-mono font-semibold text-[#2dd4bf] hover:underline"
                    onclick={() => store.selectCapability(item.finding.capabilityId)}
                  >
                    {item.finding.capabilityId}
                  </button>
                  <div class="text-[11px] text-slate-400">Owner: {item.finding.ownerRef}</div>
                </td>
                <td>
                  <div class="font-mono text-amber-300">{item.finding.auditRule}</div>
                  <div class="text-[11px] text-slate-400">{item.finding.problemKind}</div>
                </td>
                <td>
                  <span
                    class="ais-badge {item.effectiveApplicability === 'applicable-blocking'
                      ? 'ais-badge-blocked'
                      : item.effectiveApplicability === 'not-applicable-for-contract'
                        ? 'ais-badge-muted'
                        : 'ais-badge-approval'}"
                  >
                    P:{item.computedPriority} · {item.effectiveApplicability}
                  </span>
                </td>
                <td>
                  <div class="text-slate-200">{item.finding.evidence}</div>
                  <div class="text-[11px] text-slate-400">
                    Fix: {item.finding.remediationProposal}
                  </div>
                </td>
                <td>
                  <select
                    aria-label="Update audit finding review state for {item.finding.id}"
                    class="ais-select"
                    value={item.finding.reviewState}
                    onchange={(e) =>
                      store.updateAuditFindingReviewState(
                        item.finding.id,
                        (e.currentTarget as HTMLSelectElement).value as never,
                      )}
                  >
                    <option value="open">open</option>
                    <option value="acknowledged">acknowledged</option>
                    <option value="remediation-staged">remediation-staged</option>
                    <option value="waived-not-applicable">waived-not-applicable</option>
                  </select>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <!-- 2. Section 18 Explainable Skill Overlap Detector & Canonical Identity Collisions -->
    <section class="ais-panel space-y-2.5 text-xs">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="layers" size={16} />
            <span>
              Skill Overlap Detector &amp; Ownership Resolution (Section 18 Documented Candidates)
            </span>
          </div>
          <p class="ais-panel-subtitle">
            Replaces opaque "92% / 78% overlap" claims with multi-dimensional Jaccard J(A,B) = |A ∩
            B| / |A ∪ B| and returns "not-comparable" when evidence is absent. Never auto-merges!
          </p>
        </div>
      </div>

      <div class="grid gap-2.5 lg:grid-cols-2">
        {#each store.capabilityOverlapAssessments as ovl (ovl.id)}
          <div class="ais-panel-elevated space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <strong class="font-mono text-[#2dd4bf]">
                {ovl.leftCapabilityId} ↔ {ovl.rightCapabilityId}
              </strong>
              <span class="ais-badge ais-badge-approval">{ovl.classification}</span>
            </div>

            <div class="grid grid-cols-2 gap-1.5 text-[11px]">
              <div class="rounded bg-[#0b1118] p-1.5">{ovl.responsibilityOverlap.explanation}</div>
              <div class="rounded bg-[#0b1118] p-1.5">{ovl.inputFieldOverlap.explanation}</div>
              <div class="rounded bg-[#0b1118] p-1.5">{ovl.outputFieldOverlap.explanation}</div>
              <div class="rounded bg-[#0b1118] p-1.5">{ovl.sharedToolDepsOverlap.explanation}</div>
              <div class="rounded bg-[#0b1118] p-1.5">
                {ovl.sharedScriptStemOverlap.explanation}
              </div>
              <div class="rounded bg-[#0b1118] p-1.5">{ovl.consumerOverlap.explanation}</div>
            </div>

            <p class="text-slate-300">{ovl.boundaryDistinctionSummary}</p>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span class="text-[11px] text-slate-400">
                Recommended: <strong class="text-slate-200">{ovl.recommendedAction}</strong>
                {#if ovl.selectedDecision}
                  · Human Decision: <strong class="text-[#34d399]">{ovl.selectedDecision}</strong>
                {/if}
              </span>
              <select
                aria-label="Record ownership resolution decision for {ovl.id}"
                class="ais-select"
                value={ovl.selectedDecision ?? ''}
                onchange={(e) => {
                  const val = (e.currentTarget as HTMLSelectElement)
                    .value as OwnershipResolutionAction;
                  if (val) store.recordOverlapDecision(ovl.id, val);
                }}
              >
                <option value="">Record Human Decision...</option>
                {#each ownershipActions as act (act)}
                  <option value={act}>{act}</option>
                {/each}
              </select>
            </div>
          </div>
        {/each}
      </div>

      <!-- Identity & Alias Collisions (SKT-11 & SKT-12) -->
      <div class="ais-panel-elevated space-y-1.5">
        <strong class="text-slate-100">
          Canonical Identity &amp; Compatibility Alias Collisions ({store.identityCollisionsV22
            .length})
        </strong>
        {#each store.identityCollisionsV22 as col (col.kind + col.identifier)}
          <div
            class="flex flex-wrap items-center justify-between gap-2 rounded border border-[#2b3c4b] bg-[#0b1118] px-2.5 py-1.5"
          >
            <span>
              <strong class="text-amber-300">[{col.kind}]</strong>
              {col.explanation}
            </span>
            <span class="ais-badge ais-badge-blocked">Human review required</span>
          </div>
        {/each}
      </div>
    </section>

    <!-- 3. 14-Dimension Capability Genome Diff & Safe Migration Queue (Sections 19 & 24) -->
    <section class="ais-panel space-y-2.5 text-xs">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="git-compare" size={16} />
            <span
              >Capability Genome Diff, Directional Schema Drift &amp; Safe Consumer Migration</span
            >
          </div>
          <p class="ais-panel-subtitle">{store.capabilitySchemaDriftSummary.summary}</p>
        </div>
        <span
          class="ais-badge {store.capabilityGenomeDiffReport.overallClassification === 'breaking' ||
          store.capabilityGenomeDiffReport.overallClassification === 'security-sensitive'
            ? 'ais-badge-blocked'
            : 'ais-badge-approval'}"
        >
          Overall: {store.capabilityGenomeDiffReport.overallClassification.toUpperCase()}
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <label class="flex items-center gap-1">
          <span class="text-slate-400">Baseline Revision:</span>
          <select
            aria-label="Select genome diff baseline revision"
            class="ais-select"
            value={store.capDiffBaselineRevisionId}
            onchange={(e) =>
              (store.capDiffBaselineRevisionId = (e.currentTarget as HTMLSelectElement).value)}
          >
            {#each store.selectedCapabilityRevisionsForIdentity as r (r.id)}
              <option value={r.id}>{r.version} ({r.id})</option>
            {/each}
          </select>
        </label>

        <label class="flex items-center gap-1">
          <span class="text-slate-400">Candidate Revision:</span>
          <select
            aria-label="Select genome diff candidate revision"
            class="ais-select"
            value={store.capDiffCandidateRevisionId}
            onchange={(e) =>
              (store.capDiffCandidateRevisionId = (e.currentTarget as HTMLSelectElement).value)}
          >
            {#each store.selectedCapabilityRevisionsForIdentity as r (r.id)}
              <option value={r.id}>{r.version} ({r.id})</option>
            {/each}
          </select>
        </label>
      </div>

      <div class="ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Genome Dimension (14)</th>
              <th>Classification</th>
              <th>Baseline</th>
              <th>Candidate</th>
              <th>Impact Analysis</th>
            </tr>
          </thead>
          <tbody>
            {#each store.capabilityGenomeDiffReport.dimensions as dim (dim.dimension)}
              <tr>
                <td class="font-semibold text-slate-200">{dim.label}</td>
                <td>
                  <span
                    class="ais-badge {dim.classification === 'breaking' ||
                    dim.classification === 'security-sensitive'
                      ? 'ais-badge-blocked'
                      : dim.classification === 'compatible'
                        ? 'ais-badge-verified'
                        : 'ais-badge-approval'}"
                  >
                    {dim.classification}
                  </span>
                </td>
                <td class="font-mono text-[11px] text-slate-300">{dim.baselineSummary}</td>
                <td class="font-mono text-[11px] text-slate-200">{dim.candidateSummary}</td>
                <td class="text-slate-300">{dim.impactExplanation}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      <!-- Safe Migration Proposals (including Stale CMIG-502-STALE) -->
      <div class="ais-panel-elevated space-y-1.5">
        <strong class="text-slate-100">
          Consumer Migration Proposals (Stale Consumer Revision Guard Active)
        </strong>
        {#each store.evaluatedCapabilityMigrations as mig (mig.proposal.id)}
          <div class="rounded border border-[#2b3c4b] bg-[#0b1118] p-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-mono font-semibold text-slate-100">
                {mig.proposal.id} · {mig.consumerBinding?.consumerLabel ??
                  mig.proposal.consumerBindingId}
              </span>
              <span
                class="ais-badge {mig.check.isStale || !mig.check.eligibleForOwnerApproval
                  ? 'ais-badge-blocked'
                  : 'ais-badge-verified'}"
              >
                {mig.check.isStale
                  ? 'STALE INVALIDATED'
                  : mig.check.eligibleForOwnerApproval
                    ? 'Ready for Owner Approval'
                    : 'BLOCKED'}
              </span>
            </div>
            {#each mig.check.blockingReasons as br (br)}
              <div class="mt-1 text-[11px] text-rose-300">• {br}</div>
            {/each}
          </div>
        {/each}
      </div>
    </section>
  </div>
{/if}
