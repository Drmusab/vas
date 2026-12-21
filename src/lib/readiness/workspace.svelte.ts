import { Repository, scopeName, type Example } from './repository';
import { orderedActions } from './engine';
import type { Draft, Effective, Status } from './models';
export type DialogName =
  | 'Authorization review'
  | 'Policy workshop'
  | 'Evidence receipt'
  | 'Requirement details'
  | 'Gate passport'
  | 'Change monitor'
  | 'Handoff preview'
  | 'Blocker resolution'
  | 'Gate navigator'
  | 'Decision inspector'
  | 'Local scenarios'
  | 'Manifest intake'
  | 'Decision audit'
  | 'Planning assistance'
  | 'Waiver review';
export const filters = [
  'All',
  'Requirements',
  'Blockers',
  'Evidence',
  'Approvals',
  'Decisions',
  'Policy',
] as const;
export type ReadinessStoreInit = {
  repo: Repository;
  scoped: true;
  readOnly?: boolean;
};
export class Workspace {
  readonly scoped: boolean;
  readOnly = $state(false);
  repo = $state.raw(new Repository());
  tick = $state(0);
  gate = $state('EDIT');
  scenario = $state('Editorial review');
  rule = $state('rights');
  receipt = $state('');
  passportId = $state('');
  dialog = $state<DialogName | null>(null);
  filter = $state<string>('All');
  search = $state('');
  sort = $state('Policy order');
  category = $state('All');
  evidenceView = $state(false);
  notice = $state('');
  error = $state('');
  private sessions = new Map<string, Repository>([['Editorial review', this.repo]]);
  importedSessions = $state<string[]>([]);
  constructor(init?: ReadinessStoreInit) {
    if (init?.scoped) {
      this.scoped = true;
      this.readOnly = Boolean(init.readOnly);
      this.repo = init.repo;
      this.gate = init.repo.targets[0]?.id ?? 'PROJECT';
      this.scenario = 'Project readiness';
      this.rule = '';
      this.sessions = new Map([['Project readiness', init.repo]]);
    } else {
      this.scoped = false;
    }
  }
  setReadOnly(locked: boolean) {
    this.readOnly = locked;
  }
  snapshot = $derived.by(() => {
    void this.tick;
    const t = this.repo.target(this.gate);
    const view = this.repo.view(t);
    return { t, ...view, clock: this.repo.clock, session: { ...view.session } };
  });
  gates = $derived.by(() => {
    void this.tick;
    return this.repo.targets.map((t) => ({ t, ...this.repo.view(t) }));
  });
  row = $derived(this.snapshot.live.rows.find((r) => r.rule.id === this.rule));
  rows = $derived.by(() => {
    let rows = this.snapshot.live.rows.filter((r) =>
      this.filter === 'Blockers'
        ? r.blocks
        : this.filter === 'Approvals'
          ? r.rule.category === 'Approvals'
          : true,
    );
    const q = this.search.trim().toLowerCase();
    if (q)
      rows = rows.filter((r) =>
        [
          r.rule.id,
          r.rule.title,
          r.rule.module,
          r.rule.entity,
          r.rule.scope,
          r.status,
          r.reason,
          ...r.receiptIds,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q),
      );
    if (this.sort !== 'Policy order')
      rows = [...rows].sort((a, b) =>
        this.sort === 'Requirement'
          ? a.rule.title.localeCompare(b.rule.title)
          : a.status.localeCompare(b.status),
      );
    return rows;
  });
  actions = $derived(orderedActions(this.snapshot.live.rows));
  wallet = $derived.by(() => {
    const ids = new Set(this.snapshot.live.rows.flatMap((r) => r.receiptIds)),
      q = this.search.toLowerCase();
    return this.repo.inputs.receipts.filter(
      (r) =>
        ids.has(r.id) &&
        (this.category === 'All' || r.category === this.category) &&
        [r.id, r.module, r.entity, r.type, r.detail].join(' ').toLowerCase().includes(q),
    );
  });
  events = $derived.by(() => {
    void this.tick;
    return this.repo.audit.filter((e) => e.target === this.gate).toReversed();
  });
  go(id: string) {
    this.gate = id;
    this.filter = 'All';
    this.search = '';
    this.rule =
      this.repo.live(this.repo.target(id)).rows.find((r) => r.blocks)?.rule.id ??
      this.repo.policy(this.repo.target(id)).rules[0]?.id ??
      '';
    this.category = 'All';
    this.dialog = null;
    this.error = '';
    this.notice = '';
    this.passportId = '';
  }
  switch(name: Example) {
    let r = this.sessions.get(name);
    if (!r) {
      r = new Repository(name);
      this.sessions.set(name, r);
    }
    this.repo = r;
    this.scenario = name;
    this.go('EDIT');
    this.tick++;
  }
  import(r: Repository) {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return;
    }
    this.repo = r;
    this.scenario = 'Package review ' + (this.importedSessions.length + 1);
    this.sessions.set(this.scenario, r);
    this.importedSessions = [...this.importedSessions, this.scenario];
    this.go(r.targets[0].id);
    this.tick++;
  }
  reopenImport(name: string) {
    const r = this.sessions.get(name);
    if (!r || !this.importedSessions.includes(name)) return;
    this.repo = r;
    this.scenario = name;
    this.go(r.targets[0].id);
    this.tick++;
  }
  open(name: DialogName) {
    this.error = '';
    this.notice = '';
    this.dialog = name;
  }
  close() {
    this.dialog = null;
    this.error = '';
  }
  run(fn: () => void, message = '') {
    if (this.readOnly) {
      this.error = 'This project is read-only. Resume it in Project Overview before editing.';
      return false;
    }
    try {
      fn();
      this.notice = message;
      this.error = '';
      this.tick++;
      return true;
    } catch (err) {
      this.error =
        err instanceof Error ? err.message : 'The local operation could not be completed.';
      return false;
    }
  }
  edit(patch: Partial<Draft>) {
    this.run(() => this.repo.edit(this.snapshot.t, patch));
  }
  inspect(id: string) {
    this.rule = id;
    this.open('Requirement details');
  }
  inspectReceipt(id: string) {
    this.receipt = id;
    this.open('Evidence receipt');
  }
  passport(id = '') {
    this.passportId = id;
    this.open('Gate passport');
  }
  rerun() {
    this.run(
      () => this.repo.run(this.snapshot.t),
      'Gate re-evaluated. Review the evidence and eligible scope.',
    );
  }
  label(id: string) {
    return scopeName(this.snapshot.t, id);
  }
}
export function tone(s: Status | Effective | string) {
  if (['GO', 'Passed', 'Current', 'Eligible'].includes(s)) return 'positive';
  if (['NO-GO', 'Failed', 'Blocked', 'Contradiction', 'Rejected', 'Hard stop'].includes(s))
    return 'danger';
  if (
    [
      'CONDITIONAL GO',
      'Eligible with constraints',
      'Awaiting approval',
      'Waiver review',
      'Waived',
      'Missing',
      'Incomplete',
      'Required',
    ].includes(s)
  )
    return 'amber';
  return 'neutral';
}
export function time(s: string) {
  return s
    ? new Date(s).toLocaleString('en-GB', {
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
      })
    : '—';
}
export function download(name: string, value: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([value], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
