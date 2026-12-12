import { type Contract, type SourceRef, type Context, type Plan } from './models.ts';
export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw Error('Expected a Blueprint record.');
  return value as Record<string, unknown>;
}
const str = (v: unknown) => {
  if (typeof v !== 'string' || !v.trim())
    throw Error('A contract identity, revision or label is missing.');
  return v.trim();
};
const list = (v: unknown) => {
  if (!Array.isArray(v)) throw Error('A required manifest collection is missing.');
  return v.map(record);
};
export function intake(raw: unknown): Contract {
  const m = record(raw),
    scope = record(m.scope),
    wp = record(m.workPackage),
    preview = record(m.preview);
  if (
    (m.schemaVersion !== undefined && m.schemaVersion !== 1) ||
    m.destination !== 'Runway' ||
    m.state !== 'Compiled locally' ||
    !Array.isArray(m.findings) ||
    m.findings.length ||
    preview.packageId !== wp.id ||
    wp.kind !== 'Work package'
  )
    throw Error('Choose a compiled, findings-free Blueprint JSON export for Runway.');
  const project = str(scope.project),
    workspace = str(scope.workspace),
    episode = str(scope.episode),
    series = str(scope.series);
  function entity(n: Record<string, unknown>): SourceRef {
    if (
      n.review !== 'Approved' ||
      n.project !== project ||
      n.workspace !== workspace ||
      n.episode !== episode ||
      n.series !== series
    )
      throw Error('A contract record lacks approval or belongs to another scope.');
    return { id: str(n.id), label: str(n.title), revision: str(n.revision) };
  }
  const req = list(m.requirements),
    out = list(m.deliverables),
    requirements = req.map(entity),
    outputs = out.map(entity),
    pkg = entity(wp);
  if (
    !req.length ||
    !out.length ||
    req.some((r) => r.kind !== 'Requirement') ||
    out.some((r) => r.kind !== 'Deliverable')
  )
    throw Error('Contract requires approved requirements and deliverables.');
  const identities = [pkg, ...requirements, ...outputs];
  if (new Set(identities.map((n) => n.id)).size !== identities.length)
    throw Error('Duplicate contract entity identity.');
  const revision = str(m.blueprintRevision),
    id = str(m.id);
  if (id !== 'CONTRACT/' + revision + '/' + pkg.id)
    throw Error('Manifest identity differs from its package and revision.');
  const criteria = list(m.criteria);
  if (
    out.some(
      (d) =>
        !criteria.some(
          (c) =>
            c.deliverable === d.id &&
            c.required === true &&
            typeof c.description === 'string' &&
            c.description.trim(),
        ),
    )
  )
    throw Error('An output lacks required acceptance criteria.');
  const links = list(m.links);
  if (
    !requirements.some((r) =>
      links.some((l) => l.kind === 'Assignment' && l.from === r.id && l.to === pkg.id),
    ) ||
    outputs.some(
      (d) =>
        !links.some((l) => l.kind === 'Ownership' && l.from === pkg.id && l.to === d.id) ||
        !links.some(
          (l) =>
            l.kind === 'Satisfaction' && l.to === d.id && requirements.some((r) => l.from === r.id),
        ),
    )
  )
    throw Error('Contract relationship trace is incomplete.');
  const sources = list(m.sources).map((r) => ({
    id: str(r.id),
    label: str(r.label),
    revision: str(r.revision),
  }));
  const dependencies = list(m.dependencies).map((d) => ({
    from: str(d.from),
    to: str(d.to),
    fromRevision: typeof d.fromRevision === 'string' ? d.fromRevision : null,
    toRevision: typeof d.toRevision === 'string' ? d.toRevision : null,
  }));
  const references = req.map((r) => {
    const outputIds = links
      .filter((l) => l.kind === 'Satisfaction' && l.from === r.id)
      .map((l) => str(l.to));
    const sourceIds = list(r.origins)
      .filter((o) => o.kind === 'external')
      .map((o) => str(o.source));
    if (
      (!outputIds.length &&
        !links.some((l) => l.kind === 'Assignment' && l.from === r.id && l.to === pkg.id)) ||
      outputIds.some((id) => !outputs.some((d) => d.id === id)) ||
      sourceIds.some((id) => !sources.some((s) => s.id === id))
    )
      throw Error('A requirement has an incomplete Blueprint trace.');
    return { requirement: str(r.id), outputs: outputIds, sources: [...new Set(sourceIds)] };
  });
  return {
    id,
    project,
    workspace,
    episode,
    series,
    revision,
    package: pkg,
    requirements,
    outputs,
    sources,
    references,
    dependencies,
    criteria: criteria.map((c) => str(c.id)),
    criteriaSpec: JSON.stringify(criteria.map((c) => [c.id, c.description, c.required, c.method])),
    outputSpec: JSON.stringify(out.map((d) => [d.id, d.output, d.format, d.spec])),
    scopeSpec: JSON.stringify([wp.scope, m.constraints]),
    inputSpec: JSON.stringify(out.map((d) => [d.id, d.inputs])),
    signature: JSON.stringify([
      wp.scope,
      m.constraints,
      criteria.map((c) => [c.id, c.description, c.method]),
      dependencies,
      references,
      out.map((d) => [d.id, d.format, d.spec, d.inputs]),
    ]),
  };
}
export function ripple(old: Contract, next: Contract, ctx: Context) {
  if (
    [old.workspace, old.project, old.series, old.episode, old.package.id].join('|') !==
    [next.workspace, next.project, next.series, next.episode, next.package.id].join('|')
  )
    throw Error('Select a revision of the same scoped work package.');
  const refs = (c: Contract) => [...c.requirements, ...c.outputs, ...c.sources];
  const before = refs(old),
    after = refs(next);
  const changed = [...new Set([...before, ...after].map((n) => n.id))].filter(
    (id) =>
      JSON.stringify(before.find((r) => r.id === id)) !==
      JSON.stringify(after.find((r) => r.id === id)),
  );
  const structural = old.signature !== next.signature;
  const classification =
    old.criteriaSpec !== next.criteriaSpec
      ? 'Acceptance criteria change'
      : old.inputSpec !== next.inputSpec ||
          JSON.stringify(old.dependencies) !== JSON.stringify(next.dependencies)
        ? 'Input dependency change'
        : old.outputSpec !== next.outputSpec
          ? 'Deliverable change'
          : structural
            ? 'Scope change'
            : changed.some(
                  (id) =>
                    before.find((r) => r.id === id)?.revision !==
                    after.find((r) => r.id === id)?.revision,
                )
              ? 'Unknown impact'
              : 'Description only';
  const direct = ctx.items
    .filter(
      (i) =>
        i.package === old.package.id &&
        (structural || !changed.length || i.refs.some((r) => changed.includes(r))),
    )
    .map((i) => i.id);
  return {
    classification,
    changed,
    direct,
    old: old.id,
    next: next.id,
    material: classification !== 'Description only',
  };
}
export function sourceFindings(p: Plan, ctx: Context) {
  const findings: string[] = [];
  for (const contract of ctx.contracts) {
    const items = ctx.items.filter(
      (i) => i.package === contract.package.id && p.tasks.some((t) => t.id === i.id),
    );
    for (const ref of [...contract.requirements, ...contract.outputs])
      if (!items.some((i) => i.refs.includes(ref.id)))
        findings.push('Unmapped contract obligation ' + ref.id);
    for (const trace of contract.references) {
      const linked = items.filter((i) => i.refs.includes(trace.requirement));
      for (const id of [...trace.outputs, ...trace.sources])
        if (!linked.some((i) => i.refs.includes(id)))
          findings.push('Unmapped reference ' + trace.requirement + ' → ' + id);
    }
    if (p.pins[contract.package.id] !== contract.id)
      findings.push('Reassess source revision for ' + contract.package.id);
    for (const d of contract.dependencies.filter((d) => d.to === contract.package.id)) {
      const previous = ctx.contracts.find((c) => c.package.id === d.from);
      if (!previous || !d.fromRevision || previous.package.revision !== d.fromRevision)
        findings.push('Missing matching prerequisite contract ' + d.from);
      else if (
        !p.edges.some(
          (e) =>
            ctx.items.find((i) => i.id === e.from)?.package === d.from &&
            ctx.items.find((i) => i.id === e.to)?.package === d.to,
        )
      )
        findings.push(
          'Map the package dependency ' + d.from + ' → ' + d.to + ' to scheduled work.',
        );
    }
  }
  return [...new Set(findings)];
}
