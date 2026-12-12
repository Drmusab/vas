import {
  active,
  clone,
  connected,
  freeze,
  node,
  type Plan,
  type Destination,
  type Finding,
} from './models.ts';
import { analyze } from './analysis.ts';
export function compile(p: Plan, id: string, commit = false) {
  const w = node(p, id);
  if (w.kind !== 'Work package') throw Error('Select a work package.');
  const a = analyze(p),
    assigned = connected(p, id, 'Assignment', true),
    outs = connected(p, id, 'Ownership');
  const deliverables = a.deliverables.filter((d) => outs.includes(d.id));
  const obligations = new Set([
    ...assigned,
    ...outs.flatMap((d) => connected(p, d, 'Satisfaction', true)),
  ]);
  const requirements = a.requirements.filter((r) => obligations.has(r.id) && active(r));
  const involved = new Set([id, ...requirements.map((r) => r.id), ...outs]);
  const findings: Finding[] = a.findings.filter(
    (f) =>
      involved.has(f.target) ||
      (f.rule.startsWith('link.') && f.related.some((key) => involved.has(key))),
  );
  for (const n of [w, ...requirements, ...deliverables])
    if (n.review !== 'Approved')
      findings.push({
        key: 'approval/' + n.id,
        target: n.id,
        rule: 'approval',
        level: 'Blocker',
        related: [],
        message: n.title + ' · ' + n.review,
        action: 'Obtain local specification approval.',
      });
  const packageRevisions = new Map(a.packages.map((n) => [n.id, n.revision]));
  const dependencies = p.links
    .filter((l) => l.kind === 'Dependency' && (l.from === id || l.to === id))
    .map((l) => ({
      ...l,
      fromRevision: packageRevisions.get(l.from) ?? null,
      toRevision: packageRevisions.get(l.to) ?? null,
    }));
  const pending = connected(p, id, 'Dependency', true),
    visited = new Set([id]);
  while (pending.length) {
    const previous = pending.pop()!;
    if (visited.has(previous)) continue;
    visited.add(previous);
    const predecessor = a.packages.find((n) => n.id === previous);
    const outputs = connected(p, previous, 'Ownership');
    const members = new Set([
      previous,
      ...outputs,
      ...connected(p, previous, 'Assignment', true),
      ...outputs.flatMap((d) => connected(p, d, 'Satisfaction', true)),
    ]);
    const needsReview =
      !predecessor ||
      p.nodes.some(
        (n) =>
          members.has(n.id) && active(n) && (n.review !== 'Approved' || a.issues(n.id).length > 0),
      );
    if (needsReview)
      findings.push({
        key: 'dependency/' + previous,
        target: id,
        related: [previous],
        rule: 'dependency',
        level: 'Blocker',
        message:
          'Prerequisite package needs specification review · ' + (predecessor?.title ?? previous),
        action: 'Inspect the predecessor and its linked specifications.',
      });
    if (predecessor) pending.push(...connected(p, previous, 'Dependency', true));
  }
  const eligible = findings.length === 0;
  if (commit && !eligible) throw Error('Resolve the package findings before compiling.');
  const criteria = p.criteria.filter((c) => outs.includes(c.deliverable));
  const refs = [
    ...new Set(
      requirements.flatMap((r) =>
        r.origins.flatMap((o) => (o.kind === 'external' ? [o.source] : [])),
      ),
    ),
  ];
  const constraints = requirements.flatMap((r) =>
    r.constraints.map((c) => ({ ...c, requirement: r.id })),
  );
  const origins = requirements.flatMap((r) => r.origins.map((o) => ({ requirement: r.id, ...o })));
  const scope = {
    workspace: p.workspace,
    project: p.project,
    series: p.series,
    episode: p.episode,
  };
  return freeze(
    clone({
      schemaVersion: 1 as const,
      id: 'CONTRACT/' + p.revision + '/' + id,
      blueprintRevision: p.revision,
      scope,
      state: commit ? 'Compiled locally' : eligible ? 'Eligible' : 'Blocked',
      label: 'Frontend-generated manifest preview',
      workPackage: w,
      requirements,
      deliverables,
      criteria,
      constraints,
      origins,
      sources: p.sources.filter((s) => refs.includes(s.id)),
      links: p.links.filter((l) => involved.has(l.from) && involved.has(l.to)),
      dependencies,
      assumptions: p.assumptions.filter((a) => a.related.some((id) => involved.has(id))),
      decisions: p.decisions.filter((d) => involved.has(d.target)),
      findings,
      views: {
        Runway: { packageId: id, scope: w.scope, dependencies, constraints },
        Resources: {
          packageId: id,
          capabilities: deliverables.map((d) => d.output),
          inputs: deliverables.flatMap((d) => d.inputs.map((i) => ({ ...i, deliverable: d.id }))),
          constraints,
        },
        Readiness: {
          criteria,
          findings,
          contractEligible: eligible,
          approvals: [w, ...requirements, ...deliverables].map((n) => ({
            id: n.id,
            revision: n.revision,
            review: n.review,
          })),
        },
        Studio: {
          outputs: deliverables.map((d) => ({
            id: d.id,
            revision: d.revision,
            type: d.output,
            format: d.format,
            specification: d.spec,
          })),
          origins,
          requirements: requirements.map((r) => ({
            id: r.id,
            revision: r.revision,
            title: r.title,
          })),
        },
      },
    }),
  );
}
export type Manifest = ReturnType<typeof compile>;
export function serialize(m: Manifest, d: Destination, format: string) {
  const payload = { ...m, views: undefined, destination: d, preview: m.views[d] };
  if (format === 'JSON') return JSON.stringify(payload, null, 2);
  if (format === 'CSV') {
    const cell = (s: string) =>
      '"' + (/^[=+@\-\t\r]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"';
    return [
      ['Manifest', 'Destination', 'Section', 'Record'],
      ...Object.entries(payload)
        .filter(([, v]) => v !== undefined)
        .flatMap(([key, v]) =>
          (Array.isArray(v) ? v : [v]).map((a) => [
            m.id,
            d,
            key,
            typeof a === 'string' ? a : JSON.stringify(a),
          ]),
        ),
    ]
      .map((row) => row.map(cell).join(','))
      .join('\r\n');
  }
  const bullet = (values: string[]) =>
    values.length ? values.map((x) => '- ' + x).join('\n') : 'None recorded';
  return [
    '# ' + d + ' · ' + m.workPackage.title,
    m.label + ' · ' + m.state,
    m.id,
    '## Scope',
    [m.scope.workspace, m.scope.project, m.scope.series, m.scope.episode].join(' / '),
    m.workPackage.id + ' · ' + m.workPackage.revision + ' · ' + m.workPackage.review,
    m.workPackage.scope,
    '## Requirements',
    bullet(
      m.requirements.map((r) => r.id + ' · ' + r.revision + ' · ' + r.title + ' — ' + r.purpose),
    ),
    '## Deliverable specifications',
    bullet(
      m.deliverables.map(
        (o) => o.id + ' · ' + o.revision + ' · ' + o.title + ' — ' + o.format + ' · ' + o.spec,
      ),
    ),
    '## Acceptance criteria',
    bullet(
      m.criteria.map((c) =>
        [
          c.id,
          c.deliverable,
          c.description,
          c.required ? 'Required' : 'Optional',
          c.method,
          c.status,
          c.evidence,
          c.note,
        ]
          .filter(Boolean)
          .join(' · '),
      ),
    ),
    '## Source revisions',
    bullet(
      m.origins.map(
        (o) =>
          o.requirement +
          ' · ' +
          (o.kind === 'external' ? o.source + ' @ ' + o.revision : o.author + ' · ' + o.rationale),
      ),
    ),
    '## Constraints',
    bullet(m.constraints.map((c) => c.requirement + ' · ' + c.kind + ' · ' + c.text)),
    '## Dependencies',
    bullet(
      m.dependencies.map(
        (l) =>
          l.from +
          ' @ ' +
          (l.fromRevision ?? 'missing') +
          ' → ' +
          l.to +
          ' @ ' +
          (l.toRevision ?? 'missing') +
          ' · ' +
          l.reason,
      ),
    ),
    '## Required inputs',
    bullet(
      m.deliverables.flatMap((n) =>
        n.inputs.map((i) =>
          [n.id, i.id, i.label, i.resolved ? 'Specified' : 'Unresolved'].join(' · '),
        ),
      ),
    ),
    '## Relationships',
    bullet(m.links.map((l) => [l.kind, l.from + ' → ' + l.to, l.reason].join(' · '))),
    '## Assumptions',
    bullet(
      m.assumptions.map((a) =>
        [a.id, a.statement, a.state, a.owner, a.evidence, a.impact, a.resolution]
          .filter(Boolean)
          .join(' · '),
      ),
    ),
    '## Decision history',
    bullet(m.decisions.map((d) => [d.target, d.action, d.reason].join(' · '))),
    '## Findings',
    bullet(m.findings.map((f) => f.target + ' · ' + f.message + ' · ' + f.action)),
    '## ' + d + ' preview',
    '```json',
    JSON.stringify(m.views[d], null, 2),
    '```',
  ].join('\n\n');
}
