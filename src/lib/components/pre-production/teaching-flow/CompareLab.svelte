<script lang="ts">
  import type { FlowData, Variant } from '$lib/teaching-flow/models';
  import { clock } from '$lib/teaching-flow/models';
  import { metrics, move, review } from '$lib/teaching-flow/domain';
  let {
    data,
    comparison = $bindable(),
    onpreset,
    onproposal,
  }: {
    data: FlowData;
    comparison: Variant;
    onpreset: (name: string) => void;
    onproposal: () => void;
  } = $props();
  let a = $derived(metrics(data.draft)),
    b = $derived(metrics(comparison.draft));
  let preset = $state('Definition first');
</script>

<p>
  What-if Lab · duplicate local sequence B. Compare planning consequences and record the producer’s
  preference.
</p>
<label
  >Comparison pattern<select bind:value={preset} onchange={() => onpreset(preset)}
    >{#each ['Definition first', 'Example first', 'Segmented explanation', 'Visual first', 'Add checkpoint'] as name}<option
        >{name}</option
      >{/each}</select
  ></label
>
<div class="tf-two">
  {#each [{ name: 'A · Current sequence', d: data.draft, m: a }, { name: 'B · ' + comparison.name, d: comparison.draft, m: b }] as v, i}<section
      class="tf-review-card"
    >
      <h3>{v.name}</h3>
      <ol>
        {#each v.d.units as u, j}<li class="tf-list-row">
            <span>{u.title}<small>{clock(u.durationMs)} · {u.function}</small></span
            >{#if i === 1}<button
                disabled={j === 0}
                aria-label={'Move variant ' + u.title + ' earlier'}
                onclick={() => move(comparison.draft.units, u.id, -1)}>↑</button
              ><button
                disabled={j === v.d.units.length - 1}
                aria-label={'Move variant ' + u.title + ' later'}
                onclick={() => move(comparison.draft.units, u.id, 1)}>↓</button
              >{/if}
          </li>{/each}
      </ol>
      <dl class="tf-definition">
        <div>
          <dt>Duration</dt>
          <dd>{clock(v.m.duration)}</dd>
        </div>
        <div>
          <dt>Objective mapping</dt>
          <dd>{v.m.coverage.objectives.join(' / ')}</dd>
        </div>
        <div>
          <dt>Prerequisite gaps</dt>
          <dd>{v.m.unmet}</dd>
        </div>
        <div>
          <dt>Elevated density units</dt>
          <dd>{v.m.elevated}</dd>
        </div>
        <div>
          <dt>Visual requests</dt>
          <dd>{v.m.visualRequests}</dd>
        </div>
        <div>
          <dt>Check coverage</dt>
          <dd>{v.m.coverage.checks.join(' / ')}</dd>
        </div>
        <div>
          <dt>Missing visual plans</dt>
          <dd>{v.m.missingVisuals}</dd>
        </div>
      </dl>
      <details>
        <summary>Review concerns and dependencies</summary>
        <ul>
          {#each review({ ...data, draft: v.d }) as finding}<li>
              {finding.rule}: {finding.text}
            </li>{/each}
        </ul>
        <p>{v.d.dependencies.map((e) => e.from + ' → ' + e.to + ': ' + e.rationale).join(' · ')}</p>
      </details>
    </section>{/each}
</div>
<p>
  {comparison.draft.units.filter(
    (u, i) => JSON.stringify(u) !== JSON.stringify(data.draft.units[i]),
  ).length} units changed or repositioned. {comparison.draft.dependencies.length} prerequisite edges retained.
  Indicators describe local annotations; neither flow is an automatic winner.
</p>
<label
  >Preferred version<select bind:value={comparison.preferred}
    ><option value="">Choose after review</option><option value="A">A — current flow</option><option
      value="B">B — proposed flow</option
    ></select
  ></label
>
<label>Preference rationale<textarea bind:value={comparison.rationale}></textarea></label>
<button
  class="primary"
  disabled={!comparison.preferred ||
    !comparison.rationale.trim() ||
    comparison.baseRevision !== data.draft.revision}
  onclick={onproposal}>Create Script change proposal</button
>
{#if comparison.baseRevision !== data.draft.revision}<p class="tf-warning">
    The current sequence changed. Start a fresh comparison before proposing.
  </p>{/if}
