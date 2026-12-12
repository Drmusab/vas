<script lang="ts">
  import { untrack } from 'svelte';
  import {
    clone,
    emptyPanel,
    sequence,
    modalities,
    transitions,
    uid,
    type Anchor,
  } from '$lib/storyboard/models';
  import { touch, freshness, assignReference } from '$lib/storyboard/planning';
  import Frame from './Frame.svelte';
  import type { StoryboardWorkspace } from '$lib/storyboard/workspace.svelte';
  let { w }: { w: StoryboardWorkspace } = $props();
  const init = untrack(() => ({
    p: w.panel ?? emptyPanel('', ''),
    s: w.seq,
    mode: w.dialog,
    refs: w.b.refs,
    sources: w.sources,
  }));
  let edit = $state(clone(init.p)),
    title = $state(init.mode === 'Sequence settings' ? (init.s?.title ?? '') : ''),
    duration = $state(init.p.duration / 1000),
    dest = $state(init.s?.id ?? ''),
    source = $state(init.sources[0]?.id ?? ''),
    relation = $state<Anchor['relation']>('Illustrates'),
    beats = $state(init.p.beats.join(', ')),
    moments = $state(init.p.moments.join(', '));
  let refId = $state(init.p.asset || init.refs[0]?.id || ''),
    refTitle = $state(''),
    origin = $state('');
  let ref = $derived(w.b.refs.find((r) => r.id === refId));
  let advice = $derived(
    edit.anchors.some((a) => a.source.claims.length)
      ? {
          mode: 'Diagram' as const,
          why: 'A labeled relationship diagram can preserve the qualification in the linked claim.',
        }
      : edit.moments.length
        ? {
            mode: 'Live action' as const,
            why: 'A speaker-led frame retains the context of the linked interview moment.',
          }
        : {
            mode: 'Illustration' as const,
            why: 'A planning illustration can communicate the intended action while reference material is pending.',
          },
  );
  function save() {
    if (
      w.edit((p, b) => {
        const fields = [
          'title',
          'description',
          'intent',
          'modality',
          'composition',
          'camera',
          'motion',
          'transition',
          'shot',
        ] as const;
        Object.assign(p, Object.fromEntries(fields.map((k) => [k, edit[k].trim()])));
        p.duration = duration * 1000;
        touch(b, p);
      })
    ) {
      w.close();
    }
  }
  function useReference() {
    if (!ref) return;
    const id = ref.id;
    if (
      w.edit((p, b) => {
        if (p.asset !== id) {
          assignReference(p, id);
          touch(b, p);
        }
      })
    )
      w.close();
  }
  function loadRef() {
    refTitle = ref?.title ?? '';
    origin = ref?.provenance ?? '';
  }
</script>

{#if w.dialog === 'Add sequence' || w.dialog === 'Sequence settings'}<label
    >Planning sequence title<input aria-label="Sequence title" bind:value={title} /></label
  >
  {#if init.mode === 'Add sequence'}<button
      class="sb-primary"
      onclick={() => w.seqAction('Add', title)}>Create sequence</button
    >{:else}<small>Editorial scene references · {init.s?.sceneIds.join(', ') || 'None'}</small>
    <div class="sb-actions">
      {#each ['Rename', 'Earlier', 'Later', 'Duplicate'] as action}<button
          onclick={() => w.seqAction(action, title)}
          >{action === 'Rename'
            ? 'Save title'
            : action === 'Duplicate'
              ? 'Duplicate sequence'
              : 'Move ' + action.toLowerCase()}</button
        >{/each}<button onclick={() => w.open('Remove sequence')}>Remove sequence…</button>
    </div>{/if}
{:else if w.dialog === 'Remove frame' || w.dialog === 'Remove sequence'}<p>
    Remove {w.dialog === 'Remove frame' ? w.panel?.title : w.seq?.title + ' and its planned frames'} from
    this working revision?
  </p>
  <button
    onclick={() =>
      w.dialog === 'Remove frame' ? w.panelAction('Remove') : w.seqAction('Remove', '')}
    >Confirm removal</button
  >
{:else if w.dialog === 'Add frame'}<label
    >Frame title<input aria-label="Frame title" bind:value={title} /></label
  ><button class="sb-primary" onclick={() => w.add(title)}>Create frame</button>
{:else if w.dialog === 'Frame actions' && w.panel}<h3>{w.panel.title}</h3>
  <div class="sb-actions">
    {#each ['Edit frame', 'Composition sketch', 'Visual references', 'Visual alternatives', 'Panel review'] as target}<button
        onclick={() => w.open(target)}>{target}</button
      >{/each}
  </div>
  <div class="sb-actions">
    <button onclick={() => w.panelAction('Earlier')}>Move earlier</button><button
      onclick={() => w.panelAction('Later')}>Move later</button
    ><button onclick={() => w.panelAction('Duplicate')}>Duplicate frame</button><button
      onclick={() => w.open('Remove frame')}>Remove frame…</button
    >
  </div>
  <label
    >Move to sequence<select aria-label="Destination sequence" bind:value={dest}
      >{#each w.b.sequences as s}<option value={s.id}>{s.title}</option>{/each}</select
    ></label
  ><button
    onclick={() => {
      w.relocate(w.panelId, dest, sequence(w.b, dest).panels.length);
      if (!w.err) w.close();
    }}>Move to end of sequence</button
  >
{:else if w.dialog === 'Edit frame'}
  <label>Frame title<input aria-label="Frame title" dir="auto" bind:value={edit.title} /></label
  ><label
    >Visual intent<textarea aria-label="Visual intent" dir="auto" bind:value={edit.intent}
    ></textarea></label
  ><label
    >Visual description<textarea
      aria-label="Visual description"
      dir="auto"
      bind:value={edit.description}></textarea></label
  >
  <div class="sb-two">
    <label
      >Visual modality<select aria-label="Frame modality" bind:value={edit.modality}
        >{#each modalities as m}<option>{m}</option>{/each}</select
      ></label
    ><label
      >Planned seconds<input
        aria-label="Planned seconds"
        type="number"
        step=".25"
        min=".25"
        max="3600"
        bind:value={duration}
      /></label
    ><label
      >Transition<select aria-label="Frame transition" bind:value={edit.transition}
        >{#each transitions as t}<option>{t}</option>{/each}</select
      ></label
    ><label>Planned shot group<input aria-label="Shot group" bind:value={edit.shot} /></label>
  </div>
  <label>Composition<input aria-label="Composition" bind:value={edit.composition} /></label>
  <div class="sb-two">
    <label>Camera / angle<input aria-label="Camera intent" bind:value={edit.camera} /></label><label
      >Movement<input aria-label="Movement intent" bind:value={edit.motion} /></label
    >
  </div>
  <details>
    <summary>Modality recommendation</summary>
    <p>{advice.why}</p>
    <small>Local planning rule · depends on available material and rights.</small><button
      onclick={() => (edit.modality = advice.mode)}>Use {advice.mode}</button
    >
  </details>
  <button class="sb-primary" onclick={save}>Save frame</button>
{:else if w.dialog === 'Visual references'}
  <label
    >Reference library<select
      aria-label="Visual reference"
      value={refId}
      onchange={(e) => {
        refId = e.currentTarget.value;
        refTitle = '';
        origin = '';
      }}
      >{#each w.b.refs as r}<option value={r.id}>{r.title}</option>{/each}</select
    ></label
  >{#if ref}<div class="sb-ref-preview">
      <Frame reference={ref} label={ref.title} url={w.urls[ref.id]} />
    </div>
    <p>{ref.id} · {ref.origin} · {ref.provenance}</p>
    <small
      >{ref.available ? 'Available for planning' : 'Missing'} · linked frames {w.panels
        .filter((p) => p.asset === ref?.id)
        .map((p) => p.id)
        .join(', ') || 'None'}</small
    ><button class="sb-primary" onclick={useReference}>Use reference on frame</button>
    <details
      ontoggle={(e) => {
        if (e.currentTarget.open) loadRef();
      }}
    >
      <summary>Edit reference metadata</summary><label
        >Reference title<input bind:value={refTitle} /></label
      ><label>Provenance note<input bind:value={origin} /></label><button
        onclick={() => {
          w.change((b) => {
            if (!refTitle.trim()) throw Error('Enter a reference title.');
            const r = b.refs.find((r) => r.id === refId)!;
            r.title = refTitle.trim();
            r.provenance = origin.trim();
            for (const s of b.sequences)
              for (const p of s.panels)
                if (p.asset === r.id) {
                  p.truth.evidence = 'Needs review';
                  touch(b, p);
                }
          });
        }}>Save reference metadata</button
      >
    </details>{/if}
  <label
    >Import a session image<input
      aria-label="Import session image"
      type="file"
      accept="image/png,image/jpeg,image/webp,image/gif"
      onchange={(e) => {
        const f = e.currentTarget.files?.[0];
        if (f) {
          w.importFile(f);
          if (!w.err) refId = w.b.refs.at(-1)!.id;
        }
      }}
    /></label
  >
{:else if w.dialog === 'Script anchors' && w.panel}{#each w.panel.anchors as a}<article>
      <strong>{a.source.id} · {freshness(a, w.sources)}</strong>
      <p dir="auto">{a.source.text}</p>
      <small
        >{a.source.revision} · {a.relation} · {a.source.seconds.toFixed(1)}s estimated speech</small
      ><button
        onclick={() =>
          w.edit((p, b) => {
            p.anchors = p.anchors.filter((v) => v.id !== a.id);
            touch(b, p);
          })}>Detach {a.source.id}</button
      >
    </article>{/each}
  <div class="sb-two">
    <label
      >Script block<select aria-label="Script block" bind:value={source}
        >{#each w.sources.filter((s) => s.available) as s}<option value={s.id}
            >{s.id} · {s.text.slice(0, 40)}</option
          >{/each}</select
      ></label
    ><label
      >Relationship<select bind:value={relation}
        >{#each ['Explains', 'Illustrates', 'Quotes', 'Contrasts', 'Contextualizes'] as r}<option
            >{r}</option
          >{/each}</select
      ></label
    >
  </div>
  <button
    disabled={!source}
    onclick={() =>
      w.edit((p, b) => {
        const src = w.sources.find((x) => x.id === source && x.available);
        if (!src || p.anchors.some((a) => a.source.id === source))
          throw Error('Choose an available block that is not already linked.');
        p.anchors.push({ id: uid('A'), source: clone(src), relation });
        b.free = b.free.filter((id) => id !== src.id);
        touch(b, p);
      })}>Attach script block</button
  >
  <label>Beat IDs, comma-separated<input bind:value={beats} /></label><label
    >Key moment IDs, comma-separated<input bind:value={moments} /></label
  ><button
    onclick={() => {
      const parse = (s: string) => [
        ...new Set(
          s
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean),
        ),
      ];
      if (
        w.edit((p, b) => {
          p.beats = parse(beats);
          p.moments = parse(moments);
          touch(b, p);
        })
      )
        w.close();
    }}>Save narrative links</button
  >{/if}
