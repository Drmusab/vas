import { intake, record } from '../runway/contracts.ts';
import { Repository } from './repository.ts';
import { rules } from './catalog.ts';
import { clone, fingerprint, type Target, type Policy, type Source } from './models.ts';
const string = (value: unknown) => {
  if (typeof value !== 'string' || !value.trim())
    throw Error('A required manifest field is missing.');
  return value;
};
export function importPackage(blueprint: unknown, runway: unknown, at: string) {
  const bp = record(blueprint),
    rw = record(runway),
    pkg = record(bp.workPackage),
    preview = record(bp.preview);
  if (
    bp.destination !== 'Readiness' ||
    preview.contractEligible !== true ||
    !Array.isArray(preview.findings) ||
    preview.findings.length
  )
    throw Error('Choose a compiled Blueprint export addressed to Readiness.');
  const c = intake({ ...bp, destination: 'Runway', preview: { packageId: pkg.id } });
  const approvals = Array.isArray(preview.approvals) ? preview.approvals.map(record) : [];
  if (
    [c.package, ...c.requirements, ...c.outputs].some(
      (r) =>
        !approvals.some(
          (a) => a.id === r.id && a.revision === r.revision && a.review === 'Approved',
        ),
    )
  )
    throw Error('Blueprint approval references do not match the compiled package.');
  if (!rw.workspace || !rw.series || !rw.episode)
    throw Error(
      'Re-export the approved Runway baseline with workspace, series and episode identity.',
    );
  if (
    rw.destination !== 'Readiness' ||
    rw.state !== 'Approved schedule · frontend handoff preview' ||
    rw.schemaVersion !== 1 ||
    rw.workspace !== c.workspace ||
    rw.episode !== c.episode ||
    rw.series !== c.series ||
    rw.project !== c.project ||
    record(rw.contractIds)[c.package.id] !== c.id ||
    !Array.isArray(rw.findings) ||
    rw.findings.some((f) => record(f).blocking !== false) ||
    !Array.isArray(rw.protectedMilestones)
  )
    throw Error(
      'Runway must reference the same project and compiled contract with a validated local baseline.',
    );
  const baseline = string(rw.baseline),
    revision = string(rw.revision),
    upstreamActor = string(rw.approvedBy),
    approved = string(rw.approvedAt);
  if (
    !Number.isFinite(Date.parse(at)) ||
    !Number.isFinite(Date.parse(approved)) ||
    Date.parse(approved) > Date.parse(at)
  )
    throw Error('Invalid or future baseline approval timestamp.');
  const repo = new Repository('Import');
  repo.clock = at;
  const target: Target = {
    id: 'PACKAGE',
    workspace: c.workspace,
    title: 'Internal package review',
    project: c.project,
    stage: c.package.label,
    action: 'review-package',
    policyId: 'POL-PACKAGE',
    deliverables: c.outputs.map((o) => o.id),
    operations: [
      {
        id: 'inspect',
        label: 'Inspect the approved package and schedule',
        requires: ['blueprint', 'runway'],
        depends: [],
        scopes: [c.package.id],
      },
    ],
    forbidden: ['Start studio execution', 'External release', 'External distribution'],
  };
  const p: Policy = {
    id: target.policyId,
    name: 'Package intake',
    version: '1.0',
    template: 'Documentary',
    action: target.action,
    conditional: false,
    validityHours: 24,
    roles: ['Production lead'],
    rules: ['blueprint', 'runway'].map((id) => ({
      ...clone(rules.find((r) => r.id === id)!),
      entity: id === 'blueprint' ? c.package.id : baseline,
    })),
  };
  for (const r of p.rules) {
    const isBlueprint = r.id === 'blueprint';
    const source: Source = {
      project: c.project,
      module: r.module,
      entity: r.entity,
      revision: isBlueprint ? c.id : revision,
      label: r.title,
      facts: {
        contract: c.id,
        package: c.package.id,
        baseline,
        workspace: c.workspace,
        series: c.series,
        episode: c.episode,
      },
    };
    repo.inputs.sources.push(source);
    repo.inputs.receipts.push({
      id: 'INTAKE/' + r.module + '/' + source.revision,
      project: c.project,
      module: r.module,
      entity: r.entity,
      revision: source.revision,
      type: r.type,
      scope: r.scope,
      verified: at,
      fingerprint: fingerprint(source),
      result: 'Passed',
      provenance: 'Imported local manifest',
      category: r.category,
      detail: isBlueprint
        ? 'Compiled package and revision-matched approvals inspected.'
        : 'Reviewed local baseline · ' + baseline + ' · ' + upstreamActor + ' · ' + approved,
    });
  }
  repo.add(target, p);
  repo.run(target);
  return repo;
}
