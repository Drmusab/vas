<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import {
    AGENT_FAMILY_LABELS,
    type AgentCreationMethod,
    type AgentFamilyId,
    type ManifestConflictMode,
  } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const familyKeys = Object.keys(AGENT_FAMILY_LABELS) as AgentFamilyId[];

  const creationMethods: ReadonlyArray<{ id: AgentCreationMethod; label: string }> = [
    { id: 'scratch', label: 'Create from Scratch' },
    { id: 'role-blueprint', label: 'Role Blueprint' },
    { id: 'capability-first', label: 'Capability-First' },
    { id: 'import-manifest', label: 'Import Manifest' },
    { id: 'ai-assisted-draft', label: 'AI-Assisted Draft (Simulated)' },
  ];
</script>

<!-- 1. Structured Agent Creation Studio Modal (Section 14) -->
{#if store.creationStudioOpen}
  <div
    class="agt21-modal-backdrop"
    role="dialog"
    aria-modal="true"
    aria-label="Agent Creation Studio"
  >
    <div class="agt21-modal-card space-y-3 text-xs">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="plus" size={16} />
            <span>Agent Creation Studio · Structured Governed Draft Pipeline</span>
          </div>
          <p class="ais-panel-subtitle">
            All created definitions enter as unverified local drafts with zero inherited execution
            grants. Check existing alternatives before creating a new identity.
          </p>
        </div>
        <button
          type="button"
          class="ais-btn"
          aria-label="Close Agent Creation Studio"
          onclick={() => (store.creationStudioOpen = false)}
        >
          <Icon name="x" size={13} />
          Close
        </button>
      </div>

      <!-- 5 Creation Methods -->
      <div class="flex flex-wrap gap-1.5">
        {#each creationMethods as cm (cm.id)}
          <button
            type="button"
            class="ais-btn"
            class:ais-btn-primary={store.creationMethod === cm.id}
            onclick={() => {
              if (cm.id === 'import-manifest') {
                store.creationStudioOpen = false;
                store.manifestModalOpen = true;
              } else {
                store.creationMethod = cm.id;
              }
            }}
          >
            {cm.label}
          </button>
        {/each}
      </div>

      {#if store.creationMethod === 'role-blueprint'}
        <div class="ais-panel-elevated space-y-1.5">
          <label class="font-semibold text-slate-200">
            Select Role Blueprint (Zero Inherited Execution Grants):
            <select
              aria-label="Select Role Blueprint in Creation Studio"
              class="ais-select ml-2"
              value={store.selectedBlueprintId}
              onchange={(e) =>
                store.applyBlueprintToCreationDraft((e.currentTarget as HTMLSelectElement).value)}
            >
              {#each store.roleBlueprints as bp (bp.id)}
                <option value={bp.id}>{bp.name} ({AGENT_FAMILY_LABELS[bp.familyRef]})</option>
              {/each}
            </select>
          </label>
        </div>
      {:else if store.creationMethod === 'ai-assisted-draft'}
        <div class="ais-panel-elevated space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-1">
            <strong class="text-amber-300">
              Simulated AI-Assisted Drafting (Deterministic Fixture Proposal — Zero Live Model Call)
            </strong>
            <span class="ais-badge ais-badge-approval">Simulated Assistance</span>
          </div>
          <textarea
            aria-label="Natural language agent drafting brief"
            rows="2"
            class="ais-input w-full"
            value={store.creationAiPrompt}
            oninput={(e) =>
              (store.creationAiPrompt = (e.currentTarget as HTMLTextAreaElement).value)}></textarea>
          <button
            type="button"
            class="ais-btn"
            onclick={() => store.generateSimulatedAiCreationDraft()}
          >
            Generate Deterministic Draft Proposal
          </button>
        </div>
      {/if}

      <div class="grid gap-2.5 md:grid-cols-2">
        <div>
          <label for="create-agt-name" class="font-semibold text-slate-200">Specialist Name</label>
          <input
            id="create-agt-name"
            type="text"
            class="ais-input mt-1 w-full"
            value={store.creationDraftName}
            oninput={(e) => (store.creationDraftName = (e.currentTarget as HTMLInputElement).value)}
          />
        </div>
        <div>
          <label for="create-agt-family" class="font-semibold text-slate-200">Agent Family</label>
          <select
            id="create-agt-family"
            class="ais-select mt-1 w-full"
            value={store.creationDraftFamily}
            onchange={(e) =>
              (store.creationDraftFamily = (e.currentTarget as HTMLSelectElement)
                .value as AgentFamilyId)}
          >
            {#each familyKeys as fam (fam)}
              <option value={fam}>{AGENT_FAMILY_LABELS[fam]}</option>
            {/each}
          </select>
        </div>
      </div>

      <div>
        <label for="create-agt-purpose" class="font-semibold text-slate-200">Mission Purpose</label>
        <input
          id="create-agt-purpose"
          type="text"
          class="ais-input mt-1 w-full"
          value={store.creationDraftPurpose}
          oninput={(e) =>
            (store.creationDraftPurpose = (e.currentTarget as HTMLInputElement).value)}
        />
      </div>

      <div class="grid gap-2.5 md:grid-cols-2">
        <div>
          <label for="create-agt-resp" class="font-semibold text-slate-200">
            Primary Responsibility
          </label>
          <input
            id="create-agt-resp"
            type="text"
            class="ais-input mt-1 w-full"
            value={store.creationDraftResponsibility}
            oninput={(e) =>
              (store.creationDraftResponsibility = (e.currentTarget as HTMLInputElement).value)}
          />
        </div>
        <div>
          <label for="create-agt-nongoal" class="font-semibold text-slate-200">
            Explicit Non-Goal (Required)
          </label>
          <input
            id="create-agt-nongoal"
            type="text"
            class="ais-input mt-1 w-full"
            value={store.creationDraftNonGoal}
            oninput={(e) =>
              (store.creationDraftNonGoal = (e.currentTarget as HTMLInputElement).value)}
          />
        </div>
      </div>

      <div class="ais-panel-elevated text-[11px] text-slate-300">
        <strong>Existing Alternatives Check:</strong>
        {store.agents.filter((a) => a.familyRef === store.creationDraftFamily).length} registered specialist(s)
        already exist in family
        <strong>{AGENT_FAMILY_LABELS[store.creationDraftFamily]}</strong> ({store.agents
          .filter((a) => a.familyRef === store.creationDraftFamily)
          .map((a) => a.id)
          .join(', ') || 'None'}). Prefer reusing or narrowing an existing specialist when
        sufficient.
      </div>

      <div
        class="flex flex-wrap items-center justify-end gap-2 border-t border-[#2b3c4b]/70 pt-2.5"
      >
        <button type="button" class="ais-btn" onclick={() => (store.creationStudioOpen = false)}>
          Cancel
        </button>
        <button
          type="button"
          class="ais-btn ais-btn-primary"
          onclick={() => store.createNewAgentFromStudio()}
        >
          Save Draft Agent Revision
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- 2. Declarative Agent Manifest Import & Sanitized Export Modal (Section 38) -->
{#if store.manifestModalOpen}
  <div
    class="agt21-modal-backdrop"
    role="dialog"
    aria-modal="true"
    aria-label="Agent Manifest Import and Sanitized Export"
  >
    <div class="agt21-modal-card space-y-3 text-xs">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="download" size={16} />
            <span>Declarative Agent Manifest Import &amp; Sanitized Export (Section 38)</span>
          </div>
          <p class="ais-panel-subtitle">
            Treats imported JSON as untrusted: rejects secrets, API keys, and scripts; strips
            permission/certification claims (Fixture I); forces draft status; never overwrites
            released configurations.
          </p>
        </div>
        <button
          type="button"
          class="ais-btn"
          aria-label="Close Manifest Exchange modal"
          onclick={() => (store.manifestModalOpen = false)}
        >
          <Icon name="x" size={13} />
          Close
        </button>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="ais-btn"
            onclick={() => {
              store.manifestInputJson = store.sampleValidImportManifestJson;
              store.lastManifestValidation = null;
            }}
          >
            Preset: Clean Draft Manifest
          </button>
          <button
            type="button"
            class="ais-btn ais-btn-warn"
            onclick={() => {
              store.manifestInputJson = store.sampleUntrustedPrivilegeManifestJson;
              store.lastManifestValidation = null;
            }}
          >
            Preset: Fixture I (Privilege Escalation Attempt)
          </button>
          <button
            type="button"
            class="ais-btn ais-btn-danger"
            onclick={() => {
              store.manifestInputJson = store.sampleSecretRejectedManifestJson;
              store.lastManifestValidation = null;
            }}
          >
            Preset: Embedded API Key (Blocked)
          </button>
        </div>

        <label class="flex items-center gap-1">
          <span class="text-slate-400">Conflict Mode:</span>
          <select
            aria-label="Manifest identity conflict mode"
            class="ais-select"
            value={store.manifestConflictMode}
            onchange={(e) =>
              (store.manifestConflictMode = (e.currentTarget as HTMLSelectElement)
                .value as ManifestConflictMode)}
          >
            <option value="create-new-draft-identity">Create new draft identity</option>
            <option value="import-as-proposed-revision">Import as proposed draft revision</option>
            <option value="reject-on-conflict">Reject on duplicate identity</option>
          </select>
        </label>
      </div>

      <div class="grid gap-2.5 lg:grid-cols-2">
        <div class="space-y-1.5">
          <strong class="text-slate-200">Untrusted Manifest JSON Input</strong>
          <textarea
            aria-label="Agent manifest JSON input"
            rows="10"
            class="ais-input w-full font-mono !text-[11px]"
            value={store.manifestInputJson}
            oninput={(e) =>
              (store.manifestInputJson = (e.currentTarget as HTMLTextAreaElement).value)}
          ></textarea>
          <button
            type="button"
            class="ais-btn ais-btn-primary"
            onclick={() => store.validateAndImportManifest()}
          >
            Validate &amp; Import as Unverified Draft
          </button>
        </div>

        <div class="space-y-1.5">
          <strong class="text-slate-200">
            Sanitized Export · {store.selectedAgent.id} ({store.selectedAgentRevision.version})
          </strong>
          <textarea
            aria-label="Sanitized exported agent manifest JSON"
            rows="10"
            readonly
            class="ais-input w-full font-mono !text-[11px]"
            value={store.exportedManifestJson ?? ''}></textarea>
          <button
            type="button"
            class="ais-btn"
            onclick={() => store.exportSanitizedSelectedManifest()}
          >
            Refresh Sanitized Export
          </button>
        </div>
      </div>

      {#if store.lastManifestValidation}
        <div class="ais-panel-elevated space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-1">
            <strong class="text-slate-200">Manifest Security &amp; Schema Validation Result</strong>
            <span
              class="ais-badge {store.lastManifestValidation.acceptedAsDraft
                ? 'ais-badge-verified'
                : 'ais-badge-blocked'}"
            >
              {store.lastManifestValidation.acceptedAsDraft
                ? 'Imported Strictly as Draft'
                : 'Rejected (Blocking Security/Schema Failure)'}
            </span>
          </div>

          {#if store.lastManifestValidation.strippedPrivilegeClaims.length > 0}
            <ul class="list-disc space-y-0.5 pl-4 text-amber-300">
              {#each store.lastManifestValidation.strippedPrivilegeClaims as claim (claim)}
                <li>{claim}</li>
              {/each}
            </ul>
          {/if}

          {#if store.lastManifestValidation.issues.length > 0}
            <ul class="list-disc space-y-0.5 pl-4 text-rose-300">
              {#each store.lastManifestValidation.issues as issue (issue.code + issue.field)}
                <li>[{issue.code} · {issue.severity}] {issue.message}</li>
              {/each}
            </ul>
          {/if}
        </div>
      {/if}
    </div>
  </div>
{/if}
