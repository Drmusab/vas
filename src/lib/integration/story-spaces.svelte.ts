import type { ProjectRef } from '$lib/types/production';
import type { ProductionSession } from './session';
import { projectKey, type Workspace, type Project } from '$lib/workspaces/catalog';
import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
import { researchSpaces } from './research-spaces.svelte';
import { createSessionTranscriptBundle } from '$lib/transcript/fixtures';
import { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
import { createSessionNarrativeData } from '$lib/narrative/fixtures';
import { NarrativeStore } from '$lib/narrative/narrative.state.svelte';
import { detectStaleNarrativeAnchors, type StaleNarrativeAnchor } from '$lib/narrative/domain';
import type { NarrativeData } from '$lib/narrative/models';
import { createSessionKeyMomentsProject } from '$lib/key-moments/fixtures';
import { Workspace as KeyMomentsWorkspace } from '$lib/key-moments/workspace.svelte';
import { createSessionScenesBundle } from '$lib/scenes-topics/fixtures';
import { ScenesStore } from '$lib/scenes-topics/scenes.state.svelte';
import { createSessionTeachingFlow } from '$lib/teaching-flow/fixtures';
import { createTeachingWorkspace } from '$lib/teaching-flow/workspace.svelte';
import { createSessionDiagnostics } from '$lib/story-diagnostics/fixtures';
import { DiagnosticsWorkspace } from '$lib/story-diagnostics/workspace.svelte';
import type {
  Finding as DiagnosticFinding,
  Hypothesis as DiagnosticHypothesis,
  Repair as DiagnosticRepair,
  Source as DiagnosticSource,
  Unit as DiagnosticUnit,
} from '$lib/story-diagnostics/models';
import {
  createSessionCompareSnapshots,
  type ScopedScriptSnapshotInput,
} from '$lib/compare-versions/fixtures';
import { CompareWorkspace } from '$lib/compare-versions/workspace.svelte';
import { projectRows } from './graph';
import { resolve } from './review';
import { scopedModuleHref } from './project-scope';

export interface ScopedDiagnosticFinding {
  id: string;
  severity: 'high' | 'medium' | 'info';
  category: 'Stale revision' | 'Missing reference' | 'Unverified evidence' | 'Empty stage';
  owner: 'Research Lab' | 'Narrative Structure' | 'Script' | 'Transcript';
  summary: string;
  detail: string;
  actionHref: string;
  actionLabel: string;
}

class StorySpaces {
  private readonly session: ProductionSession;
  private readonly tokens = new Map<string, object>();
  private readonly transcripts = new Map<string, TranscriptStore>();
  private readonly narratives = new Map<string, NarrativeStore>();
  private readonly keyMoments = new Map<string, KeyMomentsWorkspace>();
  private readonly scenesTopics = new Map<string, ScenesStore>();
  private readonly teachingFlows = new Map<string, ReturnType<typeof createTeachingWorkspace>>();
  private readonly diagnostics = new Map<string, DiagnosticsWorkspace>();
  private readonly compares = new Map<string, CompareWorkspace>();

  constructor(session: ProductionSession) {
    this.session = session;
  }

  private retainKey(kind: string, key: string): object {
    const composite = `${kind}:${key}`;
    let token = this.tokens.get(composite);
    if (!token) {
      token = {};
      this.tokens.set(composite, token);
    }
    return token;
  }

  transcriptFor(workspace: Workspace, project: Project, readOnly = false): TranscriptStore {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const bundle = createSessionTranscriptBundle({
          workspaceId: workspace.workspaceId,
          projectId: project.projectId,
          title: project.title,
          brief: project.brief,
        });
        return new TranscriptStore({ bundles: [bundle], scoped: true, readOnly });
      },
      this.retainKey('transcript', key),
    );
    this.transcripts.set(key, store);
    return store;
  }

  narrativeFor(workspace: Workspace, project: Project, readOnly = false): NarrativeStore {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const dataset = createSessionNarrativeData({
          workspaceId: workspace.workspaceId,
          projectId: project.projectId,
          title: project.title,
          brief: project.brief,
        });
        return new NarrativeStore({ datasets: [dataset], scoped: true, readOnly });
      },
      this.retainKey('narrative', key),
    );
    this.narratives.set(key, store);
    return store;
  }

  keyMomentsFor(workspace: Workspace, project: Project, readOnly = false): KeyMomentsWorkspace {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const seed = createSessionKeyMomentsProject({
          workspaceId: workspace.workspaceId,
          projectId: project.projectId,
          title: project.title,
          brief: project.brief,
        });
        return new KeyMomentsWorkspace({ project: seed, scoped: true, readOnly });
      },
      this.retainKey('key-moments', key),
    );
    this.keyMoments.set(key, store);
    return store;
  }

  scenesTopicsFor(workspace: Workspace, project: Project, readOnly = false): ScenesStore {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const { data, source } = createSessionScenesBundle({
          workspaceId: workspace.workspaceId,
          projectId: project.projectId,
          title: project.title,
          brief: project.brief,
        });
        return new ScenesStore({ data, source, scoped: true, readOnly });
      },
      this.retainKey('scenes-topics', key),
    );
    this.scenesTopics.set(key, store);
    return store;
  }

  teachingFlowFor(
    workspace: Workspace,
    project: Project,
    readOnly = false,
  ): ReturnType<typeof createTeachingWorkspace> {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const data = createSessionTeachingFlow({
          workspaceId: workspace.workspaceId,
          projectId: project.projectId,
          title: project.title,
        });
        return createTeachingWorkspace({ data, scoped: true, readOnly });
      },
      this.retainKey('teaching-flow', key),
    );
    this.teachingFlows.set(key, store);
    return store;
  }

  storyDiagnosticsFor(
    workspace: Workspace,
    project: Project,
    readOnly = false,
  ): DiagnosticsWorkspace {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const data = createSessionDiagnostics({
          workspaceId: workspace.workspaceId,
          projectId: project.projectId,
          title: project.title,
        });
        return new DiagnosticsWorkspace({ data, scoped: true, readOnly });
      },
      this.retainKey('story-diagnostics', key),
    );
    this.diagnostics.set(key, store);
    return store;
  }

  syncStoryDiagnostics(workspace: Workspace, project: Project, readOnly = false) {
    const store = this.storyDiagnosticsFor(workspace, project, readOnly);
    store.setReadOnly(readOnly);
    const liveFindings = this.diagnosticsFor(workspace, project);
    const revId = store.data.currentRevisionId;
    const assetId = `asset-${project.projectId}`;
    const catalog: Record<string, DiagnosticSource> = {};
    const units: DiagnosticUnit[] = [];
    const findings: DiagnosticFinding[] = [];
    const hypotheses: DiagnosticHypothesis[] = [];
    const repairs: DiagnosticRepair[] = [];

    liveFindings
      .filter((item) => item.category !== 'Empty stage')
      .forEach((item, index) => {
        const srcId = `${project.projectId}-diag-src-${index + 1}`;
        const unitId = `${project.projectId}-diag-u-${index + 1}`;
        const hypId = `${item.id}-cause0`;
        const repId = `RP-${item.id}-0`;
        const isStale = item.category === 'Stale revision';
        const isMissing = item.category === 'Missing reference';
        catalog[srcId] = {
          id: srcId,
          kind:
            item.owner === 'Research Lab' ? 'claim' : item.owner === 'Script' ? 'script' : 'beat',
          summary: item.detail,
          revision: isStale ? 2 : 1,
          available: !isMissing,
          review: isStale ? 'awaiting review' : 'illustrative',
          range: { startMs: index * 15000, endMs: (index + 1) * 15000 },
          workspaceId: workspace.workspaceId,
          assetId,
          projectId: project.projectId,
          title: `${item.owner} · ${item.category}`,
          owner: item.owner,
          href: item.actionHref,
          classification: 'Observed',
          snapshotOnly: false,
        };
        units.push({
          id: unitId,
          title: item.summary,
          text: item.detail,
          anchorIds: [srcId],
          beatId: unitId,
          sceneId: unitId,
          range: { startMs: index * 15000, endMs: (index + 1) * 15000 },
          requiredContextIds: [],
          setupRequiresPayoff: false,
          payoffId: '',
          bridgeRequired: false,
          bridgePresent: true,
          certainty: 'qualified',
          entity: null,
        });
        findings.push({
          id: item.id,
          workspaceId: workspace.workspaceId,
          projectId: project.projectId,
          targetRevisionId: revId,
          category: 'source-context',
          title: `${item.category}: ${item.summary}`,
          explanation: item.detail,
          severity: item.severity === 'high' ? 'high' : 'medium',
          evidenceStrength: 'strong',
          status: 'suspected',
          detectionBasis: 'deterministic-rule',
          sourceAnchorIds: [srcId],
          sourceVersions: { [srcId]: 1 },
          targetEntityId: unitId,
          ruleKey: isStale
            ? 'stale-source-revision'
            : isMissing
              ? 'missing-source-ref'
              : 'unverified-evidence',
          issueKey: item.id,
          affectedBeatIds: [unitId],
          affectedSceneIds: [],
          affectedScriptSectionIds: [],
          hypothesisIds: [hypId],
          linkedFindingIds: [],
          repairProposalIds: [repId],
          ownerModule: item.owner,
          reviewRevision: 1,
          context: [srcId, srcId, srcId],
          uncertainties: ['Review the updated canonical record before re-pinning downstream text.'],
          complexity: 'Small',
          classification: 'Observed',
          interpretation: `Derived deterministically from canonical ${item.owner} records in this project.`,
          remedy: `${item.actionLabel} and re-confirm the pinned revision.`,
          origins: [item.owner],
          basisGroup: 'canonical-provenance',
          lastReview: '',
          still: 0,
        });
        hypotheses.push({
          id: hypId,
          findingId: item.id,
          title: `${item.category} detected across project modules`,
          rationale: item.detail,
          supportingAnchorIds: [srcId],
          contradictingAnchorIds: [],
          status: 'supported',
          reviewNote: '',
        });
        repairs.push({
          id: repId,
          findingId: item.id,
          targetRevisionId: revId,
          targetModule: item.owner === 'Script' ? 'Script' : 'Narrative Structure',
          title: 'Re-verify pinned evidence',
          strategy: 'Restore Context',
          summary: `Reconcile ${item.summary} against the latest canonical revision.`,
          rationale: item.detail,
          operation: {
            kind: 'context',
            unitId,
            text: item.detail,
            referenceId: srcId,
            position: index,
          },
          confirmedDependencies: [],
          assumedRiskIds: [],
          risks: ['Do not carry forward superseded claims without human approval.'],
          uncertainties: ['Confirm whether narration wording must change alongside the revision.'],
          evidenceRequired: ['Canonical Research / Narrative approval'],
          doesNotSolve: 'Does not mutate Research Lab or Script automatically.',
          scope: 'Small',
          status: 'draft',
          version: 1,
          approvedEventId: null,
          sourceVersions: { [srcId]: 1 },
          causeId: hypId,
        });
      });

    const syncKey = JSON.stringify(findings.map((f) => [f.id, f.title, f.explanation]));
    store.syncScopedFindings({ syncKey, catalog, units, findings, hypotheses, repairs });
  }

  private buildCompareSnapshots(workspace: Workspace, project: Project) {
    const registry = workspaceRegistry(this.session);
    const script = registry.scriptFor(this.session, project);
    const scriptSnapshots = script?.history ?? [];
    const inputs: ScopedScriptSnapshotInput[] = scriptSnapshots.map((snap, idx) => ({
      id: snap.id,
      label: snap.draft.label || snap.note || `Snapshot ${idx + 1}`,
      createdAt: snap.created,
      status: 'Script snapshot',
      sections: snap.draft.sections.map((sec) => ({
        id: sec.id,
        title: sec.title,
        text: sec.blocks.map((b) => b.text).join('\n'),
      })),
    }));
    if (script) {
      inputs.push({
        id: `${project.projectId}-working-r${script.d.revision}`,
        label: `${script.d.label || 'Working draft'} (working r${script.d.revision})`,
        createdAt: new Date().toISOString(),
        status: 'Working draft',
        sections: script.d.sections.map((sec) => ({
          id: sec.id,
          title: sec.title,
          text: sec.blocks.map((b) => b.text).join('\n'),
        })),
      });
    }
    const snapshots = createSessionCompareSnapshots(
      { workspaceId: workspace.workspaceId, projectId: project.projectId, title: project.title },
      inputs,
    );
    const syncKey = JSON.stringify(
      inputs.map((i) => [i.id, i.label, i.sections.map((s) => `${s.id}:${s.text}`)]),
    );
    return { snapshots, syncKey };
  }

  compareVersionsFor(workspace: Workspace, project: Project, readOnly = false): CompareWorkspace {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const { snapshots } = this.buildCompareSnapshots(workspace, project);
        return new CompareWorkspace({
          project: project.projectId,
          versions: snapshots,
          scoped: true,
          readOnly,
        });
      },
      this.retainKey('compare-versions', key),
    );
    this.compares.set(key, store);
    return store;
  }

  syncCompareVersions(workspace: Workspace, project: Project, readOnly = false) {
    const store = this.compareVersionsFor(workspace, project, readOnly);
    store.setReadOnly(readOnly);
    const { snapshots, syncKey } = this.buildCompareSnapshots(workspace, project);
    store.syncVersions(syncKey, snapshots);
  }

  peekTranscript(ref: ProjectRef): TranscriptStore | undefined {
    return this.transcripts.get(projectKey(ref));
  }

  peekNarrative(workspaceId: string, projectId: string): NarrativeData | undefined {
    return this.narratives.get(projectKey({ workspaceId, projectId }))?.data;
  }

  peekKeyMoments(ref: ProjectRef): KeyMomentsWorkspace | undefined {
    return this.keyMoments.get(projectKey(ref));
  }

  peekScenesTopics(ref: ProjectRef): ScenesStore | undefined {
    return this.scenesTopics.get(projectKey(ref));
  }

  peekTeachingFlow(ref: ProjectRef): ReturnType<typeof createTeachingWorkspace> | undefined {
    return this.teachingFlows.get(projectKey(ref));
  }

  staleAnchorsFor(ref: ProjectRef): StaleNarrativeAnchor[] {
    const narrative = this.narratives.get(projectKey(ref));
    if (!narrative) return [];
    let researchData;
    try {
      researchData = researchSpaces(this.session).find(ref.workspaceId).data;
    } catch {
      return [];
    }
    return detectStaleNarrativeAnchors(narrative.data, researchData);
  }

  diagnosticsFor(workspace: Workspace, project: Project): ScopedDiagnosticFinding[] {
    const findings: ScopedDiagnosticFinding[] = [];
    let researchData;
    try {
      researchData = researchSpaces(this.session).find(workspace.workspaceId).data;
    } catch {
      researchData = undefined;
    }
    const narrative = this.narratives.get(projectKey(project));
    const transcript = this.transcripts.get(projectKey(project));
    const registry = workspaceRegistry(this.session);
    const script = registry.peekScript(this.session, project);

    for (const stale of this.staleAnchorsFor(project)) {
      findings.push({
        id: `diag-narr-${stale.anchorId}`,
        severity: 'high',
        category:
          stale.kind === 'missing'
            ? 'Missing reference'
            : stale.kind === 'unverified'
              ? 'Unverified evidence'
              : 'Stale revision',
        owner: 'Narrative Structure',
        summary: `${stale.beatIds.join(', ') || 'Story beat'}: ${stale.targetId}`,
        detail: stale.message,
        actionHref: scopedModuleHref('/pre-production/story/narrative-structure', project),
        actionLabel: 'Open Narrative Structure',
      });
    }

    if (script) {
      const rows = projectRows(project, {
        research: researchData,
        narratives: narrative ? [narrative.data] : [],
        draft: script.d,
      });
      const allRefs = [
        ...script.d.sections.flatMap((sec) => [
          ...(sec.references ?? []).map((ref) => ({ target: `Section ${sec.title}`, ref })),
          ...sec.blocks.flatMap((block) =>
            (block.references ?? []).map((ref) => ({ target: `Block ${block.id}`, ref })),
          ),
        ]),
      ];
      for (const { target, ref } of allRefs) {
        const state = resolve(rows, ref);
        if (state !== 'Current') {
          findings.push({
            id: `diag-script-${ref.module}-${ref.entityId}`,
            severity: 'high',
            category: state === 'Stale revision' ? 'Stale revision' : 'Missing reference',
            owner: 'Script',
            summary: `${target} → ${ref.entityId}`,
            detail: `${state}: ${ref.module} ${ref.entityId} pinned at ${ref.revisionId}.`,
            actionHref: `/home?workspace=${encodeURIComponent(project.workspaceId)}&project=${encodeURIComponent(project.projectId)}&view=script`,
            actionLabel: 'Inspect in Script',
          });
        }
      }
    }

    const projectClaims = researchData
      ? researchData.claims.filter((c) => c.projectId === project.projectId)
      : [];
    if (!projectClaims.length && !narrative?.hasBeats && !transcript?.hasSegments) {
      findings.push({
        id: `diag-empty-${project.projectId}`,
        severity: 'info',
        category: 'Empty stage',
        owner: 'Research Lab',
        summary: 'No project evidence, transcript segments, or narrative beats recorded yet',
        detail:
          'Capture a primary source or atomic claim in Research Lab, add a timed segment in Transcript, or create your first beat in Narrative Structure.',
        actionHref: scopedModuleHref('/pre-production/research/sources-evidence', project),
        actionLabel: 'Open Research Lab',
      });
    }

    return findings;
  }
}

const STORY_SPACES_KEY = {};

export function storySpaces(session: ProductionSession): StorySpaces {
  return session.retain(() => new StorySpaces(session), STORY_SPACES_KEY);
}
