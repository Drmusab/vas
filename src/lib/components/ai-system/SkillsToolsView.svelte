<script lang="ts">
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';
  import SkillsToolsSummaryHeader from './skills-tools/SkillsToolsSummaryHeader.svelte';
  import SkillsToolsLeftRail from './skills-tools/SkillsToolsLeftRail.svelte';
  import SkillsToolsAtlasAndRegistryModes from './skills-tools/SkillsToolsAtlasAndRegistryModes.svelte';
  import SkillsToolsEngineeringMode from './skills-tools/SkillsToolsEngineeringMode.svelte';
  import SkillsToolsToolAndCertModes from './skills-tools/SkillsToolsToolAndCertModes.svelte';
  import SkillsToolsDepAndMaintModes from './skills-tools/SkillsToolsDepAndMaintModes.svelte';
  import SkillsToolsResolutionMode from './skills-tools/SkillsToolsResolutionMode.svelte';
  import SkillsToolsRightInspector from './skills-tools/SkillsToolsRightInspector.svelte';
  import SkillsToolsBottomDock from './skills-tools/SkillsToolsBottomDock.svelte';
  import SkillsToolsCreationModal from './skills-tools/SkillsToolsCreationModal.svelte';

  const store = aiSystemWorkspace();
</script>

<div class="space-y-3" data-skills-tools-v22-mode={store.skillsWorkbenchMode}>
  <SkillsToolsSummaryHeader />

  <div class="agt21-layout" class:right-rail-closed={!store.inspectorOpen}>
    {#if store.skillsLeftDrawerOpen}
      <button
        type="button"
        class="agt21-drawer-backdrop left-open"
        aria-label="Close capability atlas drawer backdrop"
        onclick={() => (store.skillsLeftDrawerOpen = false)}
      ></button>
    {/if}

    <SkillsToolsLeftRail />

    <div class="min-w-0 space-y-3" aria-label="Skills and Tools V22 engineering center workbench">
      {#if store.skillsWorkbenchMode === 'atlas' || store.skillsWorkbenchMode === 'registry'}
        <SkillsToolsAtlasAndRegistryModes />
      {:else if store.skillsWorkbenchMode === 'engineering'}
        <SkillsToolsEngineeringMode />
      {:else if store.skillsWorkbenchMode === 'tool' || store.skillsWorkbenchMode === 'certification'}
        <SkillsToolsToolAndCertModes />
      {:else if store.skillsWorkbenchMode === 'dependency' || store.skillsWorkbenchMode === 'maintenance'}
        <SkillsToolsDepAndMaintModes />
      {:else if store.skillsWorkbenchMode === 'resolution'}
        <SkillsToolsResolutionMode />
      {/if}
    </div>

    {#if store.skillsRightDrawerOpen}
      <button
        type="button"
        class="agt21-drawer-backdrop right-open"
        aria-label="Close capability trust drawer backdrop"
        onclick={() => (store.skillsRightDrawerOpen = false)}
      ></button>
    {/if}

    <SkillsToolsRightInspector />
  </div>

  <SkillsToolsBottomDock />
  <SkillsToolsCreationModal />
</div>
