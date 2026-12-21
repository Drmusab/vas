import { createDiagnostics, makeRepair } from './fixtures';
import { copy, current, finding, filtered, snapshot, restore, changeRevision, uid } from './domain';
import type {
  Data,
  Filters,
  Finding,
  Hypothesis,
  MutableSnapshot,
  Repair,
  Source,
  Unit,
} from './models';
export type DiagnosticsStoreInit = {
  data: Data;
  scoped: true;
  readOnly?: boolean;
};
export class DiagnosticsWorkspace {
  readonly scoped: boolean;
  readOnly = $state(false);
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
  private lastSyncKey = '';
  constructor(init?: DiagnosticsStoreInit) {
    if (init?.scoped) {
      this.scoped = true;
      this.readOnly = Boolean(init.readOnly);
      this.data = copy(init.data);
      const first = this.data.findings[0];
      this.selected = first?.id ?? '';
      this.cause = first?.hypothesisIds[0] ?? '';
      this.proposal = first?.repairProposalIds[0] ?? '';
      this.time = 0;
    } else {
      this.scoped = false;
    }
  }
  setReadOnly(locked: boolean) {
    this.readOnly = locked;
  }
  syncScopedFindings(live: {
    syncKey: string;
    catalog: Record<string, Source>;
    units: Unit[];
    findings: Finding[];
    hypotheses: Hypothesis[];
    repairs: Repair[];
  }) {
    if (!this.scoped || live.syncKey === this.lastSyncKey) return;
    this.lastSyncKey = live.syncKey;
    const next = copy(this.data);
    const rev = next.revisions[next.currentRevisionId];
    if (rev) {
      rev.catalog = copy(live.catalog);
      rev.units = copy(live.units);
    }
    const existingById = new Map(next.findings.map((f) => [f.id, f]));
    next.findings = live.findings.map((f) => {
      const prior = existingById.get(f.id);
      return prior
        ? {
            ...f,
            status: prior.status,
            reviewRevision: prior.reviewRevision,
            lastReview: prior.lastReview,
          }
        : f;
    });
    const existingHyp = new Map(next.hypotheses.map((h) => [h.id, h]));
    next.hypotheses = live.hypotheses.map((h) => existingHyp.get(h.id) ?? h);
    const existingRep = new Map(next.repairs.map((r) => [r.id, r]));
    next.repairs = live.repairs.map((r) => existingRep.get(r.id) ?? r);
    this.data = next;
    if (!next.findings.some((f) => f.id === this.selected)) {
      const first = next.findings[0];
      this.selected = first?.id ?? '';
      this.cause = first?.hypothesisIds[0] ?? '';
      this.proposal = first?.repairProposalIds[0] ?? '';
    }
  }
  get hasFindings() {
    return this.data.findings.length > 0;
  }
  get r() {
    return current(this.data);
  }
  get f() {
    return this.data.findings.find((f) => f.id === this.selected) ?? this.data.findings[0];
  }
  get p() {
    if (!this.f) return undefined;
    return (
      this.data.repairs.find((p) => p.id === this.proposal && p.findingId === this.f.id) ??
      this.data.repairs.find((p) => p.findingId === this.f.id)
    );
  }
  get rows() {
    return filtered(this.data, this.filters);
  }
  get causes() {
    if (!this.f) return [];
    return this.data.hypotheses.filter((h) => h.findingId === this.f.id);
  }
  get deps() {
    if (!this.f) return [];
    return this.data.dependencies.filter((x) => x.findingId === this.f.id);
  }
  get repairs() {
    if (!this.f) return [];
    return this.data.repairs.filter((x) => x.findingId === this.f.id);
  }
  choose(id: string) {
    if (!id || !this.data.findings.some((item) => item.id === id)) {
      this.selected = '';
      this.cause = '';
      this.proposal = '';
      return;
    }
    const f = finding(this.data, id);
    this.selected = id;
    this.cause = f.hypothesisIds[0] ?? '';
    this.proposal = f.repairProposalIds[0] ?? '';
    this.contextSlot = 1;
    this.time = this.r.catalog[f.context[1]]?.range?.startMs ?? 0;
    this.error = '';
  }
  act(fn: (d: Data) => void, message = 'Local review updated.', history = true) {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return false;
    }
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
    if (this.readOnly || !this.past.length) {
      if (this.readOnly)
        this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    const next = copy(this.data);
    this.future = [snapshot(this.data), ...this.future];
    restore(next, this.past.at(-1)!, 'undo');
    this.past = this.past.slice(0, -1);
    this.data = next;
    if (!next.findings.some((f) => f.id === this.selected)) this.choose(next.findings[0]?.id ?? '');
    this.message =
      'Undid local review. Audit and receipts retained; restored approvals need review.';
  }
  redo() {
    if (this.readOnly || !this.future.length) {
      if (this.readOnly)
        this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    const next = copy(this.data);
    this.past = [...this.past, snapshot(this.data)];
    restore(next, this.future[0], 'redo');
    this.future = this.future.slice(1);
    this.data = next;
    if (!next.findings.some((f) => f.id === this.selected)) this.choose(next.findings[0]?.id ?? '');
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
