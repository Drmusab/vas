<script lang="ts">
  import { untrack } from 'svelte';
  import {
    findBlock,
    cueTypes,
    destinations,
    uid,
    type Destination,
    type Handoff,
  } from '$lib/script/models';
  import { descriptors } from '$lib/script/fixtures';
  import { registrySnapshot } from '$lib/research/registry.generated';
  import { time, seconds } from '$lib/script/integrity';
  import { makeHandoff, scriptText } from '$lib/script/editing';
  import type { ScriptWorkspace } from '$lib/script/workspace.svelte';
  let { w }: { w: ScriptWorkspace } = $props();
  const initial = untrack(() => ({
    b: w.block,
    c: w.block?.cues.find((c) => c.id === w.detail),
    term: w.d.terms.find((t) => t.id === w.detail),
    wpm: w.d.context.wpm,
    budget: w.d.context.budget,
    rate: w.d.context.rates[w.block?.speaker ?? ''],
    chosen: w.chosen.length ? [...w.chosen] : w.block ? [w.block.id] : [],
  }));
  let dest = $state<Destination>(initial.c?.destination ?? 'Storyboard'),
    type = $state(initial.c?.type ?? cueTypes[1]),
    desc = $state(initial.c?.description ?? ''),
    scene = $state(initial.c?.scene ?? ''),
    duration = $state(initial.c?.seconds ?? 0),
    term = $state(initial.term?.text ?? ''),
    hint = $state(initial.term?.hint ?? ''),
    equivalent = $state(initial.term?.equivalent ?? ''),
    protect = $state(initial.term?.protected ?? true),
    wpm = $state(initial.wpm),
    rate = $state(initial.rate ?? 0),
    budget = $state(initial.budget),
    pause = $state(initial.b?.pause ?? 0),
    format = $state('Markdown'),
    ids = $state<string[]>(initial.chosen),
    result = $state.raw<Handoff | null>(null),
    confirmRemove = $state(false);
  function done(ok: boolean) {
    if (ok) w.close();
  }
  function saveCue() {
    done(
      w.change((d) => {
        const b = findBlock(d, w.block!.id);
        if (!desc.trim() || !Number.isFinite(duration) || duration < 0)
          throw Error('Enter a cue description and a valid duration.');
        if (
          b.cues.some(
            (c) =>
              c.id !== initial.c?.id &&
              c.type === type &&
              c.destination === dest &&
              c.description.trim().toLowerCase() === desc.trim().toLowerCase(),
          )
        )
          throw Error('This block already has that cue.');
        const c = initial.c ? b.cues.find((c) => c.id === initial.c?.id) : null;
        const data = {
          id: c?.id ?? uid('CUE'),
          blockId: b.id,
          type,
          description: desc.trim(),
          destination: dest,
          scene,
          seconds: duration,
          status: 'Draft' as const,
        };
        if (c) Object.assign(c, data);
        else b.cues.push(data);
      }),
    );
  }
  function download(content: string, ext: string) {
    const url = URL.createObjectURL(
      new Blob([content], {
        type: ext === 'json' ? 'application/json' : 'text/plain;charset=utf-8',
      }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = w.d.project + '-script-v' + w.d.number + '-' + w.d.revision + '.' + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    w.message = 'Exported the local ' + ext.toUpperCase() + ' file.';
  }
  let exported = $derived(
    format === 'JSON'
      ? JSON.stringify(
          {
            schemaVersion: 1,
            draft: w.d,
            snapshots: w.history,
            sources: w.sources,
            handoffs: w.handoffs,
          },
          null,
          2,
        )
      : scriptText(w.d, format === 'Markdown'),
  );
  function preview() {
    try {
      result = makeHandoff(w.d, ids, dest, w.sources);
      w.handoffs = [...w.handoffs, result];
      w.chosen = [...ids];
      w.error = '';
    } catch (e) {
      w.error = (e as Error).message;
    }
  }
</script>

{#if w.dialog === 'Production cues' && w.block}{#each w.block.cues as c}<button
      class="sc-record"
      disabled={w.readOnly}
      onclick={() => w.open('Edit cue', c.id)}
      >{c.destination} · {c.description}<small>{c.status}</small></button
    >{:else}<p>No production cues attached.</p>{/each}<button
    disabled={w.readOnly}
    onclick={() => w.open('Add cue')}>Add cue</button
  >
{:else if ['Add cue', 'Edit cue'].includes(w.dialog) && w.block}<small>Block {w.block.id}</small>
  <div class="sc-two">
    <label
      >Cue type<select aria-label="Cue type" bind:value={type}
        >{#each cueTypes as v}<option>{v}</option>{/each}</select
      ></label
    ><label
      >Destination<select aria-label="Cue destination" bind:value={dest}
        >{#each destinations as s}<option>{s}</option>{/each}</select
      ></label
    >
  </div>
  <label>Description<textarea aria-label="Cue description" bind:value={desc}></textarea></label>
  <div class="sc-two">
    <label>Planned seconds<input type="number" min="0" bind:value={duration} /></label><label
      >Scene or beat<input aria-label="Cue scene" bind:value={scene} /></label
    >
  </div>
  <div class="sc-actions">
    <button class="sc-primary" onclick={saveCue}>Save cue</button>{#if initial.c}<button
        onclick={() => w.open('Editorial review', initial.c!.id)}>Review cue</button
      ><button
        onclick={() => {
          if (!confirmRemove) {
            confirmRemove = true;
            return;
          }
          done(
            w.change((d) => {
              const b = findBlock(d, w.block!.id);
              b.cues = b.cues.filter((c) => c.id !== initial.c!.id);
            }),
          );
        }}>{confirmRemove ? 'Confirm cue removal' : 'Remove cue'}</button
      >{/if}
  </div>
{:else if w.dialog === 'Delivery settings'}<div class="sc-two">
    <label
      >Target words per minute<input
        aria-label="Target WPM"
        type="number"
        min="30"
        max="400"
        bind:value={wpm}
      /></label
    ><label
      >Document budget (seconds)<input
        aria-label="Delivery budget"
        type="number"
        min="1"
        bind:value={budget}
      /></label
    >
  </div>
  {#if w.block}<label
      >Selected block pause (seconds)<input
        aria-label="Planned pause"
        type="number"
        min="0"
        bind:value={pause}
      /></label
    >{#if w.block.speaker}<label
        >{w.block.speaker} · speaker WPM (0 uses project rate)<input
          type="number"
          min="0"
          bind:value={rate}
        /></label
      >{/if}{/if}
  <small
    >Spoken words ÷ WPM × 60, plus planned pauses. Arabic and English letter or number groups count
    as words. Notes and on-screen text count only when marked for speech.</small
  ><button
    onclick={() =>
      done(
        w.change((d) => {
          if (
            !Number.isFinite(wpm) ||
            wpm < 30 ||
            wpm > 400 ||
            !Number.isFinite(budget) ||
            budget <= 0 ||
            !Number.isFinite(pause) ||
            pause < 0 ||
            !Number.isFinite(rate) ||
            rate < 0 ||
            rate > 400
          )
            throw Error('Check the delivery rates, budget and pause.');
          d.context.wpm = wpm;
          d.context.budget = budget;
          if (w.block) {
            const b = findBlock(d, w.block.id);
            b.pause = pause;
            if (b.speaker) {
              if (rate) d.context.rates[b.speaker] = rate;
              else delete d.context.rates[b.speaker];
            }
          }
        }),
      )}>Save delivery settings</button
  >
  <h3>Section budget</h3>
  <p>
    {time(Math.abs(w.d.context.budget - w.total))}
    {w.total > w.d.context.budget ? 'over budget' : 'remaining'}
  </p>
  {#each w.d.sections
    .map( (s) => ({ id: s.id, title: s.title, estimate: s.blocks.reduce((n, b) => n + seconds(b, w.d), 0) }) )
    .sort((a, b) => b.estimate - a.estimate) as row}<div class="sc-record">
      {row.title} · {time(row.estimate)}
    </div>{/each}
{:else if w.dialog === 'Script lexicon'}<button
    disabled={w.readOnly}
    onclick={() => w.open('Edit term')}>Add term</button
  >{#each w.d.terms as t}<button
      class="sc-record"
      disabled={w.readOnly}
      onclick={() => w.open('Edit term', t.id)}
      ><strong>{t.text} · {t.protected ? 'Protected' : 'Unprotected'}</strong><small
        >{t.hint} · {w.all.reduce((n, b) => n + b.text.split(t.text).length - 1, 0)} exact occurrences</small
      ></button
    >{/each}
{:else if w.dialog === 'Edit term'}<label
    >Term<input aria-label="Lexicon term" bind:value={term} /></label
  ><label>Pronunciation note<input aria-label="Pronunciation note" bind:value={hint} /></label
  ><label>Translation or transliteration<input dir="auto" bind:value={equivalent} /></label><label
    class="sc-inline"><input type="checkbox" bind:checked={protect} />Protect exact spelling</label
  >
  {#if initial.term}<div class="sc-actions">
      {#each w.all.filter((b) => b.text
          .toLowerCase()
          .includes(initial.term!.text.toLowerCase())) as b}<button
          onclick={() => {
            const s = w.d.sections.find((s) => s.blocks.includes(b))!;
            w.resetFilters();
            w.select(s.id, b.id);
            w.close();
            requestAnimationFrame(() =>
              document.getElementById('script-row-' + b.id)?.scrollIntoView({ block: 'nearest' }),
            );
          }}>Inspect {b.id}</button
        >{/each}
    </div>{/if}
  <button
    onclick={() =>
      done(
        w.change((d) => {
          if (
            !term.trim() ||
            d.terms.some(
              (t) =>
                t.id !== initial.term?.id && t.text.toLowerCase() === term.trim().toLowerCase(),
            )
          )
            throw Error('Enter a unique term.');
          const v = {
            id: initial.term?.id ?? uid('TERM'),
            text: term.trim(),
            hint,
            equivalent,
            protected: protect,
          };
          d.terms = [...d.terms.filter((t) => t.id !== v.id), v];
        }),
      )}>Save term</button
  >
{:else if w.dialog === 'Skill descriptor'}{@const s = descriptors.find(
    (s) => s.id === w.detail,
  )}{#if s}<h3>{s.name}</h3>
    <p>{s.capability}</p>
    <small
      >Library snapshot · {registrySnapshot.generated} · {registrySnapshot.totalSkills} skills · {registrySnapshot
        .stages.length} stages · {registrySnapshot.totalScripts.toLocaleString('en-US')} scripts · {registrySnapshot.stages.find(
        (stage) => stage.name === 'Script Development',
      )?.skills} in Script Development · {registrySnapshot.totalFindings} audit findings</small
    >
    <dl>
      {#each [['Registry ID', s.id], ['Registry status', s.registry], ['Input', s.input], ['Output', s.output], ['Local sample', s.sample], ['Execution', s.limit]] as pair}<div
        >
          <dt>{pair[0]}</dt>
          <dd>{pair[1]}</dd>
        </div>{/each}
    </dl>{/if}
{:else if w.dialog === 'Handoff preview'}
  <label
    >Destination<select
      aria-label="Handoff destination"
      bind:value={dest}
      onchange={() => (result = null)}
      >{#each destinations as s}<option>{s}</option>{/each}</select
    ></label
  >
  <fieldset>
    <legend>Include script blocks</legend>{#each w.all as b}<label class="sc-inline"
        ><input
          type="checkbox"
          value={b.id}
          bind:group={ids}
          onchange={() => (result = null)}
        />{b.id} · {b.type} · {b.status}</label
      >{/each}
  </fieldset>
  <button onclick={preview}>Build handoff preview</button>
  {#if result}<article class="sc-meaning">
      <h3>{result.readiness}</h3>
      <p>{result.status} · {result.destination}</p>
      <small>{result.draftId} · revision {result.sourceRevision}</small>
      <p>Blocks · {result.blockIds.join(', ')}</p>
      <p>Cues · {result.cueIds.join(', ') || 'None selected for this destination'}</p>
      {#each result.warnings as warn}<p>{warn}</p>{/each}
    </article>
    <button onclick={() => download(JSON.stringify(result, null, 2), 'json')}
      >Export handoff JSON</button
    >{/if}
  {#if w.handoffs.length}<details>
      <summary>Previous previews ({w.handoffs.length})</summary>{#each w.handoffs as h}<button
          onclick={() => download(JSON.stringify(h, null, 2), 'json')}
          >{h.destination} · r{h.sourceRevision} · {h.readiness}</button
        >{/each}
    </details>{/if}
{:else if w.dialog === 'Export script'}
  {#if w.scoped}<small
      >Exports this script draft only — not the full project brief, workspace, or calendar dates.</small
    >{/if}<label
    >Export format<select aria-label="Export format" bind:value={format}
      ><option>Markdown</option><option>Plain text</option><option>JSON</option></select
    ></label
  >
  <pre dir="auto">{exported}</pre>
  <button
    onclick={() =>
      download(exported, format === 'Markdown' ? 'md' : format === 'JSON' ? 'json' : 'txt')}
    >Download script</button
  >
{/if}
