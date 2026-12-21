<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { productionSession } from '$lib/integration/session';
  import { resolveScopedProjectContext, scopedModuleHref } from '$lib/integration/project-scope';
  import { storySpaces } from '$lib/integration/story-spaces.svelte';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import Objectives from '$lib/components/pre-production/teaching-flow/Objectives.svelte';
  import Journey from '$lib/components/pre-production/teaching-flow/Journey.svelte';
  import Inspector from '$lib/components/pre-production/teaching-flow/Inspector.svelte';
  import Knowledge from '$lib/components/pre-production/teaching-flow/Knowledge.svelte';
  import Planning from '$lib/components/pre-production/teaching-flow/Planning.svelte';
  import Panel from '$lib/components/pre-production/teaching-flow/Panel.svelte';
  import Editor from '$lib/components/pre-production/teaching-flow/Editor.svelte';
  import ReviewDesk from '$lib/components/pre-production/teaching-flow/ReviewDesk.svelte';
  import ReviewControls from '$lib/components/pre-production/teaching-flow/ReviewControls.svelte';
  import CompareLab from '$lib/components/pre-production/teaching-flow/CompareLab.svelte';
  import type { Editor as EditorModel } from '$lib/teaching-flow/editors';
  import { editable } from '$lib/teaching-flow/editors';
  import type {
    Action,
    Check,
    Destination,
    Finding,
    FlowData,
    Objective,
    Review,
    Reviewed,
    Unit,
    Variant,
  } from '$lib/teaching-flow/models';
  import { clock, states } from '$lib/teaching-flow/models';
  import {
    copy,
    touch,
    move,
    timed,
    coverage,
    review,
    activeFindings,
    propose,
    decide,
    revalidate,
    applyProposal,
    handoff,
    variant,
  } from '$lib/teaching-flow/domain';
  import { createTeachingWorkspace } from '$lib/teaching-flow/workspace.svelte';
  import { skills, registrySnapshot } from '$lib/teaching-flow/fixtures';
  import '$lib/teaching-flow/workspace.css';
  const session = productionSession();
  const registry = workspaceRegistry(session);
  const stories = storySpaces(session);
  const standaloneWorkspace = session.retain(createTeachingWorkspace);
  let selected = $state('u4'),
    objective = $state(''),
    concept = $state(''),
    query = $state(''),
    filter = $state('All'),
    compact = $state(false),
    hydrated = $state(false);
  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedProjectContext(registry.data, urlSearch));
  let workspace = $derived(
    scopeCtx.scoped
      ? stories.teachingFlowFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : standaloneWorkspace,
  );
  $effect(() => {
    if (scopeCtx.scoped) workspace.setReadOnly(!scopeCtx.editable);
  });
  let data = $derived(workspace.data),
    d = $derived(data.draft),
    unit = $derived(d.units.find((u) => u.id === selected) ?? d.units[0]);
  let modal = $state(''),
    form = $state<EditorModel | null>(null),
    comparison = $state<Variant | null>(null),
    reviewTarget = $state({ kind: 'unit' as 'unit' | 'objective' | 'check', id: 'u4' });
  let message = $state(''),
    error = $state(''),
    findingFilter = $state('All'),
    findingReason = $state(''),
    sourceId = $state(''),
    selectedSkill = $state(0),
    challenge = $state<Check | null>(null);
  let dialog = $state<HTMLDialogElement>(),
    opener: HTMLElement | null = null;
  let findings = $derived(review(data)),
    ratios = $derived(coverage(d, data.sources));
  let target = $derived(
    [...d.units, ...d.objectives, ...d.checks].find((r) => r.id === reviewTarget.id),
  );
  let resolved = $derived(
    (data.runs.at(-1)?.findings ?? []).filter(
      (f) => !findings.some((current) => current.id === f.id),
    ),
  );
  onMount(() => {
    hydrated = true;
    const media = window.matchMedia('(max-width: 1100px)');
    const update = () => (compact = media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  });
  $effect(() => {
    if (!d.units.some((u) => u.id === selected)) selected = d.units[0]?.id ?? '';
    if (objective && !d.objectives.some((o) => o.id === objective)) objective = '';
    if (concept && !d.concepts.some((c) => c.id === concept)) concept = '';
  });
  $effect(() => {
    if (modal && dialog && !dialog.open) dialog.showModal();
    if (!modal && dialog?.open) dialog.close();
  });
  function open(name: string) {
    if (!modal)
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    error = '';
    modal = name;
  }
  function close() {
    modal = '';
    error = '';
    opener?.focus();
  }
  function perform(fn: (next: FlowData) => void, note = 'Local changes saved.') {
    error = '';
    try {
      workspace.run(fn);
      message = note;
      return true;
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
      return false;
    }
  }
  function selectUnit(id: string) {
    selected = id;
    if (compact) open('inspector');
  }
  function selectConcept(id: string) {
    concept = id;
    objective = '';
    const u = d.units.find((u) => [...u.requires, ...u.introduces, ...u.mentions].includes(id));
    if (u) selected = u.id;
  }
  function selectObjective(id: string) {
    objective = id;
    concept = '';
    const o = d.objectives.find((o) => o.id === id);
    if (o?.unitIds.length) selected = o.unitIds[0];
  }
  function reorder(kind: 'unit' | 'objective', id: string, delta: number) {
    perform((next) => {
      if (
        move<{ id: string }>(kind === 'unit' ? next.draft.units : next.draft.objectives, id, delta)
      )
        touch(next.draft);
    }, 'Sequence updated. Review freshness and planned timings recalculated.');
  }
  function reviewEntity(kind: 'unit' | 'objective' | 'check', id: string) {
    reviewTarget = { kind, id };
    open('entity-review');
  }
  function currentRefs() {
    return unit ? copy(unit.refs) : {};
  }
  function edit(kind: string, id = '') {
    if (kind === 'review-check') {
      reviewEntity('check', id);
      return;
    }
    if (['proposals', 'handoffs', 'audit'].includes(kind)) {
      open(kind);
      return;
    }
    if (kind === 'challenge-compare') {
      challenge = copy(d.checks.find((c) => c.id === id)!);
      challenge.prompt = 'The conditions change halfway through the task. ' + challenge.prompt;
      open(kind);
      return;
    }
    if (['unit', 'objective', 'check'].includes(kind) && id && !editable(d, id)) {
      reviewEntity(kind as 'unit' | 'objective' | 'check', id);
      return;
    }
    const base = {
      id: 'new',
      status: 'Draft' as Review,
      revision: 1,
      reviewedRevision: d.revision,
      refs: currentRefs(),
    };
    if (kind === 'unit') {
      const value = copy(
        d.units.find((u) => u.id === id) ??
          ({
            ...base,
            title: 'New teaching unit',
            function: 'Definition',
            durationMs: 30000,
            notes: '',
            requires: [],
            introduces: [],
            explains: [],
            mentions: [],
            terms: 0,
            visualDemand: 0,
            visualRequired: false,
            verbal: '',
            visual: '',
            visualRef: '',
            visualOffsetMs: 0,
            redundantText: false,
            unexplainedVisual: false,
          } as Unit),
      );
      form = { kind: 'unit', value, sourceIds: Object.keys(value.refs) };
    } else if (kind === 'objective') {
      const value = copy(
        d.objectives.find((o) => o.id === id) ??
          ({
            ...base,
            title: 'New learning objective',
            outcome: '',
            action: 'Explain',
            audience: d.lens.name,
            type: 'Understand',
            concepts: [],
            unitIds: [],
            requiresExample: false,
            requiresCheck: false,
          } as Objective),
      );
      form = {
        kind: 'objective',
        value,
        checkIds: d.checks.filter((c) => c.objectiveId === value.id).map((c) => c.id),
      };
    } else if (kind === 'check')
      form = {
        kind: 'check',
        value: copy(
          d.checks.find((c) => c.id === id) ??
            ({
              ...base,
              title: 'New transfer activity',
              type: 'Practical scenario',
              objectiveId: objective || d.objectives[0]?.id || '',
              unitId: unit.id,
              concepts: [],
              prompt: '',
              reasoning: '',
              feedback: '',
            } as Check),
        ),
      };
    else if (kind === 'misconception')
      form = { kind: 'misconception', value: copy(d.misconceptions.find((m) => m.id === id)!) };
    else if (kind === 'dependency')
      form = {
        kind: 'dependency',
        index: id === '' ? -1 : Number(id),
        value: copy(
          d.dependencies[Number(id)] && id !== ''
            ? d.dependencies[Number(id)]
            : { from: d.concepts[0].id, to: d.concepts[1].id, rationale: '' },
        ),
      };
    else if (kind === 'deferral')
      form = {
        kind: 'deferral',
        value: copy(
          d.deferrals.find((x) => x.conceptId === id) ?? {
            id: 'def-' + id,
            conceptId: id,
            from: unit.id,
            to: '',
            rationale: '',
            accepted: false,
          },
        ),
      };
    else if (kind === 'lens') form = { kind: 'lens', value: copy(d.lens) };
    else return;
    open('editor');
  }
  function saveEditor() {
    if (!form) return;
    const f = copy($state.snapshot(form));
    const ok = perform((next) => {
      const draft = next.draft;
      if (f.kind === 'unit' || f.kind === 'objective' || f.kind === 'check') {
        if (!f.value.title.trim()) throw Error('A title is required.');
        if (f.kind === 'unit' && (!Number.isFinite(f.value.durationMs) || f.value.durationMs <= 0))
          throw Error('Use a positive duration.');
        const fresh = f.value.id === 'new';
        if (fresh) f.value.id = 'TF-' + f.kind + '-' + ++next.serial;
        if (!editable(draft, f.value.id)) throw Error('Reopen this record before editing.');
        f.value.revision++;
        f.value.reviewedRevision = draft.revision + 1;
        if (f.kind === 'unit') {
          f.value.refs = Object.fromEntries(
            f.sourceIds.map((id) => [id, f.value.refs[id] ?? next.sources[id]?.revision ?? 0]),
          );
          const index = draft.units.findIndex((u) => u.id === f.value.id);
          if (index < 0) draft.units.push(f.value);
          else draft.units[index] = f.value;
          selected = f.value.id;
        }
        if (f.kind === 'objective') {
          f.value.refs = Object.assign(
            {},
            ...draft.units.filter((u) => f.value.unitIds.includes(u.id)).map((u) => u.refs),
          );
          const index = draft.objectives.findIndex((o) => o.id === f.value.id);
          if (index < 0) draft.objectives.push(f.value);
          else draft.objectives[index] = f.value;
          for (const c of draft.checks) {
            if (f.checkIds.includes(c.id)) c.objectiveId = f.value.id;
            else if (c.objectiveId === f.value.id) c.objectiveId = '';
          }
          objective = f.value.id;
        }
        if (f.kind === 'check') {
          f.value.refs = copy(draft.units.find((u) => u.id === f.value.unitId)?.refs ?? {});
          const index = draft.checks.findIndex((c) => c.id === f.value.id);
          if (index < 0) draft.checks.push(f.value);
          else draft.checks[index] = f.value;
        }
      } else if (f.kind === 'dependency') {
        if (!f.value.rationale.trim()) throw Error('Explain the prerequisite relationship.');
        if (f.index < 0) draft.dependencies.push(f.value);
        else draft.dependencies[f.index] = f.value;
      } else if (f.kind === 'deferral') {
        if (!f.value.rationale.trim()) throw Error('A deliberate deferral needs a rationale.');
        const i = draft.deferrals.findIndex((x) => x.id === f.value.id);
        if (i < 0) draft.deferrals.push(f.value);
        else draft.deferrals[i] = f.value;
      } else if (f.kind === 'lens') draft.lens = f.value;
      else if (f.kind === 'misconception') {
        if (f.value.status !== 'Open' && !f.value.reviewNote.trim())
          throw Error('Record the reason for this annotation decision.');
        draft.misconceptions[draft.misconceptions.findIndex((m) => m.id === f.value.id)] = f.value;
        if (f.value.requestEvidence) {
          const p = propose(
            next,
            'Evidence review request',
            [f.value.unitId],
            {
              kind: 'note',
              unitId: f.value.unitId,
              text: 'Request evidence review: ' + f.value.rationale,
            },
            'Ask Research Lab to review the support for this planning phrase.',
            f.value.reviewNote || f.value.rationale,
            'Human annotation',
          );
          p.destination = 'Story Diagnostics';
        }
      }
      touch(draft);
    });
    if (ok) close();
  }
  function removeEditor() {
    if (!form) return;
    const f = copy($state.snapshot(form));
    if (
      perform((next) => {
        const draft = next.draft;
        if (f.kind === 'dependency') draft.dependencies.splice(f.index, 1);
        else if (f.kind === 'objective' && f.value.status === 'Draft') {
          draft.objectives = draft.objectives.filter((o) => o.id !== f.value.id);
          draft.checks.forEach((c) => {
            if (c.objectiveId === f.value.id) c.objectiveId = '';
          });
        } else if (f.kind === 'check' && f.value.status === 'Draft')
          draft.checks = draft.checks.filter((c) => c.id !== f.value.id);
        else if (f.kind === 'unit' && f.value.status === 'Draft') {
          if (draft.units.length === 1) throw Error('Keep at least one teaching unit.');
          draft.units = draft.units.filter((u) => u.id !== f.value.id);
          draft.objectives.forEach(
            (o) => (o.unitIds = o.unitIds.filter((id) => id !== f.value.id)),
          );
          draft.checks.forEach((c) => {
            if (c.unitId === f.value.id) c.unitId = '';
          });
          selected = draft.units[0].id;
        } else throw Error('Only draft records can be removed.');
        touch(draft);
      }, 'Draft removed.')
    )
      close();
  }
  function makeProposal(kind: string, id: string) {
    const ok = perform((next) => {
      let action: Action,
        title: string,
        request: string,
        rationale: string,
        ids = [unit.id],
        dest: Destination = 'Script';
      if (kind === 'visual') {
        ids = [id];
        title = 'Visual explanation request';
        request =
          'Show the mechanism step by step, with a label introduced alongside each spoken term.';
        rationale = 'Provide a planned visual explanation for the selected unit.';
        action = { kind: 'visual', unitId: id, text: request };
        dest = 'Storyboard';
      } else if (kind === 'misconception') {
        const m = next.draft.misconceptions.find((m) => m.id === id)!;
        ids = [m.unitId];
        title = 'Clarify ' + m.category;
        request = m.clarification;
        rationale = m.rationale;
        action = { kind: 'clarify', id, text: request };
      } else if (kind === 'check') {
        const c = next.draft.checks.find((c) => c.id === id)!;
        ids = [c.unitId];
        title = 'Place comprehension activity';
        request = c.prompt + ' Expected reasoning: ' + (c.reasoning || 'Needs authoring');
        rationale = 'Check the intended outcome with an explicit reasoning prompt.';
        action = { kind: 'note', unitId: c.unitId, text: request };
        if (!c.reasoning.trim())
          throw Error('Author the expected reasoning before proposing this activity.');
      } else {
        title = 'Instructional revision';
        request = 'Review the explanatory sequence and its source anchors.';
        rationale = 'Prepare an explicit local instructional change.';
        action = { kind: 'note', unitId: unit.id, text: unit.notes };
        dest = kind === 'handoff' ? (id as Destination) : 'Script';
      }
      const p = propose(next, title, ids, action, request, rationale);
      p.destination = dest;
    }, 'Draft proposal prepared for human review.');
    if (ok) open('proposals');
  }
  function findingProposal(f: Finding) {
    perform((next) => {
      const selectedUnit = next.draft.units.find((u) => u.id === f.unitId) ?? next.draft.units[0];
      let action: Action = { kind: 'note', unitId: selectedUnit.id, text: f.suggestion };
      if (f.rule === 'TF03' && f.conceptId)
        action = { kind: 'define', unitId: selectedUnit.id, conceptId: f.conceptId };
      if (f.rule === 'TF07' && f.conceptId)
        action = { kind: 'define', unitId: selectedUnit.id, conceptId: f.conceptId };
      if (f.rule === 'TF06')
        action = { kind: 'checkpoint', unitId: selectedUnit.id, objectiveId: f.targetId };
      if (f.rule === 'TF08') {
        const m = next.draft.misconceptions.find((m) => m.id === f.targetId);
        if (m) action = { kind: 'clarify', id: m.id, text: m.clarification };
      }
      if (f.rule === 'TF09')
        action = {
          kind: 'visual',
          unitId: selectedUnit.id,
          text: 'Reveal a labeled diagram alongside the verbal explanation.',
        };
      const p = propose(
        next,
        f.text,
        [selectedUnit.id],
        action,
        f.suggestion,
        f.basis,
        'Deterministic review',
      );
      p.findingIds = [f.id];
    });
    open('proposals');
  }
  function runReview() {
    perform((next) => {
      next.runs.push({
        id: 'TF-R' + ++next.serial,
        revision: next.draft.revision,
        at: new Date().toISOString(),
        findings: review(next),
      });
    }, 'Deterministic teaching review completed.');
    open('findings');
  }
  function setLens(name: string) {
    perform((next) => {
      next.draft.lens = {
        name: name as 'Beginner' | 'Intermediate' | 'Expert',
        known:
          name === 'Beginner'
            ? []
            : name === 'Intermediate'
              ? ['goal', 'authority']
              : ['goal', 'authority', 'mechanism', 'review'],
        vocabulary:
          name === 'Beginner'
            ? 'Define specialist terms in plain language.'
            : 'Assume familiarity with core terminology.',
        depth:
          name === 'Expert'
            ? 'Emphasize limits and exception handling.'
            : 'Explain the mechanism and one limitation.',
        exampleComplexity:
          name === 'Expert'
            ? 'Compare two changing constraints.'
            : 'One concrete decision at a time.',
      };
      next.draft.lens.known = next.draft.lens.known.filter((id) =>
        next.draft.concepts.some((c) => c.id === id),
      );
      touch(next.draft);
    }, 'Audience assumptions updated; prerequisite findings recalculated.');
  }
  function resolveRecord(next: FlowData, id: string): Reviewed {
    const record = [
      ...next.draft.units,
      ...next.draft.objectives,
      ...next.draft.checks,
      ...next.proposals,
    ].find((r) => r.id === id);
    if (!record) throw Error('Record unavailable.');
    return record;
  }
  function revalidateId(id: string) {
    perform(
      (next) => revalidate(next, resolveRecord(next, id)),
      'References revalidated. Existing decisions remain in history.',
    );
  }
  function startCompare(name = 'Definition first') {
    comparison = variant(data, name);
    open('compare');
  }
  function sourceInspect() {
    sourceId = Object.keys(unit.refs)[0] ?? '';
    open('sources');
  }
</script>

<svelte:head
  ><title>Teaching Flow · VAS</title><meta
    name="description"
    content="Source-linked instructional sequencing, concept prerequisites, and local editorial review."
  /></svelte:head
>
<div
  class="tf-workspace"
  data-hydrated={hydrated}
  data-scoped={scopeCtx.scoped}
  data-readonly={scopeCtx.scoped && !scopeCtx.editable}
>
  {#if scopeCtx.scoped}
    <div class="tf-scoped-banner" role="status">
      <strong>SESSION PROJECT · {scopeCtx.project.title}</strong>
      <span
        >({scopeCtx.workspace.name} · {scopeCtx.project.status}) — Canonical Teaching Flow engine
        with zero foreign VSA or documentary fixtures.</span
      >
      <a class="button" href={portalHref(scopeCtx.project)}>Project Overview</a>
      <a
        class="button"
        href={scopedModuleHref('/pre-production/story/narrative-structure', scopeCtx.project)}
        >Narrative Structure</a
      >
      <a class="button" href={portalHref(scopeCtx.project, 'script')}>Open Script</a>
    </div>
  {/if}
  <header class="tf-page-header">
    <div class="tf-page-title">
      <span class="tf-title-icon"><Icon name="brain" size={32} /></span>
      <div>
        <h1>Teaching Flow</h1>
        <p>Comprehension architecture, prerequisite mapping, and learning checks.</p>
      </div>
    </div>
    {#if !scopeCtx.scoped}
      <label class="tf-project-label"
        >Project fixture<select
          aria-label="Teaching project"
          value={data.id}
          onchange={(e) => {
            workspace.switch(e.currentTarget.value);
            selected = 'u4';
            objective = '';
            concept = '';
            message = 'In-memory project switched.';
          }}
          ><option value="vsa">Virtual Assistant Systems</option><option value="doc"
            >Documentary · clarity</option
          ></select
        ></label
      >
    {/if}
  </header>
  <div class="tf-toolbar">
    <label class="tf-search"
      ><Icon name="search" /><input
        aria-label="Search teaching flow"
        placeholder="Search objectives, units, concepts…"
        bind:value={query}
      /></label
    ><label class="tf-status-filter"
      >Units & objectives<select aria-label="Teaching review status" bind:value={filter}
        ><option>All</option>{#each states as state}<option>{state}</option>{/each}</select
      ></label
    ><button class="primary" onclick={runReview}><Icon name="play" />Run Teaching Review</button
    ><button onclick={() => startCompare()}><Icon name="copy" />Compare Flow</button><button
      onclick={() => makeProposal('handoff', 'Script')}><Icon name="send" />Send to Script</button
    ><button onclick={() => makeProposal('handoff', 'Storyboard')}>Send to Storyboard</button>
  </div>
  <div class="tf-context">
    <strong>{data.title}</strong><label
      >Mode <select
        aria-label="Teaching mode"
        value={d.mode}
        onchange={(e) => {
          const mode = e.currentTarget.value;
          perform((next) => {
            next.draft.mode = mode as typeof d.mode;
            touch(next.draft);
          });
        }}><option>Instructional Design</option><option>Explanation Clarity</option></select
      ></label
    ><span class="tf-badge">Local fixture · flow r{d.revision}</span><span class="tf-spacer"
    ></span><button
      disabled={!workspace.canUndo}
      onclick={() => {
        workspace.undo();
        message = 'Undid the local draft change; reviews now require revalidation.';
      }}>Undo</button
    ><button
      disabled={!workspace.canRedo}
      onclick={() => {
        workspace.redo();
        message = 'Redid the local draft change.';
      }}>Redo</button
    ><button onclick={() => open('audit')}>Decision history</button>
  </div>
  <div class="tf-metrics" aria-label="Derived planning indicators">
    {#each [{ title: 'Objective mapping', r: ratios.objectives }, { title: 'Prerequisite coverage', r: ratios.prerequisites }, { title: 'Visual explanation', r: ratios.visuals }, { title: 'Checkpoint coverage', r: ratios.checks }] as metric}<div
      >
        <strong>{metric.r[0]}<small> / {metric.r[1]}</small></strong><span>{metric.title}</span>
      </div>{/each}<button onclick={() => open('findings')}
      ><strong>{activeFindings(data).length}</strong><span>Open review findings</span></button
    >
    <div><strong>{clock(timed(d).at(-1)?.endMs ?? 0)}</strong><span>Planned duration</span></div>
  </div>
  <details class="tf-indicator-help">
    <summary>What these indicators count</summary>
    <p>
      Objective mapping: outcomes with a valid linked unit / all outcomes. Prerequisite coverage:
      satisfied unit–concept requirements / all required unit–concept pairs, under the selected
      audience assumptions. Visual explanation: required units with a sourced visual plan and ≤2s
      offset / all units requiring visuals. Checkpoint coverage: outcomes requiring checks with a
      placed prompt and expected reasoning / all outcomes requiring checks. These describe the
      authored plan.
    </p>
    <p>
      Teaching units: {states
        .map((s) => s + ' ' + d.units.filter((u) => u.status === s).length)
        .join(' · ')}. Proposals: {states
        .map((s) => s + ' ' + data.proposals.filter((p) => p.status === s).length)
        .join(' · ')}.
    </p>
  </details>
  {#if scopeCtx.scoped && !d.units.length}
    <section class="tf-empty-project" aria-label="Empty project Teaching Flow">
      <h2>No teaching units or learning checks designed in this project yet</h2>
      <p>
        Add your first teaching unit inside the canonical Teaching Flow engine to build objectives,
        concept prerequisites, comprehension checks, and deterministic teaching reviews without
        foreign demo fixtures.
      </p>
      {#if !workspace.readOnly}
        <button class="primary" onclick={() => edit('unit')}>+ Add first teaching unit</button>
      {/if}
    </section>
  {/if}
  <div class="tf-primary">
    <Objectives
      draft={d}
      selected={objective}
      {query}
      {filter}
      onselect={selectObjective}
      onedit={(id) => edit('objective', id)}
      onmove={(id, delta) => reorder('objective', id, delta)}
      onreview={(id) => reviewEntity('objective', id)}
    />
    <Journey
      draft={d}
      {selected}
      {objective}
      {concept}
      {query}
      {filter}
      onselect={selectUnit}
      onedit={(id) => edit('unit', id)}
      onmove={(id, delta) => reorder('unit', id, delta)}
      onconcept={selectConcept}
    />
    {#if !compact && unit}<Inspector
        {data}
        {selected}
        onselect={selectUnit}
        onedit={(id) => edit('unit', id)}
        onsources={sourceInspect}
        onreview={() => reviewEntity('unit', unit.id)}
        onfindings={() => open('findings')}
        onrevalidate={() => revalidateId(unit.id)}
      />{/if}
  </div>
  {#if compact && unit}<button class="tf-mobile-inspect primary" onclick={() => open('inspector')}
      >Inspect selected unit · {unit.title}</button
    >{/if}
  <Knowledge
    draft={d}
    {selected}
    {concept}
    {compact}
    onconcept={selectConcept}
    onselect={(id) => {
      selected = id;
      findingFilter = 'Selected unit';
      open('findings');
    }}
    onedit={edit}
  />
  <Planning
    {data}
    {selected}
    {objective}
    {compact}
    onedit={edit}
    onselect={(id) => (selected = id)}
    onproposal={makeProposal}
    onlens={setLens}
  />
  <Panel
    title="Skill Descriptors / Assistance"
    icon="sparkles"
    detail="Catalog metadata · execution unavailable"
    collapsible
    {compact}
  >
    <div class="tf-chips">
      {#each skills as skill, i}<button
          onclick={() => {
            selectedSkill = i;
            open('skill');
          }}>{skill.alias} ↗</button
        >{/each}
    </div>
    <p class="tf-muted">
      Supplied Skills Map snapshot: {registrySnapshot.totalSkills} skills · {registrySnapshot.stages
        .length} stages · {registrySnapshot.totalScripts.toLocaleString()} script references · generated
      {registrySnapshot.generated}. Local descriptors only.
    </p>
  </Panel>
  <p class="tf-live" role="status">{message}</p>
  {#if error && !modal}<p class="tf-error" role="alert">{error}</p>{/if}
  <dialog bind:this={dialog} class="tf-dialog" onclose={close} aria-labelledby="tf-dialog-title">
    <header class="tf-dialog-header">
      <h2 id="tf-dialog-title">
        {modal === 'editor'
          ? 'Edit ' + (form?.kind ?? 'record')
          : modal === 'entity-review'
            ? 'Human review'
            : modal === 'compare'
              ? 'What-if Lab'
              : modal === 'findings'
                ? 'Teaching Review'
                : modal === 'sources'
                  ? 'Source anchors'
                  : modal === 'skill'
                    ? 'Skill descriptor'
                    : modal === 'audit'
                      ? 'Decision history'
                      : modal === 'challenge-compare'
                        ? 'Challenge variants'
                        : modal === 'inspector'
                          ? 'Teaching Inspector'
                          : modal === 'proposals'
                            ? 'Instructional proposals'
                            : 'Handoff drafts'}
      </h2>
      <button onclick={close} aria-label="Close Teaching Flow dialog"><Icon name="x" /></button>
    </header>
    <div class="tf-dialog-body">
      {#if error}<p class="tf-error" role="alert">{error}</p>{/if}
      {#if modal === 'editor' && form}<Editor
          bind:form
          {data}
          onsave={saveEditor}
          onremove={removeEditor}
          onproposal={makeProposal}
        />
      {:else if modal === 'inspector'}<Inspector
          {data}
          {selected}
          onselect={(id) => (selected = id)}
          onedit={(id) => edit('unit', id)}
          onsources={sourceInspect}
          onreview={() => reviewEntity('unit', unit.id)}
          onfindings={() => open('findings')}
          onrevalidate={() => revalidateId(unit.id)}
        />
      {:else if modal === 'entity-review' && target}<h3>
          {target.title}
        </h3>
        <ReviewControls
          {data}
          record={target}
          kind={reviewTarget.kind}
          ondecide={(to, reason) =>
            perform(
              (next) =>
                decide(next, reviewTarget.kind, resolveRecord(next, reviewTarget.id), to, reason),
              'Review decision recorded.',
            )}
          onrevalidate={() => revalidateId(reviewTarget.id)}
        />
      {:else if ['proposals', 'handoffs', 'audit'].includes(modal)}<ReviewDesk
          {data}
          mode={modal}
          ondecide={(id, to, reason) =>
            perform(
              (next) => decide(next, 'proposal', resolveRecord(next, id), to, reason),
              'Proposal decision recorded.',
            )}
          onrevalidate={revalidateId}
          onapply={(id) =>
            perform(
              (next) =>
                applyProposal(
                  next,
                  next.proposals.find((p) => p.id === id)!,
                ),
              'Approved change applied to the local teaching draft.',
            )}
          onhandoff={(id) => {
            if (
              perform(
                (next) =>
                  handoff(
                    next,
                    next.proposals.find((p) => p.id === id)!,
                  ),
                'Handoff preview prepared. Nothing sent.',
              )
            )
              open('handoffs');
          }}
          ondestination={(id, dest) =>
            perform((next) => {
              const p = next.proposals.find((p) => p.id === id)!;
              p.destination = dest as Destination;
              p.revision++;
            })}
        />
      {:else if modal === 'compare' && comparison}<CompareLab
          {data}
          bind:comparison
          onpreset={(name) => (comparison = variant(data, name))}
          onproposal={() => {
            const c = copy($state.snapshot(comparison!));
            if (
              perform((next) => {
                if (c.baseRevision !== next.draft.revision)
                  throw Error('The base sequence changed.');
                propose(
                  next,
                  'Preferred flow ' + c.preferred,
                  next.draft.units.map((u) => u.id),
                  { kind: 'flow', draft: c.preferred === 'B' ? c.draft : copy(next.draft) },
                  'Adopt ' +
                    (c.preferred === 'B' ? c.name : 'the current sequence') +
                    ' after editorial review.',
                  c.rationale,
                  'What-if comparison',
                );
              })
            )
              open('proposals');
          }}
        />
      {:else if modal === 'findings'}
        <div class="tf-row">
          <p>
            {findings.length} current findings · {data.runs.length} recorded local runs · flow r{d.revision}
          </p>
          <button onclick={runReview}>Run Teaching Review</button>
        </div>
        <label
          >Finding filter<select bind:value={findingFilter}
            ><option>All</option><option>Selected unit</option><option>Blocking</option><option
              >Review</option
            ><option>Advisory</option><option>Dismissed</option></select
          ></label
        >
        <label
          >Dismissal / resolution rationale<input
            bind:value={findingReason}
            aria-label="Finding decision rationale"
          /></label
        >
        {#each findings.filter((f) => findingFilter === 'All' || (findingFilter === 'Selected unit' && f.unitId === selected) || f.severity === findingFilter || (findingFilter === 'Dismissed' && data.findingReviews.some((r) => r.findingId === f.id && r.fingerprint === f.fingerprint && r.status === 'Dismissed'))) as f}
          <article class="tf-review-card" data-finding={f.id}>
            <div class="tf-row">
              <h3>{f.text}</h3>
              <span class="tf-status">{f.severity} · {f.rule}</span>
            </div>
            <p>{f.basis}</p>
            <p class="tf-muted">{f.suggestion}</p>
            <small
              >{f.id} · {data.findingReviews.some(
                (r) =>
                  r.findingId === f.id &&
                  r.fingerprint === f.fingerprint &&
                  r.status === 'Dismissed',
              )
                ? 'Dismissed with rationale'
                : 'Open'}</small
            >
            <div class="tf-actions">
              <button
                onclick={() => {
                  if (f.unitId) selected = f.unitId;
                  if (f.conceptId) concept = f.conceptId;
                  close();
                }}>Inspect affected context</button
              >
              <button onclick={() => findingProposal(f)}>Create improvement proposal</button>
              <button
                disabled={!findingReason.trim() || f.severity === 'Blocking'}
                onclick={() =>
                  perform((next) => {
                    next.findingReviews.push({
                      findingId: f.id,
                      fingerprint: f.fingerprint,
                      status: 'Dismissed',
                      reason: findingReason,
                    });
                  }, 'Finding dismissal recorded for this exact rule basis.')}
                >Dismiss with rationale</button
              >
            </div>
          </article>
        {:else}<p>No findings match this filter.</p>{/each}
        {#if resolved.length}<h3>Previously observed findings now absent</h3>
          {#each resolved as f}<div class="tf-list-row">
              <span>{f.text}<small>{f.id}</small></span><button
                disabled={!findingReason.trim()}
                onclick={() =>
                  perform((next) => {
                    if (review(next).some((x) => x.id === f.id))
                      throw Error('The rule still reports this finding.');
                    next.findingReviews.push({
                      findingId: f.id,
                      fingerprint: f.fingerprint,
                      status: 'Resolved',
                      reason: findingReason,
                    });
                  }, 'Resolution recorded after local revalidation.')}>Record resolution</button
              >
            </div>{/each}{/if}
        <details>
          <summary>Finding decision history</summary>{#each data.findingReviews as r}<p>
              {r.findingId} · {r.status} — {r.reason}
            </p>{/each}
        </details>
      {:else if modal === 'sources'}
        <p>
          {unit.title} · planned {clock(
            timed(d).find((u) => u.id === unit.id)?.startMs ?? 0,
          )}–{clock(timed(d).find((u) => u.id === unit.id)?.endMs ?? 0)}
        </p>
        <label
          >Reference<select bind:value={sourceId}
            >{#each Object.keys(unit.refs) as id}<option value={id}
                >{data.sources[id]?.kind ?? 'Missing'} · {id}</option
              >{/each}</select
          ></label
        >
        {#if data.sources[sourceId]}{@const source = data.sources[sourceId]}
          <div class="tf-review-card">
            <h3>{source.owner} · {source.kind}</h3>
            <p dir="auto">{source.summary}</p>
            <p>
              Captured r{unit.refs[sourceId]} · current r{source.revision} · {source.available
                ? 'Available'
                : 'Unavailable'} · {source.review}
            </p>
            <p>
              Original source interval: {source.range
                ? clock(source.range.startMs) + '–' + clock(source.range.endMs)
                : 'No time range on this record'}
            </p>
            <p class="tf-muted">{source.id} · {source.workspaceId} · {source.assetId}</p>
            <a href={source.href}>Open owning module ↗</a>
          </div>
          <div class="tf-actions">
            <button
              onclick={() =>
                perform((next) => {
                  next.sources[sourceId].revision++;
                }, 'Simulated source revision advanced in this workspace snapshot.')}
              >Simulate source revision</button
            ><button
              onclick={() =>
                perform((next) => {
                  next.sources[sourceId].available = !next.sources[sourceId].available;
                }, 'Local source availability toggled.')}>Toggle source availability</button
            ><button onclick={() => revalidateId(unit.id)}>Revalidate selected unit</button>
          </div>{:else}<p class="tf-warning">Reference unavailable.</p>{/if}
      {:else if modal === 'skill'}{@const skill = skills[selectedSkill]}
        <h3>{skill.alias}</h3>
        <dl class="tf-definition">
          <div>
            <dt>Catalog ID</dt>
            <dd>{skill.item?.id ?? 'Not found'}</dd>
          </div>
          <div>
            <dt>Registry status</dt>
            <dd>{skill.item?.registryStatus ?? 'Unavailable'}</dd>
          </div>
          <div>
            <dt>Capability</dt>
            <dd>{skill.item?.description ?? 'No matching descriptor'}</dd>
          </div>
          <div>
            <dt>Local rule mapping</dt>
            <dd>{skill.rule} — explicit UI mapping</dd>
          </div>
          <div>
            <dt>Connection</dt>
            <dd>Unavailable · no runtime integration</dd>
          </div>
          <div>
            <dt>Input context</dt>
            <dd>{unit.title} · source anchors and authored annotations</dd>
          </div>
        </dl>
        <p class="tf-note">Mock suggestion: {skill.output}</p>
        <button
          onclick={() =>
            findingProposal({
              id: 'skill-' + skill.alias,
              rule: skill.rule,
              targetId: unit.id,
              unitId: unit.id,
              conceptId: '',
              severity: 'Advisory',
              text: skill.alias + ' suggestion',
              basis: 'Catalog descriptor plus local authored unit context; no skill executed.',
              suggestion: skill.output,
              fingerprint: 'mock',
            })}>Prepare suggestion proposal</button
        >
        <details>
          <summary>Catalog script references (metadata only)</summary>
          <p>{skill.item?.scriptReferences.join(' · ') || 'No references'}</p>
        </details>
      {:else if modal === 'challenge-compare' && challenge}{@const original = d.checks.find(
          (c) => c.id === challenge!.id,
        )!}
        <div class="tf-two">
          <article class="tf-review-card">
            <h3>A · Existing activity</h3>
            <p>{original.prompt}</p>
            <p>{original.reasoning || 'Expected reasoning missing'}</p>
          </article>
          <article class="tf-review-card">
            <h3>B · Local variation</h3>
            <label>Variant prompt<textarea bind:value={challenge.prompt}></textarea></label><label
              >Expected reasoning<textarea bind:value={challenge.reasoning}></textarea></label
            ><label>Preference rationale<textarea bind:value={findingReason}></textarea></label>
          </article>
        </div>
        <button
          disabled={!findingReason.trim() || !challenge.reasoning.trim()}
          onclick={() => {
            const c = copy($state.snapshot(challenge!));
            if (
              perform((next) =>
                propose(
                  next,
                  'Challenge variant B',
                  [c.unitId],
                  {
                    kind: 'note',
                    unitId: c.unitId,
                    text: c.prompt + ' Expected reasoning: ' + c.reasoning,
                  },
                  c.prompt,
                  findingReason,
                  'Challenge comparison',
                ),
              )
            )
              open('proposals');
          }}>Prefer B and prepare proposal</button
        >
      {/if}
    </div>
  </dialog>
</div>

<style>
  .tf-scoped-banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    margin-bottom: 12px;
    border-radius: 10px;
    border: 1px solid rgba(115, 207, 198, 0.35);
    background: rgba(15, 23, 42, 0.7);
    font-size: 0.85rem;
  }
  .tf-empty-project {
    padding: 18px;
    margin: 12px 0;
    border-radius: 12px;
    border: 1px solid rgba(148, 163, 184, 0.25);
    background: rgba(15, 23, 42, 0.55);
  }
</style>
