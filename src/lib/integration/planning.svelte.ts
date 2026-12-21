import type { ProductionSession } from './session';
import { Connections } from './owners.svelte';
import { productionSpaces } from './production-spaces.svelte';
import { workspaceRegistry } from '../workspaces/registry.svelte';
import { packageIssues } from './packages';
import { valley } from './graph';
import { serialize, type Manifest } from '../blueprint/compiler';
import type { Workspace as BlueprintWorkspace } from '../blueprint/workspace.svelte';
import { intake } from '../runway/contracts';
import { type Repository as Scheduler, manifest } from '../runway/repository';
import { assessment } from '../runway/analysis';
import type { Workspace as RunwayWorkspace } from '../runway/workspace.svelte';
import type { Repository as Gate } from '../readiness/repository';
import { importPackage } from '../readiness/intake';
import type { Workspace as ReadinessWorkspace } from '../readiness/workspace.svelte';
import { ref, type HandoffManifest, type Descriptor, type ProjectRef } from '../types/production';

export interface PlanningContext {
  scope?: ProjectRef;
  blueprint?: BlueprintWorkspace;
  runway?: RunwayWorkspace;
  readiness?: ReadinessWorkspace;
}

type Binding = { contract: Manifest; scheduler: Scheduler; baseline: string };
export class PlanningReview {
  c: Connections;
  private readonly scopeRef: ProjectRef;
  private readonly scopedMode: boolean;
  constructor(
    private session: ProductionSession,
    private context?: PlanningContext,
  ) {
    this.scopedMode = Boolean(context?.scope);
    this.scopeRef = context?.scope ?? valley;
    this.c = new Connections(session, {
      scope: context?.scope,
      blueprint: context?.blueprint,
      runway: context?.runway,
      readiness: context?.readiness,
    });
  }
  private get activeBlueprint(): BlueprintWorkspace | undefined {
    if (!this.scopedMode) return this.c.blueprint;
    return this.context?.blueprint ?? productionSpaces(this.session).peekBlueprint(this.scopeRef);
  }
  private get activeRunway(): RunwayWorkspace | undefined {
    if (!this.scopedMode) return this.c.runway;
    return this.context?.runway ?? productionSpaces(this.session).peekRunway(this.scopeRef);
  }
  private get activeReadiness(): ReadinessWorkspace | undefined {
    if (!this.scopedMode) return this.c.readiness;
    return this.context?.readiness ?? productionSpaces(this.session).peekReadiness(this.scopeRef);
  }
  get contracts() {
    const w = this.activeBlueprint;
    if (!w) return [];
    if (this.scopedMode) return w.manifests;
    return w.session === 'documentary'
      ? w.manifests
      : (w.sessions.get('documentary')?.manifests ?? []);
  }
  issues(m: Manifest) {
    const w = this.activeBlueprint;
    if (!w) return ['Blueprint session unavailable.'];
    const plan = this.scopedMode
      ? w.plan
      : w.session === 'documentary'
        ? w.plan
        : w.sessions.get('documentary')?.repo.plan;
    return plan
      ? packageIssues(plan, m, this.c.rows(this.scopeRef))
      : ['Blueprint session unavailable.'];
  }
  current(destination: 'schedule' | 'gate', m: Manifest) {
    const w = this.activeRunway;
    const rd = this.activeReadiness;
    const base = w?.base;
    const r =
      destination === 'schedule'
        ? ref(this.scopeRef, 'package', m.workPackage.id, m.workPackage.revision)
        : ref(
            this.scopeRef,
            'schedule',
            base?.id ?? 'unavailable',
            base?.plan.revision ?? 'unavailable',
          );
    const target = ref(
      this.scopeRef,
      destination,
      destination === 'schedule' ? 'Package scheduling intake' : 'Internal package review',
      destination === 'schedule'
        ? w
          ? w.dataset + '/' + w.p.revision
          : 'unavailable'
        : rd
          ? rd.scenario + '/' + rd.tick
          : 'unavailable',
    );
    const problems = this.issues(m);
    if (destination === 'schedule' && w?.readOnly) {
      problems.push('Editing is locked while this project is read-only.');
    }
    if (destination === 'gate') {
      if (rd?.readOnly) {
        problems.push('Editing is locked while this project is read-only.');
      }
      if (
        !w ||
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
    const contract = ref(this.scopeRef, 'contract', m.id, m.blueprintRevision);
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
        const w = this.activeRunway;
        if (!w) throw Error('Runway session unavailable.');
        if (w.readOnly) throw Error('Editing is locked while this project is read-only.');
        w.loadContracts([intake(JSON.parse(serialize(m, 'Runway', 'JSON')))]);
        if (this.scopedMode) workspaceRegistry(this.session).markChanged();
        return w.p.revision;
      }
      const w = this.activeRunway;
      const rd = this.activeReadiness;
      if (!w || !rd || !w.base) throw Error('Runway baseline or Readiness session unavailable.');
      if (rd.readOnly) throw Error('Editing is locked while this project is read-only.');
      const b = w.base;
      const gate = importPackage(
        JSON.parse(serialize(m, 'Readiness', 'JSON')),
        manifest(b, 'Readiness'),
        b.at,
      );
      const binding = { contract: m, scheduler: w.repo, baseline: b.id };
      this.session.monitors.update((list) => [...list, () => this.observe(gate, binding)]);
      rd.import(gate);
      if (this.scopedMode) workspaceRegistry(this.session).markChanged();
      return gate.view(gate.targets[0]).saved!.id;
    });
  }
  private observe(gate: Gate, binding: Binding) {
    const rd = this.activeReadiness;
    const rw = this.activeRunway;
    if (!rd || !rw) return;
    const problems = this.issues(binding.contract);
    void rw.revision;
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
