<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { councilRoles, narrativeSkills, frameworkGuidance } from '$lib/narrative/catalog';
  import { proposalStale } from '$lib/narrative/domain';
  import type { NarrativeStore } from '$lib/narrative/narrative.state.svelte';
  let { store }: { store: NarrativeStore } = $props();
  let all = $state(false);
  let proposals = $derived(
    store.data.proposals.filter((p) => all || p.beatIds.includes(store.selection.beatId)),
  );
</script>

<aside class="panel n-council" aria-label="AI Story Council">
  <header class="n-panel-head">
    <div>
      <h2><Icon name="sparkles" size={19} /> AI Story Council</h2>
      <p>Simulated editorial review · human approval</p>
    </div>
    <button
      class="n-link"
      aria-label="Close Story Council"
      onclick={() => (store.councilOpen = false)}>×</button
    >
  </header>
  <div class="n-council-roles">
    {#each councilRoles as role, i}<div>
        <span class="n-role-icon"
          ><Icon
            name={['layers', 'clock', 'target', 'shield', 'flask', 'search'][i]}
            size={20}
          /></span
        ><span><strong>{role}</strong><small>Demo Ready · metadata only</small></span>
      </div>{/each}
  </div>
  <div class="n-tabs n-council-tabs">
    {#each ['Recommendations', 'Skills', 'Activity'] as tab}<button
        class:active={store.councilTab === tab}
        onclick={() => (store.councilTab = tab)}>{tab}</button
      >{/each}
  </div>
  {#if store.councilTab === 'Recommendations'}
    <div class="n-council-content">
      <p class="n-muted">Context: {store.beat?.title}</p>
      <p class="n-framework-guidance">
        <strong>{store.data.framework}</strong> · {frameworkGuidance(store.data.framework)}
      </p>
      <label><input type="checkbox" bind:checked={all} /> Show all proposals</label
      >{#each proposals as p}<button class="n-proposal-card" onclick={() => store.openProposal(p)}
          ><span class="n-badge"
            >{p.review}{p.review === 'proposed' && proposalStale(store.data, p)
              ? ' · stale'
              : ''}</span
          ><strong>{p.title}</strong>
          <p>{p.rationale}</p>
          <small>{p.role} · {p.origin}</small><small
            >{p.anchorIds.length} supporting references · inspect →</small
          ></button
        >{/each}{#if !proposals.length}<p class="n-empty">
          No authored recommendations for this beat. Create a proposal or show all.
        </p>{/if}<button class="button" onclick={() => store.openProposal()}
        >Create editorial proposal</button
      >
    </div>
  {:else if store.councilTab === 'Skills'}<div class="n-council-content">
      <p class="n-muted">
        306 registry records / 12 stages; 26 Narrative Design entries. Inventory does not establish
        runtime readiness.
      </p>
      {#each narrativeSkills as skill}<details>
          <summary>{skill.name}</summary>
          <p>{skill.description}</p>
          <code>{skill.id}</code>
          <p>{skill.role}</p>
          <p>{skill.output}</p>
          <span class="n-badge">{skill.status}</span><button class="button" disabled
            >{skill.execution}</button
          >
        </details>{/each}
    </div>
  {:else}<div class="n-council-content">
      {#each store.data.revisions.toReversed() as event}<div class="n-activity">
          <span class="n-badge">r{event.number}</span>
          <p>{event.action}</p>
          <small>{event.affectedIds.join(', ') || 'Structure-wide local action'}</small>
        </div>{/each}
    </div>{/if}
  <footer class="n-panel-footer">
    <button
      class="button"
      onclick={() => {
        store.view = 'Proposals';
        all = true;
      }}>Review queue</button
    ><button class="button" onclick={() => store.openHandoff('Script')}>Handoff preview</button>
  </footer>
</aside>
