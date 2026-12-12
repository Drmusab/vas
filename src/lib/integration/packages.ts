import { compile, type Manifest } from '../blueprint/compiler.ts';
import { sameScope, type Plan } from '../blueprint/models.ts';
import { identity, type Descriptor } from '../types/production.ts';
import { resolve } from './review.ts';

// Compare the accepted package itself. A change elsewhere in the plan may advance its revision.
export function packageIssues(plan: Plan, m: Manifest, rows: Descriptor[]) {
  if (!sameScope(plan, m.scope)) return ['Package belongs to a different workspace or episode.'];
  if (m.state !== 'Compiled locally') return ['Compile the approved contract in Blueprint first.'];
  try {
    const now = compile(plan, m.workPackage.id);
    const issues = now.findings.map((f) => f.message);
    const signature = (x: Manifest) =>
      JSON.stringify([
        x.workPackage.revision,
        x.requirements.map((n) => [n.id, n.revision]),
        x.deliverables.map((n) => [n.id, n.revision]),
        x.criteria,
        x.dependencies,
        x.constraints,
        x.origins,
        x.assumptions,
      ]);
    if (signature(now) !== signature(m))
      issues.push('The accepted package or one of its obligations changed.');
    const queue = rows.filter(
      (n) => n.ref.entityType === 'package' && n.ref.entityId === m.workPackage.id,
    );
    if (!queue.length) issues.push('Missing current work package reference.');
    const visited = new Set<string>();
    for (let i = 0; i < queue.length; i++) {
      const row = queue[i],
        key = identity(row.ref);
      if (visited.has(key)) continue;
      visited.add(key);
      for (const r of row.inputs) {
        const health = resolve(rows, r);
        if (health !== 'Current') issues.push(health + ' · ' + r.module + ' ' + r.entityId);
        else {
          const upstream = rows.find((n) => identity(n.ref) === identity(r));
          if (upstream) queue.push(upstream);
        }
      }
    }
    return [...new Set(issues)];
  } catch (e) {
    return [e instanceof Error ? e.message : 'Package unavailable.'];
  }
}
