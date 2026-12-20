import { buildCrossModuleHandoff } from '../engine.ts';
import { canonical } from '../publishing/contract.ts';
import { lock, can, validateObservationScope } from './registry.ts';
import { inspectPatternEvidence, type Model } from './selectors.ts';
import { stale } from './benchmark.ts';
import {
  originality,
  destinations,
  byId,
  selectedPacket,
  type Data,
  type Desk,
  type Draft,
  type Packet,
  type Pattern,
  type Destination,
} from './domain.ts';

export const nextStatuses: Record<Pattern['status'], Pattern['status'][]> = {
  Candidate: ['Under review'],
  'Under review': ['Reviewed', 'Contradicted'],
  Reviewed: ['Contradicted', 'Retired'],
  Contradicted: ['Under review', 'Retired'],
  Retired: [],
};
export function revisePattern(c: Desk, id: string, status: Pattern['status']) {
  const p = c.patterns.find((x) => x.id === id);
  if (!p || !nextStatuses[p.status].includes(status)) return;
  c.patternHistory.push(lock(p));
  p.status = status;
  p.revision++;
  p.at = c.now;
}
export function adapt(
  c: Desk,
  m: Model,
  target: Destination = 'Analyze → Experiments',
  whitespace = false,
) {
  if (whitespace && !['Low', 'Zero observed'].includes(m.cell.status)) return;
  const entry = m.pattern;
  if (!entry || !m.run) return;
  const { p, support, counter } = entry;
  const medical = c.ws === 'ws-medical-media';
  const signal = whitespace
    ? m.cell.topic +
      ' · ' +
      m.cell.format +
      ' · ' +
      m.cell.count +
      ' of ' +
      m.cell.sample +
      ' sampled publications in ' +
      c.filters.days +
      ' days · ' +
      (c.shareableOnly ? 'shareable subset' : 'full sample') +
      ' · demand unknown'
    : '';
  const draft: Draft = {
    run: m.run.cohort.id,
    pattern: p.id,
    patternRevision: p.revision,
    support: support.map((r) => r.subject),
    counter: counter.map((r) => r.subject),
    mechanism: p.mechanism,
    adaptation: medical
      ? 'Use an original diagram with an omitted label and ask learners to locate the mismatch.'
      : 'Build a paper ticket sorter that loses a handoff. Replay the same sequence with a visible state card.',
    audience: medical ? 'Diagram readers' : 'Builders learning state management',
    format: whitespace ? m.cell.format : 'Explainer',
    constraints:
      (medical
        ? 'Fit the diagram to an introductory visual lesson. '
        : 'Keep the example practical for builders and feasible with a tabletop setup. ') +
      p.constraint +
      ' ' +
      p.alternative,
    assets: 'Original tabletop footage, handwritten cards and custom diagrams',
    experiment:
      'Compare this opening with a definition-first control. Hold length and topic constant and review comprehension responses.',
    checks: [],
    destination: target,
    signal,
    sample: whitespace ? m.sample.map((o) => o.id) : [],
    extra: [],
  };
  if (c.draft) {
    c.undo.push(lock(c.draft));
    c.redo = [];
  }
  c.draft = draft;
  c.mode = 'Creative Transfer';
  c.notice = 'Local hypothesis · tailor the example and check the constraints before handoff.';
}
export function editDraft(c: Desk, change: Partial<Draft> | 'Undo' | 'Redo') {
  if (!c.draft) return;
  const old = lock(c.draft);
  if (change === 'Undo' || change === 'Redo') {
    const undo = change === 'Undo',
      next = (undo ? c.undo : c.redo).pop();
    if (!next) return;
    (undo ? c.redo : c.undo).push(old);
    c.draft = { ...next };
  } else {
    c.undo.push(old);
    c.undo = c.undo.slice(-80);
    c.redo = [];
    c.draft = { ...old, ...change, checks: change.checks ?? [] };
  }
  c.notice = '';
}
export function evaluateCreativeTransferConstraints(c: Desk, x: Draft) {
  const p = c.patterns.find((xp) => xp.id === x.pattern),
    issues: string[] = [];
  if (!p || p.status !== 'Reviewed' || p.revision !== x.patternRevision)
    issues.push('Review the current pattern revision and extract it again.');
  if (!x.support.length || !x.counter.length)
    issues.push('Inspect both supporting and contradictory examples.');
  if (
    ![x.mechanism, x.adaptation, x.audience, x.format, x.constraints, x.assets, x.experiment].every(
      (v) => v.trim(),
    )
  )
    issues.push('Fill every transfer field.');
  if (!originality.every((q) => x.checks.includes(q)))
    issues.push('Complete the originality review.');
  if (
    c.observations.some(
      (o) => o.title && x.adaptation.toLowerCase().includes(o.title.toLowerCase()),
    )
  )
    issues.push('Remove borrowed title wording.');
  return issues;
}
export function validateHandoffPacket(c: Desk, x: Draft) {
  const run = c.runs.find((r) => r.cohort.ws === c.ws && r.cohort.id === x.run);
  const p = c.patterns.find((p) => p.id === x.pattern);
  const issues = evaluateCreativeTransferConstraints(c, x);
  if (!Object.hasOwn(destinations, x.destination)) issues.push('Unknown destination.');
  if (!run || !p) issues.push('Missing frozen evidence.');
  else {
    const evidence = inspectPatternEvidence(c, p, run.results);
    if (
      x.support.some((id) => !evidence.support.some((r) => r.subject === id)) ||
      x.counter.some((id) => !evidence.counter.some((r) => r.subject === id))
    )
      issues.push('Evidence does not match the frozen pattern and cohort.');
  }
  const primary = [...x.support, ...x.counter];
  const observations = [
    ...new Set([
      ...primary,
      ...x.sample,
      ...x.extra,
      ...(run?.results.filter((r) => primary.includes(r.subject)).flatMap((r) => r.refs) ?? []),
    ]),
  ];
  const rows = observations.flatMap((id) => {
    const o = byId(c, id);
    return o ? [o] : [];
  });
  if (rows.length !== observations.length) issues.push('Unresolved or foreign observation.');
  for (const o of rows) {
    if (
      !validateObservationScope(c, o) ||
      stale(c, o) ||
      o.availability !== 'Available' ||
      !can(c, o, 'compute') ||
      !can(c, o, 'display') ||
      !can(c, o, 'share')
    )
      issues.push(o.id + ' · source restricted, stale or unavailable for sharing.');
  }
  return {
    issues,
    observations,
    policies: [...new Set(rows.map((o) => o.policy))],
    owners: [...new Set(rows.map((o) => o.owner))],
  };
}
export function buildCompetitiveIntelligencePacket(c: Desk) {
  const x = c.draft;
  if (!x) return;
  const prior = selectedPacket(c);
  const validation = validateHandoffPacket(c, x);
  const p: Packet = {
    id:
      prior && ['Draft', 'Under review', 'Ready', 'Returned'].includes(prior.status)
        ? prior.id
        : 'CIP-' + c.ws + '-' + (new Set(c.packets.map((p) => p.id)).size + 1),
    ws: c.ws,
    source: 'Channels → Competitors',
    revision: 1,
    created: c.now,
    status: 'Draft',
    draft: x,
    owners: validation.owners,
    observations: validation.observations,
    policies: validation.policies,
    limitations: [
      'Synthetic public sample only',
      'Differences do not establish causation or demand.',
      x.constraints,
    ],
    action: destinations[x.destination],
    reviewer: null,
    validation: validation.issues,
  };
  if (prior?.id === p.id) p.revision = prior.revision + 1;
  return lock(p);
}
export function stagePacket(c: Desk) {
  const p = buildCompetitiveIntelligencePacket(c);
  if (!p) return;
  c.packets.push(p);
  c.packet = p.id;
  c.mode = 'Evidence & Handoffs';
  c.notice = 'Packet staged locally. Review the references before confirmation.';
}
const proposalKey = (draft: Draft) =>
  canonical({
    ...draft,
    checks: [],
    sample: [...draft.sample].sort(),
    support: [...draft.support].sort(),
    counter: [...draft.counter].sort(),
    extra: [...draft.extra].sort(),
  });
export function packetIssues(c: Desk, p: Packet) {
  const issues = validateHandoffPacket(c, p.draft).issues;
  if (!c.draft || canonical(p.draft) !== canonical(c.draft))
    issues.push('Draft changed. Rebuild the packet.');
  if (
    c.packets.some(
      (x) =>
        x.status === 'Simulated handoff' &&
        x.id !== p.id &&
        proposalKey(x.draft) === proposalKey(p.draft),
    )
  )
    issues.push('Duplicate submission already recorded.');
  return issues;
}
const transitions: Record<Packet['status'], Packet['status'][]> = {
  Draft: ['Under review'],
  'Under review': ['Ready', 'Returned'],
  Ready: ['Simulated handoff', 'Returned'],
  'Simulated handoff': ['Accepted', 'Returned'],
  Accepted: [],
  Returned: [],
};
export function transition(d: Data, c: Desk, status: Packet['status']) {
  const p = selectedPacket(c);
  if (!p || p.ws !== c.ws || !transitions[p.status].includes(status)) return false;
  const issues = packetIssues(c, p);
  if (status !== 'Returned' && issues.length) return false;
  if (status === 'Simulated handoff') {
    const id = 'HND-' + p.id + '-r' + p.revision;
    if (!p.reviewer || d.handoffPreviews.some((h) => h.id === id)) return false;
    const handoff = buildCrossModuleHandoff({
      id,
      workspaceId: c.ws,
      destinationModule: p.draft.destination,
      sourceEntityRef: p.id,
      title: 'Competitive hypothesis · ' + p.draft.pattern,
      payloadSummary:
        p.action + ' · ' + p.draft.run + ' · local evidence candidate, human review required.',
      createdAt: c.now,
    });
    d.handoffPreviews.unshift(handoff);
  }
  c.packets.push(
    lock({
      ...p,
      status,
      revision: p.revision + 1,
      validation: issues,
      reviewer: status === 'Ready' ? 'Local editor' : p.reviewer,
      created: c.now,
    }),
  );
  c.notice = p.id + ' · ' + status + ' · local simulation only';
  return true;
}
