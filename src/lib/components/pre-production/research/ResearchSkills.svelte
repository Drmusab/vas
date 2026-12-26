<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ResearchStore } from '$lib/research/research.state.svelte';
  import type { SkillPhase } from '$lib/research/models';

  let { store }: { store: ResearchStore } = $props();
  let search = $state('');
  let lifecycle = $state('Discovery Research');
  let phase = $state<SkillPhase | ''>('');
  let capability = $state('');
  let registryStatus = $state('');
  let onlySelected = $state(false);
  let focusedId = $state('story-search-query-generator-skill');
  let input = $state('');
  let timeoutMs = $state(30_000);
  let proposedCapabilities = $state<string[]>([]);
  let reviewed = $state(false);
  const phases: SkillPhase[] = ['Plan', 'Discover', 'Evaluate', 'Verify', 'Synthesize', 'Handoff'];
  const permissions = [
    { id: 'network-access', label: 'Network access' },
    { id: 'read-project-files', label: 'Read selected project files' },
    { id: 'write-output-artifacts', label: 'Write designated output artifacts' },
    { id: 'request-search-provider', label: 'Request provider data' },
    { id: 'access-model-provider', label: 'Access approved model providers' },
    { id: 'temporary-workspace', label: 'Use temporary workspace storage' },
  ];
  let capabilityOptions = $derived(
    [...new Set(store.skills.flatMap((skill) => skill.capabilityTags))].toSorted(),
  );
  let visible = $derived(
    store.skills.filter(
      (skill) =>
        (!lifecycle || skill.lifecycleStage === lifecycle) &&
        (!phase || skill.phases.includes(phase)) &&
        (!capability || skill.capabilityTags.includes(capability)) &&
        (!registryStatus || skill.registryStatus === registryStatus) &&
        (!onlySelected || store.data.selectedSkillIds.includes(skill.id)) &&
        `${skill.id} ${skill.name} ${skill.description}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    ),
  );
  let focused = $derived(store.skills.find((skill) => skill.id === focusedId) ?? store.skills[0]);
  let discovery = $derived(
    store.registry.stages.find((stage) => stage.name === 'Discovery Research'),
  );
  let discoveryPrototypeCount = $derived(
    store.skills.filter(
      (skill) =>
        skill.lifecycleStage === 'Discovery Research' && skill.registryStatus === 'prototype',
    ).length,
  );
  let discoveryRepairCount = $derived(
    store.skills.filter(
      (skill) =>
        skill.lifecycleStage === 'Discovery Research' && skill.registryStatus === 'needs-repair',
    ).length,
  );
  let configuration = $derived({
    skillId: focused?.id,
    input,
    timeoutMs,
    capabilities: proposedCapabilities,
    reviewed,
    mode: 'local-simulation-plan',
    permissionsEnforced: false,
  });
  $effect(() => {
    const saved = store.data.skillConfigurations.find((item) => item.skillId === focused?.id);
    input = saved?.input ?? store.project.objective;
    timeoutMs = saved?.timeoutMs ?? 30_000;
    proposedCapabilities = [...(saved?.capabilities ?? [])];
    reviewed = saved?.reviewed ?? false;
  });
  function toggleCapability(id: string) {
    proposedCapabilities = proposedCapabilities.includes(id)
      ? proposedCapabilities.filter((item) => item !== id)
      : [...proposedCapabilities, id];
  }
  function saveConfiguration() {
    if (
      !focused ||
      !input.trim() ||
      !Number.isFinite(timeoutMs) ||
      timeoutMs < 1_000 ||
      timeoutMs > 300_000
    ) {
      store.notify('Add an input and choose a timeout between 1 and 300 seconds.');
      return;
    }
    store.configureSkill(focused.id, {
      input: input.trim(),
      timeoutMs,
      capabilities: [...proposedCapabilities],
      reviewed,
    });
    store.notify('Local skill configuration saved. Execution remains unavailable.');
  }
  function clearFilters() {
    search = '';
    lifecycle = '';
    phase = '';
    capability = '';
    registryStatus = '';
    onlySelected = false;
  }
</script>

<section class="research-skills" aria-label="Research skill registry">
  <header class="registry-heading">
    <div>
      <span class="eyebrow">HISTORICAL REGISTRY · GATE A</span>
      <h2>Find the right research capability</h2>
      <p>Inspect the supplied library, select skills, and prepare a local configuration.</p>
    </div>
    <button
      class="button"
      disabled={!store.selectedSkills.length}
      onclick={() => store.navigate('runs')}
      ><Icon name="workflow" size={15} />Open run planner
      <span class="selection-count">{store.selectedSkills.length}</span></button
    >
  </header>

  <div class="registry-provenance">
    <Icon name="bookmark" size={16} />
    <div>
      <strong
        >{store.registry.totalSkills} skills · {store.registry.stages.length} lifecycle stages</strong
      ><span
        >Skills Map snapshot · {store.registry.generated} · metadata, not live execution status</span
      >
    </div>
    <details>
      <summary>Snapshot provenance</summary>
      <dl>
        <dt>Source</dt>
        <dd>{store.registry.sourcePath}</dd>
        <dt>SHA-256</dt>
        <dd>{store.registry.sha256}</dd>
        <dt>Library totals</dt>
        <dd>
          {store.registry.totalScripts} listed scripts · {store.registry.totalFindings} registry findings
        </dd>
      </dl>
    </details>
  </div>

  <div class="skills-layout">
    <section class="panel registry-explorer" aria-label="Skill explorer">
      <div class="registry-filter-heading">
        <h3>Skill library</h3>
        <span aria-live="polite">{visible.length} shown / {store.skills.length} imported</span>
      </div>
      <label class="search-field registry-search"
        ><Icon name="search" size={16} /><input
          aria-label="Search research skills"
          placeholder="Search skill IDs, names, or descriptions…"
          bind:value={search}
        /></label
      >
      <div class="registry-filters">
        <label
          >Lifecycle stage<select class="compact-select" bind:value={lifecycle}
            ><option value="">All lifecycle stages</option
            >{#each store.registry.stages as stage (stage.name)}<option value={stage.name}
                >{stage.name} ({stage.skills})</option
              >{/each}</select
          ></label
        >
        <label
          >Research workflow<select class="compact-select" bind:value={phase}
            ><option value="">All workflow phases</option>{#each phases as item (item)}<option
                >{item}</option
              >{/each}</select
          ></label
        >
        <label
          >Suggested capability<select class="compact-select" bind:value={capability}
            ><option value="">All UI mappings</option
            >{#each capabilityOptions as item (item)}<option>{item}</option>{/each}</select
          ></label
        >
        <label
          >Registry status<select class="compact-select" bind:value={registryStatus}
            ><option value="">All statuses</option><option value="prototype">Prototype</option
            ><option value="needs-repair">Needs repair</option></select
          ></label
        >
      </div>
      <div class="registry-filter-footer">
        <label><input type="checkbox" bind:checked={onlySelected} />Selected skills only</label
        ><button class="text-button" onclick={clearFilters}>Reset filters</button>
      </div>
      <p class="mapping-disclosure">
        Workflow phases and suggested capabilities are Gate A UI mappings. The 12 lifecycle
        categories come from the supplied registry.
      </p>

      <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users need to scroll this wide data region.) -->
      <div
        class="registry-table-wrap"
        tabindex="0"
        role="region"
        aria-label="Scrollable skill results"
      >
        <table class="registry-table">
          <thead
            ><tr
              ><th scope="col"><span class="sr-only">Selection</span></th><th scope="col">Skill</th
              ><th scope="col">Registry status</th><th scope="col">Quality / audit</th><th
                scope="col">Scripts</th
              ></tr
            ></thead
          ><tbody>
            {#each visible as skill (skill.id)}<tr class:focused={focused.id === skill.id}
                ><td
                  ><input
                    type="checkbox"
                    aria-label={`Select skill ${skill.id}`}
                    checked={store.data.selectedSkillIds.includes(skill.id)}
                    onchange={() => store.selectSkill(skill.id)}
                  /></td
                ><td
                  ><button
                    class="skill-open"
                    aria-pressed={focused.id === skill.id}
                    onclick={() => (focusedId = skill.id)}
                    ><strong>{skill.id}</strong><span>{skill.description}</span><small
                      >{skill.lifecycleStage}{#if skill.phases.length}
                        · {skill.phases.join(', ')}{/if}</small
                    ></button
                  ></td
                ><td
                  ><span
                    class:repair={skill.registryStatus === 'needs-repair'}
                    class="registry-status">{skill.registryStatus}</span
                  ><small class="readiness-label">{skill.manifest.executableStatus}</small></td
                ><td
                  ><strong class="quality-value">{skill.quality}</strong><span class="finding-value"
                    >{skill.findingCount} finding{skill.findingCount === 1 ? '' : 's'}</span
                  ></td
                ><td>{skill.scriptCount}</td></tr
              >{:else}<tr
                ><td colspan="5" class="registry-empty"
                  ><Icon name="search" size={22} /><strong>No skills match these filters</strong
                  ><button class="text-button" onclick={clearFilters}>Show the full registry</button
                  ></td
                ></tr
              >{/each}
          </tbody>
        </table>
      </div>
      {#if discovery}<footer class="registry-stage-summary">
          <strong>Discovery Research snapshot</strong><span
            >{discovery.skills} skills · {discovery.scripts} scripts · {discovery.findings} audit findings</span
          ><span>{discoveryPrototypeCount} prototype · {discoveryRepairCount} needs repair</span>
        </footer>{/if}
    </section>

    {#if focused}<aside class="panel skill-inspector" aria-label="Selected skill details">
        <header>
          <span class="skill-detail-icon"><Icon name="sparkles" size={22} /></span>
          <div>
            <span class="eyebrow">SKILL DETAILS</span>
            <h3>{focused.id}</h3>
          </div>
        </header>
        <p class="skill-description">{focused.description}</p>
        <button
          class="button full-width"
          class:chosen={store.data.selectedSkillIds.includes(focused.id)}
          onclick={() => store.selectSkill(focused.id)}
          ><Icon
            name={store.data.selectedSkillIds.includes(focused.id) ? 'check' : 'plus'}
            size={15}
          />{store.data.selectedSkillIds.includes(focused.id)
            ? 'Remove from selected skills'
            : 'Select for a mock plan'}</button
        >
        <dl class="skill-properties">
          <dt>Registry display name</dt>
          <dd>{focused.name}</dd>
          <dt>Lifecycle</dt>
          <dd>{focused.lifecycleStage}</dd>
          <dt>Registry quality</dt>
          <dd>{focused.quality} · historical audit metric</dd>
          <dt>Registry findings</dt>
          <dd>{focused.findingCount} · finding details were not supplied</dd>
          <dt>Workflow mapping</dt>
          <dd>{focused.phases.join(', ') || 'No Gate A mapping assigned'}</dd>
          <dt>Suggested capability</dt>
          <dd>{focused.capabilityTags.join(', ') || 'No Gate A mapping assigned'}</dd>
        </dl>
        <div
          class="execution-readiness"
          class:blocked={focused.manifest.executableStatus === 'blocked'}
        >
          <Icon name="shield" size={17} />
          <div>
            <strong>Execution {focused.manifest.executableStatus}</strong>
            <p>
              {focused.registryStatus === 'needs-repair'
                ? 'The historical registry marks this skill as needing repair.'
                : 'A prototype registry entry does not establish execution readiness.'} No validated skill
              runtime is connected.
            </p>
          </div>
        </div>
        <details class="manifest-details">
          <summary>Manifest & dependencies</summary>
          <dl class="skill-properties">
            <dt>Version</dt>
            <dd>{focused.manifest.version ?? 'Not supplied'}</dd>
            <dt>Runtime</dt>
            <dd>{focused.manifest.runtime ?? 'Not verified from the snapshot'}</dd>
            <dt>Input / output schemas</dt>
            <dd>Not supplied; contract validation unavailable</dd>
            <dt>Dependencies</dt>
            <dd>{focused.manifest.dependencies?.join(', ') ?? 'Not supplied'}</dd>
            <dt>Required capabilities</dt>
            <dd>{focused.manifest.requiredCapabilities?.join(', ') ?? 'Not supplied'}</dd>
            <dt>Runtime timeout</dt>
            <dd>
              {focused.manifest.timeoutMs === null
                ? 'Not supplied'
                : `${focused.manifest.timeoutMs} ms`}
            </dd>
            <dt>Audit status</dt>
            <dd>{focused.manifest.auditStatus}</dd>
          </dl>
        </details>
        <details class="script-references">
          <summary>{focused.scriptReferences.length} listed script references</summary>
          <p>
            Historical paths only. Their contents and runtime compatibility have not been inspected.
          </p>
          <ul>
            {#each focused.scriptReferences as reference (reference)}<li>
                <code>{reference}</code>
              </li>{:else}<li>No script references listed.</li>{/each}
          </ul>
        </details>

        <form
          class="skill-configuration"
          onsubmit={(event) => {
            event.preventDefault();
            saveConfiguration();
          }}
        >
          <h4>Local configuration draft</h4>
          <p>
            These are proposed settings for a simulation plan. They grant no permissions and run no
            library scripts.
          </p>
          <label>Input context<textarea rows="4" bind:value={input} required></textarea></label>
          <label
            >Proposed timeout (milliseconds)<input
              type="number"
              min="1000"
              max="300000"
              step="1000"
              bind:value={timeoutMs}
              required
            /></label
          >
          <fieldset>
            <legend>Proposed permissions · unenforced</legend
            >{#each permissions as permission (permission.id)}<label
                ><input
                  type="checkbox"
                  checked={proposedCapabilities.includes(permission.id)}
                  onchange={() => toggleCapability(permission.id)}
                />{permission.label}</label
              >{/each}
          </fieldset>
          <label class="review-configuration"
            ><input type="checkbox" bind:checked={reviewed} />I reviewed this local configuration
            draft</label
          >
          <button class="button primary full-width" type="submit"
            ><Icon name="check" size={15} />Save local configuration</button
          >
          <button
            class="button full-width"
            type="button"
            disabled
            title="Requires a validated manifest, dependencies, permissions and connected runtime."
            >Execute skill · unavailable</button
          >
        </form>
        <details class="configuration-preview">
          <summary>Configuration payload preview</summary>
          <pre>{JSON.stringify(configuration, null, 2)}</pre>
        </details>
      </aside>{/if}
  </div>

  <section class="panel selected-skills" aria-label="Selected research skills">
    <header>
      <h3>Selected skills <span>{store.selectedSkills.length}</span></h3>
      <span>Shared with the run planner and Research Council</span>
    </header>
    <div>
      {#each store.selectedSkills as skill (skill.id)}<button
          onclick={() => {
            focusedId = skill.id;
          }}
          ><Icon name="sparkles" size={13} />{skill.id}<span>{skill.manifest.executableStatus}</span
          ></button
        >{:else}<p>Select a registry entry to prepare a local research plan.</p>{/each}
    </div>
  </section>
</section>

<style>
  .research-skills {
    min-width: 0;
  }
  .registry-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    margin-bottom: 16px;
  }
  .registry-heading h2 {
    margin: 5px 0 7px;
    font-size: 20px;
    font-weight: 600;
  }
  .registry-heading p,
  .registry-provenance span {
    color: var(--muted);
    font-size: 12px;
    line-height: 1.6;
  }
  .registry-heading > .button {
    flex-shrink: 0;
  }
  .selection-count {
    padding: 1px 6px;
    border-radius: 4px;
    background: #24423f;
    color: #a0dace;
  }
  .registry-provenance {
    display: flex;
    gap: 12px;
    align-items: start;
    padding: 13px 15px;
    margin-bottom: 16px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: #10242d;
    color: #88bdb4;
  }
  .registry-provenance > :global(svg) {
    flex-shrink: 0;
    margin-top: 3px;
  }
  .registry-provenance > div {
    min-width: 0;
  }
  .registry-provenance strong {
    display: block;
    color: #c6dcd9;
    font-size: 12px;
    margin-bottom: 3px;
  }
  .registry-provenance span {
    display: block;
    font-size: 11px;
  }
  .registry-provenance details {
    margin-inline-start: auto;
    max-width: 42%;
    min-width: 145px;
    font-size: 11px;
  }
  summary {
    cursor: pointer;
    color: #9cbdbd;
    font-size: 11px;
    line-height: 1.6;
  }
  summary:focus-visible {
    outline: 2px solid var(--teal);
    outline-offset: 3px;
  }
  .registry-provenance dl {
    margin-top: 9px;
    font-size: 10px;
    line-height: 1.6;
  }
  .registry-provenance dt {
    color: #75919f;
  }
  .registry-provenance dd {
    overflow-wrap: anywhere;
    margin-bottom: 7px;
  }
  .skills-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: 16px;
    align-items: start;
  }
  .registry-explorer {
    min-width: 0;
    overflow: hidden;
  }
  .registry-filter-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 15px 12px;
    gap: 8px;
  }
  h3 {
    color: #d0e1e3;
    font-size: 13px;
    font-weight: 600;
  }
  .registry-filter-heading > span {
    color: #7f9aa7;
    font-size: 11px;
  }
  .registry-search {
    margin: 0 15px 12px;
    height: 35px;
  }
  .registry-search input {
    font-size: 12px;
  }
  .registry-filters {
    padding: 0 15px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .registry-filters label {
    display: flex;
    flex-direction: column;
    gap: 5px;
    color: #8ca5b0;
    font-size: 10px;
  }
  .registry-filters select {
    width: 100%;
    min-width: 0;
    font-size: 11px;
    height: 32px;
  }
  .registry-filter-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 15px 8px;
    gap: 10px;
  }
  .registry-filter-footer label,
  .skill-configuration fieldset label,
  .review-configuration {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11px;
    color: #a2bac1;
  }
  input[type='checkbox'] {
    width: 14px;
    height: 14px;
    accent-color: var(--teal);
    flex-shrink: 0;
  }
  .mapping-disclosure {
    color: #7f98a3;
    font-size: 10px;
    line-height: 1.65;
    padding: 0 15px 13px;
  }
  .registry-table-wrap {
    overflow: auto;
    max-height: 660px;
    scrollbar-width: thin;
    border-top: 1px solid var(--border);
  }
  .registry-table {
    width: 100%;
    min-width: 570px;
    text-align: start;
    border-collapse: collapse;
  }
  .registry-table th {
    position: sticky;
    top: 0;
    background: #132832;
    color: #8da7b1;
    padding: 10px 9px;
    font-size: 10px;
    font-weight: 500;
    z-index: 1;
    white-space: nowrap;
  }
  .registry-table th:first-child {
    width: 34px;
  }
  .registry-table th:nth-child(2) {
    width: 57%;
  }
  .registry-table td {
    padding: 11px 9px;
    border-top: 1px solid #203743;
    vertical-align: top;
    color: #a2b9c0;
    font-size: 11px;
  }
  .registry-table tr.focused {
    background: #153532;
  }
  .registry-table tr.focused td:first-child {
    box-shadow: inset 2px 0 #6fc8b9;
  }
  .registry-table td:first-child {
    padding-top: 15px;
  }
  .skill-open {
    display: block;
    text-align: start;
    width: 100%;
    background: transparent;
    color: inherit;
  }
  .skill-open strong {
    display: block;
    font-size: 11px;
    color: #d1e2e3;
    line-height: 1.65;
    overflow-wrap: anywhere;
  }
  .skill-open span {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    font-size: 11px;
    line-height: 1.65;
    color: #8ca8b2;
    margin-top: 4px;
  }
  .skill-open small {
    display: block;
    color: #81b5ad;
    font-size: 10px;
    margin-top: 6px;
  }
  .skill-open:focus-visible {
    outline: 2px solid var(--teal);
    outline-offset: 4px;
    border-radius: 3px;
  }
  .registry-status {
    display: inline-block;
    padding: 3px 6px;
    border: 1px solid #3d475e;
    border-radius: 4px;
    color: #b5aad3;
    background: #29273c;
    font-size: 10px;
    white-space: nowrap;
  }
  .registry-status.repair {
    background: #3e3024;
    border-color: #68533a;
    color: #ddba83;
  }
  .readiness-label {
    display: block;
    font-size: 9px;
    color: #8e9da8;
    margin-top: 7px;
  }
  .quality-value {
    font-weight: 600;
    color: #b0c5c9;
  }
  .finding-value {
    display: block;
    font-size: 9px;
    color: #8da2ad;
    margin-top: 5px;
    white-space: nowrap;
  }
  .registry-table td.registry-empty {
    padding: 35px 20px;
    text-align: center;
  }
  .registry-empty > :global(svg) {
    margin: 0 auto 12px;
  }
  .registry-empty strong {
    display: block;
    margin: 8px 0 13px;
    font-weight: 500;
  }
  .registry-stage-summary {
    padding: 13px 15px;
    border-top: 1px solid var(--border);
    display: flex;
    flex-wrap: wrap;
    gap: 6px 14px;
    font-size: 10px;
    color: #849da8;
  }
  .registry-stage-summary strong {
    color: #afc7c8;
    font-weight: 500;
    width: 100%;
  }
  .skill-inspector {
    padding: 16px;
    min-width: 0;
  }
  .skill-inspector > header {
    display: flex;
    gap: 10px;
    align-items: start;
    margin-bottom: 14px;
  }
  .skill-detail-icon {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    color: #ad9acb;
    border: 1px solid #49405e;
    background: #28283b;
    border-radius: 8px;
  }
  .skill-inspector h3 {
    font-size: 12px;
    line-height: 1.65;
    overflow-wrap: anywhere;
    margin-top: 3px;
  }
  .skill-description {
    font-size: 12px;
    line-height: 1.8;
    color: #a0b9c2;
    margin-bottom: 14px;
  }
  .skill-inspector > .button {
    font-size: 11px;
  }
  .button.chosen {
    color: #a4ddcf;
    border-color: #3f7365;
    background: #1c4038;
  }
  .skill-properties {
    display: grid;
    grid-template-columns: 104px minmax(0, 1fr);
    gap: 10px 9px;
    font-size: 10px;
    line-height: 1.65;
    margin: 17px 0;
  }
  .skill-properties dt {
    color: #7895a3;
  }
  .skill-properties dd {
    color: #b7ccd0;
    overflow-wrap: anywhere;
  }
  .execution-readiness {
    display: flex;
    align-items: start;
    gap: 9px;
    background: #252c33;
    border: 1px solid #4a4b4b;
    border-radius: 6px;
    padding: 11px;
    margin-bottom: 16px;
  }
  .execution-readiness > :global(svg) {
    flex-shrink: 0;
    color: #c3af83;
    margin-top: 2px;
  }
  .execution-readiness strong {
    font-size: 11px;
    color: #d2c29e;
  }
  .execution-readiness p {
    color: #a1abb0;
    font-size: 10px;
    line-height: 1.75;
    margin-top: 5px;
  }
  .execution-readiness.blocked {
    border-color: #664743;
    background: #36272a;
  }
  .execution-readiness.blocked strong {
    color: #d6a8a1;
  }
  .manifest-details,
  .script-references,
  .configuration-preview {
    padding: 11px 0;
    border-top: 1px solid var(--border);
  }
  .script-references p {
    font-size: 10px;
    color: #839da7;
    line-height: 1.7;
    margin: 9px 0;
  }
  .script-references ul {
    max-height: 170px;
    overflow: auto;
    padding-inline-start: 14px;
    list-style: disc;
  }
  .script-references li {
    font-size: 9px;
    color: #9ab2ba;
    line-height: 1.75;
    overflow-wrap: anywhere;
    margin-bottom: 6px;
  }
  .skill-configuration {
    padding-top: 14px;
    margin-top: 5px;
    border-top: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .skill-configuration h4 {
    font-size: 12px;
    color: #c7dada;
    font-weight: 600;
  }
  .skill-configuration > p {
    font-size: 10px;
    line-height: 1.7;
    color: #829ca7;
    margin-top: -6px;
  }
  .skill-configuration > label:not(.review-configuration) {
    display: flex;
    flex-direction: column;
    gap: 6px;
    color: #96afb8;
    font-size: 10px;
  }
  .skill-configuration textarea,
  .skill-configuration input[type='number'] {
    background: #0e2029;
    border: 1px solid #2b4652;
    border-radius: 5px;
    padding: 9px;
    color: #bfd2d8;
    font-size: 11px;
    line-height: 1.7;
    width: 100%;
  }
  .skill-configuration textarea {
    resize: vertical;
    min-height: 90px;
  }
  .skill-configuration fieldset {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
    border: 1px solid #2b424e;
    border-radius: 5px;
  }
  .skill-configuration legend {
    font-size: 10px;
    color: #839faa;
    padding: 0 5px;
  }
  .skill-configuration fieldset label,
  .review-configuration {
    font-size: 10px;
    line-height: 1.7;
  }
  .skill-configuration .button {
    font-size: 11px;
  }
  .skill-configuration .button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .configuration-preview {
    margin-top: 13px;
  }
  .configuration-preview pre {
    padding: 10px;
    background: #0b1a22;
    border-radius: 5px;
    font-size: 9px;
    line-height: 1.7;
    color: #9bb8bd;
    overflow: auto;
    max-height: 230px;
    margin-top: 9px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .selected-skills {
    margin-top: 16px;
    padding: 15px;
  }
  .selected-skills header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    margin-bottom: 12px;
  }
  .selected-skills h3 > span {
    color: #85b9ad;
    margin-inline-start: 6px;
  }
  .selected-skills header > span {
    color: #7d99a5;
    font-size: 10px;
  }
  .selected-skills > div {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .selected-skills button {
    display: flex;
    align-items: center;
    gap: 7px;
    background: #1a3039;
    border: 1px solid #344d58;
    border-radius: 5px;
    color: #b4cbd0;
    padding: 8px;
    font-size: 10px;
    text-align: start;
    overflow-wrap: anywhere;
  }
  .selected-skills button > span {
    color: #c0ad86;
    font-size: 9px;
  }
  .selected-skills p {
    color: #8aa3ae;
    font-size: 11px;
  }
  @media (max-width: 1450px) {
    .skills-layout {
      grid-template-columns: minmax(0, 1fr);
    }
    .skill-inspector {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: 0 24px;
    }
    .skill-inspector > header,
    .skill-description,
    .skill-inspector > .button,
    .skill-inspector > .skill-properties,
    .execution-readiness {
      grid-column: 1;
    }
    .skill-configuration {
      grid-column: 2;
      grid-row: 1 / span 7;
      margin-top: 0;
      border-top: 0;
      padding-top: 0;
    }
    .configuration-preview {
      grid-column: 2;
    }
  }
  @media (max-width: 760px) {
    .registry-heading {
      align-items: start;
      flex-direction: column;
    }
    .registry-heading h2 {
      font-size: 18px;
    }
    .registry-provenance {
      flex-wrap: wrap;
    }
    .registry-provenance details {
      margin-inline-start: 28px;
      max-width: none;
      width: 100%;
    }
    .registry-filters {
      grid-template-columns: minmax(0, 1fr);
    }
    .skill-inspector {
      display: block;
    }
    .skill-configuration {
      border-top: 1px solid var(--border);
      padding-top: 14px;
      margin-top: 5px;
    }
    .selected-skills header {
      align-items: start;
      flex-direction: column;
    }
    .selected-skills button {
      flex-wrap: wrap;
    }
  }
</style>
