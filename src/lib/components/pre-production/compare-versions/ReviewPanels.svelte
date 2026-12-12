<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { skills, advisors } from '$lib/compare-versions/fixtures';
  import type { CompareWorkspace } from '$lib/compare-versions/workspace.svelte';
  let { w }: { w: CompareWorkspace } = $props();
  let impact = $derived([
    ...new Map(
      [...w.left, ...w.right]
        .flatMap((u) => u.refs)
        .map((r) => [r.owner + '/' + r.target, r] as const),
    ).values(),
  ]);
  let related = $derived(w.all.filter((c) => c.group === w.change?.group));
</script>

<div class="cv-lower">
  <Panel prefix="cv" title="Change Ledger" icon="list" detail={w.rows.length + ' shown'}>
    <div class="cv-ledger-scroll">
      <table>
        <thead><tr><th>Type</th><th>Change / entity</th><th>Decision</th></tr></thead><tbody
          >{#each w.rows as c}<tr class:chosen={w.change?.id === c.id}
              ><td><span class="cv-chip" data-kind={c.kind}>{c.kind}</span></td><td
                ><button
                  title={c.id}
                  aria-pressed={w.change?.id === c.id}
                  onclick={() => w.select(c.id)}>{c.summary}</button
                ><small>{c.left.join('+') || c.right.join('+')} · {c.layer} · {c.risk}</small></td
              ><td>{w.verdict(c)}</td></tr
            >{/each}</tbody
        >
      </table>
    </div></Panel
  >
  <Panel prefix="cv" title="Meaning Drift Sentinel" icon="brain" detail="Review candidates">
    {#each related.filter((c) => c.warning) as c}<button
        class="cv-list-row"
        class:chosen={w.change?.id === c.id}
        onclick={() => w.jump(c)}
        ><span>{c.summary}<small>{c.warning?.basis} · {w.verdict(c)}</small></span><b
          data-risk={c.risk}>{c.risk}</b
        ></button
      >{:else}<p>No warning for this alignment.</p>{/each}
    {#if w.change?.warning}<div class="cv-actions">
        <button onclick={() => w.open('Review change', 'Confirmed shift')}>Confirm shift</button
        ><button onclick={() => w.open('Review change', 'Dismissed')}>Dismiss with reason</button>
      </div>{/if}
  </Panel>
  <Panel
    prefix="cv"
    title="Revision Blast Radius"
    icon="network"
    detail="Reference impact"
    collapsible
  >
    <div class="cv-impact">
      <strong>{w.change?.left[0] ?? w.change?.right[0] ?? 'No selection'}</strong
      >{#each impact as r}<button onclick={() => w.open('Reference details', r.target)}
          >{r.owner} · {r.target}<small
            >{!r.available
              ? 'Unresolved'
              : r.current !== r.version
                ? 'Stale'
                : 'Confirmed fixture link'}</small
          ></button
        >{/each}
    </div>
    {#if w.change}<small
        >Potential effects · narration timing and scene transitions require owner review.</small
      >{/if}</Panel
  >
  <Panel prefix="cv" title="Decision Lineage" icon="workflow" collapsible
    >{#if w.change}<div class="cv-lineage">
        {#each (w.right[0] ?? w.left[0])?.origin ?? [] as origin}<button
            onclick={() => w.open('Provenance', origin)}>{origin}</button
          ><span>→</span>{:else}<small>Origin unrecorded</small>{/each}<button
          onclick={() => w.open('Snapshot details', w.b.id)}>{w.sideB}</button
        ><span>→</span><button onclick={() => w.open('Session history')}>Local review</button>
      </div>
      <small>{w.session.receipts.length} recorded adoption previews</small>{/if}</Panel
  >
</div>
<div class="cv-bottom">
  <Panel prefix="cv" title="Controlled Adoption" icon="checks" detail="Selective preview"
    ><div class="cv-actions">
      <button class="cv-accent" onclick={() => w.open('Adoption plan')}
        >Preview adoption plan</button
      ><button onclick={() => w.open('Session history')}>Review decisions</button>
    </div>
    <p>{w.plan.accepted.length} selected · {w.plan.issues.length} blocking conditions</p></Panel
  >
  <Panel prefix="cv" title="Merge / Conflict Watch" icon="warning" collapsible
    ><p>
      {w.merge
        ? w.merge.conflicts.length + ' divergent fields across branches.'
        : 'Compare two branches against their declared common ancestor.'}
    </p>
    <button onclick={() => w.open('Three-way compare')}
      >{w.merge ? 'Inspect merge plan' : 'Compare three revisions'}</button
    ></Panel
  >
  <Panel prefix="cv" title="Comparison Skill Descriptors" icon="layers" collapsible compact
    ><p>Demo only · 9 catalog descriptors. No skill runtime.</p>
    <div class="cv-actions">
      {#each skills as s}<button onclick={() => w.open('Skill descriptor', s.id)}>{s.name}</button
        >{/each}
    </div></Panel
  >
  <Panel prefix="cv" title="Editorial Comparison Council" icon="users" collapsible compact
    ><small>Simulated editorial advice</small>
    <div class="cv-actions">
      {#each advisors as a, i}<button
          disabled={!w.change}
          onclick={() => w.open('Comparison advisor', String(i))}>{a[0]}</button
        >{/each}
    </div></Panel
  >
</div>
