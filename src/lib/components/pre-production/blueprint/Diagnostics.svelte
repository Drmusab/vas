<script lang="ts">
  import { untrack } from 'svelte';
  import {
    clone,
    node,
    uid,
    modules,
    assumptionStates,
    type Assumption,
    type Source,
    type Proposal,
  } from '$lib/blueprint/models';
  import {
    adopt,
    decide,
    saveAssumption,
    reassess,
    compare,
    registerSource,
  } from '$lib/blueprint/repository';
  import { impact, disposition, sourceHealth } from '$lib/blueprint/analysis';
  import { sample, descriptors } from '$lib/blueprint/skills';
  import { readShotHandoff } from '$lib/blueprint/handoff';
  import type { Workspace } from '$lib/blueprint/workspace.svelte';
  let { w }: { w: Workspace } = $props();
  const init = untrack(() => ({
    name: w.dialog,
    target: w.target,
    plan: w.plan,
    history: w.history,
  }));
  let reason = $state(''),
    revision = $state(''),
    description = $state(''),
    snapshot = $state(init.history.at(-1)?.id ?? ''),
    name = $state(''),
    filter = $state('All'),
    sourceId = $state(
      init.name === 'Source reference' || init.plan.sources.some((s) => s.id === init.target)
        ? init.target
        : (init.plan.sources[0]?.id ?? ''),
    );
  let fresh = $state<Source>({
    id: '',
    workspace: init.plan.workspace,
    project: init.plan.project,
    series: init.plan.series,
    episode: init.plan.episode,
    module: 'Teaching Flow',
    entity: '',
    revision: '',
    label: '',
    role: 'Editorial reference',
  });
  let source = $derived(w.plan.sources.find((s) => s.id === sourceId)),
    affected = $derived(impact(w.plan, sourceId));
  const prior = init.plan.assumptions.find((a) => a.id === init.target);
  let assumption = $state<Assumption>(
    clone(
      prior ?? {
        id: uid('ASM'),
        statement: '',
        related: [],
        owner: '',
        date: '',
        state: 'Unverified',
        evidence: '',
        impact: '',
        resolution: '',
      },
    ),
  );
  let selectedSnapshot = $derived(w.history.find((s) => s.id === snapshot));
  let descriptor = $state(descriptors[0].registered ?? ''),
    output = $state(init.plan.nodes.find((n) => n.kind === 'Deliverable')?.id ?? ''),
    proposal = $state.raw<Proposal | null>(null);
  let suggested = $derived(
    proposal
      ? [proposal, ...w.report.candidates.filter((c) => c.id !== proposal?.id)]
      : w.report.candidates,
  );
  let fileRows = $state.raw<ReturnType<typeof readShotHandoff>>([]);
  let fileName = $state('');
  let fileToken = 0;
  async function load(file?: File) {
    const token = ++fileToken;
    fileRows = [];
    fileName = '';
    if (!file) return;
    try {
      if (file.size > 4000000) throw Error('Choose a manifest smaller than 4 MB.');
      const parsed = readShotHandoff(w.plan, JSON.parse(await file.text()));
      if (token === fileToken) {
        fileRows = parsed;
        fileName = file.name;
        w.error = '';
      }
    } catch (e) {
      if (token === fileToken) w.error = (e as Error).message;
    }
  }
</script>

{#if init.name === 'History'}<label
    >Snapshot name<input aria-label="Snapshot name" bind:value={name} /></label
  ><button
    onclick={() => {
      if (
        w.run(() => {
          snapshot = w.repo.snapshot(name).id;
        }, 'Snapshot captured.')
      )
        name = '';
    }}>Capture snapshot</button
  ><label
    >Inspect snapshot<select aria-label="Inspect snapshot" bind:value={snapshot}
      >{#each [...w.history].reverse() as s}<option value={s.id}>{s.name} · {s.plan.number}</option
        >{/each}</select
    ></label
  >{#if selectedSnapshot}<article>
      <h3>{selectedSnapshot.name}</h3>
      <small>{selectedSnapshot.plan.revision} · {selectedSnapshot.time}</small
      >{#each compare(selectedSnapshot.plan, w.plan) as d}<p>{d}</p>{:else}<p>
          Current plan matches this snapshot.
        </p>{/each}
      <details>
        <summary>Inspect saved records</summary>
        <pre>{JSON.stringify(selectedSnapshot.plan.nodes, null, 2)}</pre>
      </details>
    </article>
    <button
      onclick={() => {
        if (
          selectedSnapshot &&
          w.run(() => w.repo.restore(selectedSnapshot!), 'Restored as a new draft.')
        )
          w.close();
      }}>Restore as new draft</button
    >{/if}
  <details>
    <summary>Revision log · {w.repo.past.length} edits</summary
    >{#each [...w.repo.past].reverse() as e}<details>
        <summary>{e.reason} · {e.by}</summary>
        <p>{e.at} · {e.before.revision} → {e.after.revision}</p>
        {#each compare(e.before, e.after) as d}<p>{d}</p>{/each}
        <pre>{JSON.stringify(
            {
              before: e.before.nodes.find((n) => n.id === w.id),
              after: e.after.nodes.find((n) => n.id === w.id),
              previousLinks: e.before.links.filter((l) => l.from === w.id || l.to === w.id),
              currentLinks: e.after.links.filter((l) => l.from === w.id || l.to === w.id),
            },
            null,
            2,
          )}</pre>
      </details>{/each}
  </details>
{:else if init.name === 'Assumption'}<label
    >Assumption statement<textarea
      aria-label="Assumption statement"
      bind:value={assumption.statement}></textarea></label
  ><label
    >Related requirements and work packages<select
      multiple
      aria-label="Assumption records"
      bind:value={assumption.related}
      >{#each w.plan.nodes.filter((n) => n.kind !== 'Deliverable') as n}<option value={n.id}
          >{n.id} · {n.title}</option
        >{/each}</select
    ></label
  >
  <div class="bp-pair">
    <label>Owner<input aria-label="Assumption owner" bind:value={assumption.owner} /></label><label
      >Review date<input type="date" bind:value={assumption.date} /></label
    >
  </div>
  <label
    >State<select aria-label="Assumption state" bind:value={assumption.state}
      >{#each assumptionStates as s}<option>{s}</option>{/each}</select
    ></label
  ><label
    >Evidence reference<input
      aria-label="Assumption evidence"
      bind:value={assumption.evidence}
    /></label
  ><label
    >Impact if false<input aria-label="Assumption impact" bind:value={assumption.impact} /></label
  ><label
    >Proposed resolution<input
      aria-label="Assumption resolution"
      bind:value={assumption.resolution}
    /></label
  ><button
    class="primary"
    onclick={() => {
      if (
        w.change('Reviewed assumption · ' + assumption.statement, (p) =>
          saveAssumption(p, $state.snapshot(assumption)),
        )
      )
        w.close();
    }}>Save assumption</button
  >
{:else if init.name === 'Source reference' && init.target.startsWith('manual/')}
  {@const n = w.plan.nodes.find((x) => x.id === init.target.slice(7))}
  <h3>{n?.title}</h3>
  {#if n?.kind === 'Requirement'}{#each n.origins.filter((o) => o.kind === 'manual') as o}<p>
        {o.author} · {o.rationale}
      </p>{/each}{/if}
{:else if init.name === 'Source reference' || init.name === 'Revision ripple'}
  <details>
    <summary>Register an external reference</summary><label
      >Owning module<select bind:value={fresh.module}
        >{#each modules as m}<option>{m}</option>{/each}</select
      ></label
    >
    <div class="bp-pair">
      <label>Entity ID<input aria-label="External entity ID" bind:value={fresh.entity} /></label
      ><label
        >Source revision<input aria-label="External revision" bind:value={fresh.revision} /></label
      >
    </div>
    <label>Source label<input aria-label="External label" bind:value={fresh.label} /></label>
    <div class="bp-pair">
      {#each ['workspace', 'project', 'series', 'episode'] as k}{@const key = k as
          'workspace' | 'project' | 'series' | 'episode'}<label
          >{k}<input bind:value={fresh[key]} /></label
        >{/each}
    </div>
    <button
      onclick={() =>
        w.change('Register external reference', (p) => {
          sourceId = registerSource(p, $state.snapshot(fresh));
        })}>Register reference</button
    >
  </details>
  <label
    >Observed source<select aria-label="Observed source" bind:value={sourceId}
      >{#each w.plan.sources as s}<option value={s.id}
          >{s.module} · {s.entity} · {s.label.slice(0, 60)}</option
        >{/each}</select
    ></label
  >
  {#if source}<article>
      <h3>{source.module} · {source.entity}</h3>
      <p>{source.label}</p>
      <small>{source.role} · {source.revision} · {source.project} / {source.episode}</small>
    </article>
    <details>
      <summary>Record a local source observation</summary><label
        >Observed revision ID<input
          aria-label="Observed revision ID"
          bind:value={revision}
        /></label
      ><label
        >Change description<input
          aria-label="Source change description"
          bind:value={description}
        /></label
      ><button
        onclick={() => {
          if (
            w.change('Observed ' + sourceId, (p) => {
              const s = p.sources.find((s) => s.id === sourceId)!;
              if (!revision.trim() || !description.trim() || revision.trim() === s.revision)
                throw Error('Enter a different observed revision and describe the change.');
              s.revision = revision.trim();
              s.label = description.trim();
            })
          ) {
            revision = '';
            description = '';
          }
        }}>Record observation</button
      >
    </details>
    <h3>Revision impact</h3>
    {#each Object.entries(affected) as [label, ids]}<p>
        {label} · {ids.join(' · ') || 'None'}
      </p>{/each}<label
      >Reassessment rationale<input
        aria-label="Reassessment rationale"
        bind:value={reason}
      /></label
    >
    {#each affected.requirements as id}{@const r = node(
        w.plan,
        id,
      )}{#if r.kind === 'Requirement'}{@const o = r.origins.find(
          (o) => o.kind === 'external' && o.source === sourceId,
        )}{#if o?.kind === 'external'}<article>
            <b>{id} · {r.title}</b>
            <p>Captured {o.revision} · {sourceHealth(w.plan, o)}</p>
            {#if o.revision !== source.revision}<button
                onclick={() => w.change(reason, (p) => reassess(p, id, sourceId))}
                >Reassess {id}</button
              >{/if}
          </article>{/if}{/if}{/each}{:else}<p>
      This source has no observed revision in the current catalogue.
    </p>{/if}
{:else if init.name === 'Import shot references'}<label
    >Production Plan handoff from Shot List<input
      type="file"
      aria-label="Shot List JSON"
      accept="application/json,.json"
      onchange={(e) => load(e.currentTarget.files?.[0])}
    /></label
  >{#if fileRows.length}<p>{fileName} · {fileRows.length} references</p>
    {#each fileRows as r}<p>{r.entity} · {r.label} · {r.revision}</p>{/each}<button
      onclick={() => {
        if (
          w.change('Imported shot references from ' + fileName, (p) => {
            const ids = new Set(fileRows.map((s) => s.id));
            p.sources = [...p.sources.filter((s) => !ids.has(s.id)), ...clone(fileRows)];
          })
        )
          w.close();
      }}>Use observed references</button
    >{/if}
{:else if init.name === 'Advisor'}<h3>Blueprint Advisor</h3>
  <p>Local simulated suggestions use explicit source and specification rules.</p>
  <details>
    <summary>Planning descriptors from Skills Map</summary><label
      >Descriptor<select aria-label="Planning descriptor" bind:value={descriptor}
        >{#each descriptors.filter((s) => s.registered) as s}<option value={s.registered}
            >{s.name}</option
          >{/each}</select
      ></label
    ><label
      >Target output<select aria-label="Proposal output" bind:value={output}
        >{#each w.report.deliverables as d}<option value={d.id}>{d.title}</option>{/each}</select
      ></label
    ><button
      disabled={!output}
      onclick={() =>
        w.run(() => {
          const d = node(w.plan, output);
          if (d.kind === 'Deliverable') proposal = sample(w.plan, d, descriptor);
        })}>Preview skill suggestion</button
    >
  </details>
  <label>Editorial rationale<input aria-label="Proposal rationale" bind:value={reason} /></label>
  {#each suggested as s (s.id)}{@const reviewed = disposition(w.plan, s.id, s.basis)}
    <article>
      <small>{s.rule} · {s.confidence}</small>
      <h3>{s.title}</h3>
      <p>{s.rationale}</p>
      <small
        >{s.package || 'Unassigned'} → {s.target} · {s.sources.join(' · ') || 'Manual scope'}</small
      >
      <p>{reviewed ? reviewed.action + ' · ' + reviewed.reason : 'Proposed draft requirement'}</p>
      <div class="bp-controls">
        {#each ['Accept as draft', 'Reject', 'Defer', 'Intentional omission'] as a}<button
            disabled={reviewed?.action === 'Accepted as draft'}
            onclick={() => {
              let newId = '';
              if (
                w.change(reason, (p) => {
                  if (!reason.trim()) throw Error('Enter an editorial rationale.');
                  if (s.skill && node(p, s.target).revision !== s.basis)
                    throw Error('Preview a fresh suggestion for this revision.');
                  if (a === 'Accept as draft') newId = adopt(p, s, reason);
                  else
                    decide(
                      p,
                      s.id,
                      s.basis,
                      a === 'Reject'
                        ? 'Rejected'
                        : a === 'Defer'
                          ? 'Deferred'
                          : 'Intentional omission',
                      reason,
                      s.target,
                    );
                })
              ) {
                if (newId) {
                  w.select(newId);
                  proposal = null;
                }
                reason = '';
              }
            }}>{a}</button
          >{/each}
      </div>
    </article>{:else}<p>No missing obligations detected by the current rules.</p>{/each}
{:else if init.name === 'Conflict review'}<label
    >Editorial rationale<input aria-label="Conflict rationale" bind:value={reason} /></label
  >{#each w.report.conflicts as c}<article>
      <small>{c.classification} · {disposition(w.plan, c.key, c.basis)?.action ?? 'Open'}</small>
      <h3>{c.message}</h3>
      {#each c.records as id}{@const n = node(w.plan, id)}
        <p>{id} · {n.title}</p>
        {#if n.kind === 'Requirement'}<small
            >{n.policy} · {n.constraints.map((v) => v.kind + ' ' + v.text).join(' · ')}</small
          >{/if}<button
          onclick={() => {
            w.select(id);
            w.open('Edit record', id);
          }}>Amend {id}</button
        >{/each}
      <p>Shared output · {c.deliverable}</p>
      <div class="bp-controls">
        {#each ['Intentional variation', 'Missing context', 'Resolved'] as act}<button
            onclick={() =>
              w.change(reason, (p) =>
                decide(
                  p,
                  c.key,
                  c.basis,
                  act as 'Intentional variation' | 'Missing context' | 'Resolved',
                  reason,
                  c.deliverable,
                ),
              )}>{act}</button
          >{/each}
      </div>
    </article>{:else}<p>No applicable conflicts.</p>{/each}
{:else}<label
    >Finding severity<select bind:value={filter}
      ><option>All</option><option>Blocker</option><option>Review</option></select
    ></label
  >{#each w.report.findings.filter((f) => (filter === 'All' || filter === f.level) && (!w.search || [f.target, f.message, f.rule]
          .join(' ')
          .toLowerCase()
          .includes(w.search.toLowerCase()))) as f}<article>
      <small>{f.level} · {f.rule} · {f.target}</small>
      <h3>{f.message}</h3>
      <p>{f.action}</p>
      <button
        onclick={() => {
          w.select(f.target);
          if (f.rule === 'conflict') w.open('Conflict review');
          else if (f.rule.startsWith('gap.')) w.open('Advisor');
          else if (f.rule === 'assumption') w.open('Assumption', f.related[0]);
          else if (f.rule === 'source.Stale') w.open('Revision ripple', f.related[0]);
          else if (f.rule === 'criteria.missing') w.open('Criterion', f.target);
          else if (f.rule === 'scope.entity') w.open('Record actions', f.target);
          else if (
            f.rule.includes('unassigned') ||
            f.rule.includes('uncovered') ||
            f.rule.includes('orphan') ||
            f.rule.includes('cycle')
          )
            w.open('Relationships', f.target);
          else w.open('Edit record', f.target);
        }}>Inspect finding</button
      >
    </article>{:else}<p>No matching findings.</p>{/each}{/if}
