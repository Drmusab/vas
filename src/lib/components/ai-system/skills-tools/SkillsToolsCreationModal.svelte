<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { validateImportedManifest } from '$lib/ai-system/engines';
  import type { SkillCreationMethod, V22ExecutionKind } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const methods: ReadonlyArray<{ id: SkillCreationMethod; label: string }> = [
    { id: 'import-existing-skill', label: '1. Import Untrusted Manifest' },
    { id: 'create-from-blueprint', label: '2. Create from Blueprint' },
    { id: 'ai-assisted-draft', label: '3. AI-Assisted Draft (Simulated)' },
    { id: 'register-existing-tool', label: '4. Register Existing Tool' },
  ];
</script>

{#if store.skillCreationModalOpen}
  <div
    class="agt21-modal-backdrop"
    role="dialog"
    aria-modal="true"
    aria-label="Skill Creation Studio and Untrusted Package Import"
  >
    <div class="agt21-modal-card space-y-3 text-xs">
      <div class="flex items-center justify-between border-b border-[#2b3c4b] pb-2">
        <div>
          <strong class="text-sm text-slate-100">
            Skill &amp; Tool Creation Studio · Untrusted Import Boundary
          </strong>
          <div class="text-[11px] text-slate-400">
            Creating or importing a definition never executes scripts, installs dependencies, grants
            permissions, or certifies a capability.
          </div>
        </div>
        <button
          type="button"
          class="ais-btn"
          aria-label="Close skill creation modal"
          onclick={() => (store.skillCreationModalOpen = false)}
        >
          <Icon name="x" size={13} />
          Close
        </button>
      </div>

      <div class="flex flex-wrap gap-1.5">
        {#each methods as m (m.id)}
          <button
            type="button"
            class="skt22-mode-btn"
            aria-pressed={store.skillCreationMethod === m.id}
            onclick={() => (store.skillCreationMethod = m.id)}
          >
            {m.label}
          </button>
        {/each}
      </div>

      {#if store.skillCreationMethod === 'import-existing-skill'}
        <div class="space-y-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-slate-400">Load Security Fixture:</span>
            <button
              type="button"
              class="ais-btn py-0.5 px-2 text-[11px]"
              onclick={() => {
                store.skillImportManifestJson = store.sampleValidSkillManifestJson;
                store.lastSkillManifestValidation = validateImportedManifest(
                  store.sampleValidSkillManifestJson,
                );
              }}
            >
              Valid Package Manifest
            </button>
            <button
              type="button"
              class="ais-btn py-0.5 px-2 text-[11px]"
              onclick={() => {
                store.skillImportManifestJson = store.sampleUntrustedGrantManifestJson;
                store.lastSkillManifestValidation = validateImportedManifest(
                  store.sampleUntrustedGrantManifestJson,
                );
              }}
            >
              Untrusted Grants Claim (SKT-22)
            </button>
            <button
              type="button"
              class="ais-btn py-0.5 px-2 text-[11px]"
              onclick={() => {
                store.skillImportManifestJson = store.sampleTraversalManifestJson;
                store.lastSkillManifestValidation = validateImportedManifest(
                  store.sampleTraversalManifestJson,
                );
              }}
            >
              Malformed "../" Traversal (SKT-23)
            </button>
            <button
              type="button"
              class="ais-btn py-0.5 px-2 text-[11px]"
              onclick={() => {
                store.skillImportManifestJson = store.sampleSecretManifestJson;
                store.lastSkillManifestValidation = validateImportedManifest(
                  store.sampleSecretManifestJson,
                );
              }}
            >
              Embedded API Secret (Rejected)
            </button>
          </div>

          <textarea
            aria-label="Untrusted capability manifest JSON input"
            class="ais-input w-full font-mono text-[11px]"
            rows="9"
            value={store.skillImportManifestJson}
            oninput={(e) => {
              store.skillImportManifestJson = (e.currentTarget as HTMLTextAreaElement).value;
              store.lastSkillManifestValidation = validateImportedManifest(
                store.skillImportManifestJson,
              );
            }}></textarea>

          {#if store.lastSkillManifestValidation}
            {@const v = store.lastSkillManifestValidation}
            <div
              class="rounded border p-2.5 space-y-1 {v.valid
                ? 'border-[#34d399]/40 bg-[#34d399]/10'
                : 'border-rose-500/40 bg-rose-950/30'}"
            >
              <div class="font-semibold text-slate-100">
                Preflight Status: {v.status}
              </div>
              {#if v.strippedUnauthorizedFields.length > 0}
                <div class="text-amber-300">
                  Stripped Unauthorized Privilege Claims: [{v.strippedUnauthorizedFields.join(
                    ', ',
                  )}]
                </div>
              {/if}
              {#each v.errors as err (err)}
                <div class="text-rose-200">• {err}</div>
              {/each}
              {#each v.warnings as warn (warn)}
                <div class="text-slate-300">• {warn}</div>
              {/each}
            </div>
          {/if}
        </div>
      {:else}
        <div class="grid gap-2 md:grid-cols-2">
          <label class="flex flex-col gap-1">
            <span class="text-slate-400">Canonical Identifier</span>
            <input
              type="text"
              aria-label="New capability canonical identifier"
              class="ais-input"
              value={store.newCapabilityCanonicalName}
              oninput={(e) =>
                (store.newCapabilityCanonicalName = (e.currentTarget as HTMLInputElement).value)}
            />
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-slate-400">Display Name</span>
            <input
              type="text"
              aria-label="New capability display name"
              class="ais-input"
              value={store.newCapabilityDisplayName}
              oninput={(e) =>
                (store.newCapabilityDisplayName = (e.currentTarget as HTMLInputElement).value)}
            />
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-slate-400">Owner Domain</span>
            <input
              type="text"
              aria-label="New capability owner domain"
              class="ais-input"
              value={store.newCapabilityOwnerRef}
              oninput={(e) =>
                (store.newCapabilityOwnerRef = (e.currentTarget as HTMLInputElement).value)}
            />
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-slate-400">Execution Kind</span>
            <select
              aria-label="New capability execution kind"
              class="ais-select"
              value={store.newCapabilityExecKind}
              onchange={(e) =>
                (store.newCapabilityExecKind = (e.currentTarget as HTMLSelectElement)
                  .value as V22ExecutionKind)}
            >
              <option value="instruction-only">instruction-only (0 scripts)</option>
              <option value="deterministic">deterministic</option>
              <option value="llm-assisted">llm-assisted</option>
              <option value="hybrid">hybrid</option>
              <option value="external-adapter">external-adapter</option>
            </select>
          </label>
          <label class="flex flex-col gap-1 md:col-span-2">
            <span class="text-slate-400">Draft Purpose / Description</span>
            <textarea
              aria-label="New capability description"
              class="ais-input"
              rows="3"
              value={store.newCapabilityDescription}
              oninput={(e) =>
                (store.newCapabilityDescription = (e.currentTarget as HTMLTextAreaElement).value)}
            ></textarea>
          </label>
        </div>
      {/if}

      <div class="flex items-center justify-end gap-2 border-t border-[#2b3c4b] pt-2">
        <button
          type="button"
          class="ais-btn"
          onclick={() => (store.skillCreationModalOpen = false)}
        >
          Cancel
        </button>
        <button
          type="button"
          class="ais-btn ais-btn-primary"
          onclick={() => store.createOrImportCapabilityDraft()}
        >
          Stage as Unverified Local Draft
        </button>
      </div>
    </div>
  </div>
{/if}
