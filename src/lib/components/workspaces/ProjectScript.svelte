<script lang="ts">
  import { untrack } from 'svelte';
  import ScriptEditor from '$lib/components/pre-production/script/Workspace.svelte';
  import { productionSession } from '$lib/integration/session';
  import { canEdit, projectKey, type Project, type Workspace } from '$lib/workspaces/catalog';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';

  let {
    workspace,
    project,
  }: {
    workspace: Workspace;
    project: Project;
  } = $props();

  const session = productionSession();
  const registry = workspaceRegistry(session);

  let scoped = $derived(registry.scriptFor(session, project));
  let isReadOnly = $derived(!canEdit(registry.data, project));
  let lockReason = $derived(
    isReadOnly
      ? `Editing locked (${project.status}): Resume, reopen, or restore "${project.title}" in Project Overview to edit again. Draft text, revision history, and Export remain readable.`
      : '',
  );

  $effect(() => {
    scoped.setReadOnly(isReadOnly, lockReason);
  });

  $effect(() => {
    if (!isReadOnly && (scoped.dirty || scoped.past.length > 0 || scoped.history.length > 0)) {
      untrack(() => registry.markChanged());
    }
  });
</script>

{#key projectKey(project)}
  <div class="vp-script-host">
    <ScriptEditor {scoped} workspaceName={workspace.name} />
  </div>
{/key}
