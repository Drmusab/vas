<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { X } from 'lucide-svelte';
  import type { Workspace } from '$lib/runway/workspace.svelte';
  import { intake } from '$lib/runway/contracts';
  import { assessment, scenario, differences } from '$lib/runway/analysis';
  import { manifest, readCapacity } from '$lib/runway/repository';
  import { clone, stamp, hours, presets, type Preset, type Contract } from '$lib/runway/models';
  import { researchSkills } from '$lib/research/registry.generated';
  import { relatives } from '$lib/runway/engine';
  import Inspector from './Inspector.svelte';
  import Edit from './Edit.svelte';
  let { w }: { w: Workspace } = $props();
  const init = untrack(() => ({
    name: w.dialog,
    mode: w.mode,
    base: w.base?.id ?? '',
    task: w.task?.id ?? '',
    pkg: w.contract?.package.id ?? '',
    start: w.p.start.slice(0, 16),
  }));
  let modal: HTMLDialogElement;
  let verifiedLegacyScope = $state(false);
  let legacyCapacity = $derived.by(() => {
    try {
      const v = JSON.parse(json);
      return (
        v?.project === w.ctx.project && v.workspace === undefined && v.schemaVersion === undefined
      );
    } catch {
      return false;
    }
  });
  onMount(() => {
    const trigger = document.activeElement as HTMLElement;
    modal.showModal();
    return () => trigger?.focus({ preventScroll: true });
  });
  let confirmed = $state(false),
    author = $state(''),
    why = $state(''),
    json = $state(''),
    destination = $state('Schedule'),
    saved = $state(init.base),
    chosen = $state<Preset>(init.mode),
    option = $state('buffer'),
    decision = $state('Apply to scenario'),
    pkg = $state(init.pkg),
    start = $state(init.start),
    descriptor = $state('edit-effort-budgeter-skill'),
    skillPreview = $state(false);
  let current = $derived(w.ctx.contracts.find((c) => c.package.id === pkg));
  let next = $state.raw<Contract[]>([]),
    seq = 0;
  let b = $derived(w.baselines.find((b) => b.id === saved)),
    payload = $derived(b ? JSON.stringify(manifest(b, destination), null, 2) : ''),
    candidate = $derived(
      (w.revision >= 0 && w.repo.branches.get(chosen)?.p) ||
        scenario(w.base?.plan ?? w.repo.original, chosen),
    ),
    preview = $derived(assessment(candidate, w.ctx));
  let suggestion = $derived(w.recoveries.find((o) => o.key === option)),
    forecastEdit = $derived(suggestion ? assessment(suggestion.draft, w.ctx) : null);
  const skillRows = [
    ['edit-effort-budgeter-skill', 'Review labor and duration assumptions'],
    ['story-asset-manifest', 'Check asset prerequisites'],
    ['story-to-visual-timeline', 'Inspect editorial timing references'],
    ['scene-prompt-packager-skill', 'Check prompt preparation effort'],
    ['image-generation-production-brief-skill', 'Review illustration inputs'],
    ['synthetic-voice-production-brief-skill', 'Review voice preparation'],
    ['nle-project-setup-skill', 'Reserve project setup time'],
    ['video-editor-handoff-skill', 'Review handoff preparation'],
  ];
  async function read(files: FileList | null) {
    const token = ++seq;
    next = [];
    if (!files?.length) return;
    try {
      if ([...files].some((f) => f.size > 4e6)) throw Error('Supply manifests smaller than 4 MB.');
      const rows = await Promise.all(
        [...files].map(async (f) => intake(JSON.parse(await f.text()))),
      );
      if (token === seq) {
        next = rows;
        w.error = '';
      }
    } catch (e) {
      if (token === seq) w.error = (e as Error).message;
    }
  }
  function dl(body: string, name: string) {
    const a = document.createElement('a'),
      u = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
    a.href = u;
    a.download = name + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  }
  function updated(fn: () => void, msg: string) {
    if (w.run(fn, msg)) w.close();
  }
</script>

<dialog
  bind:this={modal}
  class="rw-dialog"
  class:drawer={init.name === 'Scheduling inspector'}
  aria-labelledby="rw-dialog-title"
  oncancel={(e) => {
    e.preventDefault();
    w.close();
  }}
>
  <header>
    <div>
      <small>Production Plan / Runway</small>
      <h2 id="rw-dialog-title">{init.name}</h2>
    </div>
    <button aria-label="Close Runway dialog" onclick={() => w.close()}><X /></button>
  </header>
  <div class="rw-form">
    {#if ['Edit task', 'Edit milestone', 'Dependencies', 'Review schedule edit'].includes(init.name)}<Edit
        {w}
      />
    {:else if init.name === 'Scheduling inspector'}<Inspector {w} />
    {:else if init.name === 'Scenario sandbox'}<label
        >Scenario to inspect<select aria-label="Scenario to inspect" bind:value={chosen}
          >{#each presets as m}<option>{m}</option>{/each}</select
        ></label
      >
      <div class="rw-stats">
        <div><small>Projected finish</small><b>{stamp(preview.result.finish)} UTC</b></div>
        <div><small>Working duration</small><b>{hours(preview.result.minutes)}</b></div>
        <div><small>Capacity conflicts</small><b>{preview.conflicts.length}</b></div>
      </div>
      {#each candidate.assumptions as a}<p>{a}</p>{:else}<p>
          Original duration estimates and package sequence.
        </p>{/each}{#each preview.result.paths as path}<p>
          Critical · {path.join(' → ')}
        </p>{/each}{#each preview.problems as msg}<p class="warn">{msg}</p>{/each}
      {#if w.base}{@const delta = differences(w.base.result, preview.result)}
        <p>
          {hours(delta.delta)} from baseline · {delta.rows.length} changed placements · {delta.gates
            .length} affected milestones.
        </p>{/if}<button class="rw-primary" onclick={() => w.switch(chosen)}
        >Open this scenario</button
      >
      <details>
        <summary>Custom scheduling assumptions</summary><label
          >Project start (UTC)<input type="datetime-local" bind:value={start} /></label
        ><button onclick={() => w.edit('Change project start', (p) => (p.start = start + 'Z'))}
          >Preview start change</button
        >
        <p>
          Change task estimates and calendars in the inspector. Capacity overrides apply only to
          this scenario.
        </p>
        <label
          >Capacity overrides (JSON)<textarea
            aria-label="Capacity overrides"
            bind:value={json}
            placeholder={JSON.stringify({ Design: 2 })}></textarea></label
        ><button
          onclick={() =>
            w.edit('Change hypothetical capacity', (p) => {
              const o: unknown = JSON.parse(json);
              if (!o || typeof o !== 'object' || Array.isArray(o))
                throw Error('Supply an object keyed by resource ID.');
              const entries = Object.entries(o);
              if (
                entries.some(
                  ([key, v]) =>
                    !w.ctx.resources.rows.some((r) => r.id === key) ||
                    typeof v !== 'number' ||
                    !Number.isFinite(v) ||
                    v < 0,
                )
              )
                throw Error('Use known resources and nonnegative capacities.');
              p.capacityOverrides = Object.fromEntries(entries);
            })}>Preview overrides</button
        >
      </details>
    {:else if init.name === 'Approve schedule'}<h3>
        {w.mode} · {stamp(w.audit.result.finish)} UTC
      </h3>
      <p>
        {w.p.tasks.length} assignments · {w.p.milestones.filter((g) => g.protected).length} protected
        milestones · capacity {w.ctx.resources.revision}
      </p>
      {#each w.audit.problems as m}<p class="warn">{m}</p>{:else}<p>
          Schedule checks passed for the supplied contracts and modeled capacity.
        </p>{/each}
      {#if w.base && w.p.baseline !== w.base.id}<p class="warn">
          A newer approved baseline exists.
        </p>
        <button
          onclick={() =>
            w.edit(
              'Rebase scenario after reviewing current baseline ' + w.base?.id,
              (p) => (p.baseline = w.base?.id ?? ''),
            )}>Review rebase</button
        >{/if}<label>Reviewer<input aria-label="Schedule reviewer" bind:value={author} /></label
      ><label class="check"
        ><input
          type="checkbox"
          aria-label="Confirm baseline approval"
          bind:checked={confirmed}
        />Approve these dates as an immutable local schedule baseline.</label
      ><button
        class="rw-primary"
        disabled={!confirmed || !author.trim() || !!w.audit.problems.length}
        onclick={() =>
          updated(() => w.repo.approve(author, confirmed), 'Schedule baseline approved locally.')}
        >Approve local baseline</button
      >
    {:else if init.name === 'Recovery planner'}<label
        >Work item<select value={w.task?.id ?? ''} onchange={(e) => w.select(e.currentTarget.value)}
          >{#each w.ctx.items as i}<option value={i.id}>{i.title}</option>{/each}</select
        ></label
      ><label
        >Recovery alternative<select aria-label="Recovery alternative" bind:value={option}
          >{#each w.recoveries as o}<option value={o.key}>{o.title}</option>{/each}</select
        ></label
      >
      {#if suggestion && forecastEdit}<article>
          <small>Simulated recommendation · {suggestion.key} / {suggestion.id}</small>
          <h3>{suggestion.trigger}</h3>
          <p>{suggestion.reason}</p>
          <p>{suggestion.tradeoff}</p>
          <small>Dependent work · {suggestion.affected.join(', ')}</small>
        </article>
        <p>
          Finish {stamp(w.audit.result.finish)} → {stamp(forecastEdit.result.finish)} UTC · {hours(
            forecastEdit.result.minutes - w.audit.result.minutes,
          )} change · {forecastEdit.conflicts.length} capacity intervals.
        </p>
        {#each forecastEdit.problems as m}<p class="warn">{m}</p>{/each}<label
          >Decision<select bind:value={decision}
            ><option>Apply to scenario</option><option>Reject</option><option>Defer</option></select
          ></label
        ><label>Rationale<input aria-label="Recovery rationale" bind:value={why} /></label><button
          disabled={!why.trim()}
          onclick={() =>
            updated(() => {
              w.repo.recover(option, w.id, decision, why);
              w.tab = 'Recovery receipts';
            }, 'Decision receipt recorded.')}>Record recovery decision</button
        >{/if}
    {:else if init.name === 'Contract sources'}{#each w.ctx.contracts as c}<article>
          <b>{c.package.id} · {c.package.label}</b>
          <p>{c.workspace} / {c.project} / {c.episode}</p>
          <small>{c.id}</small>{#each [...c.requirements, ...c.outputs, ...c.sources] as r}<p>
              {r.id} · {r.label} · {r.revision}
            </p>{/each}
        </article>{:else}<p>No compiled contracts supplied.</p>{/each}<button
        onclick={() => w.open('Blueprint intake')}>Import compiled contracts</button
      >
    {:else if init.name === 'Blueprint intake' || init.name === 'Revision ripple'}<label
        >{init.name === 'Blueprint intake'
          ? 'Compiled Blueprint JSON for Runway'
          : 'Revised contract from Blueprint'}<input
          type="file"
          aria-label="Blueprint JSON files"
          multiple={init.name === 'Blueprint intake'}
          accept=".json,application/json"
          onchange={(e) => read(e.currentTarget.files)}
        /></label
      >{#each next as c}<p>{c.package.label} · {c.id} · {c.outputs.length} outputs</p>{/each}
      {#if init.name === 'Blueprint intake'}<p>
          Open a schedule for the supplied packages. Each requirement receives a stable assignment
          reference and an initial estimate for producer review.
        </p>
        <button
          disabled={!next.length}
          onclick={() => w.run(() => w.loadContracts(next), 'Compiled references imported.')}
          >Open imported schedule</button
        >
      {:else}<button
          disabled={next.length !== 1}
          onclick={() =>
            w.run(() => (w.observed = w.repo.reviewSource(next[0])), 'New source observed.')}
          >Observe revision</button
        >{#if w.observed}<article>
            <b>{w.observed.classification}</b>
            <p>
              {w.observed.changed.join(', ') || 'Package metadata'} · directly linked {w.observed.direct.join(
                ', ',
              ) || 'None'}
            </p>
            <small
              >Downstream · {[
                ...new Set(w.observed.direct.flatMap((id) => relatives(w.p.edges, id))),
              ].join(', ') || 'None'}</small
            >
          </article>{/if}
        <label
          >Work package<select bind:value={pkg}
            >{#each w.ctx.contracts as c}<option value={c.package.id}>{c.package.label}</option
              >{/each}</select
          ></label
        >{#if current}<p>Captured · {w.p.pins[pkg]}</p>
          <p>Observed · {current.id}</p>
          <label>Impact review<input aria-label="Source impact review" bind:value={why} /></label
          ><button
            disabled={!why.trim() || w.p.pins[pkg] === current.id}
            onclick={() =>
              w.edit('Reassess ' + pkg + ' · ' + why, (p) => {
                p.pins[pkg] = current.id;
                p.assumptions.push(why);
              })}>Review updated source pin</button
          >{/if}{/if}
    {:else if init.name === 'Forecast review'}{#each w.ctx.actuals as a}<article>
          <b>{a.id} · observed {a.asOf}</b>
          <p>{hours(a.worked)} worked · {hours(a.remaining)} estimated remaining.</p>
        </article>{:else}<p>
          No supplied observations. The forecast uses approved placements.
        </p>{/each}
      <p>
        Projection uses the approved schedule, actual start and remaining work after the observation
        time.
      </p>
      <button
        disabled={!w.forecast}
        onclick={() => {
          const f = w.repo.forecast;
          if (f) {
            w.switch('Custom');
            w.edit('Explore the forecast in Custom', (p) => Object.assign(p, clone(f)));
          }
        }}>Explore forecast in Custom</button
      >
    {:else if init.name === 'Capacity snapshot'}<small
        >{w.ctx.resources.revision} · {w.ctx.fixture
          ? 'Local demonstration'
          : 'Supplied snapshot'}</small
      >{#each w.ctx.resources.rows as r}<p>
          {r.title} · {r.capacity} units · {r.calendar} · {r.capabilities.join(', ')}
        </p>{/each}<label
        >Resources snapshot JSON<textarea
          aria-label="Resource snapshot JSON"
          bind:value={json}
          oninput={() => (verifiedLegacyScope = false)}
          placeholder={JSON.stringify(
            {
              project: w.ctx.project,
              workspace: w.ctx.contracts[0]?.workspace ?? 'VAS',
              schemaVersion: 1,
              revision: 'resources-r1',
              stale: false,
              rows: [
                {
                  id: 'Editorial',
                  title: 'Editorial team',
                  calendar: 'Office',
                  capacity: 1,
                  capabilities: ['Editorial'],
                  bookings: [],
                },
              ],
            },
            null,
            2,
          )}></textarea></label
      >
      {#if legacyCapacity}<label
          ><input type="checkbox" bind:checked={verifiedLegacyScope} />I verified this legacy
          snapshot belongs to {w.ctx.contracts[0]?.workspace ?? 'VAS'} / {w.ctx.project}.</label
        >{/if}
      <button
        onclick={() =>
          updated(() => {
            const value = readCapacity(JSON.parse(json), w.ctx, verifiedLegacyScope);
            w.repo.ctx = { ...w.ctx, resources: value };
          }, 'Capacity snapshot imported.')}>Use supplied capacity</button
      >{#if w.p.capacityPin !== w.ctx.resources.revision}<button
          onclick={() =>
            w.edit(
              'Review capacity snapshot ' + w.ctx.resources.revision,
              (p) => (p.capacityPin = w.ctx.resources.revision),
            )}>Review capacity change</button
        >{/if}
    {:else if init.name === 'Export schedule'}<label
        >Approved baseline<select aria-label="Approved baseline" bind:value={saved}
          >{#each [...w.baselines].reverse() as s}<option value={s.id}>{s.author} · {s.id}</option
            >{/each}</select
        ></label
      ><label
        >Destination<select aria-label="Handoff destination" bind:value={destination}
          >{#each ['Schedule', 'Calendar', 'Readiness', 'Studio'] as dest}<option>{dest}</option
            >{/each}</select
        ></label
      >{#if b}<p>Local handoff preview · {b.at}</p>
        <pre>{payload}</pre>
        <button onclick={() => dl(payload, 'runway-' + destination + '-' + b.id)}
          >Download approved preview</button
        >{:else}<p>Approve a local revision to enable downstream previews.</p>{/if}<button
        onclick={() =>
          dl(
            JSON.stringify(
              {
                state: 'Unapproved scenario draft',
                plan: w.p,
                result: w.audit.result,
                findings: w.audit.problems,
              },
              null,
              2,
            ),
            'runway-scenario',
          )}>Download scenario draft</button
      >
    {:else if init.name === 'Revision history'}<h3>Approved baselines</h3>
      {#each [...w.baselines].reverse() as s}<article>
          <strong>{s.id} · {s.author}</strong>
          <p>{s.at} · {s.plan.revision} · {stamp(s.result.finish)} UTC</p>
          <details>
            <summary>Inspect frozen placements</summary>
            <pre>{JSON.stringify(
                s.result.rows.map((r) => ({
                  id: r.id,
                  start: stamp(r.start),
                  finish: stamp(r.finish),
                })),
                null,
                2,
              )}</pre>
          </details>
          <button
            onclick={() => updated(() => w.repo.restore(s.id), 'Restored as a new Custom draft.')}
            >Restore as draft</button
          >
        </article>{/each}
      <h3>Draft revisions</h3>
      {#each [...w.history].reverse() as r}<details>
          <summary>{r.reason}</summary>
          <pre>{JSON.stringify(r, null, 2)}</pre>
        </details>{:else}<p>No draft changes recorded.</p>{/each}
    {:else if init.name === 'Skill descriptors'}<p>
        Local planning examples from the Skills Map registry.
      </p>
      <label
        >Descriptor<select bind:value={descriptor} onchange={() => (skillPreview = false)}
          >{#each skillRows as s}<option value={s[0]}>{s[0]}</option>{/each}</select
        ></label
      >{@const registered = researchSkills.find(
        (s) => s.name === descriptor || s.id === descriptor || s.id === descriptor + '-skill',
      )}
      <p>
        {registered?.id ?? 'Unmapped descriptor'} · {skillRows.find(
          (s) => s[0] === descriptor,
        )?.[1]}
      </p>
      <button disabled={!registered || !w.task} onclick={() => (skillPreview = true)}
        >Preview advisory</button
      >{#if skillPreview && w.task}<article>
          <b>Simulated preparation allowance · {w.task.id}</b>
          <p>
            Explore a one-hour preparation allowance for this item and inspect the downstream date
            and capacity changes.
          </p>
          <button
            onclick={() =>
              w.edit('Review allowance · ' + descriptor, (p) => {
                const t = p.tasks.find((t) => t.id === w.id)!;
                t.minutes += 60;
                t.effort += 60;
                p.assumptions.push(descriptor + ' · one-hour local planning example');
              })}>Preview scenario change</button
          >
        </article>{/if}{/if}
    {#if w.error}<p class="rw-error" role="alert">{w.error}</p>{/if}
  </div>
  <footer><button onclick={() => w.close()}>Close</button></footer>
</dialog>
