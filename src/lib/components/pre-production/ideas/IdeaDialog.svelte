<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { boardColumns } from '$lib/data/ideas.mock';
  import type { Cluster, Idea, IdeaStatus, Priority } from '$lib/types/ideas';
  let {
    idea,
    clusters,
    status = 'candidate',
    defaultAudience = 'Junior doctors and medical students',
    sessionOnly = false,
    onsave,
    onclose,
  }: {
    idea: Idea | null;
    clusters: Cluster[];
    status?: IdeaStatus;
    defaultAudience?: string;
    sessionOnly?: boolean;
    onsave: (fields: Partial<Idea> & { title: string }) => void;
    onclose: () => void;
  } = $props();
  let title = $state(untrack(() => idea?.title ?? ''));
  let description = $state(untrack(() => idea?.description ?? ''));
  let category = $state(untrack(() => idea?.cluster ?? clusters[0]?.name ?? ''));
  let priority = $state<Priority>(untrack(() => idea?.priority ?? 'Medium'));
  let ideaStatus = $state<IdeaStatus>(
    untrack(() => idea?.status ?? (status === 'ready' ? 'candidate' : status)),
  );
  let audience = $state(untrack(() => idea?.audience ?? defaultAudience));
  let dialog: HTMLDialogElement;
  onMount(() => {
    dialog.showModal();
  });
  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (title.trim())
      onsave({
        title: title.trim(),
        description: description.trim(),
        audience: audience.trim(),
        cluster: category,
        priority,
        status: ideaStatus,
      });
  }
</script>

<dialog
  bind:this={dialog}
  class="idea-dialog"
  {onclose}
  onclick={(event) => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        onclose();
    }
  }}
  aria-labelledby="idea-dialog-title"
>
  <form onsubmit={submit}>
    <header>
      <span class="modal-icon"><Icon name="bulb" size={23} /></span><button
        type="button"
        class="icon-button"
        aria-label="Close idea dialog"
        onclick={onclose}><Icon name="x" size={19} /></button
      >
    </header>
    <h2 id="idea-dialog-title">{idea ? 'Refine your idea' : 'Every great story starts here.'}</h2>
    <p>
      {idea
        ? 'A little clarity goes a long way.'
        : 'Capture a spark. You can work out the details as you go.'}
    </p>
    <label class="form-label"
      >Idea title<input
        required
        aria-label="Idea title"
        maxlength="160"
        placeholder="What’s the idea?"
        bind:value={title}
      /></label
    ><label class="form-label"
      >Description <span>optional</span><textarea
        rows="3"
        aria-label="Idea description"
        placeholder="A fresh angle, a question to answer, a story to tell..."
        bind:value={description}></textarea></label
    >
    <div class="form-grid">
      <label class="form-label"
        >Cluster<select bind:value={category}
          >{#each clusters as cluster}<option>{cluster.name}</option>{/each}</select
        ></label
      ><label class="form-label"
        >Priority<select bind:value={priority}
          ><option>Low</option><option>Medium</option><option>High</option></select
        ></label
      >
    </div>
    <label class="form-label"
      >Target audience<input
        required
        aria-label="Idea audience"
        maxlength="250"
        bind:value={audience}
      /></label
    ><label class="form-label"
      >Board status<select bind:value={ideaStatus}
        >{#each boardColumns as column}<option
            value={column.id}
            disabled={column.id === 'ready' && !idea}>{column.label}</option
          >{/each}</select
      ></label
    >
    <footer>
      <span>
        <Icon name="shield" size={13} />{sessionOnly
          ? 'Saved in current workspace session only'
          : 'Saved locally in this browser'}
      </span><button type="button" class="button" onclick={onclose}>Cancel</button><button
        type="submit"
        class="button primary"
        disabled={!title.trim()}
        ><Icon name={idea ? 'check' : 'plus'} size={15} />{idea
          ? 'Save changes'
          : 'Create idea'}</button
      >
    </footer>
  </form>
</dialog>
