<script lang="ts">
  import { onMount } from 'svelte';
  import { productionSession } from '$lib/integration/session';
  import { Connections } from '$lib/integration/owners.svelte';
  import { impact, resolve } from '$lib/integration/review';
  import { ownerUrl } from '$lib/integration/links';
  import {
    identity,
    type HandoffManifest,
    type Kind,
    type ProjectRef,
  } from '$lib/types/production';
  import type { ScriptWorkspace } from '$lib/script/workspace.svelte';
  import type { StoryboardWorkspace } from '$lib/storyboard/workspace.svelte';
  import type { Workspace as ShotListWorkspace } from '$lib/shot-list/workspace.svelte';
  import type { Workspace as BlueprintWorkspace } from '$lib/blueprint/workspace.svelte';
  let {
    kind,
    scope: scopeProp,
    script: scriptProp,
    storyboard: storyboardProp,
    shotList: shotListProp,
    blueprint: blueprintProp,
  }: {
    kind: Kind;
    scope?: ProjectRef;
    script?: ScriptWorkspace;
    storyboard?: StoryboardWorkspace;
    shotList?: ShotListWorkspace;
    blueprint?: BlueprintWorkspace;
  } = $props();
  const session = productionSession();
  let c = $derived(
    new Connections(session, {
      scope: scopeProp,
      script: scriptProp,
      storyboard: storyboardProp,
      shotList: shotListProp,
      blueprint: blueprintProp,
    }),
  );
  let readOnlyTarget = $derived(
    Boolean(
      scriptProp?.readOnly ||
      storyboardProp?.readOnly ||
      shotListProp?.readOnly ||
      blueprintProp?.readOnly,
    ),
  );
  let section = $state(false),
    pick = $state(''),
    reviewer = $state(''),
    error = $state(''),
    pending = $state.raw<HandoffManifest | null>(null),
    tick = $state(0);
  let targetKind = $derived(kind === 'block' && section ? 'section' : kind),
    scope = $derived(c.scope(targetKind)),
    rows = $derived(c.rows(scope));
  let target = $derived(
    rows.find((x) => x.ref.entityType === targetKind && x.ref.entityId === c.target(targetKind)),
  );
  let options = $derived(
    rows.filter((x) =>
      (targetKind === 'block'
        ? ['source', 'claim']
        : targetKind === 'section'
          ? ['beat']
          : targetKind === 'panel'
            ? ['block']
            : targetKind === 'shot'
              ? ['panel']
              : ['shot']
      ).includes(x.ref.entityType),
    ),
  );
  let source = $derived(
    options.find((x) => identity(x.ref) === pick) ??
      options.find(
        (x) =>
          x.eligible &&
          !target?.inputs.some(
            (r) => identity(r) === identity(x.ref) && r.revisionId === x.ref.revisionId,
          ),
      ) ??
      options[0],
  );
  let affected = $derived(target ? impact(rows, target.ref) : []);
  let history = $derived.by(() => {
    void tick;
    return target ? session.reviews.history(target.ref) : [];
  });
  let visible = $derived(
    pending && target && identity(pending.destination) === identity(target.ref)
      ? pending
      : (history.findLast((m) => m.status === 'Preview') ?? null),
  );
  onMount(() => {
    if (scope.workspaceId === 'vas-workspace') c.research.hydrate();
  });
  function preview() {
    error = '';
    if (!source || !target) return;
    try {
      pending = session.reviews.prepare(
        rows,
        source.ref,
        target.ref,
        'Pin ' +
          source.ref.entityId +
          ' @ ' +
          source.ref.revisionId +
          ' to ' +
          target.ref.entityId +
          '. The destination will enter editorial review.',
        source.inputs
          .filter((r) => resolve(rows, r) !== 'Current')
          .map((r) => resolve(rows, r) + ' · ' + r.entityId),
      );
      tick++;
    } catch (e) {
      error = (e as Error).message;
    }
  }
  function decide(action: 'Approve' | 'Reject' | 'Cancel') {
    if (!visible) return;
    try {
      session.reviews.decide(visible.id, action, reviewer, rows, (m) => c.apply(m));
      tick++;
      pending = null;
      error = '';
      reviewer = '';
    } catch (e) {
      error = (e as Error).message;
    }
  }
</script>

<div class="pp-review">
  {#if kind === 'block'}<label
      >Link to <select bind:value={section}
        ><option value={false}>Selected script block</option><option value={true}
          >Selected script section</option
        ></select
      ></label
    >{/if}
  {#if target}<p>
      <strong>{target.ref.entityId}</strong> · {scope.workspaceId} / {scope.projectId} · {target.ref
        .revisionId}
    </p>
    {#each target.inputs as r}<div class="pp-row">
        <span>{r.module} · {r.entityId} @ {r.revisionId}</span><strong>{resolve(rows, r)}</strong
        >{#if ownerUrl(r)}<a href={ownerUrl(r)}>Inspect owner</a>{/if}
      </div>{:else}<p>No linked production references for this record.</p>{/each}
    {#if readOnlyTarget}
      <p role="status">
        This project is locked in read-only mode. Existing references and freshness remain
        inspectable; new reference handoffs are disabled.
      </p>
    {:else if options.length}<label
        >Source record <select
          aria-label="Production source"
          value={source ? identity(source.ref) : ''}
          onchange={(e) => {
            pick = e.currentTarget.value;
            error = '';
          }}
        >
          {#each options as o}<option value={identity(o.ref)}
              >{o.ref.entityId} · {o.label.slice(0, 85)}{o.eligible
                ? ''
                : ' · Needs review'}</option
            >{/each}</select
        ></label
      >
      <button
        disabled={!source ||
          !!visible ||
          target.inputs.some(
            (r) =>
              source &&
              identity(r) === identity(source.ref) &&
              r.revisionId === source.ref.revisionId,
          )}
        onclick={preview}>Preview reference handoff</button
      >
    {:else}<p>No compatible source records in this project.</p>{/if}
    {#if visible}<section aria-label="Production handoff preview">
        <strong>Local handoff preview · {visible.id}</strong>
        <p>{visible.preview}</p>
        {#each visible.issues as issue}<p>{issue}</p>{/each}<small
          >{visible.validation.join(' · ')}</small
        ><label>Reviewer <input aria-label="Handoff reviewer" bind:value={reviewer} /></label>
        <button disabled={!reviewer.trim()} onclick={() => decide('Approve')}
          >Approve and apply locally</button
        ><button disabled={!reviewer.trim()} onclick={() => decide('Reject')}
          >Reject proposal</button
        ><button onclick={() => decide('Cancel')}>Cancel preview</button>
      </section>{/if}
    {#if affected.length}<details>
        <summary>Downstream review · {affected.length} linked records</summary
        >{#each affected as n}<p>
            {n.ref.module} · {n.ref.entityId} · {n.label.slice(0, 60)}
          </p>{/each}
      </details>{/if}
    {#each history
      .filter((m) => m.status !== 'Preview')
      .slice(-4)
      .reverse() as m}<p role="status">
        {m.id} · {m.status} · {m.source.entityId} @ {m.source.revisionId} · {m.reviewer ||
          'Preview closed'}{m.appliedRevision ? ' · ' + m.appliedRevision : ''}
      </p>{/each}
  {:else}<p>Select a record in a connected project to inspect its links.</p>{/if}
  {#if error}<p role="alert">{error}</p>{/if}
</div>

<style>
  .pp-review {
    display: grid;
    gap: 0.5rem;
    justify-items: start;
    padding: 0.65rem 0;
    overflow-wrap: anywhere;
    font-size: 0.8rem;
  }
  .pp-review p {
    margin: 0;
  }
  .pp-row,
  section,
  label {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    flex-wrap: wrap;
    max-width: 100%;
  }
  section {
    border: 1px solid var(--border, #39515b);
    border-radius: 0.45rem;
    padding: 0.6rem;
  }
  section p {
    width: 100%;
  }
  .pp-review select,
  .pp-review input,
  .pp-review button {
    background: var(--panel, #142633);
    color: inherit;
    border: 1px solid var(--border, #405563);
    border-radius: 0.35rem;
    padding: 0.3rem 0.55rem;
    max-width: 100%;
  }
  .pp-review button:disabled {
    opacity: 0.5;
  }
  .pp-review a {
    color: var(--accent, #44e1d5);
    text-decoration: underline;
  }
  .pp-review :focus-visible {
    outline: 2px solid #40dcd8;
    outline-offset: 2px;
  }
</style>
