<script lang="ts">
  import { AlertTriangle, ArrowLeft, ExternalLink, FilePenLine, Home } from 'lucide-svelte';
  import { portalHref, type ScopedModuleAccess } from '$lib/workspaces/navigation';

  let {
    access,
  }: {
    access: Extract<ScopedModuleAccess, { kind: 'invalid' | 'unsupported' }>;
  } = $props();
</script>

<section
  class="scope-gate"
  role={access.kind === 'invalid' ? 'alert' : 'region'}
  aria-label="Scope boundary notice"
>
  <div class="scope-gate-card">
    <div class="scope-gate-badges">
      {#if access.kind === 'invalid'}
        <span class="scope-pill warn">
          <AlertTriangle size={13} />
          <span>Destination unavailable</span>
        </span>
      {:else}
        <span class="scope-pill info">
          {access.scope === 'project'
            ? 'Project scope · Binding pending'
            : 'Workspace scope · Binding pending'}
        </span>
        <span class="scope-pill" dir="auto">{access.workspace.name}</span>
        {#if access.project}
          <span class="scope-pill" dir="auto">
            {access.project.title} · {access.project.status} · r{access.project.revision}
          </span>
          {#if access.revisionStale && access.requestedRevision !== undefined}
            <span class="scope-pill warn">
              Requested r{access.requestedRevision} · live is r{access.project.revision}
            </span>
          {/if}
        {/if}
      {/if}
    </div>

    {#if access.kind === 'invalid'}
      <h1>{access.title}</h1>
      <p class="scope-copy">{access.reason}</p>
      <div class="scope-actions">
        <a class="button primary" href={access.backHref}>
          <ArrowLeft size={14} />
          <span>{access.backLabel}</span>
        </a>
        {#if access.backHref !== '/home'}
          <a class="button" href={portalHref()}>
            <Home size={14} />
            <span>Return to Home</span>
          </a>
        {/if}
      </div>
    {:else}
      <h1>
        {access.destinationLabel}
        <span class="scope-area">· {access.moduleAreaLabel}</span>
      </h1>
      <p class="scope-copy" dir="auto">
        {#if access.project}
          <strong>{access.destinationLabel}</strong> does not yet bind live records for project
          <strong dir="auto">“{access.project.title}”</strong>
          (<code>{access.workspace.workspaceId}</code> / <code>{access.project.projectId}</code> /
          <code>r{access.requestedRevision ?? access.project.revision}</code>). Foreign sample
          fixtures are intentionally withheld here so another project’s data is never mistaken for
          your project.
        {:else}
          <strong>{access.destinationLabel}</strong> does not yet connect to workspace
          <strong dir="auto">“{access.workspace.name}”</strong>
          (<code>{access.workspace.workspaceId}</code>). Foreign sample fixtures are intentionally
          withheld here rather than substituted as live workspace data.
        {/if}
      </p>
      <p class="scope-note">
        You can return safely to your {access.scope === 'project'
          ? 'Project Overview'
          : 'workspace'}
        without losing session edits, or explicitly open the unlinked standalone demo fixture below.
      </p>
      <div class="scope-actions">
        <a class="button primary" href={access.returnHref}>
          <ArrowLeft size={14} />
          <span>{access.returnLabel}</span>
        </a>
        {#if access.scriptHref}
          <a class="button" href={access.scriptHref}>
            <FilePenLine size={14} />
            <span>Open isolated Script</span>
          </a>
        {:else if access.readOnlyScriptHref}
          <a class="button" href={access.readOnlyScriptHref}>
            <FilePenLine size={14} />
            <span>Inspect Script (read-only)</span>
          </a>
        {/if}
        <a class="button" href={access.standaloneHref}>
          <ExternalLink size={14} />
          <span>Open standalone demo fixture</span>
        </a>
      </div>
    {/if}
  </div>
</section>

<style>
  .scope-gate {
    padding: clamp(24px, 4vw, 48px) clamp(18px, 3vw, 40px);
    max-width: 820px;
    margin: 0 auto;
  }
  .scope-gate-card {
    background: #10212b;
    border: 1px solid #2b4553;
    border-radius: 14px;
    padding: 26px 28px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .scope-gate-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .scope-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 9px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 560;
    color: #b4ccd6;
    background: #142b36;
    border: 1px solid #2a4552;
  }
  .scope-pill.info {
    color: #82e2cf;
    background: #133635;
    border-color: #2d625d;
  }
  .scope-pill.warn {
    color: #f3c87b;
    background: #332714;
    border-color: #6b5023;
  }
  h1 {
    font-size: 22px;
    line-height: 1.3;
    font-weight: 640;
    color: #ecf5f8;
  }
  .scope-area {
    font-size: 15px;
    font-weight: 450;
    color: #89a5b3;
  }
  .scope-copy {
    font-size: 13.5px;
    line-height: 1.65;
    color: #c1d4dd;
  }
  .scope-copy code {
    font-size: 12px;
    padding: 1px 5px;
    border-radius: 4px;
    background: #0a1820;
    border: 1px solid #243b47;
    color: #93ded0;
  }
  .scope-note {
    font-size: 12px;
    line-height: 1.6;
    color: #89a4b2;
  }
  .scope-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 6px;
  }
</style>
