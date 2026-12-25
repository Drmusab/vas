<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Tween } from 'svelte/motion';
  import { recipes, watchMotionPreference } from '$lib/shared/motion';
  import Icon from '$lib/components/Icon.svelte';
  import { imagePath, type Idea, type IdeaView } from '$lib/types/ideas';
  let {
    view,
    ideas,
    clusterCount,
    runCount,
    workspace = null,
    onexport,
  }: {
    view: IdeaView;
    ideas: Idea[];
    clusterCount: number;
    runCount: number;
    workspace?: {
      workspaceId: string;
      name: string;
      niche: string;
      projectCount: number;
      backHref: string;
    } | null;
    onexport: () => void;
  } = $props();
  const labels: Record<IdeaView, string> = {
    board: 'Board',
    timeline: 'Timeline',
    clusters: 'Clusters',
    mutation: 'Mutation Canvas',
    vault: 'Idea Vault',
  };
  let readyCount = $derived(ideas.filter((idea) => idea.status === 'ready').length);
  let readyPercent = $derived(ideas.length ? (readyCount / ideas.length) * 100 : 0);
  const ring = new Tween(
    untrack(() => readyPercent),
    { duration: recipes.move.duration, easing: recipes.move.easing },
  );
  let ringRegion = $state<HTMLDivElement>();
  let reduced = $state(false);
  let visible = $state(true);
  onMount(() => {
    const stop = watchMotionPreference((value) => {
      reduced = value;
    }, ringRegion);
    const visibility = () => {
      visible = document.visibilityState === 'visible';
    };
    visibility();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', visibility);
      void ring.set(ring.target, { duration: 0 });
    };
  });
  $effect(() => {
    void ring.set(readyPercent, { duration: reduced || !visible ? 0 : recipes.move.duration });
  });

  let metrics = $derived([
    { label: 'Total ideas', value: ideas.length, icon: 'bulb', color: '#ac92d9' },
    { label: 'Active clusters', value: clusterCount, icon: 'layers', color: '#6dbcc7' },
    {
      label: 'Selected ideas',
      value: ideas.filter((idea) => idea.status === 'selected').length,
      icon: 'checks',
      color: '#66d6c4',
    },
    {
      label: 'Research ready',
      value: readyCount,
      icon: 'flask',
      color: '#73b7d8',
    },
    {
      label: 'Needs review',
      value: ideas.filter((idea) => idea.editorialApproval === 'pending').length,
      icon: 'shield',
      color: '#d8ae69',
    },
    { label: 'Demo skill runs', value: runCount, icon: 'sparkles', color: '#a695d8' },
  ]);
</script>

<div class="page-heading">
  <div>
    <div class="eyebrow">
      {workspace ? 'WORKSPACE · IDEAS LAB · SESSION ONLY' : 'PRE-PRODUCTION · CREATIVE WORKSPACE'}
    </div>
    <div class="flex items-center gap-3"><h1>Ideas Lab <span> / {labels[view]}</span></h1></div>
    <p>
      {workspace
        ? `Develop workspace-level concepts for ${workspace.name}, promote selected ideas into Draft projects, and send reviewed briefs to Research Lab.`
        : 'Discover, connect, and develop ideas with reusable creative capabilities.'}
    </p>
  </div>
  <div class="heading-actions">
    {#if workspace}
      <a class="button" href={workspace.backHref}><Icon name="left" size={14} />Back to workspace</a
      >
    {/if}
    <button class="button" onclick={onexport}
      ><Icon name="download" size={15} />Export workspace</button
    >
  </div>
</div>
<section class="project-header panel" aria-label="Project context">
  <div class="project-identity">
    {#if workspace}
      <span class="workspace-emblem" aria-hidden="true"><Icon name="bulb" size={24} /></span>
      <div>
        <span class="project-overline">WORKSPACE CONTEXT · SESSION MEMORY ONLY</span>
        <h2 dir="auto">{workspace.name}</h2>
        <p dir="auto">{workspace.niche}</p>
        <div class="flex flex-wrap gap-1.5">
          <span class="tag teal-tag">Workspace scope</span><span class="tag"
            >{workspace.projectCount}
            {workspace.projectCount === 1 ? 'project' : 'projects'}</span
          ><span class="tag"
            >{ideas.filter((idea) => Boolean(idea.projectId.trim())).length} promoted</span
          >
        </div>
      </div>
    {:else}
      <img src={imagePath(0)} alt="Illustrative head CT project thumbnail" />
      <div>
        <span class="project-overline">MEDICAL MEDIA WORKSPACE · EPISODE 02</span>
        <h2>CT Interpretation Ep. 2</h2>
        <p>Subdural Hematoma — Case Review</p>
        <div class="flex flex-wrap gap-1.5">
          <span class="tag">Neurosurgery</span><span class="tag">Educational</span><span class="tag"
            >Long-form</span
          ><span class="tag teal-tag">In ideation</span>
        </div>
      </div>
    {/if}
  </div>
</section>
<div class="ideas-summary" aria-label="Ideas Lab summary" bind:this={ringRegion}>
  {#each metrics as metric (metric.label)}<div class="panel metric">
      {#if metric.label === 'Research ready'}
        <span
          class="score-ring"
          role="img"
          aria-label={ideas.length
            ? `${readyCount} of ${ideas.length} ideas research ready (${Math.round(readyPercent)}%)`
            : 'No ideas to assess for research readiness'}
          style:--ring-color={metric.color}
          style:--score={`${Math.max(0, Math.min(100, ring.current))}%`}
          ><span aria-hidden="true">{ideas.length ? `${Math.round(readyPercent)}%` : '–'}</span
          ></span
        >
      {:else}
        <span style:color={metric.color}><Icon name={metric.icon} size={20} /></span>
      {/if}
      <div><strong>{metric.value}</strong><small>{metric.label}</small></div>
    </div>{/each}
</div>

<style>
  h1 span {
    font-size: 0.65em;
    color: var(--muted);
    font-weight: 450;
    letter-spacing: 0;
  }
  .page-heading {
    margin-bottom: 18px;
  }
  .heading-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
    flex-wrap: wrap;
  }
  .workspace-emblem {
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    border-radius: 10px;
    border: 1px solid light-dark(var(--border), #2b5450);
    background: light-dark(var(--bg-overlay), #133036);
    color: var(--teal);
    flex-shrink: 0;
  }
  .project-header {
    margin-bottom: 12px;
  }
  .ideas-summary {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 16px;
  }
  .metric {
    display: flex;
    align-items: center;
    gap: 13px;
    padding: 13px 16px;
  }
  .metric > span:not(.score-ring) {
    display: grid;
    place-items: center;
    width: 35px;
    height: 35px;
    border-radius: 8px;
    background: var(--raised);
    flex-shrink: 0;
  }
  .metric strong {
    font-size: 21px;
    font-weight: 600;
    line-height: 1.2;
  }
  .metric small {
    display: block;
    color: var(--muted);
    font-size: 10px;
    margin-top: 3px;
  }
  @media (max-width: 1200px) {
    .metric {
      padding: 12px 10px;
      gap: 9px;
    }
    .metric > span {
      width: 28px;
    }
    .metric > .score-ring {
      height: 28px;
    }
    .metric small {
      font-size: 9px;
    }
    .project-header {
      flex-wrap: wrap;
    }
  }
  @media (max-width: 760px) {
    .page-heading {
      flex-wrap: wrap;
      gap: 12px;
    }
    .page-heading h1 {
      font-size: 25px;
    }
    .page-heading p {
      line-height: 1.6;
    }
    .ideas-summary {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 7px;
    }
    .metric strong {
      font-size: 18px;
    }
    .metric {
      padding: 10px 8px;
    }
    .metric > span {
      display: none;
    }
    .project-identity {
      min-width: 0;
    }
  }
</style>
