import { TranscriptStore } from '../transcript/transcript.state.svelte';
import { createSessionTranscriptBundle } from '../transcript/fixtures';
import { NarrativeStore } from '../narrative/narrative.state.svelte';
import { createSessionNarrativeData } from '../narrative/fixtures';
import { detectStaleNarrativeAnchors, type StaleNarrativeAnchor } from '../narrative/domain';
import { projectRows } from './graph';
import { resolve } from './review';
import { researchSpaces } from './research-spaces.svelte';
import type { ProductionSession } from './session';
import { workspaceRegistry } from '../workspaces/registry.svelte';
import { findProject, projectKey, type Project, type Workspace } from '../workspaces/catalog';
import type { NarrativeData } from '../narrative/models';
import type { TranscriptBundle } from '../transcript/models';

export interface ScopedKeyMoment {
  id: string;
  title: string;
  role: 'Reveal' | 'Turning Point' | 'Evidence' | 'Conflict';
  note: string;
  linkedBeatId: string | null;
  linkedSegmentId: string | null;
  status: 'draft' | 'approved';
  createdAt: string;
}

export interface ScopedSceneTopic {
  id: string;
  sceneTitle: string;
  topic: string;
  summary: string;
  linkedBeatId: string | null;
  createdAt: string;
}

export interface ScopedTeachingUnit {
  id: string;
  objective: string;
  concept: string;
  checkQuestion: string;
  linkedBeatId: string | null;
  linkedClaimId: string | null;
  createdAt: string;
}

export interface ScopedDiagnosticFinding {
  id: string;
  severity: 'High' | 'Medium' | 'Info';
  category: 'Stale revision' | 'Evidence gap' | 'Editorial review';
  sourceModule: 'Research Lab' | 'Narrative Structure' | 'Script';
  title: string;
  detail: string;
  targetId: string;
}

export class ScopedStoryArtifactsStore {
  keyMoments = $state<ScopedKeyMoment[]>([]);
  scenes = $state<ScopedSceneTopic[]>([]);
  teachingUnits = $state<ScopedTeachingUnit[]>([]);

  addMoment(input: {
    title: string;
    role: ScopedKeyMoment['role'];
    note: string;
    linkedBeatId?: string | null;
    linkedSegmentId?: string | null;
  }) {
    const title = input.title.trim();
    if (!title) return false;
    this.keyMoments = [
      ...this.keyMoments,
      {
        id: `KM-${this.keyMoments.length + 1}`,
        title,
        role: input.role,
        note: input.note.trim(),
        linkedBeatId: input.linkedBeatId || null,
        linkedSegmentId: input.linkedSegmentId || null,
        status: 'draft',
        createdAt: new Date().toISOString(),
      },
    ];
    return true;
  }

  approveMoment(id: string) {
    this.keyMoments = this.keyMoments.map((m) =>
      m.id === id ? { ...m, status: m.status === 'approved' ? 'draft' : 'approved' } : m,
    );
  }

  addSceneTopic(input: {
    sceneTitle: string;
    topic: string;
    summary: string;
    linkedBeatId?: string | null;
  }) {
    const sceneTitle = input.sceneTitle.trim();
    const topic = input.topic.trim();
    if (!sceneTitle || !topic) return false;
    this.scenes = [
      ...this.scenes,
      {
        id: `SC-${this.scenes.length + 1}`,
        sceneTitle,
        topic,
        summary: input.summary.trim(),
        linkedBeatId: input.linkedBeatId || null,
        createdAt: new Date().toISOString(),
      },
    ];
    return true;
  }

  addTeachingUnit(input: {
    objective: string;
    concept: string;
    checkQuestion: string;
    linkedBeatId?: string | null;
    linkedClaimId?: string | null;
  }) {
    const objective = input.objective.trim();
    const concept = input.concept.trim();
    if (!objective || !concept) return false;
    this.teachingUnits = [
      ...this.teachingUnits,
      {
        id: `TU-${this.teachingUnits.length + 1}`,
        objective,
        concept,
        checkQuestion: input.checkQuestion.trim(),
        linkedBeatId: input.linkedBeatId || null,
        linkedClaimId: input.linkedClaimId || null,
        createdAt: new Date().toISOString(),
      },
    ];
    return true;
  }
}

class StorySpacesRegistry {
  readonly tokens = new Map<string, object>();
}

export function storySpaces(session: ProductionSession) {
  const box = session.owner(StorySpacesRegistry);
  const registry = workspaceRegistry(session);

  function tokenFor(kind: string, workspaceId: string, projectId: string): object {
    const key = `${kind}::${projectKey({ workspaceId, projectId })}`;
    let token = box.tokens.get(key);
    if (!token) {
      token = {};
      box.tokens.set(key, token);
    }
    return token;
  }

  function hasToken(kind: string, workspaceId: string, projectId: string): boolean {
    return box.tokens.has(`${kind}::${projectKey({ workspaceId, projectId })}`);
  }

  function transcriptFor(workspace: Workspace, project: Project): TranscriptStore {
    return session.retain(
      () =>
        new TranscriptStore({
          bundles: [
            createSessionTranscriptBundle({
              workspaceId: workspace.workspaceId,
              projectId: project.projectId,
              title: project.title,
              brief: project.brief,
            }),
          ],
          scoped: true,
        }),
      tokenFor('transcript', workspace.workspaceId, project.projectId),
    );
  }

  function narrativeFor(workspace: Workspace, project: Project): NarrativeStore {
    return session.retain(
      () =>
        new NarrativeStore({
          datasets: [
            createSessionNarrativeData({
              workspaceId: workspace.workspaceId,
              projectId: project.projectId,
              title: project.title,
              brief: project.brief,
            }),
          ],
          scoped: true,
        }),
      tokenFor('narrative', workspace.workspaceId, project.projectId),
    );
  }

  function artifactsFor(workspace: Workspace, project: Project): ScopedStoryArtifactsStore {
    return session.retain(
      () => new ScopedStoryArtifactsStore(),
      tokenFor('artifacts', workspace.workspaceId, project.projectId),
    );
  }

  function peekNarrative(workspaceId: string, projectId: string): NarrativeData | undefined {
    if (!hasToken('narrative', workspaceId, projectId)) return undefined;
    const project = findProject(registry.data, { workspaceId, projectId });
    if (!project) return undefined;
    const store = session.retain(
      () =>
        new NarrativeStore({
          datasets: [
            createSessionNarrativeData({
              workspaceId,
              projectId,
              title: project.title,
              brief: project.brief,
            }),
          ],
          scoped: true,
        }),
      tokenFor('narrative', workspaceId, projectId),
    );
    return store.data;
  }

  function peekTranscript(workspaceId: string, projectId: string): TranscriptBundle | undefined {
    if (!hasToken('transcript', workspaceId, projectId)) return undefined;
    const project = findProject(registry.data, { workspaceId, projectId });
    if (!project) return undefined;
    const store = session.retain(
      () =>
        new TranscriptStore({
          bundles: [
            createSessionTranscriptBundle({
              workspaceId,
              projectId,
              title: project.title,
              brief: project.brief,
            }),
          ],
          scoped: true,
        }),
      tokenFor('transcript', workspaceId, projectId),
    );
    return store.bundle;
  }

  function staleAnchorsFor(workspace: Workspace, project: Project): StaleNarrativeAnchor[] {
    const narrative = peekNarrative(workspace.workspaceId, project.projectId);
    if (!narrative) return [];
    let researchData;
    try {
      researchData = researchSpaces(session).find(workspace.workspaceId).data;
    } catch {
      researchData = undefined;
    }
    return detectStaleNarrativeAnchors(narrative, researchData);
  }

  function diagnosticsFor(workspace: Workspace, project: Project): ScopedDiagnosticFinding[] {
    const findings: ScopedDiagnosticFinding[] = [];
    let researchData;
    try {
      researchData = researchSpaces(session).find(workspace.workspaceId).data;
    } catch {
      researchData = undefined;
    }
    const narrative = peekNarrative(workspace.workspaceId, project.projectId);
    const script = registry.scriptFor(session, project);

    // 1. Stale or unverified Research anchors on Narrative beats
    if (narrative) {
      for (const stale of detectStaleNarrativeAnchors(narrative, researchData)) {
        findings.push({
          id: `diag-anchor-${stale.anchorId}`,
          severity: stale.kind === 'stale' ? 'High' : 'Medium',
          category: stale.kind === 'stale' ? 'Stale revision' : 'Evidence gap',
          sourceModule: 'Narrative Structure',
          title:
            stale.kind === 'stale'
              ? `Stale Research anchor (${stale.targetId})`
              : `Evidence anchor requires review (${stale.targetId})`,
          detail: stale.message,
          targetId: stale.beatIds[0] ?? stale.anchorId,
        });
      }
      for (const beat of narrative.beats) {
        if (beat.factual && beat.anchorIds.length === 0) {
          findings.push({
            id: `diag-beat-ungrounded-${beat.id}`,
            severity: 'Medium',
            category: 'Evidence gap',
            sourceModule: 'Narrative Structure',
            title: `Factual beat "${beat.title}" has no Research anchor`,
            detail:
              'Attach a verified Research source or supported claim before treating this beat as grounded.',
            targetId: beat.id,
          });
        }
      }
    }

    // 2. Stale or missing pinned production references in Script
    const rows = projectRows(
      { workspaceId: workspace.workspaceId, projectId: project.projectId },
      {
        research: researchData,
        narratives: narrative ? [narrative] : [],
        draft: script.d,
      },
    );
    for (const sec of script.d.sections) {
      for (const r of sec.references ?? []) {
        const status = resolve(rows, r);
        if (status !== 'Current') {
          findings.push({
            id: `diag-sec-ref-${sec.id}-${r.entityId}`,
            severity: 'High',
            category: 'Stale revision',
            sourceModule: 'Script',
            title: `${status} on section "${sec.title}" (${r.entityId})`,
            detail: `Pinned ${r.module} reference ${r.entityId} @ ${r.revisionId} is ${status}. Review before finalizing script.`,
            targetId: sec.id,
          });
        }
      }
      for (const blk of sec.blocks) {
        for (const r of blk.references ?? []) {
          const status = resolve(rows, r);
          if (status !== 'Current') {
            findings.push({
              id: `diag-blk-ref-${blk.id}-${r.entityId}`,
              severity: 'High',
              category: 'Stale revision',
              sourceModule: 'Script',
              title: `${status} on block ${blk.id} (${r.entityId})`,
              detail: `Pinned ${r.module} reference ${r.entityId} @ ${r.revisionId} is ${status}. Review before finalizing script.`,
              targetId: blk.id,
            });
          }
        }
      }
    }

    // 3. Unsupported claims in Research Lab for this project
    if (researchData) {
      for (const claim of researchData.claims.filter(
        (c) => c.projectId === project.projectId && c.status !== 'supported',
      )) {
        findings.push({
          id: `diag-claim-${claim.id}`,
          severity: 'Info',
          category: 'Editorial review',
          sourceModule: 'Research Lab',
          title: `Claim ${claim.id} is ${claim.status}`,
          detail: `"${claim.text}" has not passed supported evidence review yet.`,
          targetId: claim.id,
        });
      }
    }

    return findings;
  }

  return {
    transcriptFor,
    narrativeFor,
    artifactsFor,
    peekNarrative,
    peekTranscript,
    staleAnchorsFor,
    diagnosticsFor,
  };
}
