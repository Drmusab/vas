import { previewOrigin } from '../types/production.ts';
import {
  copy,
  emptyReview,
  validatePair,
  type Change,
  type Decision,
  type Snapshot,
  type Session,
  type Receipt,
  type Review,
  type Resolution,
  type Conflict,
} from './models.ts';
import { compare, semantic } from './compare.ts';
import { mergeReview } from './merge.ts';
export function start(a: Snapshot, b: Snapshot, id: string): Session {
  validatePair(a, b);
  return {
    id,
    baseline: a.id,
    candidate: b.id,
    createdAt: new Date().toISOString(),
    owner: 'Local editor',
    review: emptyReview(),
    past: [],
    future: [],
    events: [],
    receipts: [],
    mergeBase: '',
    alternate: '',
  };
}
function log(s: Session, target: string, from: string, to: string, rationale: string) {
  s.events.push({
    id: s.id + '-E' + (s.events.length + 1),
    target,
    from,
    to,
    rationale,
    reviewer: s.owner,
    at: new Date().toISOString(),
  });
}
export function update(
  s: Session,
  target: string,
  from: string,
  to: string,
  note: string,
  fn: (v: Review) => void,
) {
  if (!note.trim()) throw Error('Enter the editorial rationale.');
  const next = copy(s.review);
  fn(next);
  s.past.push(s.review);
  s.review = next;
  s.future = [];
  log(s, target, from, to, note.trim());
}
export function decide(
  s: Session,
  c: Change,
  decision: Decision['status'],
  note: string,
  wording?: string,
) {
  if (c.session !== s.id) throw Error('This change belongs to an earlier review session.');
  if (c.kind === 'Unresolved' && decision === 'Accepted')
    throw Error('Resolve the entity alignment before accepting this change.');
  if (['Confirmed shift', 'Dismissed'].includes(decision) && c.layer !== 'Semantic')
    throw Error('This interpretation applies to a semantic warning only.');
  if (wording !== undefined && (c.layer !== 'Textual' || !wording.trim()))
    throw Error('Revised wording requires a nonempty text proposal.');
  const prev = s.review.decisions[c.id]?.status ?? 'Pending';
  update(s, c.id, prev, decision, note, (r) => {
    r.decisions[c.id] = {
      status: decision,
      rationale: note.trim(),
      reviewer: s.owner,
      ...(wording ? { wording } : {}),
    };
  });
}
export function undo(s: Session, redo = false) {
  const source = redo ? s.future : s.past,
    dest = redo ? s.past : s.future;
  if (!source.length) throw Error('No review action to restore.');
  dest.push(s.review);
  s.review = source.pop()!;
  log(s, s.id, 'Local review', redo ? 'Redo' : 'Undo', 'Restored a prior local review state.');
}
export function resolveConflict(
  s: Session,
  c: Conflict,
  choice: Resolution['choice'],
  draft: string,
  note: string,
) {
  if (choice === 'Manual draft' && !draft.trim()) throw Error('Enter a local resolution draft.');
  update(s, c.id, s.review.resolutions[c.id]?.choice ?? 'Unresolved', choice, note, (r) => {
    r.resolutions[c.id] = {
      choice,
      draft: choice === 'Manual draft' ? draft.trim() : '',
      rationale: note,
    };
  });
}
export function adoption(all: Snapshot[], s: Session) {
  const a = all.find((v) => v.id === s.baseline)!,
    b = all.find((v) => v.id === s.candidate)!;
  const { changes } = compare(a, b, s.id, s.review.matches),
    accepted = changes.filter(
      (c) => s.review.decisions[c.id]?.status === 'Accepted' && c.layer !== 'Semantic',
    ),
    issues: string[] = [],
    warnings: string[] = [];
  const working = copy(a),
    units = working.units,
    acceptedIds = new Set(accepted.map((c) => c.id));
  if (!accepted.length) issues.push('Accept at least one concrete change.');
  for (const c of accepted) {
    const i = units.findIndex((u) => u.id === c.left[0]),
      unit = units[i],
      candidate = b.units.find((u) => u.id === c.right[0]);
    if (c.field === 'membership') {
      const additions = b.units.filter((u) => c.right.includes(u.id));
      for (const id of c.left) {
        const n = units.findIndex((u) => u.id === id);
        if (n >= 0) units.splice(n, 1);
      }
      for (const u of additions)
        units.splice(Math.min(b.units.indexOf(u), units.length), 0, copy(u));
      if (additions.length && c.left.length) {
        const old = a.units
            .filter((u) => c.left.includes(u.id))
            .map((u) => u.text)
            .join(' '),
          next = additions.map((u) => u.text).join(' ');
        if (semantic(old, next).some((w) => w.risk === 'High'))
          issues.push('Review high-risk wording bundled into ' + c.summary + '.');
      }
      continue;
    }
    if (c.field === 'promise') {
      working.promise = b.promise;
      working.payoff = b.payoff;
      continue;
    }
    if (!unit || !candidate) {
      issues.push('Missing target for ' + c.summary);
      continue;
    }
    if (c.layer === 'Structural') {
      if (c.kind === 'Moved') continue;
      if (c.field === 'title' || c.field === 'chapter') unit[c.field] = candidate[c.field];
      else if (c.field === 'planned') unit.planned = candidate.planned;
      else if (c.field === 'requires') unit.requires = copy(candidate.requires);
    } else if (c.layer === 'Textual') {
      const wording = s.review.decisions[c.id].wording;
      unit.text = wording ?? candidate.text;
      const risks = semantic(
        a.units.find((u) => u.id === unit.id)!.text,
        unit.text,
        candidate.annotation,
      );
      for (const warning of risks) {
        const rec = changes.find(
          (v) => v.group === c.group && v.warning?.category === warning.category,
        );
        if (
          warning.risk === 'High' &&
          (!rec ||
            !['Confirmed shift', 'Dismissed', 'Accepted'].includes(
              s.review.decisions[rec.id]?.status,
            ))
        )
          issues.push('Review ' + warning.category + ' before adopting ' + unit.id + ' wording.');
        if (
          rec &&
          ['Rejected', 'Request verification', 'Deferred'].includes(
            s.review.decisions[rec.id]?.status,
          )
        )
          issues.push('Wording conflicts with ' + warning.category + ' decision.');
        warnings.push(warning.category + ' · factual verification belongs to Research.');
      }
    } else if (c.layer === 'References' && c.ref) {
      const ref = candidate.refs.find((r) => r.id === c.field);
      unit.refs = unit.refs.filter((r) => r.id !== c.field);
      if (ref) unit.refs.push(copy(ref));
    } else if (c.layer === 'Decisions') unit.decision = candidate.decision;
  }
  // Apply moves after membership edits so accepted positions refer to the candidate order.
  for (const c of accepted
    .filter((c) => c.kind === 'Moved')
    .sort((x, y) => Number(x.after) - Number(y.after))) {
    const i = units.findIndex((u) => u.id === c.left[0]);
    if (i >= 0) {
      const [u] = units.splice(i, 1);
      units.splice(Math.min(Number(c.after) - 1, units.length), 0, u);
    }
  }
  // A reciprocal move can implicitly adopt an order change the reviewer rejected.
  for (const c of changes.filter(
    (c) => c.kind === 'Moved' && s.review.decisions[c.id]?.status === 'Rejected',
  )) {
    const index = units.findIndex((u) => u.id === c.left[0]);
    if (index >= 0 && index + 1 === Number(c.after) && c.before !== c.after)
      issues.push('The proposed order would also apply the rejected move of ' + c.left[0] + '.');
  }
  for (const unit of units) {
    for (const ref of unit.refs)
      if (!ref.available || ref.version !== ref.current)
        issues.push('Missing or stale reference ' + ref.target + ' in ' + unit.id);
    for (const id of unit.requires)
      if (!units.some((u) => u.id === id)) issues.push(unit.id + ' requires missing unit ' + id);
  }
  if (!units.some((u) => u.id === working.payoff))
    issues.push('The resulting payoff target is missing.');
  const unresolved = changes.filter(
    (c) =>
      c.risk === 'High' &&
      !acceptedIds.has(c.id) &&
      !['Dismissed', 'Confirmed shift', 'Rejected', 'Accepted'].includes(
        s.review.decisions[c.id]?.status ?? 'Pending',
      ),
  );
  if (unresolved.length)
    warnings.push(
      unresolved.length + ' high-risk changes remain outside the selected adoption set.',
    );
  if (s.mergeBase && s.alternate) {
    const m = mergeReview(
      all,
      all.find((v) => v.id === s.mergeBase)!,
      b,
      all.find((v) => v.id === s.alternate)!,
      s.review.resolutions,
    );
    for (const c of m.conflicts) {
      const decision = s.review.resolutions[c.id]?.choice;
      const overlap = accepted.some(
        (x) =>
          (x.left.includes(c.unit) ||
            x.right.includes(c.unit) ||
            (c.unit === 'Story' && x.field === 'promise')) &&
          (c.field === 'membership' ||
            c.field === 'successors' ||
            x.field === c.field ||
            c.field === 'reference/' + x.field ||
            c.field.startsWith('dependency/')),
      );
      if (overlap && decision !== 'Use A')
        issues.push(
          'Candidate adoption overlaps ' +
            c.type +
            ' conflict on ' +
            c.unit +
            '. Resolve for Branch A or omit this change.',
        );
      else if (!decision || decision === 'Defer')
        warnings.push(
          'Unresolved ' + c.type + ' conflict on ' + c.unit + ' outside selected fields.',
        );
    }
  }
  return { working, accepted, issues: [...new Set(issues)], warnings: [...new Set(warnings)] };
}
export function receipt(
  all: Snapshot[],
  s: Session,
  destination: string,
  rationale: string,
): Receipt {
  if (
    ![
      'Script',
      'Narrative Structure',
      'Research Lab',
      'Storyboard',
      'Studio',
      'Story Diagnostics',
    ].includes(destination) ||
    !rationale.trim()
  )
    throw Error('Choose a destination and enter the handoff rationale.');
  const plan = adoption(all, s);
  if (plan.issues.length) throw Error(plan.issues.join(' '));
  const candidate = all.find((version) => version.id === s.candidate)!;
  const r: Receipt = {
    id: s.id + '-P' + (s.receipts.length + 1),
    ...previewOrigin(
      { workspaceId: candidate.workspaceId, projectId: candidate.project },
      'comparison',
      candidate.id,
      candidate.revision,
    ),
    session: s.id,
    sourceRevisions: [
      s.baseline,
      s.candidate,
      ...(s.mergeBase ? [s.mergeBase, s.alternate] : []),
    ].map((id) => all.find((v) => v.id === id)!.revision),
    destination,
    status: 'Handoff Preview — Not Sent',
    accepted: plan.accepted.map((c) => c.id),
    decisions: copy(s.review.decisions),
    rationale,
    reviewer: s.owner,
    createdAt: new Date().toISOString(),
    warnings: plan.warnings,
    units: copy(plan.working.units),
    payoff: plan.working.payoff,
    promise: plan.working.promise,
    resolutions: copy(s.review.resolutions),
  };
  s.receipts.push(r);
  log(s, r.id, 'Draft', 'Previewed', rationale);
  return r;
}
