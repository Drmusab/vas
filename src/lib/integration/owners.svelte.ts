import type { ProductionSession } from './session';
import { ResearchStore } from '../research/research.state.svelte';
import { researchSpaces } from './research-spaces.svelte';
import { storySpaces } from './story-spaces.svelte';
import { productionSpaces } from './production-spaces.svelte';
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
import { workspaceRegistry } from '../workspaces/registry.svelte';
import { findProject } from '../workspaces/catalog';
import {
  identity,
  sameScope,
  type HandoffManifest,
  type Kind,
  type ProjectRef,
} from '../types/production';
import { resolve } from './review';

export interface ConnectionContext {
  scope?: ProjectRef;
  script?: ScriptWorkspace;
  storyboard?: StoryboardWorkspace;
  shotList?: Shots;
  blueprint?: Blueprint;
  runway?: Runway;
  readiness?: Readiness;
}

export class Connections {
  constructor(
    private session: ProductionSession,
    private context?: ConnectionContext,
  ) {}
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
  private resolveScript(scope: ProjectRef): ScriptWorkspace | undefined {
    if (
      this.context?.script &&
      this.context.script.d.workspace === scope.workspaceId &&
      this.context.script.d.project === scope.projectId
    ) {
      return this.context.script;
    }
    const registry = workspaceRegistry(this.session);
    const portalProj = findProject(registry.data, scope);
    if (portalProj && !portalProj.archived) {
      return registry.scriptFor(this.session, portalProj);
    }
    return undefined;
  }
  private resolveStoryboard(scope: ProjectRef): StoryboardWorkspace | undefined {
    if (
      this.context?.storyboard &&
      (this.context.storyboard.b.workspace ?? 'VAS') === scope.workspaceId &&
      this.context.storyboard.b.project === scope.projectId
    ) {
      return this.context.storyboard;
    }
    return productionSpaces(this.session).peekStoryboard(scope);
  }
  private resolveShots(scope: ProjectRef): Shots | undefined {
    if (
      this.context?.shotList &&
      this.context.shotList.plan.workspace === scope.workspaceId &&
      this.context.shotList.plan.project === scope.projectId
    ) {
      return this.context.shotList;
    }
    return productionSpaces(this.session).peekShotList(scope);
  }
  private resolveBlueprint(scope: ProjectRef): Blueprint | undefined {
    if (
      this.context?.blueprint &&
      this.context.blueprint.plan.workspace === scope.workspaceId &&
      this.context.blueprint.plan.project === scope.projectId
    ) {
      return this.context.blueprint;
    }
    return productionSpaces(this.session).peekBlueprint(scope);
  }
  private resolveRunway(scope: ProjectRef): Runway | undefined {
    if (this.context?.runway && this.context.scope && sameScope(this.context.scope, scope)) {
      return this.context.runway;
    }
    return productionSpaces(this.session).peekRunway(scope);
  }
  scope(kind: Kind): ProjectRef {
    if (this.context?.scope) return this.context.scope;
    if (kind === 'block' || kind === 'section') {
      return { workspaceId: this.script.d.workspace, projectId: this.script.d.project };
    }
    if (kind === 'panel') return { workspaceId: 'VAS', projectId: this.board.b.project };
    return valley;
  }
  rows(scope: ProjectRef) {
    const scopedScript = this.resolveScript(scope);
    const draft =
      scopedScript?.d ??
      (this.script.d.workspace === scope.workspaceId && this.script.d.project === scope.projectId
        ? this.script.d
        : this.script.cache.get(scope.projectId)?.d);

    let researchData;
    try {
      researchData = researchSpaces(this.session).find(scope.workspaceId).data;
    } catch {
      researchData = scope.workspaceId === 'vas-workspace' ? this.research.data : undefined;
    }

    const scopedNarrative = storySpaces(this.session).peekNarrative(
      scope.workspaceId,
      scope.projectId,
    );
    const narratives = [
      ...(scopedNarrative ? [scopedNarrative] : []),
      ...(scope.workspaceId === 'vas-workspace' ? this.narrative.datasets : []),
    ];

    const scopedBoard = this.resolveStoryboard(scope);
    const scopedShots = this.resolveShots(scope);
    const scopedBlueprint = this.resolveBlueprint(scope);
    const scopedRunway = this.resolveRunway(scope);
    const isPortalScoped = Boolean(
      scopedScript || scopedBoard || scopedShots || scopedBlueprint || scopedRunway,
    );

    if (scope.workspaceId === 'vas-workspace' && !isPortalScoped) {
      return projectRows(scope, {
        research: researchData,
        narratives,
        draft,
      });
    }
    if (isPortalScoped) {
      return projectRows(scope, {
        research: researchData,
        narratives,
        draft,
        board: scopedBoard?.b,
        shots: scopedShots?.plan,
        blueprint: scopedBlueprint?.plan,
        runway: scopedRunway?.ctx,
        baseline: scopedRunway?.base,
      });
    }
    const board =
      this.board.b.project === scope.projectId
        ? this.board.b
        : this.board.sessions.get(scope.projectId)?.board;
    return projectRows(scope, {
      research: researchData,
      narratives,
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
    if (kind === 'block') {
      const s = this.context?.script ?? this.script;
      return s.block?.id;
    }
    if (kind === 'section') {
      const s = this.context?.script ?? this.script;
      return s.section?.id;
    }
    if (kind === 'panel') {
      const b = this.context?.storyboard ?? this.board;
      return b.panel?.id;
    }
    if (kind === 'shot') {
      if (this.context?.shotList) return this.context.shotList.selected?.id;
      if (this.shots.mode === 'valley') return this.shots.selected?.id;
    }
    if (kind === 'requirement') {
      if (this.context?.blueprint) return this.context.blueprint.selected?.id;
      if (this.blueprint.session === 'documentary') return this.blueprint.selected?.id;
    }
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
      const w = this.resolveScript(d) ?? this.script;
      if (w.readOnly) {
        throw Error('Editing is locked while this project is read-only.');
      }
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
      if (w.scoped) {
        workspaceRegistry(this.session).markChanged();
      }
    } else if (d.entityType === 'panel') {
      const scopedScript = this.resolveScript(s);
      const draft =
        scopedScript?.d ??
        (this.script.d.project === s.projectId
          ? this.script.d
          : this.script.cache.get(s.projectId)?.d);
      if (!draft) throw Error('Open the source script first.');
      const b = findBlock(draft, s.entityId),
        w = this.resolveStoryboard(d) ?? this.board;
      if (w.readOnly) throw Error('Editing is locked while this project is read-only.');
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
      if (w.scoped) workspaceRegistry(this.session).markChanged();
    } else if (d.entityType === 'shot') {
      const w = this.resolveShots(d) ?? this.shots;
      if (w.readOnly) throw Error('Editing is locked while this project is read-only.');
      if (!w.pinPanel(d.entityId, s.entityId, s.revisionId, label)) throw Error(w.error);
      if (w.scoped) workspaceRegistry(this.session).markChanged();
    } else if (d.entityType === 'requirement') {
      const w = this.resolveBlueprint(d) ?? this.blueprint;
      if (w.readOnly) throw Error('Editing is locked while this project is read-only.');
      if (
        !w.change('Review shot origin', (p) => {
          const n = node(p, d.entityId);
          if (n.kind !== 'Requirement') throw Error('Select a production requirement.');
          const id = 'Shot List|' + s.entityId;
          const existing = p.sources.find((x) => x.id === id);
          const bpScope = w.scoped
            ? {
                workspace: p.workspace,
                project: p.project,
                series: p.series,
                episode: p.episode,
              }
            : currentScope;
          if (!existing)
            registerSource(p, {
              ...bpScope,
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
      if (w.scoped) workspaceRegistry(this.session).markChanged();
    } else throw Error('No owner command for this destination.');
    return this.rows(d).find((n) => identity(n.ref) === identity(d))!.ref.revisionId;
  }
}
