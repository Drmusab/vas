<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { TemplatesStore } from '$lib/templates/workspace.svelte';

  let { store }: { store: TemplatesStore } = $props();

  let selectedInstance = $derived(
    store.workspaceInstances.find((i) => i.id === store.migrationInstanceId),
  );

  let targetVersionChoices = $derived.by(() => {
    const inst = selectedInstance;
    if (!inst) return [];
    return store.dataset.versions.filter(
      (v) => v.templateId === inst.templateId && v.id !== inst.pinnedVersionId,
    );
  });

  let targetVersion = $derived(
    store.dataset.versions.find((v) => v.id === store.migrationTargetVersionId),
  );

  let liveCheck = $derived(store.liveMigrationValidation);
  let canConfirm = $derived(
    Boolean(store.activeMigrationPlan && liveCheck?.valid && !liveCheck.stale),
  );
</script>

{#if store.migrationOpen}
  <dialog
    class="tpl-dialog"
    use:modal
    aria-labelledby="tpl-migration-title"
    onclose={() => (store.migrationOpen = false)}
  >
    <header class="tpl-dialog-head">
      <div>
        <h2 id="tpl-migration-title" style="font-size: 14px; font-weight: 600;">
          Instance Migration Lab (Explicit Upgrade Preview)
        </h2>
        <p style="font-size: 10.5px; color: #88a9b8;">
          Pinned instances never auto-migrate. Breaking schema removals require explicit field
          mapping or approved discard.
        </p>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Migration Lab"
        onclick={() => (store.migrationOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="tpl-dialog-body">
      <!-- Selector Row -->
      <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;">
        <label
          style="display: flex; flex-direction: column; gap: 4px; font-size: 10.5px; color: #9ec0ce;"
        >
          <span>Target Instance</span>
          <select
            class="tpl-select"
            aria-label="Migration instance selector"
            value={store.migrationInstanceId}
            onchange={(e) => {
              const inst = store.workspaceInstances.find((i) => i.id === e.currentTarget.value);
              if (inst) {
                const def = store.dataset.definitions.find((d) => d.id === inst.templateId);
                const nextVer =
                  def?.currentPublishedVersionId &&
                  def.currentPublishedVersionId !== inst.pinnedVersionId
                    ? def.currentPublishedVersionId
                    : (store.dataset.versions.find(
                        (v) => v.templateId === inst.templateId && v.id !== inst.pinnedVersionId,
                      )?.id ?? inst.pinnedVersionId);
                store.selectMigrationTarget(inst.id, nextVer);
              }
            }}
          >
            {#each store.workspaceInstances as inst (inst.id)}
              <option value={inst.id}>
                {inst.id} · {inst.locationLabel} ({inst.pinnedVersionId}, rev {inst.revision})
              </option>
            {/each}
          </select>
        </label>

        <label
          style="display: flex; flex-direction: column; gap: 4px; font-size: 10.5px; color: #9ec0ce;"
        >
          <span>Target Template Version</span>
          <select
            class="tpl-select"
            aria-label="Migration target version selector"
            value={store.migrationTargetVersionId}
            onchange={(e) =>
              store.selectMigrationTarget(store.migrationInstanceId, e.currentTarget.value)}
          >
            {#each targetVersionChoices as ver (ver.id)}
              <option value={ver.id}>
                {ver.versionLabel} ({ver.lifecycle} · Schema {ver.schemaVersion})
              </option>
            {/each}
          </select>
        </label>
      </div>

      {#if store.activeMigrationPlan && liveCheck}
        {@const plan = store.activeMigrationPlan}

        <!-- Status & Stale Check Banner (Scenario I) -->
        <div
          style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;"
        >
          <div style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center;">
            <span
              class="tpl-pill {liveCheck.stale
                ? 'bad'
                : plan.status === 'ready'
                  ? 'ok'
                  : plan.status === 'requires-review'
                    ? 'warn'
                    : 'bad'}"
            >
              {liveCheck.stale ? 'STALE PLAN — RE-PREVIEW REQUIRED' : `Plan Status: ${plan.status}`}
            </span>
            <span class="tpl-pill muted">
              Snapshot rev {plan.sourceInstanceRevision} · Live rev {selectedInstance?.revision ??
                '?'}
            </span>
          </div>

          <div style="display: flex; gap: 6px;">
            <button
              type="button"
              class="tpl-btn sm warn"
              onclick={() => store.simulateConcurrentInstanceEditForStaleTest()}
            >
              Simulate Concurrent Edit
            </button>
            <button
              type="button"
              class="tpl-btn sm primary"
              onclick={() => store.repreviewMigrationPlan()}
            >
              Re-Preview Plan
            </button>
          </div>
        </div>

        {#if liveCheck.stale}
          <div class="tpl-finding blocking" role="alert">
            <strong>Stale Upgrade Preview Detected:</strong>
            {#each liveCheck.staleReasons as reason (reason)}
              <div>{reason}</div>
            {/each}
            <div style="margin-top: 3px;">
              Commit is blocked until you click <strong>Re-Preview Plan</strong>.
            </div>
          </div>
        {/if}

        <!-- Schema Changes -->
        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Schema &amp; Contract Diff ({plan.schemaChanges.length})</span>
          </div>
          {#if plan.schemaChanges.length === 0}
            <div class="tpl-finding info">No breaking schema changes detected.</div>
          {:else}
            {#each plan.schemaChanges as ch (ch.key + ch.classification)}
              <div class="tpl-finding {ch.breaking ? 'blocking' : 'info'}">
                <strong>{ch.classification}</strong> ({ch.key}): {ch.summary}
              </div>
            {/each}
          {/if}
        </div>

        <!-- Explicit Input Mapping Table (Scenario C) -->
        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Explicit Override Mapping ({plan.mappings.length})</span>
            <span style="font-size: 9.5px; color: #87a8b8;">No silent field rename inference</span>
          </div>

          {#each plan.mappings as map, idx (idx + (map.sourceKey ?? '') + (map.targetKey ?? ''))}
            <div class="tpl-field">
              <div class="tpl-field-head">
                <span>
                  {map.sourceKey ? `Source: ${map.sourceKey}` : 'New Target Input'}
                  {map.targetKey ? ` → Target: ${map.targetKey}` : ''}
                </span>
                <span
                  class="tpl-pill {map.action === 'preserve' || map.action === 'rename'
                    ? 'ok'
                    : map.action === 'request-value'
                      ? 'bad'
                      : 'warn'}"
                >
                  {map.action}
                </span>
              </div>
              <div style="font-size: 10px; color: #9fc0ce;">{map.rationale}</div>

              {#if map.sourceKey && (map.action === 'request-value' || map.action === 'rename' || map.action === 'discard-with-approval')}
                {@const sourceKey = map.sourceKey}
                {@const addedTargets = (targetVersion?.inputSchema ?? []).filter(
                  (f) => f.editable && !f.lockedByBrand && f.key !== sourceKey,
                )}
                <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px;">
                  {#each addedTargets as tgt (tgt.key)}
                    <button
                      type="button"
                      class="tpl-btn sm"
                      class:active={map.action === 'rename' && map.targetKey === tgt.key}
                      onclick={() =>
                        store.setMigrationMapping({
                          sourceKey,
                          targetKey: tgt.key,
                          action: 'rename',
                          rationale: `User explicitly mapped "${sourceKey}" → "${tgt.key}".`,
                        })}
                    >
                      Map to {tgt.label} ({tgt.key})
                    </button>
                  {/each}
                  <button
                    type="button"
                    class="tpl-btn sm warn"
                    class:active={map.action === 'discard-with-approval'}
                    onclick={() =>
                      store.setMigrationMapping({
                        sourceKey,
                        action: 'discard-with-approval',
                        rationale: `User explicitly approved discarding removed field "${sourceKey}".`,
                      })}
                  >
                    Approve Discard
                  </button>
                </div>
              {/if}
            </div>
          {/each}
        </div>

        <!-- Migration Findings -->
        {#if plan.findings.length > 0}
          <div class="tpl-subbox">
            <div class="tpl-subbox-title">
              <span>Migration Findings ({plan.findings.length})</span>
            </div>
            {#each plan.findings as f (f.id)}
              <div class="tpl-finding {f.severity}">
                <strong>[{f.code}]</strong>
                {f.message}
              </div>
            {/each}
          </div>
        {/if}

        <!-- Rationale -->
        <label
          style="display: flex; flex-direction: column; gap: 4px; font-size: 10.5px; color: #9ec0ce;"
        >
          <span>Migration Receipt Rationale</span>
          <input
            class="tpl-input"
            type="text"
            placeholder="Document why this pinned instance is upgrading..."
            bind:value={store.migrationRationale}
          />
        </label>
      {/if}

      {#if store.dataset.migrationReceipts.length > 0}
        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span
              >Immutable Local Migration Receipts ({store.dataset.migrationReceipts.length})</span
            >
          </div>
          {#each store.dataset.migrationReceipts.slice(0, 4) as rcpt (rcpt.id)}
            <div class="tpl-kv">
              <span class="tpl-kv-k">{rcpt.id} · {rcpt.instanceId}</span>
              <span class="tpl-kv-v">
                {rcpt.previousVersionId} → {rcpt.targetVersionId} (Remapped: {rcpt.remappedKeys.join(
                  ', ',
                ) || 'none'})
              </span>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <footer class="tpl-dialog-foot">
      <button type="button" class="tpl-btn" onclick={() => (store.migrationOpen = false)}>
        Keep Pinned (Cancel)
      </button>
      <button
        type="button"
        class="tpl-btn primary"
        disabled={!canConfirm}
        onclick={() => store.confirmLocalMigration()}
      >
        Confirm Local Migration (Simulated)
      </button>
    </footer>
  </dialog>
{/if}
