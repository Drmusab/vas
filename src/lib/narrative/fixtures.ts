import { sourceEditions } from './catalog.ts';
import { createScenesFixtures } from '../scenes-topics/fixtures.ts';
import type { Anchor, NarrativeData, Role } from './models.ts';
const ctTitles = [
  'Introduction',
  'Normal Brain Anatomy',
  'Acute SDH Definition',
  'CT Findings Overview',
  'Midline Shift',
  'Mass Effect',
  'Management Principles',
  'Summary',
];
const vsaTitles = [
  'The delegation question',
  'تحديد المهمة والمدخلات',
  'Workflow foundations',
  'Productivity evidence',
  'Review checkpoints',
  'Hidden correction costs',
  'Handoff principles',
  'Next steps',
];
const roleSequence: Role[] = [
  'hook',
  'context',
  'explanation',
  'evidence',
  'explanation',
  'consequence',
  'resolution',
  'takeaway',
];
export function createNarrativeFixture(
  key = 'ct',
  chapterCount = 8,
  perChapter = 3,
): NarrativeData {
  const projectId = key === 'ct' ? 'ct' : 'vsa',
    edition = sourceEditions.find((s) => s.key === `${projectId}-long`)!;
  const id = `narrative-${key}`,
    workspaceId = 'vas-workspace';
  const d: NarrativeData = {
    id,
    workspaceId,
    projectId,
    title:
      projectId === 'ct'
        ? 'CT Interpretation Ep. 2 — Acute Subdural Hematoma'
        : `Virtual Assistant Systems — Productivity, Workflow & Delegation${chapterCount > 8 ? ` · ${chapterCount} chapters` : ''}`,
    framework: projectId === 'ct' ? 'Educational' : 'Technical Explainer',
    revision: 1,
    review: 'draft',
    asset: { ...edition.asset },
    chapters: [],
    beats: [],
    threads: [],
    anchors: [],
    sourceOrder: [],
    chapterOrder: [],
    links: [],
    promises: [],
    proposals: [],
    observations: [],
    revisions: [],
  };
  [
    'Core explanation',
    'Evidence & uncertainty',
    'Audience promise',
    'Practical application',
    'Continuity',
  ].forEach((title, i) =>
    d.threads.push({
      id: `${id}-t${i + 1}`,
      title,
      description: 'Local video thread; not a series arc.',
      color: ['#74c9c2', '#a2b7db', '#bda1d6', '#d2b775', '#9dbf9c'][i],
    }),
  );
  const addAnchor = (
    type: Anchor['type'],
    targetId: string,
    label: string,
    extra: Partial<Anchor> = {},
  ) => {
    const a: Anchor = {
      id: `${id}-a${d.anchors.length + 1}`,
      workspaceId,
      projectId,
      type,
      targetId,
      sourceRevision: 1,
      label,
      ...extra,
    };
    d.anchors.push(a);
    return a.id;
  };
  const transcript = edition.segments.map((s) =>
    addAnchor('transcript', s.id, `Transcript · ${s.id}`, {
      mediaAssetId: edition.asset.id,
      startMs: s.startMs,
      endMs: s.endMs,
    }),
  );
  const sceneData = createScenesFixtures().find((s) => s.id === `${projectId}-long`)!;
  const sceneAnchors = edition.segments.map((s, i) =>
    addAnchor('scene', `${projectId}-long-scene-${i + 1}`, `Scene ${i + 1}`, {
      sourceRevision: sceneData.scenes[i].revision,
      mediaAssetId: edition.asset.id,
      startMs: edition.boundaries[i],
      endMs: edition.boundaries[i + 1],
    }),
  );
  addAnchor('media', edition.asset.id, 'Original media fixture', {
    mediaAssetId: edition.asset.id,
  });
  addAnchor('research_source', `${projectId}-s1`, 'Research source snapshot');
  const evidence = addAnchor('evidence', `${projectId}-e1`, 'Research evidence — source span');
  const claims = Array.from({ length: 12 }, (_, i) =>
    addAnchor(
      'claim',
      `${projectId}-c${(i % 4) + 1}`,
      `Claim reference ${i + 1} → ${projectId}-c${(i % 4) + 1}`,
    ),
  );
  const missing = addAnchor(
    'key_moment',
    `${projectId}-moment-unavailable`,
    'Key Moment · unavailable owner record',
  );
  const stale = addAnchor('transcript', edition.segments[0].id, 'Earlier transcript revision', {
    mediaAssetId: edition.asset.id,
    sourceRevision: 0,
  });
  for (let c = 0; c < chapterCount; c++) {
    const chapterId = `${id}-c${c + 1}`,
      title =
        chapterCount === 8
          ? (projectId === 'ct' ? ctTitles : vsaTitles)[c]
          : `Workflow section ${c + 1}`;
    d.chapters.push({
      id: chapterId,
      title,
      summary: 'Authored editorial chapter; source anchors remain independent.',
      role: roleSequence[c % 8],
      beatIds: [],
      review: 'draft',
    });
    d.chapterOrder.push(chapterId);
    for (let j = 0; j < perChapter; j++) {
      const n = c * perChapter + j,
        beatId = `${id}-b${n + 1}`,
        sourceIndex = c % edition.segments.length;
      d.beats.push({
        id: beatId,
        chapterId,
        title:
          j === 0
            ? title
            : `${['', 'Explain the context', 'Connect to the next idea', 'Show an example', 'Address a limitation', 'Summarize the point'][j] ?? 'Develop the idea'} · ${c + 1}`,
        description: `Editorial interpretation for ${title.toLowerCase()}. Check the original source before production.`,
        purpose:
          j === 0
            ? 'Introduce the chapter’s central question.'
            : 'Make the explanation and its limits explicit.',
        role: j === 0 ? roleSequence[c % 8] : j === 1 ? 'explanation' : 'transition',
        anchorIds: [transcript[sourceIndex], sceneAnchors[sourceIndex]],
        threadIds: [d.threads[c % 5].id, ...(j === 0 ? [d.threads[(c + 1) % 5].id] : [])],
        durationMs: j === 0 ? 35000 : 22000,
        review: 'draft',
        revision: 1,
        factual: false,
        draft: false,
        tension: [1, 2, 3, 4, 5, 4, 2, 1][c % 8],
        clarity: [2, 4, 3, 4, 3, 4, 5, 5][c % 8],
        annotation: 'Authored planning annotation on a 0–5 scale; no audience measurements.',
      });
      d.chapters[c].beatIds.push(beatId);
    }
  }
  // An explicit source lane can map many editorial beats to one source unit.
  // A combined beat is linked to multiple units instead of inventing a unique position.
  edition.segments.forEach((s, i) =>
    d.sourceOrder.push({
      id: `${id}-source${i + 1}`,
      label: edition.titles[i],
      position: i + 1,
      anchorIds: [transcript[i], sceneAnchors[i]],
      beatIds: d.beats.filter((b) => b.anchorIds.includes(transcript[i])).map((b) => b.id),
      startMs: edition.boundaries[i],
      endMs: edition.boundaries[i + 1],
    }),
  );
  const b = (n: number) => d.beats[n - 1];
  b(10).anchorIds.push(transcript[1], evidence, claims[0], claims[4], claims[8]);
  d.sourceOrder[1].beatIds.push(b(10).id);
  b(19).anchorIds.push(...claims.filter((_, i) => i % 4 !== 0));
  b(19).factual = true;
  b(6).anchorIds = [];
  b(6).factual = true;
  b(9).anchorIds.push(missing);
  b(15).anchorIds.push(stale);
  d.chapterOrder.splice(1, 2, d.chapters[2].id, d.chapters[1].id);
  const connect = (
    from: number,
    to: number,
    type: NarrativeData['links'][number]['type'],
    explanation: string,
  ) =>
    d.links.push({
      id: `${id}-l${d.links.length + 1}`,
      from: b(from).id,
      to: b(to).id,
      type,
      explanation,
      review: 'approved',
      draft: false,
    });
  connect(
    4,
    10,
    'requires_context',
    projectId === 'ct'
      ? 'Introduce anatomy before interpreting the imaging example.'
      : 'Define the inputs before interpreting the workflow example.',
  );
  connect(7, 10, 'concept_prerequisite', 'Define the concept before applying it.');
  connect(10, 13, 'evidence_support', 'Use the source-linked example to support the explanation.');
  connect(13, 16, 'contrast', 'Compare mechanisms and their limits.');
  connect(22, 1, 'callback', 'Return to the opening question.');
  connect(16, 4, 'editorial_reference', 'Reference the earlier contextual model.');
  d.promises = [
    {
      id: `${id}-p1`,
      setupId: b(1).id,
      payoffId: b(22).id,
      description: 'What should the viewer be able to explain?',
      expected: 'A clear, bounded takeaway.',
      planned: 'Revisit the opening question with source-linked context.',
      status: 'active',
      anchorIds: b(1).anchorIds,
      notes: 'Review before production.',
      exception: '',
      setupRevision: 1,
    },
    {
      id: `${id}-p2`,
      setupId: b(13).id,
      payoffId: null,
      description: 'Show how the explanation changes a practical decision.',
      expected: 'A supported practical example.',
      planned: '',
      status: 'unresolved',
      anchorIds: b(13).anchorIds,
      notes: '',
      exception: '',
      setupRevision: 1,
    },
    {
      id: `${id}-p3`,
      setupId: b(7).id,
      payoffId: null,
      description: 'What should future research investigate?',
      expected: 'Invite an evidence-bound follow-up.',
      planned: '',
      status: 'intentionally_open',
      anchorIds: [],
      notes: 'Deliberate follow-up question; no factual outcome promised.',
      exception: '',
      setupRevision: 1,
    },
  ];
  d.observations.push({
    id: `${id}-clarity`,
    kind: 'editorial',
    severity: 'review',
    message:
      projectId === 'ct'
        ? 'Review the transition from definition to anatomy for the intended audience.'
        : 'Review the transition from workflow foundations to task inputs for the intended audience.',
    beatIds: [b(7).id, b(4).id],
  });
  d.proposals = [
    {
      id: `${id}-proposal1`,
      role: 'Story Beat Architect',
      title:
        projectId === 'ct'
          ? 'Bring anatomy before the definition'
          : 'Introduce task inputs before workflow foundations',
      rationale:
        projectId === 'ct'
          ? 'A familiar anatomical model may reduce the explanation required at first use.'
          : 'Concrete task inputs may make the workflow model easier to follow.',
      impact: 'Moves one chapter; source positions and references are preserved.',
      beatIds: [b(4).id, b(7).id],
      chapterIds: [d.chapters[1].id],
      anchorIds: b(4).anchorIds,
      priority: 'normal',
      origin: 'simulated',
      review: 'proposed',
      baseRevision: 1,
      action: { type: 'move_chapter', chapterId: d.chapters[1].id, index: 1 },
      reviewNote: '',
    },
    {
      id: `${id}-proposal2`,
      role: 'Research Advisor',
      title: 'Review the support for the practical conclusion',
      rationale: 'Linked claims include challenged, unreviewed and insufficient fixture records.',
      impact: 'Marks one beat for evidence review; changes no source claims.',
      beatIds: [b(19).id],
      chapterIds: [b(19).chapterId],
      anchorIds: b(19).anchorIds,
      priority: 'high',
      origin: 'simulated',
      review: 'proposed',
      baseRevision: 1,
      action: { type: 'review', beatId: b(19).id },
      reviewNote: '',
    },
    {
      id: `${id}-proposal3`,
      role: 'Hook–Payoff Bridge',
      title: 'Clarify the final takeaway',
      rationale: 'Make the opening question explicit in the final editorial purpose.',
      impact: 'Updates the takeaway label and purpose only.',
      beatIds: [b(22).id],
      chapterIds: [b(22).chapterId],
      anchorIds: b(22).anchorIds,
      priority: 'normal',
      origin: 'simulated',
      review: 'approved',
      baseRevision: 1,
      action: {
        type: 'edit',
        beatId: b(22).id,
        title: 'Summary — return to the opening question',
        purpose: 'Resolve the opening question without overstating the evidence.',
      },
      reviewNote: 'Previously approved in this authored fixture.',
    },
    {
      id: `${id}-proposal4`,
      role: 'Reveal Timing Advisor',
      title: 'Open with the conclusion',
      rationale: 'Alternative nonlinear opening for review.',
      impact: 'Would place a conclusion before its context.',
      beatIds: [b(19).id],
      chapterIds: [b(19).chapterId],
      anchorIds: [],
      priority: 'normal',
      origin: 'simulated',
      review: 'rejected',
      baseRevision: 1,
      action: { type: 'move_chapter', chapterId: b(19).chapterId, index: 0 },
      reviewNote: 'Rejected: preserve context before the practical conclusion.',
    },
  ];
  b(22).title = 'Summary — return to the opening question';
  b(22).purpose = 'Resolve the opening question without overstating the evidence.';
  d.revisions.push({
    id: `${id}-r1`,
    number: 1,
    action: 'Authored fixture with one approved and one rejected proposal',
    affectedIds: [b(22).id],
  });
  return d;
}
export const createNarrativeFixtures = () => [
  createNarrativeFixture(),
  createNarrativeFixture('vsa'),
  createNarrativeFixture('vsa-100', 20, 5),
  createNarrativeFixture('vsa-300', 50, 6),
];

export interface SessionNarrativeSeed {
  workspaceId: string;
  projectId: string;
  title: string;
  brief?: string;
}

/**
 * Creates an honest empty NarrativeData record for a newly created or arbitrary workspace project.
 * Uses canonical id `narrative-${projectId}` so `projectRows` resolves beats without leaking CT or VSA fixtures.
 */
export function createSessionNarrativeData(seed: SessionNarrativeSeed): NarrativeData {
  const id = `narrative-${seed.projectId}`;
  return {
    id,
    workspaceId: seed.workspaceId,
    projectId: seed.projectId,
    title: seed.title,
    framework: 'Documentary',
    revision: 1,
    review: 'draft',
    asset: {
      id: `asset-${seed.projectId}`,
      name: `${seed.title} (no media attached)`,
      durationMs: 0,
      thumbnail: null,
      playableUrl: null,
    },
    chapters: [],
    beats: [],
    threads: [
      {
        id: `${id}-t1`,
        title: 'Core narrative',
        description: 'Local video thread; not a series arc.',
        color: '#74c9c2',
      },
      {
        id: `${id}-t2`,
        title: 'Evidence & verification',
        description: 'Claims and primary sources linked to this project.',
        color: '#a2b7db',
      },
      {
        id: `${id}-t3`,
        title: 'Audience promise',
        description: 'Questions raised and resolved inside this video.',
        color: '#bda1d6',
      },
    ],
    anchors: [],
    sourceOrder: [],
    chapterOrder: [],
    links: [],
    promises: [],
    proposals: [],
    observations: [],
    revisions: [],
  };
}
