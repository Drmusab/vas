import {
  byId,
  capture,
  clone,
  freeze,
  uid,
  fields,
  readField,
  type Source,
  type Shot,
  type Plan,
  type Destination,
  type Spec,
  type Option,
} from './models.ts';
import { record, touch, switchMethod, executionReceipt, type Permit } from './commands.ts';
import { assess, sourceStatus } from './validation.ts';
export const changes: Record<Source['kind'], string[]> = {
  Storyboard: ['Visual intent changed', 'Timing changed', 'Panel removed'],
  Script: ['Script text changed', 'Timing changed'],
  Asset: ['Asset reference stale', 'Execution requirement changed'],
  Claim: ['Claim reference changed'],
  Style: ['Style constraint updated'],
  Moment: ['Moment context changed'],
  Beat: ['Narrative beat changed'],
};
export function reviseSource(sources: Source[], id: string, change: string, label: string) {
  const s = sources.find((r) => r.id === id);
  if (!s || !changes[s.kind].includes(change)) throw Error('Choose a supported upstream change.');
  if (!label.trim()) throw Error('Describe the revised input.');
  return sources.map((r) =>
    r === s
      ? {
          ...r,
          version: uid('UP'),
          label: label.trim(),
          change,
          available: change !== 'Panel removed',
        }
      : r,
  );
}
export function acknowledge(p: Plan, s: Shot, sourceId: string, sources: Source[], reason: string) {
  const a = s.anchors.find((a) => a.id === sourceId),
    latest = sources.find((r) => r.id === sourceId);
  if (!a || sourceStatus(a, sources) === 'Current') throw Error('Choose a changed source.');
  record(
    p,
    s,
    a.id + ' @ ' + a.version,
    latest?.available ? 'Reviewed ' + latest.version : 'Detached missing ' + a.id,
    reason,
  );
  s.anchors = latest?.available
    ? s.anchors.map((x) => (x === a ? capture(latest) : x))
    : s.anchors.filter((x) => x !== a);
  touch(p, s);
}
export function decide(
  p: Plan,
  s: Shot,
  to: Shot['review'] | 'Comment' | 'Intentional coverage.unassigned',
  reason: string,
  sources: Source[],
) {
  const assessment = assess(p, s, sources);
  if (
    to === 'Approved' &&
    assessment.issues.some(
      (f) =>
        f.rule.startsWith('spec.') ||
        f.rule.startsWith('source.') ||
        f.rule.startsWith('anchor.') ||
        f.rule.startsWith('identity.') ||
        f.rule === 'timing.screen',
    )
  )
    throw Error('Complete the specification and review source references before approval.');
  if (
    to === 'Intentional coverage.unassigned' &&
    !assessment.issues.some((f) => f.rule === 'coverage.unassigned')
  )
    throw Error('This coverage exception does not apply to this revision.');
  if (s.review === to) throw Error('Choose a different decision.');
  record(p, s, s.review, to, reason);
  if (to !== 'Comment' && to !== 'Intentional coverage.unassigned') s.review = to;
}
export const outcomes = [
  'Captured',
  'Source acquired',
  'Asset produced',
  'Needs retake',
  'Needs rework',
  'Blocked',
  'Cancelled',
  'Start execution',
] as const;
export function logOutcome(
  p: Plan,
  s: Shot,
  outcome: (typeof outcomes)[number],
  reason: string,
  sources: Source[],
  permit?: Permit,
) {
  if (!reason.trim()) throw Error('Enter an execution receipt rationale.');
  const complete = ['Captured', 'Source acquired', 'Asset produced'].includes(outcome);
  if (complete && assess(p, s, sources).state !== 'Ready')
    throw Error('Resolve readiness findings before recording a completion preview.');
  if (outcome === 'Blocked') {
    record(p, s, s.execution, 'Blocked receipt', reason);
    s.requirements.push({ id: uid('REQ'), kind: 'Resource', label: reason, state: 'Missing' });
    touch(p, s);
    return;
  }
  executionReceipt(
    p,
    s,
    complete
      ? 'Completed'
      : outcome === 'Cancelled'
        ? 'Cancelled'
        : outcome === 'Start execution'
          ? 'In progress'
          : 'Needs rework',
    outcome + ' · ' + reason.trim(),
    permit,
  );
}
export function adopt(p: Plan, s: Shot, o: Option, reason: string) {
  if (!reason.trim()) throw Error('Explain the production trade-off.');
  record(p, s, s.spec.kind, 'Adopt ' + o.label, reason);
  switchMethod(p, s, o.spec.kind, o);
}
export function requirementsFor(spec: Spec) {
  return fields[spec.kind].map((field) => ({ field, value: readField(spec, field) }));
}
function routePayload(spec: Spec) {
  switch (spec.kind) {
    case 'Live action':
      return { kind: 'camera-brief' as const, technical: spec.values };
    case 'B-roll':
      return { kind: 'acquisition-brief' as const, technical: spec.values };
    case 'Archive / stock':
      return { kind: 'rights-request' as const, technical: spec.values };
    case 'Motion graphics':
      return { kind: 'motion-design-brief' as const, technical: spec.values };
    case 'AI generation':
      return { kind: 'prompt-package' as const, technical: spec.values };
    case 'Screen capture':
      return { kind: 'capture-specification' as const, technical: spec.values };
    case 'Diagram':
      return { kind: 'diagram-data-brief' as const, technical: spec.values };
  }
}
export function handoff(p: Plan, sources: Source[], ids: string[], destination: Destination) {
  if (!ids.length || new Set(ids).size !== ids.length)
    throw Error('Choose at least one distinct shot.');
  ids.forEach((id) => byId(p, id));
  const set = new Set(ids);
  const rows = p.shots
    .filter((s) => set.has(s.id))
    .map((s) => {
      const a = assess(p, s, sources);
      return {
        shotId: s.id,
        shotRevision: s.revision,
        number: s.number,
        description: s.description,
        intent: s.intent,
        scene: s.scene,
        storyOrder: p.shots.filter((x) => x.scene === s.scene).indexOf(s) + 1,
        executionOrder: p.order.indexOf(s.id) + 1,
        method: s.spec.kind,
        route: routePayload(s.spec),
        setup: s.setup,
        screenMs: s.ms,
        executionMinutes: s.effortMinutes,
        dependencies: s.depends,
        requirements: s.requirements,
        sourceReferences: s.anchors,
        storyboardHandoff: s.origin ?? null,
        review: s.review,
        execution: s.execution,
        readiness: a.state,
        findings: a.issues,
        receipts: p.decisions.filter((d) => d.shot === s.id),
        coverage: p.coverage.filter((c) => c.eligible.includes(s.id)).map((c) => c.id),
      };
    });
  return freeze(
    clone({
      id: uid('HAND'),
      schemaVersion: 1 as const,
      workspace: 'VAS',
      project: p.id,
      shotListRevision: p.revision,
      destination,
      status: 'Frontend preview only',
      rows,
    }),
  );
}
export type Package = ReturnType<typeof handoff>;
export function serialize(data: Package, format: string) {
  if (format === 'JSON') return JSON.stringify(data, null, 2);
  if (format === 'Markdown')
    return [
      '# ' + data.destination + ' preview',
      data.project + ' · ' + data.shotListRevision,
      ...data.rows.flatMap((r) => [
        '## ' + r.shotId + ' · ' + r.description,
        ...Object.entries(r).map(
          ([k, v]) => '- ' + k + ' — ' + (typeof v === 'object' ? JSON.stringify(v) : String(v)),
        ),
      ]),
    ].join('\n\n');
  const names = ['shotListRevision', 'destination', ...Object.keys(data.rows[0])];
  const cell = (v: unknown) => {
    let text = typeof v === 'object' ? JSON.stringify(v) : String(v ?? '');
    if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return [
    names.map(cell).join(','),
    ...data.rows.map((r) =>
      [data.shotListRevision, data.destination, ...Object.values(r)].map(cell).join(','),
    ),
  ].join('\r\n');
}
export function compare(p: Plan, other: Plan) {
  const a = new Map(other.shots.map((s) => [s.id, s]));
  return [
    ...p.shots.flatMap((s, i) =>
      !a.has(s.id)
        ? [s.id + ' added']
        : JSON.stringify(s) !== JSON.stringify(a.get(s.id))
          ? [s.id + ' specification or review changed']
          : other.shots[i]?.id !== s.id
            ? [s.id + ' story position changed']
            : [],
    ),
    ...other.shots.filter((s) => !p.shots.some((x) => x.id === s.id)).map((s) => s.id + ' removed'),
    ...(p.order.join() !== other.order.join() ? ['Execution order changed'] : []),
    ...(JSON.stringify(p.coverage) !== JSON.stringify(other.coverage)
      ? ['Coverage contract changed']
      : []),
    ...(JSON.stringify(p.decisions) !== JSON.stringify(other.decisions)
      ? ['Decision history changed']
      : []),
  ];
}
