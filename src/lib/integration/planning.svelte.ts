import type { ProductionSession } from './session';
import { Connections } from './owners.svelte';
import { packageIssues } from './packages';
import { valley } from './graph';
import { serialize, type Manifest } from '../blueprint/compiler';
import { intake } from '../runway/contracts';
import { type Repository as Scheduler, manifest } from '../runway/repository';
import { assessment } from '../runway/analysis';
import type { Repository as Gate } from '../readiness/repository';
import { importPackage } from '../readiness/intake';
import { ref, type HandoffManifest, type Descriptor } from '../types/production';

type Binding = { contract: Manifest; scheduler: Scheduler; baseline: string };
export class PlanningReview {
  c: Connections;
  constructor(private session: ProductionSession) {
    this.c = new Connections(session);
  }
  get contracts() {
    const w = this.c.blueprint;
    return w.session === 'documentary'
      ? w.manifests
      : (w.sessions.get('documentary')?.manifests ?? []);
  }
  issues(m: Manifest) {
    const w = this.c.blueprint;
    const plan = w.session === 'documentary' ? w.plan : w.sessions.get('documentary')?.repo.plan;
    return plan ? packageIssues(plan, m, this.c.rows(valley)) : ['Blueprint session unavailable.'];
  }
  current(destination: 'schedule' | 'gate', m: Manifest) {
    const w = this.c.runway,
      base = w.base;
    const r =
      destination === 'schedule'
        ? ref(valley, 'package', m.workPackage.id, m.workPackage.revision)
        : ref(valley, 'schedule', base?.id ?? 'unavailable', base?.plan.revision ?? 'unavailable');
    const target = ref(
      valley,
      destination,
      destination === 'schedule' ? 'Package scheduling intake' : 'Internal package review',
      destination === 'schedule'
        ? w.dataset + '/' + w.p.revision
        : this.c.readiness.scenario + '/' + this.c.readiness.tick,
    );
    const problems = this.issues(m);
    if (destination === 'gate') {
      if (
        !base ||
        base.plan.pins[m.workPackage.id] !== m.id ||
        base.sources.some(
          (c) =>
            c.workspace !== m.scope.workspace ||
            c.project !== m.scope.project ||
            c.series !== m.scope.series ||
            c.episode !== m.scope.episode,
        )
      )
        problems.push('Approve a matching Runway baseline first.');
      else problems.push(...assessment(base.plan, w.ctx).problems);
    }
    const contract = ref(valley, 'contract', m.id, m.blueprintRevision);
    const rows: Descriptor[] = [
      { ref: r, label: m.workPackage.title, eligible: !problems.length, inputs: [] },
      { ref: target, label: target.entityId, eligible: true, inputs: [] },
      { ref: contract, label: m.id, eligible: !problems.length, inputs: [] },
    ];
    return { rows, r, target, contract, problems };
  }
  prepare(dest: 'schedule' | 'gate', m: Manifest) {
    const x = this.current(dest, m);
    if (x.problems.length) throw Error(x.problems.join(' '));
    return this.session.reviews.prepare(
      x.rows,
      x.r,
      x.target,
      dest === 'schedule'
        ? 'Open an isolated Runway scenario from ' +
            m.id +
            '. Preserve existing schedule baselines.'
        : 'Open an unsigned package gate from ' + m.id + ' and ' + x.r.entityId + '.',
      [],
      [x.contract],
    );
  }
  apply(
    dest: 'schedule' | 'gate',
    m: Manifest,
    p: HandoffManifest,
    actor: string,
    decision: 'Approve' | 'Reject' | 'Cancel',
  ) {
    const current = this.current(dest, m);
    return this.session.reviews.decide(p.id, decision, actor, current.rows, () => {
      if (dest === 'schedule') {
        this.c.runway.loadContracts([intake(JSON.parse(serialize(m, 'Runway', 'JSON')))]);
        return this.c.runway.p.revision;
      }
      const w = this.c.runway,
        b = w.base!;
      const gate = importPackage(
        JSON.parse(serialize(m, 'Readiness', 'JSON')),
        manifest(b, 'Readiness'),
        b.at,
      );
      const binding = { contract: m, scheduler: w.repo, baseline: b.id };
      this.session.monitors.update((list) => [...list, () => this.observe(gate, binding)]);
      this.c.readiness.import(gate);
      return gate.view(gate.targets[0]).saved!.id;
    });
  }
  private observe(gate: Gate, binding: Binding) {
    const rd = this.c.readiness;
    const problems = this.issues(binding.contract);
    // The repository identity survives switching to other scenarios or an unrelated project.
    void this.c.runway.revision;
    const b = binding.scheduler.base;
    const changed =
      b?.id !== binding.baseline ||
      !b ||
      assessment(b.plan, binding.scheduler.ctx).problems.length > 0;
    const id = problems.length ? binding.contract.workPackage.id : changed ? binding.baseline : '';
    if (
      id &&
      gate.invalidatePackage(
        id,
        problems[0] ?? 'Approved baseline or capacity validation changed.',
      ) &&
      rd.repo === gate
    )
      rd.tick++;
  }
}
