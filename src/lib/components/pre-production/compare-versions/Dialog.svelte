<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { advisors, skills, provenance } from '$lib/compare-versions/fixtures';
  import type { CompareWorkspace } from '$lib/compare-versions/workspace.svelte';
  import { promiseDelta } from '$lib/compare-versions/compare';
  import type { Decision, Resolution } from '$lib/compare-versions/models';
  import Inspector from './Inspector.svelte';
  let { w }: { w: CompareWorkspace } = $props();
  let dialog: HTMLDialogElement;
  const initial = untrack(() => ({
    mode: w.detail as Decision['status'],
    version: w.versions.find((v) => v.id === w.detail),
    defaults: w.defaults,
    base: w.session.mergeBase,
    other: w.session.alternate,
    left: w.group?.left[0] ?? '',
    right: w.group?.right[0] ?? '',
    text: w.right[0]?.text ?? '',
  }));
  let mode = $state(initial.mode),
    note = $state(''),
    name = $state(''),
    replace = $state(false),
    destination = $state('Script'),
    draft = $state(initial.text),
    custom = $state(false),
    base = $state(initial.base || initial.defaults[0]),
    other = $state(initial.other || initial.defaults[1]),
    old = $state(initial.left),
    target = $state(initial.right),
    choice = $state<Resolution['choice']>('Use A'),
    resolutionText = $state(''),
    receiptId = $state('');
  const verdicts: Decision['status'][] = [
    'Accepted',
    'Rejected',
    'Deferred',
    'Needs review',
    'Request verification',
  ];
  onMount(() => {
    const prior = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => prior?.focus();
  });
  function close() {
    dialog.close();
    w.dialog = '';
    w.error = '';
  }
  function save() {
    if (w.review(mode, note, custom ? draft : undefined)) close();
  }
  function download() {
    const result = {
      schemaVersion: 1,
      mode: 'Local comparison review',
      project: w.project,
      revisionIds: [w.a.revision, w.b.revision],
      snapshots: w.versions,
      session: w.session,
      alignments: w.comparison.groups,
      changes: w.all,
      merge: w.merge,
      previousSessions: w.archive,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'vas-comparison-' + w.session.id + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    w.message = 'Exported the review JSON.';
    close();
  }
</script>

<dialog
  class="cv-dialog"
  class:drawer={w.dialog === 'Change Inspector'}
  bind:this={dialog}
  aria-labelledby="cv-title"
  oncancel={(e) => {
    e.preventDefault();
    close();
  }}
  onkeydown={(e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  }}
>
  <header>
    <div>
      <small>VERSION REVIEW · {w.session.id}</small>
      <h2 id="cv-title">{w.dialog}</h2>
    </div>
    <button aria-label="Close comparison dialog" onclick={close}>✕</button>
  </header>
  <div class="cv-dialog-body">
    {#if w.dialog === 'Review change' && w.change}
      <h3>{w.change.summary}</h3>
      <p>
        {w.change.layer} · {w.change.kind} · {w.change.left.join(', ') || w.change.right.join(', ')}
      </p>
      <div class="cv-pair">
        <article>
          <small>{w.sideA}</small>
          <p dir="auto">{w.change.before || 'Absent'}</p>
        </article>
        <article>
          <small>{w.sideB}</small>
          <p dir="auto">{w.change.after || 'Absent'}</p>
        </article>
      </div>
      {#if w.change.warning}<p class="cv-notice">
          {w.change.warning.basis} · {w.change.warning.explanation}
          {w.change.warning.uncertainty}
          {w.change.warning.action}
        </p>{/if}
      <label
        >Decision<select aria-label="Review verdict" bind:value={mode}
          >{#each [...verdicts, ...(w.change.warning ? ['Confirmed shift', 'Dismissed'] : [])] as status}<option
              >{status}</option
            >{/each}</select
        ></label
      >
      {#if w.change.layer === 'Textual'}<label class="cv-inline"
          ><input type="checkbox" bind:checked={custom} />Propose revised wording for this excerpt</label
        >{#if custom}<label
            >Local wording proposal<textarea
              aria-label="Revised wording"
              dir="auto"
              bind:value={draft}></textarea></label
          >{/if}{/if}
      <label
        >Editorial rationale<textarea
          aria-label="Editorial rationale"
          bind:value={note}
          placeholder="Explain the decision and any evidence still required."></textarea></label
      >
      <button class="cv-accent" onclick={save}>Record decision</button>
    {:else if w.dialog === 'Create snapshot'}
      <p>Freeze a copy of {w.label(w.b.id)} for this session.</p>
      <label
        >Snapshot label<input
          aria-label="Snapshot label"
          bind:value={name}
          maxlength="100"
        /></label
      ><label class="cv-inline"
        ><input type="checkbox" bind:checked={replace} />Mark this copy as a successor to the
        candidate</label
      ><small
        >A successor marks the current review stale. Previous decisions stay attached to their
        original revisions.</small
      ><button
        class="cv-accent"
        onclick={() => {
          if (w.snapshot(name, replace)) close();
        }}>Create local snapshot</button
      >
    {:else if w.dialog === 'Snapshot details' && initial.version}{@const v = initial.version}
      <h3>{w.label(v.id)}</h3>
      <p>{v.units.length} narrative units · {v.module} · schema {v.schemaVersion}</p>
      {#if !w.blind}<dl class="cv-props">
          {#each [['Revision', v.revision], ['Author', v.author], ['Created', v.createdAt], ['Status', v.status], ['Parents', v.parents
                .map((id) => w.label(id))
                .join(', ') || 'Root snapshot']] as row}<div>
              <dt>{row[0]}</dt>
              <dd>{row[1]}</dd>
            </div>{/each}
        </dl>{/if}
      <p>Selecting a new pair archives the current decisions.</p>
      <div class="cv-actions">
        <button
          disabled={v.id === w.a.id || v.id === w.b.id}
          onclick={() => {
            w.pair(v.id, w.b.id);
            close();
          }}>Use as {w.sideA}</button
        ><button
          disabled={v.id === w.a.id || v.id === w.b.id}
          onclick={() => {
            w.pair(w.a.id, v.id);
            close();
          }}>Use as {w.sideB}</button
        >
      </div>
    {:else if w.dialog === 'Entity alignment' && w.group}<h3>{w.group.method}</h3>
      <p>{w.group.reason}</p>
      <p>{w.group.left.join(' + ') || 'Absent'} → {w.group.right.join(' + ') || 'Absent'}</p>
      {#if w.group.unresolved}<label
          >Original unit<select bind:value={old}
            >{#each w.group.left as id}<option>{id}</option>{/each}</select
          ></label
        ><label
          >Proposed match<select bind:value={target}
            >{#each w.group.right as id}<option>{id}</option>{/each}<option value="unmatched"
              >No match</option
            ></select
          ></label
        ><label
          >Alignment rationale<textarea aria-label="Alignment rationale" bind:value={note}
          ></textarea></label
        ><button
          onclick={() => {
            if (w.map(old, target, note)) close();
          }}>Confirm correspondence</button
        >{/if}
    {:else if w.dialog === 'Adoption plan'}
      <h3>
        {w.stale
          ? 'Stale review'
          : w.plan.issues.length
            ? 'Adoption plan needs review'
            : 'Adoption Plan Ready — Preview Only'}
      </h3>
      <p>
        {w.sideA} → {w.sideB}. Accepted structural and wording decisions are applied separately to a
        local copy.
      </p>
      {#each w.plan.issues as issue}<p class="cv-error">
          {issue}
        </p>{/each}{#each w.plan.warnings as warning}<p class="cv-notice">{warning}</p>{/each}
      <h4>Selected changes</h4>
      {#each w.plan.accepted as c}<p>
          {c.summary} · {c.left.join(', ') || c.right.join(', ')} · {w.session.review.decisions[
            c.id
          ].rationale}
        </p>{:else}<p>No accepted changes yet.</p>{/each}
      <details open>
        <summary>Resulting sequence and wording</summary>
        <ol>
          {#each w.plan.working.units as u}<li>
              <strong>{u.id} · {u.title}</strong>
              <p dir="auto">{u.text}</p>
            </li>{/each}
        </ol>
      </details>
      <label
        >Handoff destination<select aria-label="Handoff destination" bind:value={destination}
          >{#each ['Script', 'Narrative Structure', 'Research Lab', 'Storyboard', 'Studio', 'Story Diagnostics'] as item}<option
              >{item}</option
            >{/each}</select
        ></label
      >
      <label
        >Handoff rationale<textarea aria-label="Handoff rationale" bind:value={note}
        ></textarea></label
      ><button
        disabled={w.plan.issues.length > 0 || w.stale}
        class="cv-accent"
        onclick={() => {
          if (w.handoff(destination, note)) {
            receiptId = w.session.receipts.at(-1)!.id;
            w.open('Adoption receipt', receiptId);
          }
        }}>Create handoff preview</button
      >
    {:else if w.dialog === 'Adoption receipt'}{@const r = [w.session, ...w.archive]
        .flatMap((s) => s.receipts)
        .find((r) => r.id === w.detail)}{#if r}<h3>{r.status}</h3>
        <p>{r.id} · {r.destination} · {r.accepted.length} accepted changes</p>
        <p>{r.rationale}</p>
        {#if !w.blind}<small>{r.reviewer} · {r.createdAt}</small>{/if}
        {#if !w.blind}<p>Source revisions · {r.sourceRevisions.join(' → ')}</p>{/if}
        <details>
          <summary>Decisions, warnings and intended sequence</summary>
          <ul>
            {#each Object.entries(r.decisions) as [id, d]}<li>
                {id} · {d.status} · {d.rationale}
              </li>{/each}
          </ul>
          {#each r.warnings as warning}<p>{warning}</p>{/each}
          <ol>
            {#each r.units as u}<li>{u.id} · {u.title}</li>{/each}
          </ol>
        </details>{/if}
    {:else if w.dialog === 'Three-way compare'}
      <p>
        Select a declared common ancestor and compare two distinct descendants. Branch A is the
        current candidate.
      </p>
      <div class="cv-form-row">
        <label
          >Common ancestor<select aria-label="Common ancestor" bind:value={base}
            ><option value="">Choose a base</option>{#each w.versions as v}<option value={v.id}
                >{w.label(v.id)}</option
              >{/each}</select
          ></label
        ><label
          >Branch B<select aria-label="Merge branch B" bind:value={other}
            ><option value="">Choose a branch</option
            >{#each w.versions.filter((v) => v.id !== w.b.id) as v}<option value={v.id}
                >{w.label(v.id)}</option
              >{/each}</select
          ></label
        >
      </div>
      <button disabled={!base || !other} onclick={() => w.mergeStart(base, other)}
        >Calculate branch differences</button
      >
      {#if w.merge}<h3>Merge plan · {w.merge.conflicts.length} conflicts</h3>
        {#each w.merge.conflicts as c}<button
            class="cv-list-row"
            onclick={() => w.open('Resolve conflict', c.id)}
            ><strong>{c.unit} · {c.field}</strong><span>{c.type}</span><b
              >{w.session.review.resolutions[c.id]?.choice ?? 'Unresolved'}</b
            ></button
          >{:else}<p>All proposed field changes are compatible.</p>{/each}
        <details>
          <summary>Proposed field values ({w.merge.patches.length})</summary
          >{#each w.merge.patches as p}<article>
              <strong>{p.unit} · {p.field} · {p.origin}</strong>
              <p dir="auto">{p.value || 'Awaiting reviewer selection.'}</p>
            </article>{/each}
        </details>{/if}
    {:else if w.dialog === 'Resolve conflict'}{@const c = w.merge?.conflicts.find(
        (c) => c.id === w.detail,
      )}{#if c}<h3>{c.unit} · {c.type}</h3>
        <div class="cv-triple">
          {#each [['Base', c.base], ['Branch A', c.a], ['Branch B', c.b]] as side}<article>
              <strong>{side[0]}</strong>
              <p dir="auto">{side[1]}</p>
            </article>{/each}
        </div>
        <label
          >Local resolution<select aria-label="Conflict resolution" bind:value={choice}
            >{#each ['Use A', 'Use B', 'Keep base', 'Manual draft', 'Defer'] as v}<option
                >{v}</option
              >{/each}</select
          ></label
        >{#if choice === 'Manual draft'}<label
            >Resolution draft<textarea bind:value={resolutionText}></textarea></label
          >{/if}<label
          >Resolution rationale<textarea aria-label="Conflict rationale" bind:value={note}
          ></textarea></label
        ><button
          onclick={() => {
            if (w.resolve(c.id, choice, resolutionText, note)) w.open('Three-way compare');
          }}>Record resolution</button
        >{/if}
    {:else if w.dialog === 'Session history'}
      {#each [w.session, ...[...w.archive].reverse()] as s}<article>
          <h3>{s.id} · {s.id === w.session.id ? 'Active' : 'Archived pair'}</h3>
          {#if !w.blind}<small>{w.label(s.baseline)} → {w.label(s.candidate)} · {s.createdAt}</small
            >{/if}
          <ul>
            {#each s.events as e}<li>
                <strong>{e.from} → {e.to}</strong> · {e.target}
                <p>{e.rationale}</p>
                {#if !w.blind}<small>{e.reviewer} · {e.at}</small>{/if}
              </li>{:else}<li>No decisions recorded.</li>{/each}
          </ul>
          {#each s.receipts as r}<button onclick={() => w.open('Adoption receipt', r.id)}
              >{r.id} · {r.status}</button
            >{/each}
        </article>{/each}
    {:else if w.dialog === 'Narrative promise'}<h3>{promiseDelta(w.a, w.b)}</h3>
      <div class="cv-pair">
        {#each [w.a, w.b] as v, i}<article>
            <strong>{i ? w.sideB : w.sideA}</strong>
            <p dir="auto">{v.promise}</p>
            <small
              >Payoff {v.payoff} · position {v.units.findIndex((u) => u.id === v.payoff) + 1 ||
                'missing'}</small
            >
          </article>{/each}
      </div>
    {:else if w.dialog === 'Reference details'}{#each [w.left, w.right] as units, i}<h3>
          {i ? w.sideB : w.sideA}
        </h3>
        {#each units.flatMap((u) => u.refs).filter((r) => r.target === w.detail) as r}<p>
            {r.owner} · {r.label} · {r.target} · captured r{r.version} / fixture r{r.current}
          </p>
          <small>{r.available ? 'Available fixture reference' : 'Unresolved reference'}</small
          >{:else}<p>Reference absent on this side.</p>{/each}{/each}
      <p>
        A retained source reference requires fresh review if the associated claim wording changes.
      </p>
    {:else if w.dialog === 'Provenance'}{@const record = provenance(w.project, w.detail)}
      {#if record}<small>{record.kind} · {w.detail}</small>
        <h3>{record.title}</h3>
        <p>{record.detail}</p>
        <small>Diagnostics fixture · {record.revision} · {record.status}</small>{:else}<p>
          Origin record unavailable.
        </p>{/if}
      <a href="/pre-production/story/story-diagnostics">Open Story Diagnostics ↗</a>
    {:else if w.dialog === 'Skill descriptor'}{@const s = skills.find(
        (s) => s.id === w.detail,
      )}{#if s}<h3>{s.id}</h3>
        <p>{s.description}</p>
        <dl class="cv-props">
          {#each [['Registry', s.status], ['Role', s.role], ['Layer', s.layer], ['Inputs', s.input], ['Sample recommendation', s.example]] as row}<div
            >
              <dt>{row[0]}</dt>
              <dd>{row[1]}</dd>
            </div>{/each}
        </dl>
        <p>Demo descriptor · execution unavailable.</p>{/if}
    {:else if w.dialog === 'Comparison advisor' && w.change}{@const advisor =
        advisors[Number(w.detail)]}
      <h3>{advisor[0]}</h3>
      <p>{advisor[1]}</p>
      <p>{w.change.summary} · {w.change.id}</p>
      <p>
        References: {[
          ...new Set([...w.left, ...w.right].flatMap((u) => u.refs.map((r) => r.target))),
        ].join(', ') || 'No explicit references.'}
      </p>
      <small>Authored sample recommendation. Its applicability requires editorial review.</small>
    {:else if w.dialog === 'Export review'}<p>
        Export the current pair, comparison changes, alignments, reviewer decisions, branch plan and
        archived session history as JSON.
      </p>
      {#if w.blind}<p class="cv-notice">
          The export contains revision identities and review metadata.
        </p>{/if}<button onclick={download}>Download review JSON</button>
    {:else if w.dialog === 'Unchanged unit'}{@const u = [...w.a.units, ...w.b.units].find(
        (u) => u.id === w.detail,
      )}
      <h3>{u?.title}</h3>
      <p dir="auto">{u?.text}</p>
      <small>No independent change record for this unit.</small>
    {:else if w.dialog === 'Change Inspector'}<Inspector {w} />
    {/if}
    {#if w.error}<p role="alert" class="cv-error">{w.error}</p>{/if}
  </div>
  <footer><button onclick={close}>Close</button></footer>
</dialog>
