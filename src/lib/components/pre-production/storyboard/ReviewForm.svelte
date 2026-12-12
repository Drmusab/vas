<script lang="ts">
  import { untrack } from 'svelte';
  import {
    clone,
    emptyPanel,
    representations,
    rights,
    materials,
    continuityFields,
    reviews,
    triggers,
    locate,
    type Review,
  } from '$lib/storyboard/models';
  import {
    continuity,
    coverage,
    freshness,
    refreshAnchor,
    resolveContinuity,
    resolution,
    review,
    receipt,
    touch,
    status,
  } from '$lib/storyboard/planning';
  import type { StoryboardWorkspace } from '$lib/storyboard/workspace.svelte';
  let { w }: { w: StoryboardWorkspace } = $props();
  const init = untrack(() => w.panel ?? emptyPanel('', ''));
  let passport = $state(clone(init.truth)),
    meta = $state(clone(init.continuity)),
    material = $state(init.readiness),
    need = $state(init.need),
    acq = $state(init.acquisition),
    reason = $state(''),
    decision = $state<Review>('In review'),
    layer = $state<'Script' | 'Beat' | 'Moment'>('Script'),
    coverageId = $state(''),
    srcId = $state(untrack(() => w.sources[1]?.id ?? w.sources[0]?.id ?? '')),
    trigger = $state<(typeof triggers)[number]>('Text changed');
  const labels: Record<string, string> = {
    enter: 'Entry edge',
    exit: 'Exit edge',
    subject: 'Character / subject',
    position: 'Subject position',
    prop: 'Prop',
    costume: 'Costume',
    lighting: 'Lighting',
    style: 'Visual style',
    movement: 'Camera movement',
    geography: 'Geography',
    time: 'Time of day',
    setting: 'Setting',
    graphics: 'Graphic language',
  };
  let gaps = $derived(continuity(w.b)),
    items = $derived(coverage(w.b, w.sources, layer)),
    affected = $derived(w.panels.filter((p) => p.anchors.some((a) => a.source.id === srcId))),
    current = $derived(w.sources.find((s) => s.id === srcId));
  function done(ok: boolean) {
    if (ok) w.close();
  }
</script>

{#if w.dialog === 'Visual truth passport' && w.panel}<h3>{w.panel.title}</h3>
  <small
    >{w.panel.asset || 'No asset reference'} · {w.b.refs.find((r) => r.id === w.panel?.asset)
      ?.provenance ?? 'Unassessed'}</small
  >
  <div class="sb-two">
    <label
      >Representation<select aria-label="Representation" bind:value={passport.representation}
        >{#each representations as v}<option>{v}</option>{/each}</select
      ></label
    ><label
      >Rights status<select aria-label="Rights status" bind:value={passport.rights}
        >{#each rights as v}<option>{v}</option>{/each}</select
      ></label
    >
  </div>
  <label
    >Evidence reference review<select aria-label="Evidence review" bind:value={passport.evidence}
      >{#each ['Not assessed', 'Needs review', 'Reviewed'] as v}<option>{v}</option>{/each}</select
    ></label
  >
  <label>Source / provenance note<textarea bind:value={passport.sourceNote}></textarea></label
  ><label
    >Editorial disclosure<textarea aria-label="Disclosure" bind:value={passport.disclosure}
    ></textarea></label
  >
  <p>Intended use · {w.panel.intent}</p>
  {#each w.panel.anchors as a}<small
      >{a.source.id} · {a.source.revision} · {a.source.claims.join(', ') ||
        'No claim reference'}</small
    >{/each}
  <button
    class="sb-primary"
    onclick={() =>
      done(
        w.edit((p, b) => {
          p.truth = clone($state.snapshot(passport));
          touch(b, p);
        }),
      )}>Save passport</button
  >
{:else if w.dialog === 'Visual coverage'}<label
    >Coverage layer<select
      aria-label="Coverage layer"
      bind:value={layer}
      onchange={() => (coverageId = '')}
      >{#each ['Script', 'Beat', 'Moment'] as v}<option>{v}</option>{/each}</select
    ></label
  >{#each items as row}<article class:highlight={coverageId === row.id}>
      <button
        onclick={() => {
          coverageId = row.id;
          w.highlighted = row.panels;
          if (row.panels.length) w.select(row.panels[0]);
        }}>{row.id} · {row.state}</button
      >
      <div class="sb-actions">
        {#each row.panels as id}<button
            onclick={() => {
              w.resetFilters();
              w.select(id);
              w.close();
            }}>Inspect {id}</button
          >{/each}
      </div>
      {#if coverageId === row.id && layer === 'Script'}<p>
          {w.sources.find((s) => s.id === row.id)?.text}
        </p>{/if}{#if layer === 'Script' && !row.panels.length}<button
          onclick={() =>
            w.change((b) => {
              b.free = b.free.includes(row.id)
                ? b.free.filter((x) => x !== row.id)
                : [...b.free, row.id];
            })}
          >{w.b.free.includes(row.id) ? 'Require visual planning' : 'Plan voiceover only'}</button
        >{/if}
    </article>{:else}<p>No references in this layer.</p>{/each}
  <p>
    Unlinked frames · {w.panels
      .filter((p) => !p.anchors.length)
      .map((p) => p.id)
      .join(', ') || 'None'}
  </p>
{:else if w.dialog === 'Continuity settings' && w.panel}<h3>{w.panel.title}</h3>
  <div class="sb-two">
    {#each continuityFields as field}<label
        >{labels[field]}{#if field === 'enter' || field === 'exit'}<select
            aria-label={labels[field]}
            bind:value={meta[field]}
            ><option value="">Unspecified</option><option>Left</option><option>Right</option
            ></select
          >{:else}<input aria-label={labels[field]} bind:value={meta[field]} />{/if}</label
      >{/each}
  </div>
  <button
    class="sb-primary"
    onclick={() =>
      done(
        w.edit((p, b) => {
          p.continuity = clone($state.snapshot(meta));
          touch(b, p);
        }),
      )}>Save continuity</button
  >
{:else if w.dialog === 'Continuity review'}<p>
    Checks compare adjacent frame metadata within each sequence.
  </p>
  <label>Review reason<input aria-label="Continuity reason" bind:value={reason} /></label
  >{#each gaps as warn}{@const prev = resolution(w.b, warn)}
    <article>
      <b>{warn.panel} · {warn.message}</b>
      <p>{prev ? prev.state + ' · ' + prev.reason : 'Open'}</p>
      <div class="sb-actions">
        {#each ['Confirmed', 'Intentional', 'Dismissed', 'Reopened'] as action}<button
            onclick={() =>
              w.change((b) =>
                resolveContinuity(
                  b,
                  warn,
                  action as 'Confirmed' | 'Intentional' | 'Dismissed' | 'Reopened',
                  reason,
                ),
              )}>{action}</button
          >{/each}<button
          onclick={() => {
            w.select(warn.panel);
            w.open('Continuity settings');
          }}>Plan local repair</button
        >
      </div>
    </article>{:else}<p>No conflicts in the current continuity metadata.</p>{/each}
{:else if w.dialog === 'Script ripple'}<p>
    Compare a simulated upstream revision with the script passages captured by each frame.
  </p>
  <label
    >Source block<select aria-label="Ripple source" bind:value={srcId}
      >{#each w.sources as s}<option value={s.id}>{s.id}</option>{/each}</select
    ></label
  >{#if current}<p dir="auto">{current.text}</p>
    <small
      >Current · {current.revision} · {current.beats.join(', ')} · {current.seconds.toFixed(
        1,
      )}s</small
    >
    <div class="sb-actions">
      <select aria-label="Fixture change" bind:value={trigger}
        >{#each triggers as t}<option>{t}</option>{/each}</select
      ><button disabled={!current.available} onclick={() => w.advanceSource(srcId, trigger)}
        >Simulate source revision</button
      >
    </div>
    <label>Review rationale<input aria-label="Ripple reason" bind:value={reason} /></label
    >{#each affected as p}{@const a = p.anchors.find((a) => a.source.id === srcId)!}
      <article>
        <strong>{p.id} · {p.title} · {freshness(a, w.sources)}</strong>
        <p>{a.source.text}</p>
        <small
          >Captured · {a.source.revision} · {a.source.beats.join(', ')} · {a.source.seconds.toFixed(
            1,
          )}s</small
        >{#if freshness(a, w.sources) !== 'Current'}<p>
            {current.change === 'Duration changed'
              ? 'Timing recheck'
              : current.change === 'Claim changed'
                ? 'Claim / truth review'
                : current.change === 'Block removed'
                  ? 'Reference missing'
                  : current.change === 'Text changed'
                    ? 'Text refresh suggested'
                    : 'Visual intent recheck'}
          </p>
          <button
            onclick={() =>
              w.change((b) => refreshAnchor(b, locate(b, p.id).panel, a.id, w.sources, reason))}
            >{current.available ? 'Acknowledge' : 'Detach'} {p.id}</button
          >{/if}
      </article>{:else}<p>No frames cite this block.</p>{/each}{:else}<p>
      No upstream script supplied.
    </p>{/if}
{:else if w.dialog === 'Material ledger'}<div class="sb-ledger">
    {#each w.panels as p}<button
        class:active={p.id === w.panelId}
        onclick={() => {
          w.select(p.id);
          material = p.readiness;
          need = p.need;
          acq = p.acquisition;
        }}>{p.id} · {p.title}<small>{p.readiness}</small></button
      >{/each}
  </div>
  {#if w.panel}<h3>{w.panel.title}</h3>
    <label
      >Readiness<select aria-label="Material readiness" bind:value={material}
        >{#each materials as v}<option>{v}</option>{/each}</select
      ></label
    ><label
      >Required visual material<input aria-label="Material requirement" bind:value={need} /></label
    ><label>Acquisition plan<input bind:value={acq} /></label><small
      >Reference · {w.panel.asset || 'Missing'} · rights {w.panel.truth.rights}</small
    ><button
      onclick={() =>
        done(
          w.edit((p, b) => {
            p.need = need;
            p.acquisition = acq;
            p.readiness = material;
            touch(b, p);
          }),
        )}>Save material plan</button
    >{/if}
{:else if w.dialog === 'Panel review' && w.panel}<h3>{w.panel.id} · {w.panel.title}</h3>
  <p>Editorial status · {status(w.panel, w.sources)}</p>
  {#each w.openWarnings.filter((x) => x.panel === w.panelId) as warn}<small
      >{warn.category} · {warn.message}</small
    >{/each}<label
    >Decision<select aria-label="Panel decision" bind:value={decision}
      >{#each reviews.filter((v) => v !== 'Stale') as v}<option>{v}</option>{/each}</select
    ></label
  ><label
    >Editorial reason<textarea aria-label="Review reason" bind:value={reason}></textarea></label
  >
  <div class="sb-actions">
    <button
      class="sb-primary"
      onclick={() => done(w.edit((p, b) => review(b, p, decision, reason, w.sources)))}
      >Record decision</button
    ><button
      onclick={() => {
        if (w.edit((p, b) => receipt(b, p, p.review, 'Note', reason))) reason = '';
      }}>Add note</button
    >
  </div>
  <details>
    <summary>Decision history</summary
    >{#each w.b.receipts.filter((e) => e.target === w.panelId) as e}<article>
        <b>{e.before} → {e.after}</b>
        <p>{e.reason}</p>
        <small>{e.reviewer} · {e.at} · {e.panelRevision} · {e.revision}</small>
      </article>{:else}<p>No local decisions yet.</p>{/each}
  </details>{/if}
