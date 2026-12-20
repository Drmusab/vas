<script lang="ts">
  import { ChartNoAxesCombined, ShieldCheck } from 'lucide-svelte';
  import {
    formats,
    topics,
    defaults,
    byId,
    ratioLabel,
    date,
    type Method,
  } from '$lib/channels/competitors/domain';
  import { freezeCohort } from '$lib/channels/competitors/benchmark';
  import { go, inspect, type Props } from '$lib/channels/competitors/selectors';
  import { can } from '$lib/channels/competitors/registry';
  let { c, m, d, small }: Props = $props();
  let method = $state<Method | null>(null),
    selectedOnly = $state(false);
  function freeze() {
    if (!method) return;
    const msg = freezeCohort(d, c, method, selectedOnly);
    c.notice = msg || 'Frozen ' + c.run + ' · prior results are preserved.';
    if (!msg) method = null;
  }
</script>

<section class="cp-card cp-bench">
  <div class="cp-row">
    <h2><ChartNoAxesCombined />Benchmark Lab</h2>
    {#if small}<button class="push" onclick={() => go(c, 'Benchmarks')}
        >Match set · {m.run?.cohort.id ?? 'Build'}</button
      >
    {:else}<button
        class="primary push"
        onclick={() => {
          method = { ...(m.run?.cohort.method ?? defaults()) };
          selectedOnly = c.selection.length > 0;
        }}>Create cohort</button
      >{/if}
  </div>
  {#if !small && method}
    <form
      class="cp-panel"
      onsubmit={(e) => {
        e.preventDefault();
        freeze();
      }}
    >
      <div class="cp-fields">
        <label
          >Platform<select bind:value={method.platform}
            ><option>youtube</option><option>tiktok</option></select
          ></label
        >
        <label
          >Metric definition<select bind:value={method.metric}
            ><option>YT.views.v1</option><option>TT.plays.v1</option><option>YT.plays.v2</option
            ></select
          ></label
        >
        <label
          >Format<select aria-label="Cohort format" bind:value={method.format}
            ><option value="">Match per item</option>{#each formats as f}<option>{f}</option
              >{/each}</select
          ></label
        >
        <label
          >Topic<select aria-label="Cohort topic" bind:value={method.topic}
            ><option value="">Match per item</option>{#each topics as t}<option>{t}</option
              >{/each}</select
          ></label
        >
        <label
          >Locale<select bind:value={method.locale}
            ><option>EN · US</option><option>AR · Gulf</option></select
          ></label
        >
        <label>Age in hours<input type="number" min="1" required bind:value={method.age} /></label>
        <label
          >Tolerance ± hours<input
            type="number"
            min="0"
            required
            bind:value={method.tolerance}
          /></label
        >
        <label
          >Minimum sample<input
            aria-label="Minimum sample"
            type="number"
            min="1"
            required
            bind:value={method.minimum}
          /></label
        >
        <label
          >Promotion<select bind:value={method.promotion}
            ><option>Organic</option><option>Paid</option></select
          ></label
        >
        <label
          >Count window<select bind:value={method.window}
            ><option>Since publication</option><option>Last 24 hours</option></select
          ></label
        >
        <label
          >Baseline<select bind:value={method.baseline}
            ><option>Channel</option><option>Cohort</option></select
          ></label
        >
        <label>Negative ≤<input type="number" step=".01" required bind:value={method.low} /></label>
        <label>Positive ≥<input type="number" step=".01" required bind:value={method.high} /></label
        >
      </div>
      <label
        ><input type="checkbox" bind:checked={selectedOnly} /> Only checked profiles in scope ({c
          .selection.length} checked)</label
      >
      <p>
        Capture tracked profiles and observations under the current filters. Permission checks
        always apply. Thresholds are illustrative.
      </p>
      <div class="cp-row">
        <button type="button" onclick={() => (method = null)}>Cancel</button><button class="primary"
          >Freeze benchmark</button
        >
      </div>
    </form>
  {/if}
  {#if m.run}
    {@const b = m.run.cohort.method}
    {#if !small}<div class="cp-panel">
        <b>{m.run.cohort.id} · {m.run.cohort.methodRef} · {date(m.run.cohort.at)}</b>
        <p>
          {b.platform} · {b.metric} · {b.format || 'Match by format'} · {b.topic ||
            'Match by topic'} · {b.locale} · {b.promotion} · {b.window} · {b.age} ± {b.tolerance} h ·
          ≥ {b.minimum} per {b.baseline} · negative ≤ {b.low}× · positive ≥ {b.high}×
        </p>
        <p>
          {m.run.cohort.filters.days} day snapshot · {m.run.cohort.owners.length} profiles. Current filters
          narrow the visible results. Create a cohort to recalculate.
        </p>
      </div>{/if}
    <div class:cp-match={small}>
      {#if small}<div class="cp-gate">
          <h3><ShieldCheck />Comparability</h3>
          <span>{b.platform} · {b.format || 'Matched'}</span><span
            >{b.age} ± {b.tolerance} hours</span
          ><span>Minimum n = {b.minimum}</span>
          <strong class="good">{m.eligible.length} eligible</strong>
          <strong class="amber">{m.results.length - m.eligible.length} held</strong>
          <button onclick={() => go(c, 'Benchmarks')}>Inspect gates</button>
        </div>{/if}
      <div class="cp-scroll" class:cp-allrows={!small}>
        <table>
          <thead
            ><tr
              ><th>{small ? 'Competitor' : 'Subject'}</th><th>Views</th><th>Median</th><th>n</th><th
                >Relative</th
              >{#if !small}<th>Status</th><th>Gate</th>{/if}</tr
            ></thead
          >
          <tbody
            >{#each small ? m.eligible.slice(0, 6) : m.results as r}
              {@const o = byId(c, r.subject)!}
              {@const shown = can(c, o, 'display')}
              <tr class:chosen={m.row?.subject === r.subject}
                ><td
                  ><button
                    class="cp-text"
                    aria-label={'Inspect ' + r.subject}
                    onclick={() => inspect(c, r.subject)}
                    >{small
                      ? m.people.find((x) => x.id === o.owner)?.displayName.split(' ')[0] +
                        (o.id === 'LOCAL' ? ' · local' : '')
                      : r.subject}</button
                  ></td
                >
                <td>{shown && o.views !== null ? o.views.toLocaleString('en-US') : '—'}</td><td
                  >{r.median?.toLocaleString('en-US') ?? '—'}</td
                ><td>{r.refs.length}</td>
                <td
                  class:good={r.classification === 'Positive'}
                  class:amber={r.classification === 'Negative'}
                  >{ratioLabel(r)}{#if r.ratio !== null}<div class="cp-bar">
                      <i style:width={Math.min(100, r.ratio * 28) + '%'}></i>
                    </div>{/if}</td
                >
                {#if !small}<td>{r.status}</td><td
                    >{r.reasons.map((x) => x.code).join(' · ') || r.classification}</td
                  >{/if}</tr
              >
            {:else}<tr><td colspan="5">No qualifying samples in view</td></tr>{/each}</tbody
          >
        </table>
      </div>
    </div>
    {#if !small && m.row}
      {@const r = m.row}
      {@const o = byId(c, r.subject)!}
      <div class="cp-panel">
        <h3>{r.subject} · {r.classification} · {ratioLabel(r)} · computation {r.permission}</h3>
        {#if can(c, o, 'display')}<p>
            {o.title} · {o.ref} · {o.metric} · {o.topic} · {o.locale} · {o.promotion}
          </p>
          <p>
            Published {date(o.published)} · observed {date(o.observed)} at {o.age} h · {o.source} · {o.policy}
          </p>{/if}
        {#each r.reasons as reason}<p class="amber">{reason.code} · {reason.explanation}</p>
        {:else}<p>
            Observed public views / median of {r.refs.length} other matched publications. Range {r.range?.join(
              ' – ',
            )} views. Small synthetic samples cannot demonstrate causality.
          </p>{/each}
        <details>
          <summary
            >Baseline evidence · {r.refs.length} included, {r.excluded.length} excluded</summary
          >
          {#each r.refs as id}{@const item = byId(c, id)}{#if item && can(c, item, 'display')}<p>
                {id} · {item.ref} · {item.views} views · {date(item.observed)} · {item.age}h · {item.policy}
              </p>{:else}<p>{id} · unavailable</p>{/if}{/each}
          <p>Excluded · {r.excluded.join(', ') || 'None'}</p>
        </details>
        <div class="cp-row">
          <button onclick={() => go(c, 'Evidence & Handoffs')}>Source policy</button><button
            onclick={() => go(c, 'Outliers')}>Inspect outliers</button
          >
        </div>
      </div>
    {/if}
  {:else}<p>No frozen benchmarks. Add tracked profiles with permitted evidence to begin.</p>{/if}
</section>
