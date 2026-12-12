import type {
  ResearchEvent,
  ResearchEventData,
  ResearchPhase,
  ResearchRequest,
  ResearchRun,
  ResearchState,
} from './models';

export const researchPhases: ResearchPhase[] = [
  'plan',
  'discover',
  'screen',
  'extract',
  'verify',
  'synthesize',
  'handoff',
];
export const phaseNames: Record<ResearchPhase, string> = {
  plan: 'Plan',
  discover: 'Discover',
  screen: 'Screen',
  extract: 'Extract',
  verify: 'Verify',
  synthesize: 'Synthesize',
  handoff: 'Handoff',
};
const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string =>
  typeof value === 'string' && Boolean(value.trim());
const positiveInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
const identifiers = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(text) && new Set(value).size === value.length;
const optionalBudget = (value: unknown, integer = false) =>
  value === null ||
  (typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    (!integer || Number.isSafeInteger(value)));

export function isResearchRequest(value: unknown): value is ResearchRequest {
  if (
    !record(value) ||
    !text(value.projectId) ||
    !text(value.objective) ||
    !['questionIds', 'sourceIds', 'skillIds', 'agentIds'].every((key) => identifiers(value[key]))
  )
    return false;
  if (
    !['quick', 'standard', 'deep'].includes(String(value.depth)) ||
    !['Web', 'Academic', 'Local'].includes(String(value.mode)) ||
    !['complete', 'review', 'blocked', 'failure'].includes(String(value.scenario)) ||
    !record(value.budget)
  )
    return false;
  const budget = value.budget;
  return (
    positiveInteger(budget.timeoutMs) &&
    positiveInteger(budget.maxSources) &&
    positiveInteger(budget.maxParallel) &&
    optionalBudget(budget.tokenBudget, true) &&
    optionalBudget(budget.costLimit) &&
    identifiers(budget.capabilities) &&
    budget.enforced === false
  );
}

/** Adapters may supply catalog IDs without coupling this reducer to a registry implementation. */
export function researchRequestReferenceIssues(
  state: ResearchState,
  request: ResearchRequest,
  knownSkillIds?: readonly string[],
): string[] {
  const issues: string[] = [];
  if (!state.projects.some((project) => project.id === request.projectId))
    issues.push('Unknown research project.');
  for (const id of request.questionIds)
    if (
      !state.questions.some(
        (question) => question.id === id && question.projectId === request.projectId,
      )
    )
      issues.push(`Question ${id} does not belong to this project.`);
  for (const id of request.sourceIds)
    if (!state.sources.some((source) => source.id === id && source.projectId === request.projectId))
      issues.push(`Source ${id} does not belong to this project.`);
  for (const id of request.agentIds)
    if (!state.agents.some((agent) => agent.id === id))
      issues.push(`Unknown research agent ${id}.`);
  const catalog = new Set(
    knownSkillIds ?? [
      ...state.selectedSkillIds,
      ...state.agents.flatMap((agent) => agent.skillIds),
      ...state.skillConfigurations.map((configuration) => configuration.skillId),
      ...state.executions.map((execution) => execution.skillId),
      ...state.runs.flatMap((run) => run.request.skillIds),
    ],
  );
  for (const id of request.skillIds)
    if (!catalog.has(id)) issues.push(`Unknown research skill ${id}.`);
  return issues;
}
export function makeResearchEvent(
  runId: string,
  sequence: number,
  data: ResearchEventData,
  startedAt = '2026-11-14T09:00:00Z',
): ResearchEvent {
  return {
    eventId: `${runId}:event:${sequence}`,
    runId,
    sequence,
    emittedAt: new Date(new Date(startedAt).getTime() + sequence * 1000).toISOString(),
    type: data.type,
    data,
    schemaVersion: 1,
  };
}
export function isResearchEvent(value: unknown): value is ResearchEvent {
  if (!record(value)) return false;
  const item = value;
  if (
    !text(item.eventId) ||
    !text(item.runId) ||
    !positiveInteger(item.sequence) ||
    typeof item.emittedAt !== 'string' ||
    !Number.isFinite(Date.parse(item.emittedAt)) ||
    item.schemaVersion !== 1 ||
    !record(item.data)
  )
    return false;
  const data = item.data;
  if (item.type !== data.type) return false;
  if (data.type === 'run.created') return isResearchRequest(data.request);
  if (data.type === 'phase.advanced')
    return (
      researchPhases.includes(data.completed as ResearchPhase) &&
      researchPhases.includes(data.next as ResearchPhase)
    );
  if (data.type === 'run.completed') return identifiers(data.outputIds);
  return (
    [
      'review.requested',
      'run.blocked',
      'run.resumed',
      'run.warning',
      'run.cancelled',
      'run.failed',
    ].includes(String(data.type)) && text(data.message)
  );
}
/** Event identity is idempotent; gaps must be resynchronized rather than silently applied. */
export function applyResearchEvent(
  state: ResearchState,
  event: ResearchEvent,
  knownSkillIds?: readonly string[],
): ResearchState {
  if (!isResearchEvent(event)) throw new Error('Invalid research event schema.');
  if (state.events.some((item) => item.eventId === event.eventId)) return state;
  const current = state.runs.find((run) => run.id === event.runId);
  if (
    current &&
    (event.sequence <= current.lastSequence ||
      ['completed', 'cancelled', 'failed'].includes(current.status))
  )
    return state;
  if (event.sequence !== (current?.lastSequence ?? 0) + 1)
    throw new Error(`Event sequence gap for ${event.runId}; resynchronize the journal.`);
  const data = event.data;
  let run: ResearchRun;
  if (data.type === 'run.created') {
    if (current) throw new Error('Duplicate run creation.');
    const issues = researchRequestReferenceIssues(state, data.request, knownSkillIds);
    if (issues.length) throw new Error(issues.join(' '));
    const request = structuredClone(data.request);
    run = {
      id: event.runId,
      projectId: request.projectId,
      objective: request.objective,
      request,
      status: 'running',
      phase: 'plan',
      stages: {
        plan: 'running',
        discover: 'pending',
        screen: 'pending',
        extract: 'pending',
        verify: 'pending',
        synthesize: 'pending',
        handoff: 'pending',
      },
      lastSequence: event.sequence,
      warnings: [
        'Deterministic frontend simulation. No provider, model, or skill script was executed.',
      ],
      outputIds: [],
      createdAt: event.emittedAt,
      gateResolved: false,
      simulated: true,
    };
  } else {
    if (!current) throw new Error('An event cannot mutate an unknown research run.');
    run = {
      ...current,
      stages: { ...current.stages },
      warnings: [...current.warnings],
      lastSequence: event.sequence,
    };
    if (data.type === 'phase.advanced') {
      if (
        run.status !== 'running' ||
        data.completed !== run.phase ||
        researchPhases.indexOf(data.next) !== researchPhases.indexOf(data.completed) + 1
      )
        throw new Error('Invalid research phase transition.');
      run.stages[data.completed] = 'complete';
      run.phase = data.next;
      run.stages[data.next] = 'running';
    } else if (data.type === 'review.requested' || data.type === 'run.blocked') {
      if (run.status !== 'running')
        throw new Error('Only a running research phase can request a gate.');
      run.status = data.type === 'review.requested' ? 'needs-review' : 'blocked';
      run.stages[run.phase] = 'blocked';
      run.warnings.push(data.message);
    } else if (data.type === 'run.resumed') {
      if (!['needs-review', 'blocked'].includes(run.status))
        throw new Error('Only a blocked or review-requested run can resume.');
      run.status = 'running';
      run.stages[run.phase] = 'running';
      run.gateResolved = true;
      run.warnings.push(data.message);
    } else if (data.type === 'run.warning') run.warnings.push(data.message);
    else if (data.type === 'run.cancelled') run.status = 'cancelled';
    else if (data.type === 'run.failed') {
      run.status = 'failed';
      run.stages[run.phase] = 'blocked';
      run.warnings.push(data.message);
    } else if (data.type === 'run.completed') {
      if (run.status !== 'running' || run.phase !== 'handoff')
        throw new Error('Completion requires the handoff phase.');
      if (
        data.outputIds.some(
          (id) =>
            !state.findings.some(
              (finding) => finding.id === id && finding.projectId === run.projectId,
            ),
        )
      )
        throw new Error('Run outputs must be canonical findings from this project.');
      run.stages.handoff = 'complete';
      run.status = 'completed';
      run.outputIds = [...data.outputIds];
    }
  }
  const next = {
    ...state,
    runs: current
      ? state.runs.map((item) => (item.id === run.id ? run : item))
      : [...state.runs, run],
    events: [...state.events, structuredClone(event)],
  };
  if (
    data.type === 'review.requested' &&
    !next.reviews.some((item) => item.id === `${run.id}-review`)
  )
    next.reviews = [
      ...state.reviews,
      {
        id: `${run.id}-review`,
        projectId: run.projectId,
        title: 'Demo run requires editorial review',
        kind: 'run',
        entityId: run.id,
        status: 'pending',
        rationale: data.message,
      },
    ];
  return next;
}
export function nextRunEvent(state: ResearchState, runId: string): ResearchEvent | null {
  const run = state.runs.find((item) => item.id === runId);
  if (!run || run.status !== 'running') return null;
  let data: ResearchEventData;
  if (!run.gateResolved && run.request.scenario === 'review' && run.phase === 'verify')
    data = {
      type: 'review.requested',
      message:
        'Review the simulated screening plan before continuing. This does not validate source claims.',
    };
  else if (!run.gateResolved && run.request.scenario === 'blocked' && run.phase === 'discover')
    data = {
      type: 'run.blocked',
      message:
        'Provider and skill contracts are not connected. Acknowledge the demo-only continuation to resume.',
    };
  else if (run.request.scenario === 'failure' && run.phase === 'extract')
    data = {
      type: 'run.failed',
      message: 'Simulated extraction contract failure. No source or claim data was changed.',
    };
  else if (run.phase === 'handoff')
    data = {
      type: 'run.completed',
      outputIds: state.findings
        .filter((finding) => finding.projectId === run.projectId)
        .map((finding) => finding.id),
    };
  else
    data = {
      type: 'phase.advanced',
      completed: run.phase,
      next: researchPhases[researchPhases.indexOf(run.phase) + 1],
    };
  return makeResearchEvent(
    run.id,
    run.lastSequence + 1,
    data,
    new Date(Date.parse(run.createdAt) - 1000).toISOString(),
  );
}
export function replayRunJournal(
  state: ResearchState,
  runId: string,
  knownSkillIds?: readonly string[],
): ResearchState {
  const catalog = knownSkillIds ?? [
    ...state.selectedSkillIds,
    ...state.agents.flatMap((agent) => agent.skillIds),
    ...state.skillConfigurations.map((configuration) => configuration.skillId),
    ...state.executions.map((execution) => execution.skillId),
    ...state.runs.flatMap((run) => run.request.skillIds),
  ];
  const journal = state.events
    .filter((event) => event.runId === runId)
    .toSorted((a, b) => a.sequence - b.sequence);
  let replayed = {
    ...state,
    runs: state.runs.filter((run) => run.id !== runId),
    events: state.events.filter((event) => event.runId !== runId),
  };
  for (const event of journal) replayed = applyResearchEvent(replayed, event, catalog);
  return replayed;
}
