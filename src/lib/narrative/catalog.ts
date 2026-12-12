import { sourceEditions } from '../scenes-topics/catalog.ts';
import { createScenesFixtures } from '../scenes-topics/fixtures.ts';
import { createResearchFixtures } from '../research/fixtures.ts';
import { researchSkills } from '../research/registry.generated.ts';
import type { Anchor, NarrativeData, Resolution } from './models.ts';
const research = createResearchFixtures();
const scenes = createScenesFixtures();
export { sourceEditions };
export function resolveAnchor(
  a: Anchor | undefined,
  context: Pick<NarrativeData, 'workspaceId' | 'projectId'>,
): Resolution {
  const missing: Resolution = {
    available: false,
    stale: false,
    status: 'Unavailable',
    text: 'Reference unavailable in this frontend snapshot. Retained for review.',
    owner: a?.type ?? 'Unknown',
    revision: null,
    factualSupport: false,
  };
  if (!a) return missing;
  if (
    !research.projects.some(
      (p) => p.id === context.projectId && p.workspaceId === context.workspaceId,
    )
  )
    return missing;
  if (a.workspaceId !== context.workspaceId || a.projectId !== context.projectId)
    return {
      ...missing,
      status: 'Scope mismatch',
      text: 'Cross-workspace or cross-project reference is not allowed.',
    };
  const found = (
    text: string,
    owner: string,
    revision: number,
    status: string,
    href: string,
    factualSupport = false,
  ): Resolution => ({
    available: true,
    stale: a.sourceRevision !== revision,
    text,
    owner,
    revision,
    status: a.sourceRevision !== revision ? 'Source revision unavailable' : status,
    href,
    factualSupport,
  });
  const edition = sourceEditions.find(
    (s) =>
      s.document.projectId === context.projectId &&
      (s.asset.id === a.mediaAssetId ||
        s.asset.id === a.targetId ||
        s.segments.some((t) => t.id === a.targetId)),
  );
  if (edition && a.mediaAssetId && a.mediaAssetId !== edition.asset.id) return missing;
  if (a.type === 'media' && edition?.asset.id === a.targetId)
    return found(
      edition.asset.name,
      'Media / Transcript',
      1,
      'Source fixture · unverified',
      '/pre-production/transcript',
    );
  const segment = edition?.segments.find((s) => s.id === a.targetId);
  if (a.type === 'transcript' && segment && edition)
    return found(
      segment.originalText,
      'Transcript',
      edition.document.revision,
      'Source exists · not factual verification',
      '/pre-production/transcript',
    );
  if (a.type === 'scene') {
    const bundle = scenes.find(
      (d) => d.asset.projectId === context.projectId && d.scenes.some((s) => s.id === a.targetId),
    );
    const scene = bundle?.scenes.find((s) => s.id === a.targetId);
    if (scene && scene.workspaceId === context.workspaceId)
      return found(
        scene.summary,
        'Scenes & Topics',
        scene.revision,
        'Read-only scene fixture',
        '/pre-production/story/scenes-topics',
      );
  }
  if (
    !research.projects.some(
      (p) => p.id === context.projectId && p.workspaceId === context.workspaceId,
    )
  )
    return missing;
  if (a.type === 'claim') {
    const claim = research.claims.find(
      (c) => c.id === a.targetId && c.projectId === context.projectId,
    );
    if (claim)
      return found(
        claim.text,
        'Research / Claim',
        claim.revision,
        `Fixture claim: ${claim.status}`,
        '/pre-production/research/sources-evidence',
        claim.status === 'supported',
      );
  }
  if (a.type === 'evidence') {
    const e = research.evidence.find(
      (e) => e.id === a.targetId && e.projectId === context.projectId,
    );
    const span = research.spans.find((s) => s.id === e?.sourceSpanId),
      snapshot = research.snapshots.find((s) => s.id === span?.snapshotId);
    if (e && snapshot)
      return found(
        span?.text ?? e.summary,
        'Research / Evidence',
        snapshot.version,
        `Fixture evidence: ${e.reviewStatus}`,
        '/pre-production/research/sources-evidence',
        e.reviewStatus === 'approved',
      );
  }
  if (a.type === 'research_source') {
    const s = research.sources.find(
        (s) => s.id === a.targetId && s.projectId === context.projectId,
      ),
      snap = research.snapshots.find((v) => v.id === s?.currentSnapshotId);
    if (s && snap)
      return found(
        s.title + ' — ' + snap.content,
        'Research / Source',
        snap.version,
        'Illustrative source snapshot',
        '/pre-production/research/sources-evidence',
      );
  }
  return missing;
}
export const councilRoles = [
  'Story Beat Architect',
  'Reveal Timing Advisor',
  'Hook–Payoff Bridge',
  'Continuity Guardian',
  'Research Advisor',
  'Source Auditor',
] as const;
const aliases = [
  'video-structure-selector-skill',
  'story-matchmaker-skill',
  'story-beats',
  'story-to-timeline-skill',
  'story-reveal-timing',
  'hook-payoff-bridge-skill',
  'story-emotional-arc',
  'story-conflict-finder',
  'educational-breakdown-skill',
  'cognitive-load-regulator',
  'script-beat-rhythm',
  'story-red-team',
  'research-to-script-skill',
  'story-to-script-skill',
];
export const narrativeSkills = aliases.map((name, i) => {
  const skill = researchSkills.find((s) => s.id === name || s.name === name);
  return {
    id: skill?.id ?? name,
    name: skill?.name ?? name,
    description: skill?.description ?? 'Unavailable',
    status: skill?.registryStatus ?? 'unavailable',
    role: councilRoles[[0, 0, 0, 3, 1, 2, 1, 3, 0, 3, 1, 5, 4, 0][i]],
    output:
      name === 'story-beats'
        ? 'Optional nine-beat scaffold; never applied automatically'
        : 'Draft editorial planning descriptor',
    execution: 'Unavailable · metadata only',
  };
});
export function frameworkGuidance(framework: string) {
  if (framework === 'Optional nine-beat scaffold')
    return 'Optional story-beats scaffold: assess fit before drafting nine beats. Existing chapters and beats are retained.';
  if (['Educational', 'Tutorial', 'Technical Explainer'].includes(framework))
    return 'Review prerequisites, examples, and explanation gaps. A practical explanation can fulfill a promise without a dramatic climax.';
  if (['Documentary', 'Investigative', 'Historical'].includes(framework))
    return 'Distinguish source sequence, real-world chronology, and editorial reveal. Keep competing evidence and uncertainty visible.';
  if (framework === 'Interview')
    return 'Preserve speaker context and question–answer relationships when moving excerpts.';
  if (framework === 'Case Study')
    return 'Make the case context, evidence limits, and practical interpretation explicit.';
  return 'Plan stakes, contrasts, reveals, and resolution as editorial intentions. No measured audience response is implied.';
}
