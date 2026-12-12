<script lang="ts">
  import { untrack } from 'svelte';
  import {
    allPanels,
    clock,
    destinations,
    modalities,
    type Modality,
    type Variant,
    type Snapshot,
    treatment,
  } from '$lib/storyboard/models';
  import {
    addVariant,
    decideVariant,
    handoff,
    markdown,
    status,
    touch,
    receipt,
  } from '$lib/storyboard/planning';
  import { skills } from '$lib/storyboard/fixtures';
  import { registrySnapshot } from '$lib/research/registry.generated';
  import Frame from './Frame.svelte';
  import type { StoryboardWorkspace } from '$lib/storyboard/workspace.svelte';
  let { w }: { w: StoryboardWorkspace } = $props();
  const init = untrack(() => ({
    p: w.panel,
    ids: w.marked.length ? [...w.marked] : w.panel ? [w.panel.id] : [],
    history: w.history,
    sources: w.sources,
  }));
  let a = $state('base'),
    vId = $state(init.p?.variants[0]?.id ?? 'base'),
    name = $state(''),
    variantMode = $state<Modality>(init.p?.modality ?? 'Diagram'),
    variantRef = $state(init.p?.asset ?? ''),
    duration = $state((init.p?.duration ?? 8000) / 1000),
    desc = $state(init.p?.description ?? ''),
    reason = $state(''),
    snapId = $state(init.history.at(-1)?.id ?? ''),
    dest = $state<(typeof destinations)[number]>('Shot List'),
    ids = $state<string[]>(init.ids),
    result = $state.raw<ReturnType<typeof handoff> | null>(null),
    format = $state('JSON'),
    skillId = $state(skills[0].id),
    sample = $state.raw<{
      id: string;
      panel: string;
      rev: string;
      field: 'composition' | 'motion' | 'description' | 'need';
      text: string;
    } | null>(null);
  let v = $derived(w.panel?.variants.find((x) => x.id === vId)),
    s = $derived(w.history.find((s) => s.id === snapId)),
    skill = $derived(skills.find((s) => s.id === skillId)!);
  function bRef(id: string) {
    return w.b.refs.find((r) => r.id === id)?.title ?? 'Reference missing';
  }
  function variant(action: Variant['status']) {
    w.edit((p, b) => decideVariant(b, p, vId, action, reason, w.sources));
  }
  function compare(s: Snapshot) {
    const old = allPanels(s.board),
      now = w.panels;
    const oldOrder = old.map((p) => p.id),
      nowOrder = now.map((p) => p.id);
    return [
      ...w.b.sequences.flatMap((seq, i) => {
        const oldIndex = s.board.sequences.findIndex((before) => before.id === seq.id);
        if (oldIndex < 0) return [seq.title + ' · sequence added'];
        const oldSeq = s.board.sequences[oldIndex];
        const changes = [];
        if (oldSeq.title !== seq.title) changes.push(oldSeq.title + ' renamed to ' + seq.title);
        if (oldIndex !== i) changes.push(seq.title + ' · sequence moved');
        return changes;
      }),
      ...s.board.sequences
        .filter((oldSeq) => !w.b.sequences.some((seq) => seq.id === oldSeq.id))
        .map((seq) => seq.title + ' · sequence removed'),
      ...now.flatMap((p) => {
        const prior = old.find((o) => o.id === p.id);
        return !prior
          ? [p.id + ' added']
          : JSON.stringify(prior) !== JSON.stringify(p)
            ? [p.id + ' updated']
            : oldOrder.indexOf(p.id) !== nowOrder.indexOf(p.id)
              ? [p.id + ' moved']
              : [];
      }),
      ...old.filter((p) => !now.some((n) => p.id === n.id)).map((p) => p.id + ' removed'),
    ];
  }
  function prepare() {
    try {
      result = handoff(w.b, ids, dest, w.sources);
      w.packages = [...w.packages, result];
      w.err = '';
    } catch (e) {
      w.err = (e as Error).message;
      result = null;
    }
  }
  function download(data: ReturnType<typeof handoff>, fmt: string) {
    const json = fmt === 'JSON';
    const url = URL.createObjectURL(
      new Blob([json ? JSON.stringify(data, null, 2) : markdown(data)], {
        type: json ? 'application/json' : 'text/markdown;charset=utf-8',
      }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download =
      w.b.project +
      '-' +
      data.destination.toLowerCase().replaceAll(' ', '-') +
      '-' +
      data.storyboardRevision +
      (json ? '.json' : '.md');
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
</script>

{#if w.dialog === 'Visual alternatives' && w.panel}{@const p = w.panel}
  <div class="sb-two">
    {#each ['A', 'B'] as side}{@const choice = side === 'A' ? a : vId}{@const frame =
        p.variants.find((v) => v.id === choice)?.treatment ?? p}
      <article>
        <label
          >Treatment {side}<select
            aria-label={'Treatment ' + side}
            value={choice}
            onchange={(e) => {
              if (side === 'A') a = e.currentTarget.value;
              else vId = e.currentTarget.value;
            }}
            ><option value="base">Working frame</option>{#each p.variants as candidate}<option
                value={candidate.id}>{candidate.name} · {candidate.status}</option
              >{/each}</select
          ></label
        ><Frame
          reference={w.b.refs.find((r) => r.id === frame.asset)}
          url={w.urls[frame.asset]}
          label={frame.title}
        /><strong>{frame.modality} · {clock(frame.duration)}</strong>
        <p>{frame.description}</p>
        <small>{frame.composition} · {frame.motion} · {bRef(frame.asset)}</small>
      </article>{/each}
  </div>
  {#if v}<p>
      {v.name} · {v.status} · {p.revision === v.panelRevision
        ? 'Current frame revision'
        : 'Earlier frame revision'}
    </p>
    <label>Decision rationale<input aria-label="Alternative reason" bind:value={reason} /></label>
    <div class="sb-actions">
      <button onclick={() => variant('Preferred')}>Prefer B</button>
      <button
        disabled={v.panelRevision !== p.revision ||
          v.status === 'Approved' ||
          v.status === 'Adopted'}
        onclick={() => variant('Approved')}>Approve B</button
      ><button onclick={() => variant('Rejected')}>Reject B</button><button
        class="sb-primary"
        disabled={v.panelRevision !== p.revision || v.status === 'Adopted'}
        onclick={() => variant('Adopted')}>Adopt B on board</button
      >
    </div>{/if}
  <details open>
    <summary>Create alternative</summary>
    <button
      onclick={() => {
        const base = treatment(v?.treatment ?? p);
        let id = '';
        if (
          w.edit((panel) => {
            id = addVariant(panel, (v?.name ?? p.title) + ' (copy)', base).id;
          })
        )
          vId = id;
      }}>Duplicate B as alternative</button
    ><label>Name<input aria-label="Alternative name" bind:value={name} /></label>
    <div class="sb-two">
      <label
        >Modality<select aria-label="Alternative modality" bind:value={variantMode}
          >{#each modalities as m}<option>{m}</option>{/each}</select
        ></label
      ><label
        >Planned seconds<input
          aria-label="Alternative seconds"
          type="number"
          bind:value={duration}
        /></label
      >
    </div>
    <label
      >Visual reference<select aria-label="Alternative reference" bind:value={variantRef}
        ><option value="">Sketch only</option>{#each w.b.refs as r}<option value={r.id}
            >{r.title}</option
          >{/each}</select
      ></label
    ><label
      >Treatment description<textarea aria-label="Alternative description" bind:value={desc}
      ></textarea></label
    ><button
      onclick={() => {
        let id = '';
        if (
          w.edit((p) => {
            if (!Number.isFinite(duration) || duration < 0.25 || duration > 3600)
              throw Error('Choose a duration from 0.25 to 3,600 seconds.');
            id = addVariant(p, name, {
              description: desc,
              modality: variantMode,
              asset: variantRef,
              duration: duration * 1000,
            }).id;
          })
        ) {
          vId = id;
          name = '';
        }
      }}>Create alternative</button
    >
  </details>
{:else if w.dialog === 'Revision history'}<label
    >Snapshot name<input aria-label="Snapshot name" bind:value={name} /></label
  >
  <div class="sb-actions">
    <button
      onclick={() => {
        if (w.capture(name)) {
          snapId = w.history.at(-1)!.id;
          name = '';
        }
      }}>Capture snapshot</button
    ><button
      onclick={() => {
        if (w.capture(name, true)) {
          snapId = w.history.at(-1)!.id;
          name = '';
        }
      }}>Approve board snapshot</button
    >
  </div>
  <label
    >Inspect revision<select aria-label="Storyboard snapshot" bind:value={snapId}
      >{#each [...w.history].reverse() as item}<option value={item.id}
          >{item.note} · draft {item.board.number}</option
        >{/each}</select
    ></label
  >{#if s}<h3>{s.note}</h3>
    <p>{s.approved ? 'Approved snapshot' : 'Working checkpoint'} · {s.at}</p>
    <small>{s.board.revision} · parent {s.board.parent ?? 'Original plan'}</small>
    <details open>
      <summary>Changes since this snapshot</summary>{#each compare(s) as change}<p>
          {change}
        </p>{:else}<p>Same frame sequence and content.</p>{/each}
    </details>
    <button onclick={() => w.restore(s!.id)}>Restore as new draft</button>{/if}
{:else if w.dialog === 'Export handoff'}<p>Preview only — no destination write.</p>
  <label
    >Destination<select
      aria-label="Handoff destination"
      bind:value={dest}
      onchange={() => (result = null)}
      >{#each destinations as v}<option>{v}</option>{/each}</select
    ></label
  ><button
    onclick={() => {
      ids = w.panels.filter((p) => status(p, w.sources) === 'Approved').map((p) => p.id);
      result = null;
    }}>Select approved frames</button
  >
  <fieldset>
    <legend>Frames in board order</legend>{#each w.panels as p}<label class="sb-checkbox"
        ><input
          type="checkbox"
          value={p.id}
          bind:group={ids}
          onchange={() => (result = null)}
        />{p.id} · {p.title} · {status(p, w.sources)}</label
      >{/each}
  </fieldset>
  <button class="sb-primary" onclick={prepare}>Build handoff preview</button>{#if result}<article>
      <h3>{result.readiness}</h3>
      <p>{result.destination} · {result.panelIds.length} frames · {result.storyboardRevision}</p>
      {#each result.warnings as warn}<small>{warn.panel} · {warn.message}</small>{/each}
    </article>
    <label
      >Export format<select aria-label="Manifest format" bind:value={format}
        ><option>JSON</option><option>Markdown</option></select
      ></label
    >
    <pre>{format === 'JSON' ? JSON.stringify(result, null, 2) : markdown(result)}</pre>
    <button onclick={() => result && download(result, format)}>Download manifest</button
    >{/if}{#if w.packages.length}<details>
      <summary>Earlier previews ({w.packages.length})</summary
      >{#each [...w.packages].reverse() as pack}<button onclick={() => download(pack, 'JSON')}
          >{pack.destination} · {pack.panelIds.length} frames · {pack.storyboardRevision}</button
        >{/each}
    </details>{/if}
{:else if w.dialog === 'Planning assistants'}<p>
    Registry snapshot · {registrySnapshot.totalSkills} skills · {registrySnapshot.stages.length} stages
    · {registrySnapshot.totalFindings} audit findings
  </p>
  <small>Production Planning · 45 registered skills · 427 scripts · historical inventory</small
  ><label
    >Planning descriptor<select
      aria-label="Planning descriptor"
      bind:value={skillId}
      onchange={() => (sample = null)}
      >{#each skills as s}<option value={s.id}>{s.name}</option>{/each}</select
    ></label
  >
  <p>{skill.id} · registry {skill.registry}</p>
  <small
    >Local sample adapter · reads the selected frame’s visual plan. Skill execution is unavailable.</small
  ><button
    disabled={!w.panel}
    onclick={() => {
      if (w.panel)
        sample = {
          id: skill.id,
          panel: w.panelId,
          rev: w.panel.revision,
          field: skill.field,
          text: skill.sample,
        };
    }}>Preview suggestion</button
  >{#if sample}<article>
      <b>{sample.field} · {sample.panel}</b>
      <p>{sample.text}</p>
      <button
        onclick={() => {
          if (!sample) return;
          const item = sample;
          if (
            w.edit((p, b) => {
              if (p.id !== item.panel || p.revision !== item.rev)
                throw Error('Refresh this sample for the current frame.');
              p[item.field] = [p[item.field], item.text].filter(Boolean).join(' ');
              receipt(b, p, 'Sample', 'Adopted suggestion', item.id);
              touch(b, p);
            })
          )
            w.close();
        }}>Apply to working frame</button
      >
    </article>{/if}{/if}
