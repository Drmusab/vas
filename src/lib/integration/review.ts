import { freeze } from '../script/models.ts';
import {
  identity,
  owners,
  sameScope,
  type Descriptor,
  type HandoffManifest,
  type RevisionRef,
  type Kind,
} from '../types/production.ts';
export function resolve(rows: Descriptor[], r: RevisionRef) {
  if (owners[r.entityType] !== r.module || !r.revisionId) return 'Invalid reference';
  const n = rows.find((n) => identity(n.ref) === identity(r));
  return !n
    ? 'Missing reference'
    : n.ref.revisionId !== r.revisionId
      ? 'Stale revision'
      : 'Current';
}
export function impact(rows: Descriptor[], r: RevisionRef) {
  const visited = new Set([identity(r)]),
    downstream: Descriptor[] = [];
  for (const upstream of visited)
    for (const n of rows) {
      const key = identity(n.ref);
      if (!visited.has(key) && n.inputs.some((i) => identity(i) === upstream)) {
        visited.add(key);
        downstream.push(n);
      }
    }
  return downstream;
}
const allowed: Partial<Record<Kind, Kind[]>> = {
  researchProject: ['idea'],
  block: ['source', 'claim'],
  section: ['beat'],
  panel: ['block'],
  shot: ['panel'],
  requirement: ['shot'],
  schedule: ['package'],
  gate: ['schedule'],
  timeline: ['gate'],
};
function validate(rows: Descriptor[], s: RevisionRef, d: RevisionRef) {
  if (!sameScope(s, d)) throw Error('Workspace or project mismatch.');
  if (!allowed[d.entityType]?.includes(s.entityType))
    throw Error('Unsupported production handoff.');
  for (const r of [s, d]) {
    const state = resolve(rows, r);
    if (state !== 'Current') throw Error(state + ' · ' + r.entityId);
  }
  if (!rows.find((n) => identity(n.ref) === identity(s))!.eligible)
    throw Error('The source requires editorial review.');
}
export class ReviewQueue {
  private counter = 0;
  private records = new Map<string, HandoffManifest>();
  history(scope: RevisionRef) {
    return [...this.records.values()].filter((m) => identity(m.destination) === identity(scope));
  }
  prepare(
    rows: Descriptor[],
    s: RevisionRef,
    d: RevisionRef,
    description: string,
    issues: string[] = [],
    related: RevisionRef[] = [],
  ) {
    validate(rows, s, d);
    this.checkReferences(rows, d, related);
    const m: HandoffManifest = {
      id: 'PP-' + ++this.counter,
      schemaVersion: 1,
      source: { ...s },
      destination: { ...d },
      references: [s, ...related].map((r) => ({ ...r })),
      preview: description,
      assumptions: ['Local frontend session'],
      issues: [...issues],
      validation: ['Scope, ownership, eligibility and revisions checked'],
      requiresApproval: true,
      status: 'Preview',
    };
    this.records.set(m.id, freeze(m));
    return m;
  }
  decide(
    id: string,
    decision: 'Approve' | 'Reject' | 'Cancel',
    reviewer: string,
    rows: Descriptor[],
    apply: (m: HandoffManifest) => string,
  ) {
    const m = this.records.get(id);
    if (!m || m.status !== 'Preview') throw Error('This proposal is no longer pending.');
    if (decision !== 'Cancel' && !reviewer.trim()) throw Error('Enter the local reviewer name.');
    let revision: string | undefined;
    if (decision === 'Approve') {
      validate(rows, m.source, m.destination);
      this.checkReferences(rows, m.destination, m.references);
      revision = apply(m);
    }
    const next: HandoffManifest = {
      ...m,
      status:
        decision === 'Approve'
          ? 'Applied locally'
          : decision === 'Reject'
            ? 'Rejected'
            : 'Cancelled',
      reviewer: reviewer.trim(),
      appliedRevision: revision,
    };
    this.records.set(id, freeze(next));
    return next;
  }
  private checkReferences(rows: Descriptor[], destination: RevisionRef, references: RevisionRef[]) {
    for (const r of references) {
      if (
        !sameScope(r, destination) ||
        resolve(rows, r) !== 'Current' ||
        !rows.find((n) => identity(n.ref) === identity(r))?.eligible
      )
        throw Error('A supporting reference changed or requires review · ' + r.entityId);
    }
  }
}
