import { revisions } from './fixtures';
import {
  capture,
  copy,
  type Session,
  type Snapshot,
  type Change,
  type Decision,
  type Resolution,
} from './models';
import { compare } from './compare';
import { ancestors, mergeReview } from './merge';
import { adoption, decide, start, update, undo, resolveConflict, receipt } from './review';
function exampleReview(versions: Snapshot[]) {
  const s = start(versions[1], versions[2], 'CV-example-' + versions[1].project);
  s.owner = 'Demo editor';
  const { changes } = compare(versions[1], versions[2], s.id);
  const move = changes.find((c) => c.left.includes('B-04') && c.kind === 'Moved')!;
  const wording = changes.find((c) => c.left.includes('B-04') && c.layer === 'Textual')!;
  const context = changes.find((c) => c.left.includes('B-03') && c.layer === 'Textual')!;
  decide(s, move, 'Accepted', 'Introduce the finding before the field log.');
  decide(s, wording, 'Rejected', 'Retain the original qualification pending evidence review.');
  decide(s, context, 'Deferred', 'Check the field log before including the added context.');
  receipt(versions, s, 'Script', 'Preview the new order with the qualified baseline excerpt.');
  s.createdAt = '2026-11-14T10:00:00Z';
  s.events.forEach((e, i) => {
    e.at = '2026-11-14T10:0' + (i + 1) + ':00Z';
  });
  s.receipts[0].createdAt = s.events.at(-1)!.at;
  return s;
}
export class CompareWorkspace {
  project = $state('valley');
  versions = $state.raw(revisions());
  session = $state.raw(start(this.versions[1], this.versions[2], 'CV-1'));
  archive = $state.raw<Session[]>([exampleReview(this.versions)]);
  serial = 1;
  cache = new Map<
    string,
    { versions: Snapshot[]; session: Session; archive: Session[]; superseded: string[] }
  >();
  superseded = $state.raw<string[]>([]);
  blind = $state(false);
  selected = $state('');
  mode = $state('Split view');
  granularity = $state<'Words' | 'Sentences' | 'Paragraphs'>('Words');
  query = $state('');
  layer = $state('All');
  risk = $state('All');
  kind = $state('All');
  status = $state('All');
  sort = $state('Narrative order');
  railMode = $state('Beat');
  railFilter = $state('All');
  versionFilter = $state('');
  dialog = $state('');
  detail = $state('');
  message = $state('');
  error = $state('');
  a = $derived(this.versions.find((v) => v.id === this.session.baseline)!);
  b = $derived(this.versions.find((v) => v.id === this.session.candidate)!);
  comparison = $derived(compare(this.a, this.b, this.session.id, this.session.review.matches));
  all = $derived(this.comparison.changes);
  rows = $derived.by(() => {
    const list = this.all.filter(
      (c) =>
        (this.layer === 'All' || c.layer === this.layer) &&
        (this.risk === 'All' || c.risk === this.risk) &&
        (this.kind === 'All' || this.kind === c.kind) &&
        (this.status === 'All' || this.verdict(c) === this.status) &&
        [c.id, c.summary, c.field, c.before, c.after, ...c.left, ...c.right, c.ref?.target ?? '']
          .join(' ')
          .toLowerCase()
          .includes(this.query.toLowerCase()),
    );
    const rank = { High: 0, Medium: 1, Low: 2 };
    if (this.sort === 'Risk') list.sort((a, b) => rank[a.risk] - rank[b.risk]);
    if (this.sort === 'Layer') list.sort((a, b) => a.layer.localeCompare(b.layer));
    if (this.sort === 'Narrative order') {
      const order = (c: Change) => {
        const unit = c.right[0];
        return unit
          ? this.b.units.findIndex((u) => u.id === unit)
          : this.a.units.findIndex((u) => u.id === c.left[0]);
      };
      list.sort((a, b) => order(a) - order(b));
    }
    return list;
  });
  change = $derived(
    this.rows.find((c) => c.id === this.selected) ??
      this.rows.find((c) => c.left.includes('B-04') && c.kind === 'Moved') ??
      this.rows[0],
  );
  group = $derived(this.comparison.groups.find((g) => g.id === this.change?.group));
  left = $derived(this.a.units.filter((u) => this.change?.left.includes(u.id)));
  right = $derived(this.b.units.filter((u) => this.change?.right.includes(u.id)));
  stale = $derived(this.superseded.includes(this.b.id) || this.superseded.includes(this.a.id));
  plan = $derived(adoption(this.versions, this.session));
  merge = $derived(
    this.session.mergeBase
      ? mergeReview(
          this.versions,
          this.versions.find((v) => v.id === this.session.mergeBase)!,
          this.b,
          this.versions.find((v) => v.id === this.session.alternate)!,
          this.session.review.resolutions,
        )
      : null,
  );
  get sideA() {
    return this.blind ? 'Version A' : 'Baseline';
  }
  get sideB() {
    return this.blind ? 'Version B' : 'Candidate';
  }
  label(id: string) {
    return this.blind
      ? 'Snapshot ' + String.fromCharCode(65 + this.versions.findIndex((v) => v.id === id))
      : (this.versions.find((v) => v.id === id)?.label ?? 'Unknown');
  }
  verdict(c: Change) {
    return this.session.review.decisions[c.id]?.status ?? 'Pending';
  }
  run(fn: (s: Session) => void, message = 'Local review updated.') {
    try {
      const next = copy(this.session);
      fn(next);
      this.session = next;
      this.error = '';
      this.message = message;
      return true;
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
      return false;
    }
  }
  reset() {
    this.query = '';
    this.layer = 'All';
    this.risk = 'All';
    this.kind = 'All';
    this.status = 'All';
    this.selected = '';
    this.railFilter = 'All';
  }
  select(id: string) {
    this.selected = id;
  }
  jump(c: Change) {
    this.reset();
    this.selected = c.id;
  }
  move(step: number) {
    if (!this.change) return;
    const index = this.rows.findIndex((c) => c.id === this.change!.id);
    this.selected = this.rows[(index + step + this.rows.length) % this.rows.length].id;
  }
  pair(a: string, b: string) {
    try {
      const x = this.versions.find((v) => v.id === a)!,
        y = this.versions.find((v) => v.id === b)!;
      const pending = this.all.filter((c) =>
        ['Pending', 'Needs review', 'Request verification', 'Deferred'].includes(this.verdict(c)),
      ).length;
      const next = start(x, y, 'CV-' + ++this.serial);
      this.archive = [...this.archive, this.session];
      this.session = next;
      this.reset();
      this.error = '';
      this.message =
        'Opened a new review. Archived the previous pair with ' + pending + ' outstanding changes.';
    } catch (e) {
      this.error = (e as Error).message;
    }
  }
  switchProject(project: string) {
    this.cache.set(this.project, {
      versions: this.versions,
      session: this.session,
      archive: this.archive,
      superseded: this.superseded,
    });
    const saved = this.cache.get(project);
    this.project = project;
    this.versions = saved?.versions ?? revisions(project);
    this.session =
      saved?.session ?? start(this.versions[1], this.versions[2], 'CV-' + ++this.serial);
    this.archive = saved?.archive ?? [exampleReview(this.versions)];
    this.superseded = saved?.superseded ?? [];
    this.reset();
    this.versionFilter = '';
    this.blind = false;
    this.message = 'Opened the project review.';
    this.error = '';
  }
  snapshot(name: string, replace: boolean) {
    if (!name.trim()) {
      this.error = 'Enter a snapshot label.';
      return false;
    }
    const id = this.project + '-local-' + ++this.serial;
    this.versions = [
      ...this.versions,
      capture({
        ...this.b,
        id,
        revision: id + '-r1',
        parents: [this.b.id],
        label: name.trim(),
        createdAt: new Date().toISOString(),
        author: this.session.owner,
        status: 'Local snapshot',
      }),
    ];
    if (replace) this.superseded = [...this.superseded, this.b.id];
    this.message = 'Created an in-memory snapshot. The current pair remains frozen.';
    return true;
  }
  open(name: string, detail = '') {
    this.dialog = name;
    this.detail = detail;
    this.error = '';
  }
  review(status: Decision['status'], note: string, wording?: string) {
    return this.run((s) => decide(s, this.change!, status, note, wording));
  }
  map(old: string, target: string, note: string) {
    return this.run((s) => {
      const g = this.group;
      if (
        !g?.unresolved ||
        !g.left.includes(old) ||
        (target !== 'unmatched' && !g.right.includes(target))
      )
        throw Error('Choose an unresolved pair.');
      update(s, g.id, 'Unresolved', 'Human confirmed', note, (r) => {
        r.matches[old] = target;
      });
    }, 'Alignment recorded. The diff has been recalculated.');
  }
  mergeStart(base: string, other: string) {
    return this.run((s) => {
      mergeReview(
        this.versions,
        this.versions.find((v) => v.id === base)!,
        this.b,
        this.versions.find((v) => v.id === other)!,
      );
      s.mergeBase = base;
      s.alternate = other;
    }, 'Three-way comparison ready.');
  }
  get defaults() {
    const parents = ancestors(this.versions, this.b);
    for (const base of [...this.versions].reverse().filter((v) => parents.has(v.id))) {
      const other = this.versions.find(
        (v) =>
          v.id !== this.b.id &&
          ancestors(this.versions, v).has(base.id) &&
          !ancestors(this.versions, v).has(this.b.id) &&
          !parents.has(v.id),
      );
      if (other) return [base.id, other.id];
    }
    return ['', ''];
  }
  resolve(id: string, choice: Resolution['choice'], draft: string, note: string) {
    return this.run((s) => {
      const c = this.merge?.conflicts.find((c) => c.id === id);
      if (!c) throw Error('Conflict unavailable.');
      resolveConflict(s, c, choice, draft, note);
    });
  }
  history(redo = false) {
    this.run((s) => undo(s, redo), redo ? 'Restored review action.' : 'Undid review action.');
  }
  handoff(destination: string, note: string) {
    return this.run((s) => {
      if (this.stale)
        throw Error(
          'Candidate superseded. Open a review of the successor before preparing a handoff.',
        );
      receipt(this.versions, s, destination, note);
    }, 'Prepared a local handoff preview.');
  }
  prefer(value: string) {
    this.run((s) =>
      update(
        s,
        'Blind preference',
        s.review.preference || 'Undecided',
        value,
        'Recorded preliminary comparison preference.',
        (r) => {
          r.preference = value;
        },
      ),
    );
  }
}
