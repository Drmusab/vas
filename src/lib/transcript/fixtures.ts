import type { EditorialRecommendation, TranscriptBundle, TranscriptSegment } from './models.ts';

const ctLines = [
  'Welcome to CT Interpretation, Episode 2. In this session we focus on acute subdural hematoma and its key imaging features.',
  'Here is a non-contrast head CT in an adult with trauma. The crescent-shaped collection is highlighted for this teaching example.',
  'There is approximately 6 mm of midline shift associated with mass effect. The measurement should be reviewed against the original scan.',
  'You can also see compression of the lateral ventricle. We should connect the imaging description to the clinical context.',
  'Compare these findings with the neurological examination and review the supporting evidence before drawing a conclusion.',
  'The follow-up image illustrates the next part of the case. Finish with a concise summary and clear limitations.',
];
const ctArabic = [
  'مرحباً بكم في الحلقة الثانية من تفسير التصوير المقطعي. نركز في هذا المثال التعليمي على الورم الدموي الحاد تحت الجافية.',
  'هذه صورة مقطعية للرأس دون تباين في مثال إصابة. تم تمييز التجمع ذي الشكل الهلالي لأغراض التعليم.',
  'يوجد انحراف لخط المنتصف بمقدار ٦ مم تقريباً مع تأثير كتلي. يجب مراجعة القياس في الصورة الأصلية.',
  'يمكن أيضاً ملاحظة انضغاط البطين الجانبي. ينبغي ربط وصف الصورة بالسياق السريري.',
  'قارن هذه النتائج بالفحص العصبي وراجع الأدلة الداعمة قبل الوصول إلى استنتاج.',
  'توضح صورة المتابعة الجزء التالي من الحالة. اختم بملخص موجز وحدود واضحة.',
];
const vsaLines = [
  'A useful delegation workflow starts with a clear question, a defined input, and a review checkpoint.',
  'نحدد المهمة أولاً، ثم نوضح معنى النجاح والمسؤول عن المراجعة.',
  'Before the handoff، نراجع المدخلات ونحدد review checkpoint واضحاً للفريق.',
  'Time saved is only one measure. Track correction time and the quality of the final result as well.',
  'يحتفظ الفريق بمسؤولية القرار النهائي. الأدوات تساعد في التنفيذ ولا تلغي المراجعة.',
  'Close the loop: compare the outcome with the original brief, document the changes, and improve the next cycle.',
];
const vsaArabic = [
  'تبدأ عملية التفويض المفيدة بسؤال واضح ومدخل محدد ونقطة مراجعة.',
  vsaLines[1],
  'قبل التسليم، نراجع المدخلات ونحدد نقطة مراجعة واضحة للفريق.',
  'الوقت الموفر مقياس واحد فقط. راقب وقت التصحيح وجودة النتيجة النهائية أيضاً.',
  vsaLines[4],
  'أكمل الدورة: قارن النتيجة بالوصف الأصلي، ووثق التغييرات، وحسن الدورة التالية.',
];
const vsaEnglish = [
  vsaLines[0],
  'Define the task first, then explain success and who owns the review.',
  'Before the handoff, review the inputs and define a clear review checkpoint for the team.',
  vsaLines[3],
  'The team keeps responsibility for the final decision. Tools help with execution and do not remove review.',
  vsaLines[5],
];

function fixture(key: 'ct' | 'vsa'): TranscriptBundle {
  const medical = key === 'ct',
    lines = medical ? ctLines : vsaLines,
    times = [0, 12000, 28000, 46000, 70000, 92000, 110000];
  const doc = `${key}-transcript`,
    asset = `${key}-media`,
    speakerIds = ['host', 'narrator', 'expert', 'reviewer', 'expert', 'narrator'].map(
      (x) => `${key}-${x}`,
    );
  const segments: TranscriptSegment[] = lines.map((text, i) => ({
    id: `${key}-s${i + 1}`,
    transcriptId: doc,
    speakerId: speakerIds[i],
    startMs: times[i],
    endMs: times[i + 1],
    language: medical || [0, 3, 5].includes(i) ? 'en' : i === 2 ? 'mixed' : 'ar',
    originalText: text,
    correctedText: null,
    reviewStatus: i < 2 ? 'reviewed' : 'unreviewed',
    flags: i === 3 ? ['overlap'] : i === 4 ? ['noise', 'low-confidence'] : [],
  }));
  const b: TranscriptBundle = {
    document: {
      workspaceId: 'vas-workspace',
      id: doc,
      projectId: `${key}-project`,
      mediaAssetId: asset,
      title: medical ? 'CT Interpretation Ep. 2' : 'VSA — Delegation by Design',
      subtitle: medical
        ? 'Acute Subdural Hematoma · Case review'
        : 'A practical workflow · Bilingual workshop',
      language: medical ? 'en' : 'mixed',
      revision: 1,
      status: 'draft',
      simulated: true,
    },
    asset: {
      id: asset,
      name: medical ? 'CT_Brain_Teaching_Example.mp4' : 'Delegation_Workshop.mp4',
      durationMs: 110000,
      thumbnail: medical ? '/images/reference-0.png' : null,
      playableUrl: null,
    },
    segments,
    words: segments.flatMap((s, n) => {
      const words = s.originalText.split(/\s+/),
        step = (s.endMs - s.startMs) / words.length;
      return words.map((text, i) => ({
        id: `${s.id}-w${i + 1}`,
        segmentId: s.id,
        text,
        startMs: Math.round(s.startMs + i * step),
        endMs: Math.round(s.startMs + (i + 1) * step),
        asrConfidence: n === 4 ? 0.64 : [0.96, 0.98, 0.97, 0.94, 0.64, 0.93][n],
      }));
    }),
    speakers: ['host', 'narrator', 'expert', 'reviewer'].map((s, i) => ({
      id: `${key}-${s}`,
      name: ['Host', 'Narrator', 'Expert', 'Reviewer'][i],
      role: medical
        ? ['Introduction', 'Case narration', 'Imaging discussion', 'Clinical context'][i]
        : ['Facilitator', 'Workshop narrator', 'Workflow designer', 'Team reviewer'][i],
    })),
    annotations: [],
    moments: [],
    quotes: [],
    proposals: [],
    handoffs: [],
    revisions: [],
    reviewRequests: [],
    observations: [1, 2, 5].map((n, i) => ({
      id: `${key}-visual-${i + 1}`,
      segmentId: segments[n].id,
      timeMs: segments[n].startMs,
      label: medical
        ? ['Axial CT reference', 'Measurement overlay', 'Follow-up reference'][i]
        : ['Workflow board', 'Review checkpoint', 'Feedback loop'][i],
      description: medical
        ? [
            'Teaching image; the original recording is not attached.',
            'Illustrative callout; measurement is not derived from this image.',
            'Reference thumbnail reused for demonstration.',
          ][i]
        : [
            'Three stages shown on a workshop board.',
            'A reviewer checks an example handoff.',
            'The team revisits the original brief.',
          ][i],
      thumbnail: medical ? '/images/reference-0.png' : null,
    })),
    ocr: [
      {
        id: `${key}-ocr-1`,
        segmentId: segments[2].id,
        timeMs: 30000,
        text: medical ? '6.0 mm · Midline shift' : 'Input → Execute → Review',
        confidence: 0.91,
      },
    ],
    concepts: [
      {
        id: `${key}-concept-1`,
        label: medical ? 'Subdural hematoma' : 'Delegation',
        description: medical
          ? 'A teaching topic mentioned in the source transcript; no ontology validation is performed.'
          : 'Assigning an outcome with clear inputs and responsibility.',
        segmentIds: [segments[0].id, segments[1].id],
        matchingConfidence: 0.93,
      },
      {
        id: `${key}-concept-2`,
        label: medical ? 'Midline shift' : 'Review checkpoint',
        description: medical
          ? 'Connects the measurement discussion with its visual reference.'
          : 'A deliberate point for checking quality before delivery.',
        segmentIds: [segments[2].id, segments[3].id],
        matchingConfidence: 0.88,
      },
      {
        id: `${key}-concept-3`,
        label: medical ? 'Clinical context' : 'Feedback loop',
        description: medical
          ? 'Context and limitations accompanying the imaging example.'
          : 'Using review findings to improve the next workflow.',
        segmentIds: [segments[4].id, segments[5].id],
        matchingConfidence: 0.84,
      },
    ],
    claims: [
      {
        id: `${key}-claim-1`,
        segmentId: segments[2].id,
        text: medical
          ? 'The example describes approximately 6 mm of midline shift.'
          : 'A defined review checkpoint supports a clear handoff.',
        status: 'needs-review',
        sourceIds: [`${key}-ref-1`],
        rationale: medical
          ? 'The source recording and original measurement are unavailable. Review is required.'
          : 'The workshop example does not establish a general causal claim.',
        sourceRevision: 1,
        needsReview: false,
      },
      {
        id: `${key}-claim-2`,
        segmentId: segments[4].id,
        text: medical
          ? 'The narration calls for clinical context before a conclusion.'
          : 'The team retains responsibility for the final decision.',
        status: 'supported',
        sourceIds: [`${key}-ref-2`],
        rationale:
          'Supported only within this illustrative fixture. No real evidence verification was performed.',
        sourceRevision: 1,
        needsReview: false,
      },
    ],
    references: [
      {
        id: `${key}-ref-1`,
        title: medical ? 'Case measurement worksheet' : 'Delegation workflow worksheet',
        publisher: 'Illustrative project reference',
        excerpt: medical
          ? 'Check the original scan, measurement landmarks, and narration together.'
          : 'Describe the input, expected output, reviewer, and acceptance criteria.',
        limitations:
          'Mock reference only. No original study, recording, or external source is connected.',
        simulated: true,
      },
      {
        id: `${key}-ref-2`,
        title: medical ? 'Editorial context checklist' : 'Review ownership checklist',
        publisher: 'Illustrative editorial reference',
        excerpt: medical
          ? 'Keep imaging observations, interpretation, and clinical context distinct.'
          : 'Name the final reviewer and record changes made during review.',
        limitations: 'A fictional checklist for UI demonstration; not independent evidence.',
        simulated: true,
      },
    ],
    recommendations: [],
    translations: [],
  };
  const roles: EditorialRecommendation['role'][] = [
    'Transcript Strategist',
    'Story Advisor',
    'Source Auditor',
    'Multimodal Analyst',
    'Studio Handoff Planner',
  ];
  b.recommendations = roles.map((role, i) => ({
    id: `${key}-rec-${i + 1}`,
    role,
    segmentId: segments[[2, 0, 2, 2, 5][i]].id,
    title: [
      'Strengthen the central explanation',
      'Open with the viewer’s question',
      'Review the source-linked claim',
      'Connect words with a visual',
      'Prepare a concise closing excerpt',
    ][i],
    rationale: [
      'This segment carries the main teaching point. Mark it for editorial review.',
      'The introduction can make the purpose of the episode easier to follow.',
      'The selected claim requires a source check; speech confidence does not verify it.',
      'A labeled visual would connect the spoken concept with the reference frame.',
      'A separate clip proposal allows review before a future production handoff.',
    ][i],
    sourceIds: i === 2 || i === 3 ? [`${key}-ref-1`] : [],
    action: (['key_moment', 'key_moment', 'review_request', 'visual_event', 'edit'] as const)[i],
    status: 'proposed',
    sourceRevision: 1,
  }));
  b.translations = segments.flatMap((s, i) =>
    [
      { language: 'ar' as const, text: (medical ? ctArabic : vsaArabic)[i] },
      ...(!medical && s.language !== 'en'
        ? [{ language: 'en' as const, text: vsaEnglish[i] }]
        : []),
    ]
      .filter((t) => t.language !== s.language)
      .map((t) => ({
        id: `${s.id}-${t.language}`,
        segmentId: s.id,
        sourceRevision: 1,
        language: t.language,
        text: t.text,
        revision: 1,
        needsReview: false,
      })),
  );
  return b;
}
export function createTranscriptFixtures(): TranscriptBundle[] {
  return [fixture('ct'), fixture('vsa')];
}

export interface SessionTranscriptSeed {
  workspaceId: string;
  projectId: string;
  title: string;
  brief?: string;
}

/**
 * Creates an honest empty Transcript bundle for a real workspace project with no source media yet.
 * Contains zero CT or VSA fixture text, speakers, claims, or thumbnails.
 */
export function createSessionTranscriptBundle(seed: SessionTranscriptSeed): TranscriptBundle {
  const docId = `transcript-${seed.projectId}`;
  const assetId = `asset-${seed.projectId}`;
  return {
    document: {
      workspaceId: seed.workspaceId,
      id: docId,
      projectId: seed.projectId,
      mediaAssetId: assetId,
      title: seed.title,
      subtitle: seed.brief?.trim() || 'No source media or timed transcript attached yet.',
      language: 'mixed',
      revision: 1,
      status: 'draft',
      simulated: true,
    },
    asset: {
      id: assetId,
      name: `${seed.title} (no media attached)`,
      durationMs: 0,
      thumbnail: null,
      playableUrl: null,
    },
    segments: [],
    words: [],
    speakers: [],
    annotations: [],
    moments: [],
    quotes: [],
    proposals: [],
    handoffs: [],
    revisions: [],
    reviewRequests: [],
    observations: [],
    ocr: [],
    concepts: [],
    claims: [],
    references: [],
    recommendations: [],
    translations: [],
  };
}
