<script lang="ts">
  import Choices from './Choices.svelte';
  import type { Editor } from '$lib/teaching-flow/editors';
  import type { FlowData } from '$lib/teaching-flow/models';
  import { functions, checkTypes } from '$lib/teaching-flow/models';
  let {
    form = $bindable(),
    data,
    onsave,
    onremove,
    onproposal,
  }: {
    form: Editor;
    data: FlowData;
    onsave: () => void;
    onremove: () => void;
    onproposal: (kind: string, id: string) => void;
  } = $props();
  let d = $derived(data.draft);
</script>

<form
  class="tf-form"
  onsubmit={(e) => {
    e.preventDefault();
    onsave();
  }}
>
  {#if form.kind === 'unit'}
    <label>Title<input required bind:value={form.value.title} dir="auto" /></label>
    <div class="tf-form-grid">
      <label
        >Instructional function<select bind:value={form.value.function}
          >{#each functions as f}<option>{f}</option>{/each}</select
        ></label
      ><label
        >Duration (milliseconds)<input
          type="number"
          min="1000"
          step="1000"
          required
          bind:value={form.value.durationMs}
        /></label
      >
    </div>
    <label>Editorial notes<textarea bind:value={form.value.notes} dir="auto"></textarea></label>
    <Choices label="Required concepts" options={d.concepts} bind:value={form.value.requires} />
    <Choices label="Introduced concepts" options={d.concepts} bind:value={form.value.introduces} />
    <Choices label="Explained here" options={d.concepts} bind:value={form.value.explains} />
    <Choices
      label="Referenced without explanation"
      options={d.concepts}
      bind:value={form.value.mentions}
    />
    <details>
      <summary>Density & channel annotations</summary>
      <div class="tf-form-grid">
        <label
          >Annotated new terms<input
            type="number"
            min="0"
            step="1"
            bind:value={form.value.terms}
          /></label
        ><label
          >Simultaneous visual elements<input
            type="number"
            min="0"
            step="1"
            bind:value={form.value.visualDemand}
          /></label
        >
      </div>
      <label
        ><input type="checkbox" bind:checked={form.value.visualRequired} /> Requires visual explanation</label
      >
      <label>Verbal plan<textarea bind:value={form.value.verbal}></textarea></label><label
        >Visual plan<textarea bind:value={form.value.visual}></textarea></label
      >
      <label
        >Visual source<select bind:value={form.value.visualRef}
          ><option value="">Unassigned</option>{#each Object.values(data.sources) as s}<option
              value={s.id}>{s.kind} · {s.id}</option
            >{/each}</select
        ></label
      >
      <label
        >Visual offset from verbal explanation (ms)<input
          type="number"
          bind:value={form.value.visualOffsetMs}
        /></label
      ><label
        ><input type="checkbox" bind:checked={form.value.redundantText} /> Redundant on-screen text</label
      ><label
        ><input type="checkbox" bind:checked={form.value.unexplainedVisual} /> Unexplained visual reference</label
      >
    </details>
    <details>
      <summary>Source anchors</summary><Choices
        label="Read-only source references"
        options={Object.values(data.sources).map((s) => ({
          id: s.id,
          title: s.kind + ' · ' + s.id,
        }))}
        bind:value={form.sourceIds}
      />
    </details>
  {:else if form.kind === 'objective'}
    <label>Title<input required bind:value={form.value.title} dir="auto" /></label><label
      >Intended outcome<textarea required bind:value={form.value.outcome} dir="auto"
      ></textarea></label
    >
    <div class="tf-form-grid">
      <label>Observable action<input bind:value={form.value.action} /></label><label
        >Objective type<select bind:value={form.value.type}
          >{#each ['Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create'] as type}<option
              >{type}</option
            >{/each}</select
        ></label
      >
    </div>
    <label>Audience assumptions<textarea bind:value={form.value.audience}></textarea></label>
    <Choices
      label="Linked teaching units"
      options={d.units}
      bind:value={form.value.unitIds}
    /><Choices label="Required concepts" options={d.concepts} bind:value={form.value.concepts} />
    <Choices label="Linked comprehension checks" options={d.checks} bind:value={form.checkIds} />
    <label
      ><input type="checkbox" bind:checked={form.value.requiresExample} /> Requires a worked example</label
    ><label
      ><input type="checkbox" bind:checked={form.value.requiresCheck} /> Requires a comprehension check</label
    >
  {:else if form.kind === 'check'}
    <label>Activity title<input required bind:value={form.value.title} /></label><label
      >Task type<select bind:value={form.value.type}
        >{#each checkTypes as t}<option>{t}</option>{/each}</select
      ></label
    >
    <div class="tf-form-grid">
      <label
        >Objective<select bind:value={form.value.objectiveId}
          ><option value="">Optional / unassigned</option>{#each d.objectives as o}<option
              value={o.id}>{o.title}</option
            >{/each}</select
        ></label
      ><label
        >Teaching unit<select required bind:value={form.value.unitId}
          >{#each d.units as u}<option value={u.id}>{u.title}</option>{/each}</select
        ></label
      >
    </div>
    <Choices
      label="Required concepts / prerequisites"
      options={d.concepts}
      bind:value={form.value.concepts}
    />
    <label>Prompt<textarea required bind:value={form.value.prompt} dir="auto"></textarea></label
    ><label
      >Expected reasoning<textarea bind:value={form.value.reasoning} dir="auto"></textarea></label
    ><label
      >Feedback guidance<textarea bind:value={form.value.feedback} dir="auto"></textarea></label
    >
    <p class="tf-muted">Draft planning activity. No learner grades or assessment validation.</p>
  {:else if form.kind === 'misconception'}
    <p class="tf-note">Producer-authored annotation · {form.value.sourceId}</p>
    <blockquote dir="auto">{form.value.original}</blockquote>
    <label
      >Category<select bind:value={form.value.category}
        >{#each ['Oversimplification', 'Misleading analogy', 'Missing qualification', 'Generalization', 'Ambiguous definition', 'Terminology contradiction', 'Exception', 'Misleading visual'] as c}<option
            >{c}</option
          >{/each}</select
      ></label
    >
    <label>Rationale<textarea bind:value={form.value.rationale}></textarea></label><label
      >Proposed clarification<textarea required bind:value={form.value.clarification} dir="auto"
      ></textarea></label
    >
    <label
      >Annotation status<select bind:value={form.value.status}
        ><option>Open</option><option>Draft accepted</option><option>Reviewed</option><option
          >Rejected</option
        ></select
      ></label
    ><label>Review rationale<textarea bind:value={form.value.reviewNote}></textarea></label>
    <label
      ><input type="checkbox" bind:checked={form.value.requestEvidence} /> Request Research Lab review
      in a local proposal</label
    >
    <button type="button" onclick={() => onproposal('misconception', form.value.id)}
      >Propose saved clarification</button
    >
  {:else if form.kind === 'dependency'}
    <label
      >Prerequisite<select bind:value={form.value.from}
        >{#each d.concepts as c}<option value={c.id}>{c.title}</option>{/each}</select
      ></label
    ><label
      >Required by<select bind:value={form.value.to}
        >{#each d.concepts as c}<option value={c.id}>{c.title}</option>{/each}</select
      ></label
    ><label
      >Relationship rationale<textarea required bind:value={form.value.rationale}></textarea></label
    >
  {:else if form.kind === 'deferral'}
    <p>{d.concepts.find((c) => c.id === form.value.conceptId)?.title}</p>
    <label
      >First-mentioned unit<select bind:value={form.value.from}
        >{#each d.units as u}<option value={u.id}>{u.title}</option>{/each}</select
      ></label
    ><label
      >Expected explanation unit<select bind:value={form.value.to}
        ><option value="">Unassigned</option>{#each d.units as u}<option value={u.id}
            >{u.title}</option
          >{/each}</select
      ></label
    ><label
      >Deliberate deferral rationale<textarea required bind:value={form.value.rationale}
      ></textarea></label
    ><label
      ><input type="checkbox" bind:checked={form.value.accepted} /> Reviewed and accepted delay</label
    >
    <p class="tf-muted">
      A deferral becomes valid when its later target explicitly explains this concept.
    </p>
  {:else if form.kind === 'lens'}
    <Choices label="Assumed known concepts" options={d.concepts} bind:value={form.value.known} />
    <label>Vocabulary assumptions<textarea bind:value={form.value.vocabulary}></textarea></label
    ><label>Explanation depth<textarea bind:value={form.value.depth}></textarea></label><label
      >Example complexity<textarea bind:value={form.value.exampleComplexity}></textarea></label
    >
  {/if}
  <div class="tf-dialog-footer">
    <button class="primary" type="submit">Save local changes</button
    >{#if form.kind === 'dependency' || ('status' in form.value && form.value.status === 'Draft')}<button
        type="button"
        class="tf-danger"
        onclick={onremove}>Remove draft</button
      >{/if}
  </div>
</form>
