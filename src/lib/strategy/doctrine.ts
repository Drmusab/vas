import {
  activeObjectives,
  addEvent,
  clone,
  day,
  deny,
  doctrine,
  edit,
  lock,
  objective,
  ref,
  result,
  same,
  seal,
  version,
  yes,
  type ChannelDoctrine,
  type Desk,
  type StrategicObjective,
  type GrowthPlaybook,
} from './domain.ts';
import { reviewedFinding } from './assessment.ts';
import { canonical } from '../channels/publishing/contract.ts';

export function calculateStrategicRevisionDiff(
  a: unknown,
  b: unknown,
  path = '',
): { field: string; before: string; after: string }[] {
  if (a === b) return [];
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const left = a as Record<string, unknown>,
      right = b as Record<string, unknown>;
    return [...new Set([...Object.keys(left), ...Object.keys(right)])].flatMap((key) =>
      calculateStrategicRevisionDiff(left[key], right[key], path ? path + ' › ' + key : key),
    );
  }
  return [
    { field: path, before: a == null ? '—' : canonical(a), after: b == null ? '—' : canonical(b) },
  ];
}
export function detectDoctrineContradictions(s: Desk, doc: ChannelDoctrine, p?: GrowthPlaybook) {
  const rows: { source: string; reason: string; block: boolean }[] = [];
  function flag(source: string, reason: string, block = true) {
    rows.push({ source: ref(doc) + ' · ' + source, reason, block });
  }
  const active = doc.pillars.filter((k) => k.active),
    goals = activeObjectives(s);
  if (
    !doc.audiences.some((a) => a.Name === doc.value['Intended audience']) ||
    (p && !doc.audiences.some((a) => a.Name === p.audience))
  )
    flag('Audience', 'The intended audience must match a defined archetype.');
  if (new Set(active.map((k) => k.Name.toLowerCase().trim())).size !== active.length)
    flag('Pillars', 'Overlapping active pillar names need distinct boundaries.');
  if (active.length > 6)
    flag(
      'Pillars',
      'More than six active pillars dilute the current six-part editorial plan.',
      false,
    );
  for (const o of goals) {
    if (!active.some((k) => k.id === o.pillar) || !doc.audiences.some((a) => a.Name === o.audience))
      flag(ref(o), 'Revisit audience and pillar links before using this objective.', false);
    if (
      goals.some(
        (x) =>
          x.id !== o.id &&
          o.dimension === x.dimension &&
          o.horizon === x.horizon &&
          x.unit === o.unit &&
          x.target !== null &&
          o.target !== null &&
          x.target !== o.target,
      )
    )
      flag(ref(o), 'Different targets for the same horizon and measure. Review priorities.', false);
  }
  if (
    /guarantee[d]? (results|success|profits)|clickbait|hide sponsorship/i.test(
      doc.identity['Core promise'] + ' ' + doc.value['Core benefit'],
    )
  )
    flag('Core promise', 'This promise conflicts with accuracy or transparency commitments.');
  for (const c of doc.claims)
    if (c.basis === 'Contradicted')
      flag(c.label, 'Contradictory evidence remains unresolved.', false);
  if (p) {
    const text = [p.plan.Intervention, p.plan.Actions, p.plan.Title].join(' ');
    if (p.packaging === 'Exaggerated' || /clickbait|mislead|guaranteed results/i.test(text))
      flag('Anti-clickbait', 'Use a precise, accurate promise.');
    if (p.sponsor === 'Hidden' || /hide sponsorship|undisclosed sponsor/i.test(text))
      flag('Trust', 'Disclose commercial support before approval.');
    if (!p.sources)
      flag(
        'Evidence standards',
        'Confirm the proposed source review.',
        doc.hard.includes('Evidence standards') || doc.hard.includes('Accuracy'),
      );
    if (!p.original)
      flag(
        'Originality',
        'Check the rights and creative origin.',
        doc.hard.includes('Originality'),
      );
    if (!p.captions)
      flag('Accessibility', 'Plan captions and a transcript.', doc.hard.includes('Accessibility'));
    if (
      p.hours === null ||
      p.hours <= 0 ||
      !Number.isFinite(p.hours) ||
      p.hours > s.capacity ||
      !Number.isFinite(s.capacity)
    )
      flag('Capacity', 'The plan needs a positive effort estimate within available hours.');
  }
  return rows;
}
export function evaluateDoctrineAlignment(s: Desk, p: GrowthPlaybook) {
  const doc = doctrine(s),
    issues = detectDoctrineContradictions(s, doc, p)
      .filter((z) => z.block)
      .map((z) => z.reason);
  if (!same(s, p) || p.doctrine !== ref(doc))
    issues.push('Doctrine changed. Reassess this playbook.');
  return result(issues, 'Aligned with active doctrine');
}
function incomplete(o: object) {
  return Object.values(o).some((v) => typeof v === 'string' && !v.trim());
}
export function validateChannelDoctrine(s: Desk, doc: ChannelDoctrine) {
  const issues = detectDoctrineContradictions(s, doc)
    .filter((z) => z.block)
    .map((z) => z.reason);
  if (!same(s, doc) || doc.id !== doctrine(s).id) issues.push('Incorrect doctrine scope.');
  if (
    [doc.identity, doc.value, doc.guards, ...doc.audiences, ...doc.pillars].some(incomplete) ||
    doc.claims.some((c) => !c.text.trim())
  )
    issues.push('Complete all editorial fields.');
  if (
    !doc.pillars.some((k) => k.active) ||
    doc.pillars.some((k) => !Number.isInteger(k.priority) || k.priority < 1)
  )
    issues.push('Keep at least one active pillar and assign positive priorities.');
  const finding = reviewedFinding(s);
  if (
    doc.claims.some(
      (c) =>
        c.basis === 'Evidence-supported' &&
        (!finding ||
          c.source !== finding.id + ' ' + finding.revisionId ||
          c.text !== finding.observation),
    )
  )
    issues.push(
      'For evidence support, insert the current reviewed observation under Value. Keep other claims unverified.',
    );
  return result(issues);
}
export function draftDoctrine(s: Desk) {
  if (s.draft.doc) return;
  const current = doctrine(s);
  edit(s, (d) => {
    d.doc = {
      ...clone(current),
      revision: current.revision + 1,
      status: 'Proposed',
      createdAt: s.now,
      approvedAt: null,
      approvedBy: null,
    };
  });
}
export function reviewDoctrine(s: Desk, approve = false) {
  const doc = s.draft.doc;
  if (!doc || doc.revision !== doctrine(s).revision + 1) return deny('Start a new revision.');
  const check = validateChannelDoctrine(s, doc);
  if (!check.ok) return check;
  if (!approve) {
    doc.status = 'Under Review';
    return yes('Review the changes and approve explicitly.');
  }
  if (doc.status !== 'Under Review') return deny('Review the draft first.');
  const prior = doctrine(s);
  s.history.push(
    lock({ ...doc, status: 'Approved', approvedAt: s.now, approvedBy: 'Demo editor' }),
  );
  addEvent(s, 'Doctrine revised', ref(doc), doc.identity.Mission, [ref(prior)]);
  s.draft.doc = null;
  seal(s);
  return yes('Doctrine approved. Review affected objectives and decisions.');
}
export function validateStrategicObjective(s: Desk, o: StrategicObjective) {
  const issues: string[] = [],
    doc = doctrine(s);
  if (!same(s, o) || o.doctrine !== ref(doc))
    issues.push('Review the objective against the current doctrine.');
  if (
    !doc.pillars.some((p) => p.id === o.pillar && p.active) ||
    !doc.audiences.some((a) => a.Name === o.audience)
  )
    issues.push('Choose a current audience and active pillar.');
  if (
    incomplete({ ...o, unit: 'optional' }) ||
    !Number.isFinite(Date.parse(o.due)) ||
    o.due <= day(s)
  )
    issues.push('Complete the objective with a future review date.');
  if (o.target !== null && (!Number.isFinite(o.target) || !o.unit.trim()))
    issues.push('A numeric target requires a valid value and unit.');
  return result(issues);
}
export function draftObjective(s: Desk, id?: string) {
  const current = s.objectives.findLast((o) => o.id === id);
  if (s.draft.objective) return;
  const doc = doctrine(s);
  const o: StrategicObjective = {
    ...clone(current ?? objective(s)),
    ...version(
      s,
      current?.id ?? 'OBJ-' + (activeObjectives(s).length + 1),
      s.now,
      (current?.revision ?? 0) + 1,
    ),
    doctrine: ref(doc),
    status: 'Proposed',
  };
  if (!current)
    Object.assign(o, {
      title: '',
      outcome: '',
      criterion: '',
      target: null,
      unit: '',
      baseline: '',
      audience: doc.audiences[0].Name,
      pillar: doc.pillars.find((k) => k.active)?.id,
    });
  edit(s, (d) => {
    d.objective = o;
  });
  addEvent(s, 'Objective proposed', ref(o), o.title || 'New objective', [o.doctrine]);
}
export function approveObjective(s: Desk) {
  const o = s.draft.objective;
  if (!o) return deny('No objective draft.');
  const check = validateStrategicObjective(s, o);
  if (!check.ok) return check;
  s.objectives.push(lock({ ...o, status: 'Approved' }));
  s.selected = o.id;
  s.dimension = o.dimension;
  addEvent(s, 'Objective approved', ref(o), o.outcome, [o.doctrine]);
  s.draft.objective = null;
  seal(s);
  return yes('Objective approved for ' + o.doctrine);
}
