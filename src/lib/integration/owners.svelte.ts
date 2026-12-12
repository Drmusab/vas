import type { ProductionSession } from './session';
import { ResearchStore } from '../research/research.state.svelte';
import { NarrativeStore } from '../narrative/narrative.state.svelte';
import { ScriptWorkspace } from '../script/workspace.svelte';
import { StoryboardWorkspace } from '../storyboard/workspace.svelte';
import { Workspace as Shots } from '../shot-list/workspace.svelte';
import { Workspace as Blueprint } from '../blueprint/workspace.svelte';
import { Workspace as Runway } from '../runway/workspace.svelte';
import { Workspace as Readiness } from '../readiness/workspace.svelte';
import { findBlock } from '../script/models';
import { seconds } from '../script/integrity';
import type { SourceBlock } from '../storyboard/models';
import { node, currentScope } from '../blueprint/models';
import { origin, registerSource, reassess } from '../blueprint/repository';
import { valley, projectRows } from './graph';
import {
  identity,
  sameScope,
  type HandoffManifest,
  type Kind,
  type ProjectRef,
} from '../types/production';
import { resolve } from './review';

export class Connections {
  constructor(private session: ProductionSession) {}
  get research() {
    return this.session.owner(ResearchStore);
  }
  get narrative() {
    return this.session.owner(NarrativeStore);
  }
  get script() {
    return this.session.owner(ScriptWorkspace);
  }
  get board() {
    return this.session.owner(StoryboardWorkspace);
  }
  get shots() {
    return this.session.owner(Shots);
  }
  get blueprint() {
    return this.session.owner(Blueprint);
  }
  get runway() {
    return this.session.owner(Runway);
  }
  get readiness() {
    return this.session.owner(Readiness);
  }
  scope(kind: Kind): ProjectRef {
    if (kind === 'block' || kind === 'section')
      return { workspaceId: this.script.d.workspace, projectId: this.script.d.project };
    if (kind === 'panel') return { workspaceId: 'VAS', projectId: this.board.b.project };
    return valley;
  }
  rows(scope: ProjectRef) {
    const draft =
      this.script.d.project === scope.projectId
        ? this.script.d
        : this.script.cache.get(scope.projectId)?.d;
    if (scope.workspaceId === 'vas-workspace')
      return projectRows(scope, {
        research: this.research.data,
        narratives: this.narrative.datasets,
        draft,
      });
    const board =
      this.board.b.project === scope.projectId
        ? this.board.b
        : this.board.sessions.get(scope.projectId)?.board;
    return projectRows(scope, {
      draft,
      board,
      shots:
        this.shots.mode === 'valley' ? this.shots.plan : this.shots.sessions.get('valley')?.plan,
      blueprint:
        this.blueprint.session === 'documentary'
          ? this.blueprint.plan
          : this.blueprint.sessions.get('documentary')?.repo.plan,
      runway: this.runway.ctx,
      baseline: this.runway.base,
    });
  }
  target(kind: Kind) {
    if (kind === 'block') return this.script.block?.id;
    if (kind === 'section') return this.script.section?.id;
    if (kind === 'panel') return this.board.panel?.id;
    if (kind === 'shot' && this.shots.mode === 'valley') return this.shots.selected?.id;
    if (kind === 'requirement' && this.blueprint.session === 'documentary')
      return this.blueprint.selected?.id;
  }
  apply(m: HandoffManifest) {
    const s = m.source,
      d = m.destination;
    if (this.target(d.entityType) !== d.entityId || !sameScope(this.scope(d.entityType), d))
      throw Error('The selected destination changed. Preview again.');
    const rows = this.rows(d);
    if (resolve(rows, s) !== 'Current' || resolve(rows, d) !== 'Current')
      throw Error('The inputs changed. Preview again.');
    const label = rows.find((n) => identity(n.ref) === identity(s))!.label;
    if (d.entityType === 'section' || d.entityType === 'block') {
      const w = this.script;
      const ok = w.change((next) => {
        const section = next.sections.find(
          (x) => x.id === (d.entityType === 'section' ? d.entityId : w.sectionId),
        )!;
        const record = d.entityType === 'section' ? section : findBlock(next, d.entityId);
        record.references = [
          ...(record.references ?? []).filter((r) => identity(r) !== identity(s)),
          { ...s },
        ];
        record.status = 'Needs Review';
        section.status = 'Needs Review';
        if ('textRevision' in record) {
          record.textRevision = next.revision;
          for (const a of record.anchors) a.textRevision = record.textRevision;
        }
      }, 'Added the reviewed production reference.');
      if (!ok) throw Error(w.error);
    } else if (d.entityType === 'panel') {
      const draft =
        this.script.d.project === s.projectId
          ? this.script.d
          : this.script.cache.get(s.projectId)?.d;
      if (!draft) throw Error('Open the source script first.');
      const b = findBlock(draft, s.entityId),
        w = this.board;
      const capture: SourceBlock = {
        id: b.id,
        revision: s.revisionId,
        text: b.text,
        seconds: seconds(b, draft),
        beats: draft.sections.find((x) => x.blocks.includes(b))?.beats ?? [],
        claims: b.links.filter((l) => l.relation === 'supports').map((l) => l.target),
        position: draft.sections.flatMap((x) => x.blocks).indexOf(b),
        available: true,
        change: '',
      };
      if (!w.pinScriptBlock(d.entityId, capture)) throw Error(w.err);
    } else if (d.entityType === 'shot') {
      const w = this.shots;
      if (!w.pinPanel(d.entityId, s.entityId, s.revisionId, label)) throw Error(w.error);
    } else if (d.entityType === 'requirement') {
      const w = this.blueprint;
      if (
        !w.change('Review shot origin', (p) => {
          const n = node(p, d.entityId);
          if (n.kind !== 'Requirement') throw Error('Select a production requirement.');
          const id = 'Shot List|' + s.entityId;
          const existing = p.sources.find((x) => x.id === id);
          if (!existing)
            registerSource(p, {
              ...currentScope,
              id,
              module: 'Shot List',
              entity: s.entityId,
              revision: s.revisionId,
              label,
              role: 'Execution specification',
            });
          else {
            existing.revision = s.revisionId;
            existing.label = label;
          }
          if (n.origins.some((o) => o.kind === 'external' && o.source === id))
            reassess(p, n.id, id);
          else origin(p, n, id, '');
        })
      )
        throw Error(w.error);
    } else throw Error('No owner command for this destination.');
    return this.rows(d).find((n) => identity(n.ref) === identity(d))!.ref.revisionId;
  }
}
