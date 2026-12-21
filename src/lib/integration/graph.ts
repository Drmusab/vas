import {
  ref,
  type Descriptor,
  type RevisionRef,
  type ProjectRef,
  type Kind,
} from '../types/production.ts';
import type { ResearchState } from '../research/models.ts';
import { evidenceLineage } from '../research/domain.ts';
import type { NarrativeData } from '../narrative/models.ts';
import { type Draft } from '../script/models.ts';
import { allPanels, type Board } from '../storyboard/models.ts';
import type { Plan as Shots } from '../shot-list/models.ts';
import {
  currentScope,
  sameScope as blueprintScope,
  type Plan as Blueprint,
} from '../blueprint/models.ts';
import type { Context, Baseline } from '../runway/models.ts';

export const valley: ProjectRef = { workspaceId: 'VAS', projectId: 'valley' };
export function projectRows(
  scope: ProjectRef,
  input: {
    research?: ResearchState;
    narratives?: NarrativeData[];
    draft?: Draft;
    board?: Board;
    shots?: Shots;
    blueprint?: Blueprint;
    runway?: Context;
    baseline?: Baseline;
  },
) {
  const rows: Descriptor[] = [];
  const pin = (k: Kind, id: string, v: string | number) => ref(scope, k, id, String(v));
  const put = (
    k: Kind,
    id: string,
    v: string | number,
    label: string,
    eligible = true,
    inputs: RevisionRef[] = [],
  ) => rows.push({ ref: pin(k, id, v), label, eligible, inputs });
  const r = input.research;
  if (
    r?.workspace.id === scope.workspaceId &&
    r.projects.some((p) => p.id === scope.projectId && p.workspaceId === scope.workspaceId)
  ) {
    const verified = new Set<string>();
    for (const c of r.claims.filter((c) => c.projectId === scope.projectId)) {
      const decision = r.decisions.findLast(
        (d) => d.claimId === c.id && d.claimRevision === c.revision,
      );
      const supports = evidenceLineage(r, c.id).filter(
        (x) =>
          x.link.relation === 'supports' &&
          x.link.reviewStatus === 'approved' &&
          x.evidence?.reviewStatus === 'approved' &&
          x.source?.projectId === scope.projectId &&
          x.source.collected &&
          x.snapshot?.id === x.source.currentSnapshotId &&
          decision?.evidenceLinkIds.includes(x.link.id),
      );
      const eligible =
        c.status === 'supported' && decision?.decision === 'supported' && supports.length > 0;
      if (eligible) for (const x of supports) verified.add(x.source!.id);
      put(
        'claim',
        c.id,
        c.revision,
        c.text,
        eligible,
        supports.map((x) => pin('source', x.source!.id, x.snapshot!.id)),
      );
    }
    for (const s of r.sources.filter((s) => s.projectId === scope.projectId))
      put('source', s.id, s.currentSnapshotId, s.title, verified.has(s.id));
  }
  for (const n of input.narratives ?? [])
    if (
      n.workspaceId === scope.workspaceId &&
      n.projectId === scope.projectId &&
      n.id === 'narrative-' + n.projectId
    )
      for (const b of n.beats) put('beat', b.id, b.revision, b.title, b.review !== 'rejected');
  const d = input.draft;
  if (d && d.workspace === scope.workspaceId && d.project === scope.projectId)
    for (const s of d.sections) {
      put('section', s.id, d.id + '@' + d.revision, s.title, true, s.references ?? []);
      for (const b of s.blocks) {
        const pins = (b.links ?? []).flatMap((l) => {
          const owner =
            l.relation === 'narrative-link'
              ? 'beat'
              : l.relation === 'supports'
                ? 'claim'
                : l.relation === 'quotes'
                  ? 'source'
                  : undefined;
          return owner ? [pin(owner, l.target, l.revision)] : [];
        });
        put(
          'block',
          b.id,
          d.id + '@' + b.textRevision,
          b.text || 'Empty narration',
          b.status === 'Approved',
          [...pins, ...(b.references ?? [])],
        );
      }
    }
  const isLegacyValley =
    scope.workspaceId === valley.workspaceId && scope.projectId === valley.projectId;
  const board = input.board;
  const boardWorkspace = board?.workspace ?? 'VAS';
  if (board && boardWorkspace === scope.workspaceId && board.project === scope.projectId)
    for (const p of allPanels(board))
      put(
        'panel',
        p.id,
        p.revision,
        p.title,
        p.review === 'Approved',
        p.anchors.map((a) => pin('block', a.source.id, a.source.revision)),
      );
  const shotsMatch =
    input.shots &&
    ((input.shots.id === 'valley-shot-plan' && isLegacyValley) ||
      (input.shots.workspace === scope.workspaceId && input.shots.project === scope.projectId));
  if (shotsMatch && input.shots)
    for (const s of input.shots.shots)
      put(
        'shot',
        s.id,
        s.revision,
        s.description,
        true,
        s.anchors
          .filter((a) => a.kind === 'Storyboard' || a.kind === 'Script')
          .map((a) => pin(a.kind === 'Storyboard' ? 'panel' : 'block', a.id, a.version)),
      );
  const bp = input.blueprint;
  const matchesBpScope = (target: {
    workspace: string;
    project: string;
    series?: string;
    episode?: string;
  }) =>
    (target.workspace === scope.workspaceId && target.project === scope.projectId) ||
    (isLegacyValley &&
      blueprintScope(
        {
          workspace: target.workspace,
          project: target.project,
          series: target.series ?? '',
          episode: target.episode ?? '',
        },
        currentScope,
      ));
  if (bp && matchesBpScope(bp)) {
    for (const n of bp.nodes) {
      const kind =
        n.kind === 'Requirement'
          ? 'requirement'
          : n.kind === 'Deliverable'
            ? 'deliverable'
            : 'package';
      const deps: RevisionRef[] = [];
      if (n.kind === 'Requirement')
        for (const o of n.origins) {
          if (o.kind !== 'external') continue;
          const s = bp.sources.find((s) => s.id === o.source);
          if (s && ['Shot List', 'Storyboard', 'Script'].includes(s.module))
            deps.push(
              pin(
                s.module === 'Shot List' ? 'shot' : s.module === 'Storyboard' ? 'panel' : 'block',
                s.entity,
                o.revision,
              ),
            );
        }
      for (const l of bp.links) {
        const id =
          l.to === n.id && ['Assignment', 'Satisfaction', 'Dependency'].includes(l.kind)
            ? l.from
            : n.kind === 'Work package' && l.from === n.id && l.kind === 'Ownership'
              ? l.to
              : '';
        const other = bp.nodes.find((x) => x.id === id);
        if (other)
          deps.push(
            pin(
              other.kind === 'Requirement'
                ? 'requirement'
                : other.kind === 'Work package'
                  ? 'package'
                  : 'deliverable',
              other.id,
              other.revision,
            ),
          );
      }
      put(kind, n.id, n.revision, n.title, n.review === 'Approved', deps);
    }
  }
  const ctx = input.runway;
  if (ctx)
    for (const i of ctx.items) {
      const c = ctx.contracts.find((c) => c.package.id === i.package && matchesBpScope(c));
      if (c)
        put('item', i.id, c.id, i.title, true, [
          pin('package', c.package.id, c.package.revision),
          ...c.requirements
            .filter((r) => i.refs.includes(r.id))
            .map((r) => pin('requirement', r.id, r.revision)),
        ]);
    }
  const base = input.baseline;
  if (base?.sources.length && base.sources.every((c) => matchesBpScope(c)))
    put(
      'schedule',
      base.id,
      base.plan.revision,
      'Approved schedule baseline',
      true,
      base.sources.flatMap((c) => [
        pin('package', c.package.id, c.package.revision),
        ...c.outputs.map((o) => pin('deliverable', o.id, o.revision)),
      ]),
    );
  return rows;
}
