import { createDiagnostics, makeRepair } from './fixtures';
import { copy, current, finding, filtered, snapshot, restore, changeRevision, uid } from './domain';
import type { Data, Filters, MutableSnapshot, Repair } from './models';
export class DiagnosticsWorkspace {
  data = $state.raw(createDiagnostics());
  selected = $state('DI-00421');
  cause = $state('DI-00421-cause0');
  proposal = $state('RP-DI-00421-0');
  filters = $state<Filters>({
    query: '',
    category: 'All',
    severity: 'All',
    status: 'All',
    basis: 'All',
    freshness: 'All',
    sort: 'Priority',
  });
  past = $state.raw<MutableSnapshot[]>([]);
  future = $state.raw<MutableSnapshot[]>([]);
  message = $state('');
  error = $state('');
  modal = $state('');
  modalId = $state('');
  inspector = $state(false);
  time = $state(384000);
  contextSlot = $state(1);
  overlay = $state('Findings');
  sessions = new Map<string, { data: Data; past: MutableSnapshot[]; future: MutableSnapshot[] }>();
  get r() {
    return current(this.data);
  }
  get f() {
    return this.data.findings.find((f) => f.id === this.selected) ?? this.data.findings[0];
  }
  get p() {
    return (
      this.data.repairs.find((p) => p.id === this.proposal && p.findingId === this.f.id) ??
      this.data.repairs.find((p) => p.findingId === this.f.id)
    );
  }
  get rows() {
    return filtered(this.data, this.filters);
  }
  get causes() {
    return this.data.hypotheses.filter((h) => h.findingId === this.f.id);
  }
  get deps() {
    return this.data.dependencies.filter((x) => x.findingId === this.f.id);
  }
  get repairs() {
    return this.data.repairs.filter((x) => x.findingId === this.f.id);
  }
  choose(id: string) {
    const f = finding(this.data, id);
    this.selected = id;
    this.cause = f.hypothesisIds[0] ?? '';
    this.proposal = f.repairProposalIds[0] ?? '';
    this.contextSlot = 1;
    this.time = this.r.catalog[f.context[1]]?.range?.startMs ?? 0;
    this.error = '';
  }
  act(fn: (d: Data) => void, message = 'Local review updated.', history = true) {
    try {
      const next = copy(this.data),
        s = snapshot(this.data);
      fn(next);
      if (history && JSON.stringify(s) !== JSON.stringify(snapshot(next))) {
        this.past = [...this.past.slice(-19), s];
        this.future = [];
      }
      this.data = next;
      this.message = message;
      this.error = '';
      return true;
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
      return false;
    }
  }
  undo() {
    if (!this.past.length) return;
    const next = copy(this.data);
    this.future = [snapshot(this.data), ...this.future];
    restore(next, this.past.at(-1)!, 'undo');
    this.past = this.past.slice(0, -1);
    this.data = next;
    if (!next.findings.some((f) => f.id === this.selected)) this.choose(next.findings[0].id);
    this.message =
      'Undid local review. Audit and receipts retained; restored approvals need review.';
  }
  redo() {
    if (!this.future.length) return;
    const next = copy(this.data);
    this.past = [...this.past, snapshot(this.data)];
    restore(next, this.future[0], 'redo');
    this.future = this.future.slice(1);
    this.data = next;
    if (!next.findings.some((f) => f.id === this.selected)) this.choose(next.findings[0].id);
    this.message = 'Redid local review; source snapshots unchanged.';
  }
  switchProject(id: string) {
    this.sessions.set(this.data.id, { data: this.data, past: this.past, future: this.future });
    const s = this.sessions.get(id);
    this.data = s?.data ?? createDiagnostics(id);
    this.past = s?.past ?? [];
    this.future = s?.future ?? [];
    this.filters.query = '';
    this.filters.category = 'All';
    this.filters.status = 'All';
    this.filters.freshness = 'All';
    this.filters.severity = 'All';
    this.filters.basis = 'All';
    this.choose(this.data.findings[0].id);
    this.message = 'Switched fixture; each project retains its local session.';
  }
  revision(id: string) {
    this.act(
      (d) => changeRevision(d, id),
      'Source revision changed. Captured findings and proposals require explicit reassessment.',
      false,
    );
  }
  open(kind: string, id = '') {
    this.modalId = id;
    this.modal = kind;
    this.error = '';
  }
  addRepair(strategy: Repair['strategy']) {
    this.act((d) => {
      const f = finding(d, this.f.id),
        p = makeRepair(d, f, d.serial, strategy);
      p.id = uid(d, 'RP');
      d.repairs.push(p);
      f.repairProposalIds.push(p.id);
      this.proposal = p.id;
    }, 'Created a proposal draft.');
  }
}
