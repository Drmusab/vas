<script lang="ts">
  import { untrack } from 'svelte';
  import { compile, serialize, type Manifest } from '$lib/blueprint/compiler';
  import { destinations, connected, type Destination } from '$lib/blueprint/models';
  import type { Workspace } from '$lib/blueprint/workspace.svelte';
  let { w }: { w: Workspace } = $props();
  const init = untrack(() => ({ id: w.target, plan: w.plan, packages: w.report.packages }));
  let pkg = $state(
    init.packages.some((k) => k.id === init.id)
      ? init.id
      : (connected(init.plan, init.id, 'Assignment')[0] ??
          connected(init.plan, init.id, 'Ownership', true)[0] ??
          init.packages[0]?.id ??
          ''),
  );
  let destination = $state<Destination>('Runway'),
    format = $state('JSON'),
    archived = $state(''),
    saved = $derived(w.manifests.find((m) => m.id === archived)),
    preview = $derived(saved ?? (pkg ? compile(w.plan, pkg) : undefined));
  function saveFile(m: Manifest) {
    const output = serialize(m, destination, format),
      ext = format === 'Markdown' ? 'md' : format.toLowerCase(),
      url = URL.createObjectURL(
        new Blob([output], {
          type:
            format === 'JSON'
              ? 'application/json'
              : format === 'CSV'
                ? 'text/csv'
                : 'text/markdown',
        }),
      );
    const a = document.createElement('a');
    a.href = url;
    a.download =
      ['blueprint', m.workPackage.id, m.blueprintRevision, destination].join('-') + '.' + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
</script>

<label
  >Work package<select
    aria-label="Compile package"
    bind:value={pkg}
    onchange={() => (archived = '')}
    >{#each w.report.packages as k}<option value={k.id}>{k.id} · {k.title}</option>{/each}</select
  ></label
>
{#if w.manifests.length}<label
    >Compilation history<select aria-label="Compilation history" bind:value={archived}
      ><option value="">Current working revision</option>{#each w.manifests as m}<option
          value={m.id}>{m.workPackage.title} · {m.blueprintRevision}</option
        >{/each}</select
    ></label
  >{/if}
{#if preview}<article>
    <small>Local contract preview · {preview.blueprintRevision}</small>
    <h3>{preview.workPackage.title} <span class="bp-chip">{preview.state}</span></h3>
    <p>{preview.workPackage.scope}</p>
    <small
      >{preview.requirements.length} requirements · {preview.deliverables.length} deliverables · {preview
        .criteria.length} criteria</small
    >
  </article>
  {#each preview.findings as f}<div class="bp-entry">
      <span>{f.message}<small>{f.target} · {f.action}</small></span><b>{f.level}</b>
    </div>{/each}
  <button
    class="primary"
    disabled={preview.state !== 'Eligible'}
    onclick={() =>
      w.run(() => {
        const m = compile(w.plan, pkg, true);
        w.manifests = [m, ...w.manifests.filter((x) => x.id !== m.id)];
        archived = m.id;
      }, 'Compiled in this session.')}>Compile locally</button
  >
  <div class="bp-pair">
    <label
      >Destination preview<select aria-label="Destination preview" bind:value={destination}
        >{#each destinations as d}<option>{d}</option>{/each}</select
      ></label
    ><label
      >Export format<select aria-label="Manifest format" bind:value={format}
        ><option>JSON</option><option>Markdown</option><option>CSV</option></select
      ></label
    >
  </div>
  <p>{destination} · Frontend preview only</p>
  <pre>{serialize(preview, destination, format)}</pre>
  <button onclick={() => preview && saveFile(preview)}>Download manifest preview</button>
{:else}<p>Create a work package before compiling a manifest.</p>{/if}
