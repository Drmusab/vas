<script lang="ts">
  import { reviewedFinding } from '$lib/strategy/assessment';
  import { modal } from '$lib/components/shared/modal';
  import {
    activeObjectives,
    identityKeys,
    guardKeys,
    audienceKeys,
    valueKeys,
    pillarKeys,
    pillarKinds,
    dimensions,
    edit,
    doctrine,
    ref,
    report,
    type Desk,
    type ChannelDoctrine,
    type StrategicObjective,
  } from '$lib/strategy/domain';
  import {
    approveObjective,
    calculateStrategicRevisionDiff,
    reviewDoctrine,
    validateChannelDoctrine,
    validateStrategicObjective,
  } from '$lib/strategy/doctrine';
  let { s, section, close }: { s: Desk; section: string; close: () => void } = $props();
  const sections = ['Identity', 'Audience', 'Value', 'Pillars', 'Guardrails', 'Review'];
  let doc = $derived(s.draft.doc),
    o = $derived(s.draft.objective),
    prior = $state('');
  function change(fn: (v: ChannelDoctrine) => void) {
    edit(s, (d) => fn(d.doc!));
  }
  function goal(fn: (v: StrategicObjective) => void) {
    edit(s, (d) => fn(d.objective!));
  }
  function approve() {
    const r = report(s, section === 'Objective' ? approveObjective(s) : reviewDoctrine(s, true));
    if (r.ok) close();
  }
</script>

{#snippet field(k: string, v: string, update: (v: string) => void)}
  <label
    >{k}<textarea rows="2" value={v} oninput={(e) => update(e.currentTarget.value)}
    ></textarea></label
  >
{/snippet}
<dialog use:modal onclose={close} aria-label="Editorial review">
  <header>
    <h2>
      {section === 'Objective' ? 'Strategic objective' : 'Doctrine revision'} · {section ===
      'Objective'
        ? o?.id
        : 'v' + doc?.revision}
    </h2>
    <button onclick={close}>Keep draft & close</button>
  </header>
  {#if section === 'Objective' && o}
    <p>Applies to {o.doctrine} · {o.status} · {o.id} v{o.revision}</p>
    <div class="st-fields">
      {#each ['title', 'outcome', 'baseline', 'criterion', 'owner', 'constraint', 'unit'] as const as k}{@render field(
          k,
          o[k],
          (v) => goal((x) => (x[k] = v)),
        )}{/each}
      <label
        >Target (optional)<input
          type="number"
          value={o.target ?? ''}
          oninput={(e) =>
            goal(
              (x) =>
                (x.target = e.currentTarget.value === '' ? null : e.currentTarget.valueAsNumber),
            )}
        /></label
      >
      <label
        >Review date<input
          type="date"
          value={o.due}
          onchange={(e) => goal((x) => (x.due = e.currentTarget.value))}
        /></label
      >
      <label
        >Audience<select
          value={o.audience}
          onchange={(e) => goal((x) => (x.audience = e.currentTarget.value))}
          >{#each doctrine(s).audiences as a}<option>{a.Name}</option>{/each}</select
        ></label
      >
      <label
        >Pillar<select
          value={o.pillar}
          onchange={(e) => goal((x) => (x.pillar = e.currentTarget.value))}
          >{#each doctrine(s).pillars.filter((p) => p.active) as p}<option value={p.id}
              >{p.Name}</option
            >{/each}</select
        ></label
      >
      <label
        >Dimension<select
          value={o.dimension}
          onchange={(e) => goal((x) => (x.dimension = e.currentTarget.value as typeof x.dimension))}
          >{#each dimensions as item}<option>{item}</option>{/each}</select
        ></label
      >
      <label
        >Priority<select
          value={o.priority}
          onchange={(e) => goal((x) => (x.priority = e.currentTarget.value as typeof x.priority))}
          >{#each ['High', 'Medium', 'Low'] as item}<option>{item}</option>{/each}</select
        ></label
      >
      <label
        >Horizon<select
          value={o.horizon}
          onchange={(e) => goal((x) => (x.horizon = e.currentTarget.value as typeof x.horizon))}
          >{#each ['Short', 'Medium', 'Long'] as item}<option>{item}</option>{/each}</select
        ></label
      >
    </div>
    {@const check = validateStrategicObjective(s, o)}
    <footer>
      <button
        onclick={() => {
          edit(s, (d) => (d.objective = null));
          close();
        }}>Discard draft</button
      ><span>{check.reason}</span><button class="st-primary" disabled={!check.ok} onclick={approve}
        >Approve objective</button
      >
    </footer>
  {:else if doc}
    <div class="st-row">
      {#each sections as item}<button
          aria-pressed={section === item}
          onclick={() => (section = item)}>{item}</button
        >{/each}
    </div>
    {#if section === 'Identity'}
      <div class="st-fields">
        {#each identityKeys as k}{@render field(k, doc.identity[k], (v) =>
            change((x) => (x.identity[k] = v)),
          )}{/each}
      </div>
    {:else if section === 'Audience'}
      <p>
        Intended profiles only. Update linked audience names in Value and review affected
        objectives.
      </p>
      {#each doc.audiences as a, i}<h3>Archetype {i + 1}</h3>
        <div class="st-fields">
          {#each audienceKeys as k}{@render field(k, a[k], (v) =>
              change((x) => (x.audiences[i][k] = v)),
            )}{/each}
        </div>{/each}
    {:else if section === 'Value'}
      <div class="st-fields">
        {#each valueKeys as k}{@render field(k, doc.value[k], (v) =>
            change((x) => (x.value[k] = v)),
          )}{/each}
      </div>
      <h3>Differentiation claims</h3>
      <p>
        Only reviewed, in-scope evidence can support a claim. Keep pending Research Lab citations
        unverified. <a href="/pre-production/research/sources-evidence">Research Lab ↗</a>
        <a href="/channels/competitors">Competitor observations ↗</a>
      </p>
      {@const finding = reviewedFinding(s)}
      {#each doc.claims as c, i}<div class="st-fields">
          <div>
            {@render field(c.label, c.text, (v) => change((x) => (x.claims[i].text = v)))}
            {#if finding}<button
                onclick={() =>
                  change(
                    (x) =>
                      (x.claims[i] = {
                        ...c,
                        text: finding.observation,
                        basis: 'Evidence-supported',
                        source: finding.id + ' ' + finding.revisionId,
                      }),
                  )}>Insert {finding.id} observation</button
              >{/if}
          </div>
          <label
            >Basis<select
              value={c.basis}
              onchange={(e) =>
                change((x) => (x.claims[i].basis = e.currentTarget.value as typeof c.basis))}
              >{#each ['Intended', 'Evidence-supported', 'Unverified', 'Contradicted'] as b}<option
                  >{b}</option
                >{/each}</select
            ></label
          >
          <label
            >Source reference<input
              value={c.source}
              oninput={(e) => change((x) => (x.claims[i].source = e.currentTarget.value))}
            /></label
          >
        </div>{/each}
    {:else if section === 'Guardrails'}
      <div class="st-fields">
        {#each guardKeys as k}<div>
            {@render field(k, doc.guards[k], (v) => change((x) => (x.guards[k] = v)))}
            <label
              ><input
                type="checkbox"
                checked={doc.hard.includes(k)}
                onchange={(e) =>
                  change(
                    (x) =>
                      (x.hard = e.currentTarget.checked
                        ? [...x.hard, k]
                        : x.hard.filter((g) => g !== k)),
                  )}
              />Hard constraint</label
            >
          </div>{/each}
      </div>
    {:else if section === 'Pillars'}
      <button
        onclick={() =>
          change((x) =>
            x.pillars.push({
              id: 'P' + (x.pillars.length + 1),
              Name: '',
              Purpose: '',
              'Audience value': '',
              Formats: '',
              Boundaries: '',
              Evidence: 'Pending review',
              kind: 'Experimental',
              priority: x.pillars.length + 1,
              active: true,
              objectives: [],
            }),
          )}>Add pillar</button
      >
      {#each doc.pillars as p, i}<details open={i >= doctrine(s).pillars.length}>
          <summary>{p.id} · {p.Name || 'New pillar'} · {p.active ? p.kind : 'Archived'}</summary>
          <div class="st-fields">
            {#each pillarKeys as k}{@render field(k, p[k], (v) =>
                change((x) => (x.pillars[i][k] = v)),
              )}{/each}
            <label
              >Kind<select
                value={p.kind}
                onchange={(e) =>
                  change((x) => (x.pillars[i].kind = e.currentTarget.value as typeof p.kind))}
                >{#each pillarKinds as k}<option>{k}</option>{/each}</select
              ></label
            >
            <label
              >Priority<input
                type="number"
                min="1"
                value={p.priority}
                oninput={(e) =>
                  change((x) => (x.pillars[i].priority = e.currentTarget.valueAsNumber || 0))}
              /></label
            >
            <label
              ><input
                type="checkbox"
                checked={p.active}
                onchange={(e) => change((x) => (x.pillars[i].active = e.currentTarget.checked))}
              />Active</label
            >
          </div>
          <div class="st-row">
            {#each activeObjectives(s) as a}<label
                ><input
                  type="checkbox"
                  checked={p.objectives.includes(a.id)}
                  onchange={(e) =>
                    change(
                      (x) =>
                        (x.pillars[i].objectives = e.currentTarget.checked
                          ? [...p.objectives, a.id]
                          : p.objectives.filter((v) => v !== a.id)),
                    )}
                />{a.title}</label
              >{/each}
          </div>
        </details>{/each}
    {:else}
      <label
        >Compare draft with<select bind:value={prior}
          ><option value="">Current revision</option>{#each s.history as item}<option
              >{ref(item)}</option
            >{/each}</select
        ></label
      >
      {#each calculateStrategicRevisionDiff(s.history.find((z) => ref(z) === prior) ?? doctrine(s), doc) as delta}
        <div class="st-line">
          <b>{delta.field}</b><span>{delta.before}</span><span class="st-good">{delta.after}</span>
        </div>{/each}
      <p>
        A new approval requires reassessment of existing objectives, decisions and pending handoffs.
      </p>
    {/if}
    {@const check = validateChannelDoctrine(s, doc)}
    <footer>
      <button
        onclick={() => {
          edit(s, (d) => (d.doc = null));
          close();
        }}>Discard draft</button
      ><span class:st-warn={!check.ok}>{check.reason}</span>
      {#if doc.status === 'Under Review' && section === 'Review'}<button
          class="st-primary"
          disabled={!check.ok}
          onclick={approve}>Approve doctrine</button
        >{:else}<button
          class="st-primary"
          onclick={() => {
            section = 'Review';
            report(s, reviewDoctrine(s));
          }}>Review changes</button
        >{/if}
    </footer>
  {/if}
</dialog>
