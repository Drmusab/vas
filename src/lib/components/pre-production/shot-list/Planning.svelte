<script lang="ts">
  import { untrack } from 'svelte';
  import type { Workspace } from '$lib/shot-list/workspace.svelte';
  import {
    uid,
    fields,
    readField,
    writeField,
    methods,
    clock,
    routeNames,
    type Method,
  } from '$lib/shot-list/models';
  import { alternative } from '$lib/shot-list/fixtures';
  import { proposeOrder } from '$lib/shot-list/validation';
  import { adopt, requirementsFor } from '$lib/shot-list/production';
  import { record, touch } from '$lib/shot-list/commands';
  import { adapters, skillProposal, importIntents, type Intent } from '$lib/shot-list/adapters';
  import { registrySnapshot } from '$lib/research/registry.generated';
  let { w }: { w: Workspace } = $props();
  const initial = untrack(() => ({
    s: w.selected,
    panels: w.seed.panels.filter((p) => p.approved && (!w.scene || p.scene === w.scene)),
    target: w.target,
    rev: w.plan.revision,
  }));
  let altId = $state(initial.target || initial.s?.options[0]?.id || ''),
    kind = $state<Method>('Diagram'),
    name = $state(''),
    assumption = $state(''),
    tradeoff = $state(''),
    reason = $state('');
  let effort = $state<number | undefined>(undefined);
  let active = $derived(w.selected?.options.find((o) => o.id === altId));
  let group = $state(initial.target),
    proposal = $state<string[]>([]),
    base = $state('');
  let intents = $state.raw<Intent[]>(initial.panels),
    panelId = $state(initial.panels[0]?.id ?? ''),
    descriptor = $state(initial.target || adapters[0].id),
    sample = $state.raw<ReturnType<typeof skillProposal> | null>(null),
    fileName = $state('');
  let intent = $derived(intents.find((p) => p.id === panelId));
  async function read(file?: File) {
    if (!file) return;
    try {
      if (file.size > 2500000) throw Error('Choose a manifest smaller than 2.5 MB.');
      const data = importIntents(
        JSON.parse(await file.text()),
        w.plan.scenes,
        w.seed.boardId,
        w.sources,
      );
      intents = data;
      panelId = data[0].id;
      fileName = file.name;
      w.error = '';
    } catch (e) {
      w.error = (e as Error).message;
    }
  }
  function saveOption() {
    let id = '';
    if (
      w.edit((s) => {
        if (!name.trim() || !assumption.trim() || !tradeoff.trim())
          throw Error('Name the route and describe its assumption and trade-off.');
        if (effort !== undefined && (!Number.isFinite(effort) || effort <= 0))
          throw Error('Enter a positive effort estimate or leave it empty.');
        const o = alternative(kind, name.trim(), uid('OPT'));
        o.effortMinutes = effort ?? null;
        o.assumption = assumption.trim();
        o.tradeoff = tradeoff.trim();
        id = o.id;
        s.options.push(o);
      })
    ) {
      altId = id;
      name = '';
      effort = undefined;
    }
  }
</script>

{#if w.dialog === 'Setup proposal'}<p>
    Groups use compatible method-specific inputs. The proposed order keeps each prerequisite ahead
    of its dependents.
  </p>
  <label
    >Inspect setup<select aria-label="Inspect setup" bind:value={group}
      ><option value="">All setups</option>{#each w.groups as g}<option value={g.key}
          >{g.name} · {g.method}</option
        >{/each}</select
    ></label
  >
  {#each w.groups.filter((g) => !group || g.key === group) as g}<article>
      <b>{g.name} · {g.shots.length} shots</b>
      <p>{g.reason}</p>
      <small>{g.shots.map((s) => s.id).join(' · ')}</small>
    </article>{/each}
  <button
    onclick={() =>
      w.run(() => {
        proposal = proposeOrder(w.plan);
        base = w.plan.revision;
      })}>Preview execution order</button
  >{#if proposal.length}<p>Current · {w.plan.order.join(' → ')}</p>
    <p>Proposed · {proposal.join(' → ')}</p>
    <button
      class="primary"
      onclick={() => {
        if (
          w.change((p) => {
            if (w.plan.revision !== base) throw Error('Refresh the proposal for this revision.');
            p.order = [...proposal];
          }, 'Execution order updated. Story order preserved.')
        )
          w.close();
      }}>Adopt execution order</button
    >{/if}
{:else if w.dialog === 'Execution routes' && w.selected}{@const s = w.selected}
  <h3>{s.id} · {s.intent}</h3>
  <div class="sl-route-compare">
    <article>
      <small>Current production route</small>
      <h4>{routeNames[s.spec.kind]}</h4>
      <p>
        {s.setup || 'Setup unassigned'} · {clock(s.ms)} screen · {s.effortMinutes === null
          ? 'Effort unestimated'
          : s.effortMinutes + ' min effort'}
      </p>
      <p>{s.requirements.map((r) => r.kind + ' · ' + r.state).join(' / ')}</p>
      <details>
        <summary>Technical inputs</summary>{#each requirementsFor(s.spec) as f}<p>
            {f.field} · {f.value || 'Missing'}
          </p>{/each}
      </details>
    </article>
    <article>
      <label
        >Alternative<select aria-label="Alternative route" bind:value={altId}
          ><option value="">Choose a route</option>{#each s.options as o}<option value={o.id}
              >{o.label}</option
            >{/each}</select
        ></label
      >{#if active}<h4>{active.label}</h4>
        <p>{active.assumption}</p>
        <p>{active.tradeoff}</p>
        <small
          >{routeNames[active.spec.kind]} · {active.setup} · {active.effortMinutes == null
            ? 'Effort unestimated'
            : active.effortMinutes + ' min effort'}</small
        >
        <p>
          Inputs specified {requirementsFor(active.spec).filter((x) => x.value).length}/{fields[
            active.spec.kind
          ].length} · {active.requirements.map((r) => r.kind + ' ' + r.state).join(' / ')}
        </p>{/if}
    </article>
  </div>
  {#if active}<p>
      Preferred route · {s.options.find((o) => o.id === s.preferred)?.label ||
        'Current production route'}
    </p>
    <label>Decision rationale<input aria-label="Route rationale" bind:value={reason} /></label>
    <div class="sl-actions">
      <button
        onclick={() =>
          w.edit((shot, p) => {
            record(p, shot, shot.preferred || shot.spec.kind, 'Prefer ' + active!.label, reason);
            shot.preferred = altId;
          })}>Prefer alternative</button
      ><button
        class="primary"
        onclick={() => {
          const opt = active;
          if (opt && w.edit((shot, p) => adopt(p, shot, opt, reason))) w.close();
        }}>Adopt route</button
      >
    </div>{/if}
  <details open={!s.options.length}>
    <summary>Save another alternative</summary><label
      >Route name<input aria-label="Route name" bind:value={name} /></label
    ><label
      >Method<select aria-label="Alternative method" bind:value={kind}
        >{#each methods as m}<option>{m}</option>{/each}</select
      ></label
    ><label
      >Assumptions about assets, rights and resources<input
        aria-label="Route assumptions"
        bind:value={assumption}
      /></label
    ><label
      >Trade-offs in clarity, complexity or timing<input
        aria-label="Route trade-offs"
        bind:value={tradeoff}
      /></label
    ><label
      >Estimated production effort in minutes<input
        type="number"
        aria-label="Alternative effort"
        bind:value={effort}
        min=".01"
        step="any"
      /></label
    ><button onclick={saveOption}>Save alternative</button>
  </details>
{:else if w.dialog === 'Shot suggestions'}<p>
    Choose a Storyboard intent to preview a draft shot. Suggestions use local fixture data.
  </p>
  <label
    >Storyboard handoff JSON<input
      type="file"
      accept=".json,application/json"
      aria-label="Import Storyboard handoff"
      onchange={(e) => read(e.currentTarget.files?.[0])}
    /></label
  ><small>{fileName || 'Approved panels from the documentary fixture'}</small>
  <label
    >Panel<select aria-label="Storyboard intent" bind:value={panelId}
      >{#each intents as item}<option value={item.id}>{item.id} · {item.title}</option
        >{/each}</select
    ></label
  >{#if intent}<article>
      <b>{intent.title}</b>
      <p>{intent.intent}</p>
      <small
        >{intent.id} · {intent.revision} · {clock(intent.ms)} screen · {intent.approved
          ? 'Fixture approval'
          : 'Imported planning reference'}</small
      >
    </article>
    <label
      >Proposed method<select aria-label="Suggested method" bind:value={kind}
        >{#each methods as m}<option>{m}</option>{/each}</select
      ></label
    >
    <p>
      The new draft will carry the source revisions. Its technical inputs and resources require
      review.
    </p>
    <button class="primary" onclick={() => intent && w.importIntent(intent, kind)}
      >Adopt draft shot</button
    >{:else}<p>
      No approved panels in the selected scene. Choose another scene or import a handoff.
    </p>{/if}
{:else if w.dialog === 'Planning assistants'}<p>
    Historical Skills Map · {registrySnapshot.totalSkills} registered descriptors · {registrySnapshot
      .stages.length} stages · {registrySnapshot.totalFindings} audit findings.
  </p>
  <label
    >Planning descriptor<select
      aria-label="Planning descriptor"
      bind:value={descriptor}
      onchange={() => (sample = null)}
      >{#each adapters as d}<option value={d.id}>{d.name}</option>{/each}</select
    ></label
  ><small
    >{descriptor} · registry {adapters.find((d) => d.id === descriptor)?.status} · simulated sample</small
  ><button
    disabled={!w.selected}
    onclick={() =>
      w.run(() => {
        sample = skillProposal(w.selected!, descriptor);
      })}>Preview planning suggestion</button
  >{#if sample}<article>
      <b>{sample.shot} · {sample.field}</b>
      <p>{sample.text}</p>
      <small>Applies to {sample.revision}</small>
    </article>
    <button
      class="primary"
      onclick={() => {
        const item = sample;
        if (
          item &&
          w.edit((s, p) => {
            if (s.id !== item.shot || s.revision !== item.revision)
              throw Error('Preview a fresh suggestion.');
            writeField(
              s.spec,
              item.field,
              [readField(s.spec, item.field), item.text].filter(Boolean).join(' '),
            );
            record(p, s, 'Sample proposal', 'Adopted planning note', item.id);
            touch(p, s);
          })
        )
          w.close();
      }}>Apply planning note</button
    >{/if}
{/if}
