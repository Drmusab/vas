import type { Plan, Source } from './models.ts';
import { currentScope, sameScope } from './models.ts';
function obj(x: unknown): Record<string, unknown> {
  if (!x || typeof x !== 'object' || Array.isArray(x))
    throw Error('Expected a Shot List handoff record.');
  return x as Record<string, unknown>;
}
function str(x: unknown) {
  if (typeof x !== 'string' || !x.trim())
    throw Error('Missing shot identity, revision or description.');
  return x.trim();
}
export function readShotHandoff(p: Plan, raw: unknown): Source[] {
  const pack = obj(raw);
  if (
    (pack.schemaVersion !== undefined && pack.schemaVersion !== 1) ||
    !sameScope(p, currentScope) ||
    pack.workspace !== p.workspace ||
    pack.project !== 'valley-shot-plan' ||
    pack.destination !== 'Production Plan' ||
    pack.status !== 'Frontend preview only'
  )
    throw Error('Choose a Production Plan export from the mapped Valley Shot List.');
  if (!Array.isArray(pack.rows) || !pack.rows.length || pack.rows.length > 2000)
    throw Error('Expected 1–2,000 shot references.');
  const rev = str(pack.shotListRevision),
    seen = new Set<string>();
  return pack.rows.map((value) => {
    const r = obj(value),
      entity = str(r.shotId),
      revision = str(r.shotRevision);
    if (seen.has(entity)) throw Error('Duplicate shot in handoff.');
    seen.add(entity);
    return {
      workspace: p.workspace,
      project: p.project,
      series: p.series,
      episode: p.episode,
      module: 'Shot List',
      entity,
      id: 'Shot List|' + entity,
      revision,
      label: str(r.description),
      role: str(r.method) + ' · ' + str(r.review) + ' · ' + str(r.readiness) + ' · plan ' + rev,
    };
  });
}
