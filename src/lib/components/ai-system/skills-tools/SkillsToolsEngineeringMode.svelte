<script lang="ts">
  import { resolveCapabilityRevisionState, resolveV22ExecutionKind } from '$lib/ai-system/engines';
  import type { SkillDnaSectionId } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const dnaTabs: ReadonlyArray<{ id: SkillDnaSectionId; label: string }> = [
    { id: 'identity-ownership', label: '1. Identity & Scope' },
    { id: 'mission-boundaries', label: '2. Mission & Non-Goals' },
    { id: 'instructions', label: '3. Instructions & Linter' },
    { id: 'contracts-sandbox', label: '4. Contracts & Sandbox' },
    { id: 'package-resources', label: '5. Package Explorer' },
    { id: 'entrypoints-runtime', label: '6. Entry Points & Loader' },
  ];

  let def = $derived(store.selectedCapabilityDefinition);
  let rev = $derived(store.selectedCapabilityRevision);
  let revState = $derived(resolveCapabilityRevisionState(rev));
  let isEditableDraft = $derived(revState === 'draft');
  let posture = $derived(store.selectedCapabilityOrthogonalPosture);

  let filteredResources = $derived.by(() => {
    const q = store.resourceTreeSearch.trim().toLowerCase();
    if (!q) return store.selectedCapabilityResources;
    return store.selectedCapabilityResources.filter(
      (r) =>
        r.path.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.mediaType.toLowerCase().includes(q),
    );
  });

  let resourcesByDir = $derived.by(() => {
    const groups = new Map<string, typeof filteredResources>();
    for (const res of filteredResources) {
      groups.set(res.directory, [...(groups.get(res.directory) ?? []), res]);
    }
    return Array.from(groups.entries());
  });
</script>

<div class="space-y-3" aria-label="Skill Engineering Workbench and Skill DNA">
  <section class="ais-panel space-y-2.5">
    <!-- Top Identity & Revision Bar -->
    <div class="flex flex-wrap items-start justify-between gap-2 border-b border-[#2b3c4b] pb-2.5">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-mono text-sm font-bold text-[#2dd4bf]">{def.id}</span>
          <strong class="text-sm text-slate-100">{def.displayName ?? def.name}</strong>
          <span class="ais-badge ais-badge-cap">{def.kind} · {resolveV22ExecutionKind(rev)}</span>
          <span
            class="ais-badge {revState === 'released'
              ? 'ais-badge-verified'
              : 'ais-badge-approval'}"
          >
            {rev.version} · {revState}
          </span>
        </div>
        <div class="mt-1 text-xs text-slate-400">
          Owner: <strong class="text-slate-200">{def.ownerRef ?? 'VAS Domain'}</strong> · Scope:
          <strong class="text-slate-200"
            >{def.scope?.kind === 'workspace'
              ? `Workspace (${def.scope.workspaceId})`
              : 'Shared Definition'}</strong
          >
          · Origin: <span class="font-mono">{def.origin}</span> (Skill identity is strictly distinct from
          consumer Agent IDs like AGT-014)
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 text-xs">
        <label class="flex items-center gap-1">
          <span class="text-slate-400">Revision:</span>
          <select
            aria-label="Select capability revision"
            class="ais-select"
            value={rev.id}
            onchange={(e) =>
              store.selectCapability(def.id, (e.currentTarget as HTMLSelectElement).value)}
          >
            {#each store.selectedCapabilityRevisionsForIdentity as r (r.id)}
              <option value={r.id}>{r.version} ({resolveCapabilityRevisionState(r)})</option>
            {/each}
          </select>
        </label>

        <button
          type="button"
          class="ais-btn ais-btn-primary"
          onclick={() => store.branchCapabilityDraft()}
        >
          + Branch Local Draft
        </button>

        <button
          type="button"
          class="ais-btn"
          disabled={store.capabilityDraftUndoStack.length === 0}
          onclick={() => store.undoCapabilityDraftEdit()}
        >
          Undo Draft
        </button>
        <button
          type="button"
          class="ais-btn"
          disabled={store.capabilityDraftRedoStack.length === 0}
          onclick={() => store.redoCapabilityDraftEdit()}
        >
          Redo Draft
        </button>
      </div>
    </div>

    <!-- 7 Orthogonal Independent Maturity Axes (Section 4.3 — zero composite maturity score!) -->
    <div class="grid gap-1.5 sm:grid-cols-3 xl:grid-cols-7 text-[11px]">
      <div class="ais-panel-elevated">
        <div class="text-slate-400">1. Discovered</div>
        <strong class="text-[#2dd4bf]">{posture.discovered ? 'Yes (Indexed)' : 'No'}</strong>
      </div>
      <div class="ais-panel-elevated">
        <div class="text-slate-400">2. Structural</div>
        <strong class={posture.structurallyValid === 'pass' ? 'text-[#34d399]' : 'text-amber-300'}>
          {posture.structurallyValid}
        </strong>
      </div>
      <div class="ais-panel-elevated">
        <div class="text-slate-400">3. Runtime Tested</div>
        <strong class="text-slate-200">{posture.runtimeTested}</strong>
      </div>
      <div class="ais-panel-elevated">
        <div class="text-slate-400">4. Certification</div>
        <strong
          class={posture.certificationStatus === 'certified' ? 'text-[#34d399]' : 'text-amber-300'}
        >
          {posture.certificationStatus}
        </strong>
      </div>
      <div class="ais-panel-elevated">
        <div class="text-slate-400">5. Revision State</div>
        <strong class="text-slate-200">{posture.revisionState}</strong>
      </div>
      <div class="ais-panel-elevated">
        <div class="text-slate-400">6. Availability</div>
        <strong class={posture.availability === 'enabled' ? 'text-[#34d399]' : 'text-rose-300'}>
          {posture.availability}
        </strong>
      </div>
      <div class="ais-panel-elevated">
        <div class="text-slate-400">7. Task Authorized</div>
        <strong class="text-amber-300">Governance Grant Req.</strong>
      </div>
    </div>

    <!-- Progressive Skill DNA Sub-Navigation -->
    <div class="flex flex-wrap gap-1.5">
      {#each dnaTabs as tab (tab.id)}
        <button
          type="button"
          class="skt22-mode-btn"
          aria-pressed={store.activeDnaSection === tab.id}
          onclick={() => (store.activeDnaSection = tab.id)}
        >
          {tab.label}
        </button>
      {/each}
    </div>

    <!-- DNA SECTION 1: Identity & Scope -->
    {#if store.activeDnaSection === 'identity-ownership'}
      <div class="grid gap-2.5 md:grid-cols-2 text-xs">
        <div class="ais-panel-elevated space-y-1.5">
          <div class="font-semibold text-slate-100">Canonical Capability Identity</div>
          <div>
            <span class="text-slate-400">Canonical ID:</span>
            <span class="font-mono text-[#2dd4bf]">{def.id}</span>
          </div>
          <div>
            <span class="text-slate-400">Canonical Name:</span>
            {def.canonicalName ?? def.name}
          </div>
          <div>
            <span class="text-slate-400">Owner Domain:</span>
            {def.ownerRef ?? 'Unassigned'}
          </div>
          <div><span class="text-slate-400">Lifecycle Stage:</span> {rev.lifecycleStage}</div>
          <div>
            <span class="text-slate-400">Source Reference:</span>
            <span class="font-mono">{rev.sourceRef}</span>
          </div>
          <div>
            <span class="text-slate-400">Default Released Pointer:</span>
            <span class="font-mono">{def.defaultReleasedRevisionRef ?? 'none (unreleased)'}</span>
          </div>
          <div>
            <span class="text-slate-400">Active Draft Pointer:</span>
            <span class="font-mono">{def.currentDraftRevisionRef ?? 'none'}</span>
          </div>
        </div>

        <div class="ais-panel-elevated space-y-1.5">
          <div class="font-semibold text-slate-100">
            Revision Summary ({isEditableDraft
              ? 'Editable Uncommitted Draft'
              : 'Read-Only Immutable Snapshot'})
          </div>
          {#if isEditableDraft}
            <label class="block space-y-1">
              <span class="text-slate-400">Draft Description (Undo/Redo Tracked):</span>
              <textarea
                aria-label="Edit draft capability description"
                class="ais-input w-full"
                rows="3"
                value={rev.description}
                onchange={(e) =>
                  store.updateSelectedCapabilityDraft({
                    description: (e.currentTarget as HTMLTextAreaElement).value,
                  })}></textarea>
            </label>
          {:else}
            <p class="text-slate-300">{rev.description}</p>
            <p class="text-[11px] text-amber-300">
              Released and under-review revisions are immutable. Click "+ Branch Local Draft" to
              propose changes without mutating pinned consumers.
            </p>
          {/if}
          <div class="pt-1 text-[11px] text-slate-400">
            Change Summary: {rev.changeSummary ?? 'Historical snapshot import.'}
          </div>
        </div>
      </div>

      <!-- DNA SECTION 2: Mission & Non-Goals (Section 9.1) -->
    {:else if store.activeDnaSection === 'mission-boundaries'}
      <div class="space-y-2.5 text-xs">
        <div class="ais-panel-elevated space-y-1.5">
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">Specification-Derived Mission Purpose</strong>
            <span class="ais-badge ais-badge-muted">
              {isEditableDraft ? 'Editable Draft' : 'Immutable Revision'}
            </span>
          </div>
          {#if isEditableDraft && store.selectedCapabilityMission}
            <input
              type="text"
              aria-label="Edit draft capability mission purpose"
              class="ais-input w-full"
              value={store.selectedCapabilityMission.purpose}
              onchange={(e) =>
                store.updateSelectedCapabilityDraft({
                  missionPurpose: (e.currentTarget as HTMLInputElement).value,
                })}
            />
          {:else}
            <p class="text-slate-200">
              {store.selectedCapabilityMission?.purpose ?? rev.description}
            </p>
          {/if}
        </div>

        {#if store.selectedCapabilityMission}
          <div class="grid gap-2.5 md:grid-cols-2">
            <div class="ais-panel-elevated space-y-1.5">
              <strong class="text-[#34d399]">
                Responsibilities ({store.selectedCapabilityMission.responsibilities.length})
              </strong>
              <ul class="list-disc space-y-1 pl-4 text-slate-200">
                {#each store.selectedCapabilityMission.responsibilities as resp (resp)}
                  <li>{resp}</li>
                {/each}
              </ul>
            </div>

            <div class="ais-panel-elevated space-y-1.5">
              <strong class="text-rose-300">
                Explicit Non-Goals ({store.selectedCapabilityMission.nonGoals.length})
              </strong>
              <ul class="list-disc space-y-1 pl-4 text-slate-200">
                {#each store.selectedCapabilityMission.nonGoals as ng (ng)}
                  <li>{ng}</li>
                {/each}
              </ul>
            </div>
          </div>
        {:else}
          <div class="ais-panel-elevated text-slate-400">
            Historical Skills Map record carries summary metadata only; branch a local draft to
            author structured V22 responsibilities and explicit non-goals.
          </div>
        {/if}
      </div>

      <!-- DNA SECTION 3: Instructions & Deterministic Linter (Section 20) -->
    {:else if store.activeDnaSection === 'instructions'}
      <div class="space-y-2.5 text-xs">
        <div class="ais-panel-elevated space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-100">
              {store.selectedCapabilityInstructionDoc?.title ??
                `${def.id} / SKILL.md (Metadata Preview)`}
            </strong>
            <span class="ais-badge ais-badge-muted"
              >Sanitized Text Preview (Active HTML Disabled)</span
            >
          </div>

          {#if isEditableDraft && store.selectedCapabilityInstructionDoc}
            <textarea
              aria-label="Edit draft SKILL.md markdown instructions"
              class="ais-input w-full font-mono text-[11px]"
              rows="8"
              value={store.selectedCapabilityInstructionDoc.markdownBody}
              onchange={(e) =>
                store.updateSelectedCapabilityDraft({
                  instructionMarkdown: (e.currentTarget as HTMLTextAreaElement).value,
                })}></textarea>
          {:else}
            <pre
              class="max-h-60 overflow-auto rounded border border-[#2b3c4b] bg-[#0b1118] p-2.5 font-mono text-[11px] whitespace-pre-wrap text-slate-200">{store
                .selectedCapabilityInstructionDoc?.markdownBody ??
                `# ${def.id}\n\n${rev.description}\n\n(No authored V22 SKILL.md instruction body bound beyond historical snapshot summary.)`}</pre>
          {/if}
        </div>

        <div class="ais-panel-elevated space-y-1.5">
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">Deterministic Skill Instruction Linter</strong>
            <span
              class="ais-badge {store.selectedCapabilityInstructionLint.length === 0
                ? 'ais-badge-verified'
                : 'ais-badge-approval'}"
            >
              {store.selectedCapabilityInstructionLint.length} finding(s)
            </span>
          </div>
          <p class="text-[11px] text-slate-400">
            Separates confirmed structural reference errors from suspected semantic scope tension
            (never claims keyword checks guarantee prompt-injection immunity).
          </p>
          {#if store.selectedCapabilityInstructionLint.length === 0}
            <p class="text-[#34d399]">
              Zero unresolved resource, schema, entry-point, or failure-code structural errors.
            </p>
          {:else}
            <div class="space-y-1.5">
              {#each store.selectedCapabilityInstructionLint as lf (lf.code + lf.message)}
                <div class="rounded border border-[#2b3c4b] bg-[#0b1118] p-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono font-semibold text-amber-300">{lf.code} · {lf.kind}</span
                    >
                    <span
                      class="ais-badge {lf.severity === 'blocking'
                        ? 'ais-badge-blocked'
                        : 'ais-badge-approval'}">{lf.severity}</span
                    >
                  </div>
                  <p class="mt-1 text-slate-200">{lf.message}</p>
                  <p class="mt-0.5 text-[11px] text-slate-400">Remediation: {lf.remediation}</p>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      </div>

      <!-- DNA SECTION 4: Capability Contracts & Sandbox (Sections 11 & 12) -->
    {:else if store.activeDnaSection === 'contracts-sandbox'}
      <div class="space-y-2.5 text-xs">
        <div class="grid gap-2.5 lg:grid-cols-2">
          <!-- Input Contract -->
          <div class="ais-panel-elevated space-y-1.5">
            <div class="flex items-center justify-between">
              <strong class="text-[#60a5fa]">
                Input Contract: {store.selectedCapabilityInputSchema?.name ??
                  rev.inputSchemaRef.entityId}
              </strong>
              <span class="font-mono text-[11px] text-slate-400">
                {store.selectedCapabilityInputSchema?.id ?? rev.inputSchemaRef.entityId}@{store
                  .selectedCapabilityInputSchema?.version ?? rev.inputSchemaRef.revisionId}
              </span>
            </div>
            {#if store.selectedCapabilityInputSchema}
              <div class="text-[11px] text-slate-400">
                Accepted Modalities:
                <strong class="text-slate-200"
                  >{store.selectedCapabilityInputSchema.acceptedModalities.join(', ')}</strong
                >
                · Max Payload: {store.selectedCapabilityInputSchema.maxPayloadBytes.toLocaleString()}
                B
              </div>
              <ul class="space-y-1 pt-1">
                {#each store.selectedCapabilityInputSchema.fields as f (f.name)}
                  <li class="rounded border border-[#2b3c4b]/70 bg-[#0b1118] px-2 py-1">
                    <span class="font-mono font-semibold text-slate-100">{f.name}</span>
                    <span class="text-[11px] text-[#60a5fa]"> ({f.dataType})</span>
                    <span
                      class="ml-1 text-[10px] {f.required ? 'text-amber-300' : 'text-slate-400'}"
                    >
                      {f.required ? 'required' : 'optional'}
                    </span>
                    <div class="text-[11px] text-slate-400">{f.description}</div>
                  </li>
                {/each}
              </ul>
            {/if}
          </div>

          <!-- Output Contract -->
          <div class="ais-panel-elevated space-y-1.5">
            <div class="flex items-center justify-between">
              <strong class="text-[#34d399]">
                Output Contract: {store.selectedCapabilityOutputSchema?.name ??
                  rev.outputSchemaRef.entityId}
              </strong>
              <span class="font-mono text-[11px] text-slate-400">
                {store.selectedCapabilityOutputSchema?.id ?? rev.outputSchemaRef.entityId}@{store
                  .selectedCapabilityOutputSchema?.version ?? rev.outputSchemaRef.revisionId}
              </span>
            </div>
            {#if store.selectedCapabilityOutputSchema}
              <div class="text-[11px] text-slate-400">
                Destination:
                <strong class="text-slate-200"
                  >{store.selectedCapabilityOutputSchema.ownershipDestination}</strong
                >
              </div>
              <ul class="space-y-1 pt-1">
                {#each store.selectedCapabilityOutputSchema.fields as f (f.name)}
                  <li class="rounded border border-[#2b3c4b]/70 bg-[#0b1118] px-2 py-1">
                    <span class="font-mono font-semibold text-slate-100">{f.name}</span>
                    <span class="text-[11px] text-[#34d399]"> ({f.dataType})</span>
                    <span
                      class="ml-1 text-[10px] {f.required ? 'text-amber-300' : 'text-slate-400'}"
                    >
                      {f.required ? 'required' : 'optional'}
                    </span>
                    <div class="text-[11px] text-slate-400">{f.description}</div>
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
        </div>

        <!-- Failure Contract Rules -->
        {#if store.selectedCapabilityFailureContract}
          <div class="ais-panel-elevated space-y-1.5">
            <div class="flex items-center justify-between">
              <strong class="text-slate-100">
                Machine-Readable Failure Contract ({store.selectedCapabilityFailureContract.id} · Scope:
                {store.selectedCapabilityFailureContract.domainScope})
              </strong>
              <span class="ais-badge ais-badge-muted">
                {store.selectedCapabilityFailureContract.rules.length} scoped rules
              </span>
            </div>
            <div class="ais-table-wrap">
              <table class="ais-table">
                <thead>
                  <tr>
                    <th>Failure Code</th>
                    <th>Condition</th>
                    <th>Severity</th>
                    <th>Retry Policy</th>
                    <th>Escalation Destination</th>
                  </tr>
                </thead>
                <tbody>
                  {#each store.selectedCapabilityFailureContract.rules as rule (rule.code)}
                    <tr>
                      <td class="font-mono font-semibold text-rose-300">{rule.code}</td>
                      <td>{rule.conditionLabel}</td>
                      <td>{rule.severity}</td>
                      <td>{rule.retryEligibility}</td>
                      <td class="text-slate-300">{rule.escalationDestination}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </div>
        {/if}

        <!-- Interactive Local Contract Sandbox (Section 12) -->
        <div class="ais-panel-elevated space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong class="text-slate-100">
                Capability Contract Sandbox (Local Validation Only — Never Executes Skill Scripts)
              </strong>
              <div class="text-[11px] text-slate-400">
                Unsupported JSON Schema constructs return "unsupported" rather than a false pass.
              </div>
            </div>

            <div class="flex flex-wrap gap-1.5">
              {#each store.sandboxFixtures as fx (fx.id)}
                <button
                  type="button"
                  class="ais-btn py-0.5 px-2 text-[11px]"
                  class:ais-btn-primary={store.selectedSandboxFixtureId === fx.id}
                  onclick={() => {
                    if (fx.capabilityId !== store.selectedCapabilityId) {
                      store.selectCapability(fx.capabilityId);
                    }
                    store.loadSandboxFixture(fx.id);
                  }}
                >
                  {fx.label}
                </button>
              {/each}
            </div>
          </div>

          <div class="grid gap-2.5 lg:grid-cols-2">
            <div class="space-y-1">
              <div class="flex items-center justify-between">
                <span class="font-semibold text-slate-300">Input Fixture JSON</span>
                <span
                  class="ais-badge {store.sandboxInputValidation.status === 'valid'
                    ? 'ais-badge-verified'
                    : store.sandboxInputValidation.status === 'unsupported'
                      ? 'ais-badge-approval'
                      : 'ais-badge-blocked'}"
                >
                  Input: {store.sandboxInputValidation.status}
                </span>
              </div>
              <textarea
                aria-label="Contract sandbox input JSON editor"
                class="ais-input w-full font-mono text-[11px]"
                rows="8"
                value={store.sandboxInputJson}
                oninput={(e) =>
                  (store.sandboxInputJson = (e.currentTarget as HTMLTextAreaElement).value)}
              ></textarea>
              <p class="text-[11px] text-slate-300">{store.sandboxInputValidation.summary}</p>
              {#if store.sandboxInputValidation.matchedFailureRule}
                <div
                  class="rounded border border-rose-500/40 bg-rose-950/30 p-2 text-[11px] text-rose-200"
                >
                  <strong>Structured Failure Outcome:</strong>
                  <span class="font-mono"
                    >{store.sandboxInputValidation.matchedFailureRule.code}</span
                  >
                  → Escalate to
                  <strong
                    >{store.sandboxInputValidation.matchedFailureRule.escalationDestination}</strong
                  >
                  ({store.sandboxInputValidation.matchedFailureRule.remediation})
                </div>
              {/if}
              {#each store.sandboxInputValidation.fieldErrors as err (err.field + err.code)}
                <div class="text-[11px] text-rose-300">
                  • <span class="font-mono">{err.field}</span> [{err.code}]: {err.message}
                </div>
              {/each}
            </div>

            <div class="space-y-1">
              <div class="flex items-center justify-between">
                <span class="font-semibold text-slate-300">Expected Output Fixture JSON</span>
                <span
                  class="ais-badge {store.sandboxOutputValidation.status === 'valid'
                    ? 'ais-badge-verified'
                    : 'ais-badge-approval'}"
                >
                  Output: {store.sandboxOutputValidation.status}
                </span>
              </div>
              <textarea
                aria-label="Contract sandbox output JSON editor"
                class="ais-input w-full font-mono text-[11px]"
                rows="8"
                value={store.sandboxOutputJson}
                oninput={(e) =>
                  (store.sandboxOutputJson = (e.currentTarget as HTMLTextAreaElement).value)}
              ></textarea>
              <p class="text-[11px] text-slate-300">{store.sandboxOutputValidation.summary}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- DNA SECTION 5: Skill Package Explorer (Section 10) -->
    {:else if store.activeDnaSection === 'package-resources'}
      <div class="space-y-2.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong class="text-slate-100">
              Inspectable Package Resource Tree ({store.selectedCapabilityResources.length} items)
            </strong>
            <p class="text-[11px] text-slate-400">
              vas.manifest.json is an optional VAS extension. Missing scripts/schemas/tests are
              never errors unless required by the capability contract.
            </p>
          </div>
          <input
            type="search"
            aria-label="Search package resources"
            class="ais-input w-56"
            placeholder="Filter files or directories..."
            value={store.resourceTreeSearch}
            oninput={(e) =>
              (store.resourceTreeSearch = (e.currentTarget as HTMLInputElement).value)}
          />
        </div>

        <div class="grid gap-2.5 lg:grid-cols-12">
          <div class="lg:col-span-5 ais-panel-elevated max-h-80 overflow-y-auto space-y-1.5">
            {#each resourcesByDir as [dir, items] (dir)}
              {@const isOpen = store.expandedPackageDirs[dir] ?? true}
              <div>
                <button
                  type="button"
                  class="flex w-full items-center justify-between rounded bg-[#0b1118] px-2 py-1 font-mono text-[11px] font-semibold text-slate-200"
                  onclick={() =>
                    (store.expandedPackageDirs = {
                      ...store.expandedPackageDirs,
                      [dir]: !isOpen,
                    })}
                >
                  <span>{isOpen ? '▾' : '▸'} {dir === '.' ? `${def.id}/ (root)` : `${dir}/`}</span>
                  <span class="text-slate-400">{items.length}</span>
                </button>
                {#if isOpen}
                  <div class="mt-1 space-y-0.5 pl-3">
                    {#each items as item (item.id)}
                      <button
                        type="button"
                        class="flex w-full items-center justify-between rounded px-2 py-1 text-start text-[11px] {store
                          .selectedPackageResource?.id === item.id
                          ? 'bg-[#2dd4bf]/15 text-[#99f6e4]'
                          : 'text-slate-300 hover:bg-[#1a2936]'}"
                        onclick={() => (store.selectedResourceId = item.id)}
                      >
                        <span class="truncate font-mono">{item.fileName}</span>
                        <span
                          class="ml-1 text-[10px] {item.category === 'unsupported-binary'
                            ? 'text-rose-300 font-bold'
                            : item.requiredByContract
                              ? 'text-[#2dd4bf]'
                              : 'text-slate-500'}"
                        >
                          {item.category === 'unsupported-binary'
                            ? 'BLOCKED BIN'
                            : item.requiredByContract
                              ? 'req'
                              : 'opt'}
                        </span>
                      </button>
                    {/each}
                  </div>
                {/if}
              </div>
            {/each}
          </div>

          <div class="lg:col-span-7 ais-panel-elevated space-y-1.5">
            {#if store.selectedPackageResource}
              {@const res = store.selectedPackageResource}
              <div class="flex flex-wrap items-center justify-between gap-2">
                <strong class="font-mono text-slate-100">{res.path}</strong>
                <span class="ais-badge ais-badge-muted">
                  {res.mediaType} · {res.sizeBytes.toLocaleString()} B
                </span>
              </div>
              <div class="text-[11px] text-slate-400">{res.provenanceNote}</div>
              {#if res.unsupportedReason}
                <div class="rounded border border-rose-500/50 bg-rose-950/40 p-2.5 text-rose-200">
                  <strong>Binary / Unsafe Resource Blocked:</strong>
                  {res.unsupportedReason}
                </div>
              {:else}
                <pre
                  class="max-h-60 overflow-auto rounded border border-[#2b3c4b] bg-[#0b1118] p-2.5 font-mono text-[11px] whitespace-pre-wrap text-slate-200">{res.safeTextPreview ??
                    'No text preview available.'}</pre>
              {/if}
            {/if}
          </div>
        </div>
      </div>

      <!-- DNA SECTION 6: Registered Entry Points & 4-Level Progressive Loader (Sections 10, 22) -->
    {:else if store.activeDnaSection === 'entrypoints-runtime'}
      <div class="space-y-2.5 text-xs">
        <div class="grid gap-2.5 md:grid-cols-2">
          <div class="ais-panel-elevated space-y-1.5">
            <div class="flex items-center justify-between">
              <strong class="text-slate-100">Conditional Resource &amp; Entry-Point Check</strong>
              <span
                class="ais-badge {store.selectedCapabilityResourceValidation.outcome === 'pass'
                  ? 'ais-badge-verified'
                  : store.selectedCapabilityResourceValidation.outcome === 'warn'
                    ? 'ais-badge-approval'
                    : 'ais-badge-blocked'}"
              >
                {store.selectedCapabilityResourceValidation.outcome}
              </span>
            </div>
            {#each store.selectedCapabilityResourceValidation.reasons as reason (reason)}
              <p class="text-slate-300">{reason}</p>
            {/each}
            {#each store.selectedCapabilityEntryPointValidation.reasons as epReason (epReason)}
              <p class="text-slate-400">{epReason}</p>
            {/each}
          </div>

          <div class="ais-panel-elevated space-y-1.5">
            <strong class="text-slate-100">
              4-Level Progressive Skill Loading Preview ({store.progressiveLoadingPreview
                .activeContextTokenTotal}
              est. tok)
            </strong>
            <p class="text-[11px] text-slate-400">
              {store.progressiveLoadingPreview.fullLibraryAvoidedNote}
            </p>
            <div class="space-y-1">
              {#each store.progressiveLoadingPreview.layers as layer (layer.level)}
                <div
                  class="flex items-center justify-between rounded border border-[#2b3c4b]/70 bg-[#0b1118] px-2 py-1"
                >
                  <span>{layer.label}</span>
                  <span class="font-mono text-[11px] text-[#2dd4bf]">
                    {layer.tokenEstimate} tok · {layer.status}
                  </span>
                </div>
              {/each}
            </div>
          </div>
        </div>
      </div>
    {/if}
  </section>
</div>
