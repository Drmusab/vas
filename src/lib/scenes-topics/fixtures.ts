import { createSceneSourceEdition } from '../transcript/scene-reference-fixtures.ts';
import { sourceEditions } from './catalog.ts';
import { overlapMs, validateData } from './domain.ts';
import type {
  AdvisorRole,
  EditorialOpportunity,
  SceneTopicData,
  TopicOccurrence,
} from './models.ts';
const names = [
  'Acute Subdural Hematoma',
  'CT Imaging',
  'Normal Brain Anatomy',
  'Midline Shift',
  'Mass Effect',
  'Clinical Signs',
  'Management',
  'Complications',
  'Epidural Hematoma',
  'Comparison',
  'Surgical Intervention',
  'Prognosis',
  'Anatomy Landmarks',
  'Measurement Techniques',
];
const workflowNames = [
  'Delegation',
  'Workflow Design',
  'Input Quality',
  'Review Checkpoints',
  'Automation',
  'Correction Cost',
  'Handoff',
  'Exceptions',
  'Ownership',
  'Comparison',
  'Measurement',
  'Team Learning',
  'Process Map',
  'A deliberately long topic label about preserving context across asynchronous multilingual team handoffs',
];
const colors = [
  '#a396d6',
  '#7aabd0',
  '#9aadd1',
  '#73cfc6',
  '#c799bf',
  '#b798d0',
  '#c8b17c',
  '#a9a2cb',
  '#8db0c2',
  '#79b9ba',
  '#b4ac84',
  '#83aeba',
  '#ae99ca',
  '#be9bab',
];
export function createScenesFixtures(): SceneTopicData[] {
  return sourceEditions.map((source) => {
    const { key, titles, boundaries, medical } = source,
      workspaceId = 'vas-workspace';
    const scenes = titles.map((title, i) => ({
      id: `${key}-scene-${i + 1}`,
      workspaceId,
      mediaAssetId: source.asset.id,
      sourceRevision: 1,
      title,
      summary: medical
        ? `An illustrative teaching scene about ${title.toLowerCase()}. Its narration, visual references, and limitations remain linked for editorial review.`
        : `A workshop example about ${title.toLowerCase()}, with clear responsibilities and source context.`,
      startMs: boundaries[i],
      endMs: boundaries[i + 1],
      reviewStatus: 'proposed' as const,
      number: i + 1,
      revision: i === 5 ? 2 : 1,
      thumbnail: medical ? `/images/reference-${i % 2 === 0 ? 0 : 6}.png` : null,
      bookmarked: false,
      notes: '',
      referenceIds: [
        `${key}-ref-speech-${i + 1}`,
        `${key}-ref-visual-${i + 1}`,
        ...(i === 3
          ? [`${key}-ref-research`, `${key}-ref-ocr`, `${key}-ref-missing`, `${key}-ref-moment`]
          : []),
      ],
    }));
    const topics = (titles.length ? (medical ? names : workflowNames) : []).map(
      (canonicalName, i) => ({
        id: `${key}-topic-${i + 1}`,
        workspaceId,
        canonicalName,
        aliases: [
          medical && i === 0
            ? 'SDH'
            : medical && i === 3
              ? 'midline displacement'
              : `Topic ${i + 1}`,
        ],
        ...(i === 13 ? { parentTopicId: `${key}-topic-4` } : {}),
        category: (i % 3 === 0 ? 'core' : i % 3 === 1 ? 'technique' : 'context') as
          'core' | 'technique' | 'context',
        color: colors[i],
      }),
    );
    const occurrences: TopicOccurrence[] = [];
    const groups = [
      [1, 2, 3, 4],
      [1, 2, 3, 4, 5],
      [0, 1],
      [3, 4, 5],
      [3, 4, 5],
      [4, 5],
      [5, 6],
      [5],
      [1, 5],
      [3, 5],
      [6],
      [6],
      [1, 3],
      [3, 4],
    ];
    for (const [ti, t] of topics.entries()) {
      const sceneIndexes =
        scenes.length === 8 ? groups[ti] : scenes.map((_, i) => i).filter((i) => i % 7 === ti % 7);
      for (const [n, si] of sceneIndexes.entries()) {
        const scene = scenes[si],
          length = scene.endMs - scene.startMs,
          startMs = scene.startMs + Math.round(length * 0.12),
          endMs = scene.startMs + Math.round(length * 0.6);
        occurrences.push({
          id: `${key}-occ-${ti + 1}-${n + 1}`,
          topicId: t.id,
          mediaAssetId: source.asset.id,
          startMs,
          endMs,
          modality: ti % 3 === 0 ? 'mixed' : ti % 3 === 1 ? 'visual' : 'speech',
          detectionRunId: `${key}-analysis-fixture`,
          referenceIds: [`${key}-ref-speech-${si + 1}`],
          context: `${t.canonicalName} in ${scene.title}. Illustrative association, not verified semantic support.`,
        });
      }
    }
    if (scenes.length >= 5) {
      const s = scenes[3],
        next = scenes[4];
      occurrences.push(
        {
          id: `${key}-occ-cross`,
          topicId: topics[3].id,
          mediaAssetId: source.asset.id,
          startMs: s.endMs - 12000,
          endMs: next.startMs + 18000,
          modality: 'mixed',
          detectionRunId: `${key}-analysis-fixture`,
          referenceIds: [`${key}-ref-visual-4`, `${key}-ref-missing`],
          context: 'One occurrence crosses the boundary between these two scenes.',
        },
        {
          id: `${key}-occ-repeat`,
          topicId: topics[3].id,
          mediaAssetId: source.asset.id,
          startMs: s.startMs + 500,
          endMs: s.startMs + 4500,
          modality: 'speech',
          detectionRunId: `${key}-analysis-fixture`,
          referenceIds: [`${key}-ref-speech-4`],
          context: 'A second, noncontiguous mention inside the same scene.',
        },
      );
    }
    const references: SceneTopicData['references'] = scenes.flatMap((s, i) => [
      {
        id: `${key}-ref-speech-${i + 1}`,
        owner: 'Transcript' as const,
        kind: 'transcript' as const,
        targetId: `${key}-speech-${i + 1}`,
        targetRevision: 1,
        mediaAssetId: source.asset.id,
        interval: {
          startMs: boundaries[i],
          endMs: boundaries[i + 1] - Math.round((boundaries[i + 1] - boundaries[i]) * 0.08),
        },
        label: `Narration · Scene ${i + 1}`,
      },
      {
        id: `${key}-ref-visual-${i + 1}`,
        owner: 'Media' as const,
        kind: 'visual' as const,
        targetId: `${key}-visual-${i + 1}`,
        targetRevision: 1,
        mediaAssetId: source.asset.id,
        label: `Visual reference · Scene ${i + 1}`,
      },
    ]);
    references.push(
      {
        id: `${key}-ref-research`,
        owner: 'Research',
        kind: 'research',
        targetId: `${medical ? 'ct' : 'vsa'}-e1`,
        targetRevision: 1,
        label: 'Research evidence snapshot',
      },
      {
        id: `${key}-ref-ocr`,
        owner: 'Transcript',
        kind: 'ocr',
        targetId: `${key}-speech-4-ocr`,
        targetRevision: 1,
        mediaAssetId: source.asset.id,
        label: 'On-screen label fixture',
      },
      {
        id: `${key}-ref-missing`,
        owner: 'Research',
        kind: 'research',
        targetId: `${key}-unavailable-evidence`,
        targetRevision: 1,
        label: 'Source pending review',
      },
      {
        id: `${key}-ref-moment`,
        owner: 'Key Moments',
        kind: 'key_moment',
        targetId: `${key}-curated-moment-pending`,
        targetRevision: 1,
        label: 'Curated moment · not connected',
      },
    );
    const links: SceneTopicData['links'] = scenes.flatMap((s, si) =>
      topics.flatMap((t, ti) => {
        const occ = occurrences.filter((o) => o.topicId === t.id && overlapMs(o, s) > 0);
        return occ.length
          ? [
              {
                id: `${s.id}-${t.id}`,
                sceneId: s.id,
                topicId: t.id,
                occurrenceIds: occ.map((o) => o.id),
                evidenceReferenceIds: [...new Set(occ.flatMap((o) => o.referenceIds))],
                reviewStatus:
                  si === 1 && ti === 0
                    ? ('rejected' as const)
                    : ti % 3 === 0
                      ? ('proposed' as const)
                      : ('approved' as const),
                explanation: `Fixture association from ${occ.length} source occurrence(s). Temporal overlap and semantic interpretation are separate; inspect the linked context before approving.`,
                strength:
                  ti % 3 === 0
                    ? ('high' as const)
                    : ti % 3 === 1
                      ? ('medium' as const)
                      : ('low' as const),
                strengthSource: 'fixture' as const,
                needsReview: si === 5,
                reviewedSceneRevision: ti % 3 === 0 ? null : 1,
              },
            ]
          : [];
      }),
    );
    const concepts = topics.flatMap((t, i) =>
      [0, 1].map((n) => ({
        id: `${key}-concept-${i + 1}-${n}`,
        name: n ? `${t.canonicalName} — interpretation` : `${t.canonicalName} — definition`,
        aliases: n ? [] : [t.aliases[0]],
        type: n ? ('mechanism' as const) : ('definition' as const),
        description: n
          ? 'A contextual explanation that requires editorial review.'
          : 'A definition referenced by the teaching material; no ontology validation has run.',
        topicIds: [t.id],
        sceneIds: [...new Set(links.filter((l) => l.topicId === t.id).map((l) => l.sceneId))],
        referenceIds: [`${key}-ref-speech-${groups[i]?.[0] + 1 || 1}`],
        reviewStatus: 'proposed' as const,
      })),
    );
    const opportunities: EditorialOpportunity[] =
      scenes.length >= 7
        ? [3, 4, 6].map((si, i) => ({
            id: `${key}-op-${i + 1}`,
            sourceSceneIds: i === 1 ? [scenes[2].id, scenes[si].id] : [scenes[si].id],
            topicIds: links
              .filter((l) => l.sceneId === scenes[si].id && l.reviewStatus !== 'rejected')
              .map((l) => l.topicId),
            type: i === 1 ? 'comparison' : 'explainer',
            title: medical
              ? ['CT Findings Explainer', 'Context & Findings Comparison', 'Management Context'][i]
              : ['Workflow Explainer', 'Manual vs Automated Handoff', 'Delegation Takeaways'][i],
            rationale:
              'Preserve the source context while making a focused, reviewable explanation. Confirm the source references before production.',
            status: (['draft', 'in_review', 'approved'] as const)[i],
            durationMs: 120000,
            referenceIds: [...scenes[si].referenceIds],
            destination: 'Script',
            sceneRevisions: Object.fromEntries(
              (i === 1 ? [scenes[2], scenes[si]] : [scenes[si]]).map((s) => [s.id, s.revision]),
            ),
            revision: 1,
            needsReview: false,
          }))
        : [];
    const roles: AdvisorRole[] = [
      'Content Optimizer',
      'Comparison Builder',
      'Teaching Designer',
      'Quality Reviewer',
    ];
    const recommendations = scenes.flatMap((s) =>
      roles.map((role, ri) => ({
        id: `${s.id}-rec-${ri}`,
        role,
        sceneIds: [s.id],
        topicIds: links
          .filter((l) => l.sceneId === s.id && l.reviewStatus !== 'rejected')
          .slice(0, 2)
          .map((l) => l.topicId),
        action: (
          ['explainer', 'comparison', 'educational_breakdown', 'research_followup'] as const
        )[ri],
        title: [
          'Develop a focused explanation',
          'Compare the surrounding context',
          'Add a source-linked visual explanation',
          'Review unresolved references',
        ][ri],
        explanation: `${s.title}: ${['a bounded excerpt could support a standalone explanation.', 'contrast this scene with a related source scene; preserve differences.', 'organize the explanation around its original source context.', 'check the evidence and clarify limits before reusing claims.'][ri]}`,
        referenceIds: ri === 3 ? [`${key}-ref-missing`] : s.referenceIds.slice(0, 1),
        priority: ri === 3 ? ('high' as const) : ('normal' as const),
        status: 'proposed' as const,
        createdAt: '2026-11-17T09:00:00+03:00',
        origin: 'simulated' as const,
        sceneRevisions: { [s.id]: s.revision },
      })),
    );
    const d: SceneTopicData = {
      id: key,
      asset: {
        ...source.asset,
        workspaceId,
        sourceRevision: 1,
        title: medical
          ? 'CT Interpretation Ep. 2 — Acute Subdural Hematoma'
          : key === 'empty'
            ? 'Empty workspace fixture'
            : scenes.length === 8
              ? 'Virtual Assistant Systems — Delegation & Workflow Automation'
              : `VSA workshop · ${scenes.length} scene stress fixture`,
        subtitle: medical
          ? 'Educational case review · illustrative clinical material'
          : 'Domain-neutral workshop · English / العربية',
        projectId: medical ? 'ct' : 'vsa',
        fixture: true,
      },
      scenes,
      shots: scenes.flatMap((s) =>
        [0, 1].map((n) => ({
          id: `${s.id}-shot-${n + 1}`,
          mediaAssetId: source.asset.id,
          startMs: n ? s.startMs + Math.round((s.endMs - s.startMs) / 2) : s.startMs,
          endMs: n ? s.endMs : s.startMs + Math.round((s.endMs - s.startMs) / 2),
          representativeFrameId: `${key}-visual-${s.number}`,
        })),
      ),
      topics,
      occurrences,
      links,
      concepts,
      references,
      opportunities,
      recommendations,
      revisions:
        scenes.length > 5
          ? [
              {
                id: `${key}-revision-seed`,
                sceneId: scenes[5].id,
                revision: 2,
                before: { startMs: scenes[5].startMs - 1000, endMs: scenes[5].endMs },
                after: { startMs: scenes[5].startMs, endMs: scenes[5].endMs },
                previousNotes: '',
                notes: '',
                reason: 'Seeded example of a locally revised boundary.',
                affectedLinkIds: links.filter((l) => l.sceneId === scenes[5].id).map((l) => l.id),
                affectedOpportunityIds: [],
              },
            ]
          : [],
      handoffs: [],
      events: [],
      waveform: Array.from(
        { length: 256 },
        (_, i) => 0.15 + Math.abs(Math.sin(i * 0.73) * Math.cos(i * 0.19)) * 0.8,
      ),
    };
    validateData(d);
    return d;
  });
}

export function createSessionScenesBundle(seed: {
  workspaceId: string;
  projectId: string;
  title: string;
  brief?: string;
}): { data: SceneTopicData; source: (typeof sourceEditions)[number] } {
  const raw = createSceneSourceEdition(seed.projectId, [], 0, [0], false);
  const source: (typeof sourceEditions)[number] = {
    key: seed.projectId,
    medical: false,
    titles: [],
    boundaries: [0],
    ...raw,
    asset: {
      ...raw.asset,
      id: `asset-${seed.projectId}`,
      name: seed.title,
      durationMs: 0,
      thumbnail: null,
      playableUrl: null,
    },
    segments: [],
    ocr: [],
    visuals: [],
  };
  const data: SceneTopicData = {
    id: seed.projectId,
    asset: {
      id: `asset-${seed.projectId}`,
      name: seed.title,
      durationMs: 0,
      thumbnail: null,
      playableUrl: null,
      workspaceId: seed.workspaceId,
      sourceRevision: 1,
      title: seed.title,
      subtitle: seed.brief?.trim() || 'Project-scoped scene & topic workspace · session only',
      projectId: seed.projectId,
      fixture: true,
    },
    scenes: [],
    shots: [],
    topics: [],
    occurrences: [],
    links: [],
    concepts: [],
    references: [],
    opportunities: [],
    recommendations: [],
    revisions: [],
    handoffs: [],
    events: [],
    waveform: Array.from({ length: 64 }, () => 0.08),
  };
  validateData(data);
  return { data, source };
}
