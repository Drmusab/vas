import {
  clone,
  freeze,
  uid,
  newNode,
  node,
  connected,
  ends,
  sameScope,
  type Plan,
  type Node,
  type Kind,
  type Link,
  type Relation,
  type Snapshot,
  type Review,
  type Requirement,
  type Assumption,
  type Criterion,
  type Decision,
  type Proposal,
} from './models.ts';
import { analyze, cycles, sourceHealth } from './analysis.ts';
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export function compare(a: Plan, b: Plan) {
  const before = new Map(a.nodes.map((n) => [n.id, n]));
  return [
    ...b.nodes
      .filter((n) => !equal(before.get(n.id), n))
      .map((n) => n.id + (before.has(n.id) ? ' revised' : ' added')),
    ...a.nodes.filter((n) => !b.nodes.some((x) => x.id === n.id)).map((n) => n.id + ' removed'),
    ...(['links', 'criteria', 'assumptions', 'sources', 'decisions'] as const)
      .filter((k) => !equal(a[k], b[k]))
      .map((k) => k + ' changed'),
  ];
}
type Entry = { before: Plan; after: Plan; reason: string; by: string; at: string };
export class Repository {
  plan: Plan;
  past: Entry[] = [];
  future: Entry[] = [];
  snapshots: Snapshot[] = [];
  constructor(plan: Plan) {
    this.plan = plan;
    this.snapshot('Opening blueprint');
  }
  snapshot(name: string) {
    if (!name.trim()) throw Error('Name the snapshot.');
    const s = freeze({
      id: uid('SNAP'),
      name: name.trim(),
      time: new Date().toISOString(),
      plan: clone(this.plan),
    });
    this.snapshots = [...this.snapshots, s];
    return s;
  }
  commit(reason: string, fn: (draft: Plan) => void, force = false) {
    if (!reason.trim()) throw Error('Describe this revision.');
    const before = this.plan,
      p = clone(before);
    fn(p);
    if (!force && equal(before, p)) return;
    const nodes = new Set(p.nodes.map((n) => n.id));
    if (nodes.size !== p.nodes.length) throw Error('Duplicate entity identity.');
    const keys = new Set<string>();
    for (const l of p.links) {
      const k = JSON.stringify([l.kind, l.from, l.to]);
      if (keys.has(k) || !nodes.has(l.from) || !nodes.has(l.to))
        throw Error('Duplicate or missing relationship endpoint.');
      keys.add(k);
    }
    for (const list of [p.criteria, p.assumptions, p.sources])
      if (new Set(list.map((x) => x.id)).size !== list.length)
        throw Error('Duplicate specification identity.');
    if (
      p.criteria.some(
        (c) => !p.nodes.some((n) => n.id === c.deliverable && n.kind === 'Deliverable'),
      )
    )
      throw Error('Criterion requires an existing deliverable.');
    const cycle = cycles(p),
      prior = cycles(before);
    if ([...cycle].some((id) => !prior.has(id)))
      throw Error('This dependency would create a cycle.');
    p.revision = uid('BP');
    p.parent = before.revision;
    p.number = before.number + 1;
    const changed = new Set<string>();
    for (const l of [
      ...before.links.filter((l) => !p.links.some((n) => equal(n, l))),
      ...p.links.filter((l) => !before.links.some((n) => equal(n, l))),
    ]) {
      changed.add(l.from);
      changed.add(l.to);
    }
    for (const c of [
      ...before.criteria.filter((c) => !p.criteria.some((n) => equal(n, c))),
      ...p.criteria.filter((c) => !before.criteria.some((n) => equal(n, c))),
    ])
      changed.add(c.deliverable);
    let approved = false;
    for (const n of p.nodes) {
      const prev = before.nodes.find((v) => v.id === n.id);
      if (equal(n, prev) && !changed.has(n.id)) continue;
      if (prev?.review === 'Approved' && n.review === 'Approved') n.review = 'Draft';
      if (prev?.review !== 'Approved' && n.review === 'Approved') approved = true;
      n.revision = p.revision;
    }
    this.plan = p;
    this.past = [
      ...this.past.slice(-79),
      { before, after: p, reason, by: 'Local editor', at: new Date().toISOString() },
    ];
    this.future = [];
    if (approved) this.snapshot('Approved specifications · revision ' + p.number);
  }
  undo(redo = false) {
    const a = redo ? this.future : this.past,
      b = redo ? this.past : this.future;
    const entry = a.pop();
    if (entry) {
      b.push(entry);
      this.plan = redo ? entry.after : entry.before;
    }
  }
  restore(s: Snapshot) {
    if (!sameScope(this.plan, s.plan)) throw Error('Select a snapshot from this Blueprint scope.');
    const latest = this.plan.sources;
    this.snapshot('Before restoring ' + s.name);
    this.commit(
      'Restore ' + s.name,
      (p) => {
        Object.assign(p, clone(s.plan), { sources: clone(latest) });
        for (const n of p.nodes) n.review = 'Draft';
      },
      true,
    );
  }
}
export function create(p: Plan, kind: Kind, title: string) {
  if (!title.trim()) throw Error('Enter a title.');
  const prefix = kind === 'Requirement' ? 'REQ' : kind === 'Deliverable' ? 'DEL' : 'WP';
  const n = newNode(kind, uid(prefix), title.trim(), p.revision, p);
  p.nodes.push(n);
  return n;
}
export function duplicate(p: Plan, id: string) {
  const src = node(p, id);
  if (src.kind !== 'Requirement') throw Error('Select a requirement.');
  const r = clone(src);
  r.id = uid('REQ');
  r.title += ' (draft)';
  r.life = 'Proposed';
  r.review = 'Draft';
  r.omission = '';
  r.constraints.forEach((c) => (c.id = uid('CON')));
  p.nodes.push(r);
  for (const l of p.links.filter((l) => l.from === id)) p.links.push({ ...l, from: r.id });
  return r;
}
export function link(p: Plan, kind: Relation, from: string, to: string, reason: string) {
  const a = node(p, from),
    b = node(p, to),
    [ka, kb] = ends[kind];
  if (a.kind !== ka || b.kind !== kb) throw Error('Choose the required endpoint types.');
  if (!sameScope(a, p) || !sameScope(b, p))
    throw Error('Review the record scope before linking it.');
  if (!reason.trim()) throw Error('Explain the relationship.');
  if (p.links.some((l) => l.kind === kind && l.from === from && l.to === to))
    throw Error('This relationship already exists.');
  if (kind === 'Ownership' && connected(p, to, kind, true).length)
    throw Error('Remove the current accountable owner before reassigning.');
  if (kind === 'Dependency') {
    const pending = [to],
      visited = new Set<string>();
    while (pending.length) {
      const next = pending.pop()!;
      if (next === from) throw Error('Dependency would create a cycle.');
      if (visited.has(next)) continue;
      visited.add(next);
      pending.push(...connected(p, next, 'Dependency'));
    }
  }
  p.links.push({ kind, from, to, reason: reason.trim() });
}
export function unlink(p: Plan, l: Link) {
  p.links = p.links.filter((x) => !(x.kind === l.kind && x.from === l.from && x.to === l.to));
}
export function review(p: Plan, id: string, to: Review) {
  const n = node(p, id);
  if (n.review === to) throw Error('Choose a different review state.');
  if (to === 'Approved' && (n.review !== 'In review' || analyze(p).specification(n) !== 'Complete'))
    throw Error('Submit a complete specification for review before approval.');
  if (to === 'Rejected' && n.review !== 'In review')
    throw Error('Submit this record for review first.');
  n.review = to;
}
export function removeDraft(p: Plan, id: string) {
  const n = node(p, id);
  if (n.kind !== 'Requirement' || n.review !== 'Draft' || n.life !== 'Proposed')
    throw Error('Only a proposed draft may be deleted. Archive this record instead.');
  p.nodes = p.nodes.filter((v) => v.id !== id);
  p.links = p.links.filter((l) => l.from !== id && l.to !== id);
  for (const a of p.assumptions) a.related = a.related.filter((x) => x !== id);
}
export function origin(p: Plan, r: Requirement, source: string, rationale: string) {
  if (!source) {
    if (!rationale.trim()) throw Error('Describe the manual origin.');
    r.origins.push({ kind: 'manual', rationale: rationale.trim(), author: 'Local editor' });
    return;
  }
  const s = p.sources.find((s) => s.id === source);
  if (!s || !sameScope(s, p) || !sameScope(r, p))
    throw Error('Source is missing or outside this project scope.');
  if (r.origins.some((o) => o.kind === 'external' && o.source === source))
    throw Error('Source is already attached.');
  r.origins.push({ kind: 'external', source, revision: s.revision });
}
export function reassess(p: Plan, id: string, source: string) {
  const r = node(p, id),
    s = p.sources.find((x) => x.id === source);
  if (r.kind !== 'Requirement' || !s || !sameScope(p, s))
    throw Error('Current source is unavailable in this scope.');
  const o = r.origins.find((o) => o.kind === 'external' && o.source === source);
  if (o?.kind !== 'external' || sourceHealth(p, o) !== 'Stale')
    throw Error('Choose a stale captured source.');
  o.revision = s.revision;
  r.review = 'Needs review';
}
export function saveCriterion(p: Plan, c: Criterion) {
  if (node(p, c.deliverable).kind !== 'Deliverable' || !c.description.trim())
    throw Error('Select a deliverable and define a verifiable condition.');
  if (['Passed', 'Failed'].includes(c.status) && (!c.evidence.trim() || !c.note.trim()))
    throw Error('Record evidence and a verification note for this result.');
  p.criteria = [...p.criteria.filter((x) => x.id !== c.id), clone(c)];
}
export function saveAssumption(p: Plan, a: Assumption) {
  if (
    !a.statement.trim() ||
    !a.owner.trim() ||
    !a.related.length ||
    !a.impact.trim() ||
    !a.resolution.trim()
  )
    throw Error('Include the statement, owner, impacted records, impact and resolution.');
  for (const id of a.related) node(p, id);
  if (a.state === 'Confirmed' && !a.evidence.trim())
    throw Error('Cite evidence for a local confirmation.');
  if (a.state === 'Refuted' && p.assumptions.find((x) => x.id === a.id)?.state !== 'Refuted') {
    for (const id of a.related) node(p, id).review = 'Needs review';
  }
  p.assumptions = [...p.assumptions.filter((x) => x.id !== a.id), clone(a)];
}
export function decide(
  p: Plan,
  key: string,
  basis: string,
  action: Decision['action'],
  reason: string,
  target = '',
) {
  if (!reason.trim()) throw Error('Record a rationale.');
  p.decisions.push({ id: uid('DEC'), key, basis, action, reason: reason.trim(), target });
}
export function adopt(p: Plan, s: Proposal, reason: string) {
  if (
    p.decisions.some(
      (d) => d.key === s.id && d.basis === s.basis && d.action === 'Accepted as draft',
    )
  )
    throw Error('This suggestion was already adopted for this revision.');
  const d = node(p, s.target);
  if (d.kind !== 'Deliverable') throw Error('Select an output.');
  const n = create(p, 'Requirement', s.title) as Requirement;
  n.purpose = s.rationale;
  n.policy = s.policy;
  for (const id of s.sources) origin(p, n, id, '');
  if (!n.origins.length) origin(p, n, '', reason);
  if (s.package) link(p, 'Assignment', n.id, s.package, reason);
  link(p, 'Satisfaction', n.id, d.id, reason);
  decide(p, s.id, s.basis, 'Accepted as draft', reason, n.id);
  return n.id;
}
export function requireScope(p: Plan, n: Node) {
  Object.assign(n, {
    workspace: p.workspace,
    project: p.project,
    episode: p.episode,
    series: p.series,
  });
  n.review = 'Needs review';
}
export function registerSource(p: Plan, s: Plan['sources'][number]) {
  if (!sameScope(p, s))
    throw Error(
      'The supplied scope differs from the active workspace, project, series or episode.',
    );
  if (!s.entity.trim() || !s.revision.trim() || !s.label.trim())
    throw Error('Supply the entity ID, observed revision and descriptive label.');
  const id = s.module + '|' + s.entity.trim();
  if (p.sources.some((r) => r.id === id))
    throw Error('Reference already exists. Record a new observation instead.');
  p.sources.push({ ...clone(s), id, entity: s.entity.trim(), revision: s.revision.trim() });
  return id;
}
