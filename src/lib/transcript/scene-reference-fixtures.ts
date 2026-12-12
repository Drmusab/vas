import type {
  MediaAsset,
  TranscriptDocument,
  TranscriptSegment,
  OCRObservation,
  VisualObservation,
} from './models.ts';

/** Separate long-form source editions. Read-only fixtures, not a transcription service. */
export function createSceneSourceEdition(
  key: string,
  titles: string[],
  durationMs: number,
  boundaries: number[],
  medical: boolean,
) {
  const asset: MediaAsset = {
    id: `${key}-media`,
    name: `${key}-source.mp4`,
    durationMs,
    thumbnail: medical ? '/images/reference-0.png' : null,
    playableUrl: null,
  };
  const document: TranscriptDocument = {
    workspaceId: 'vas-workspace',
    id: `${key}-transcript`,
    projectId: medical ? 'ct' : 'vsa',
    mediaAssetId: asset.id,
    title: medical
      ? 'CT Interpretation Ep. 2 — Long-form edition'
      : 'VSA — Delegation workshop edition',
    subtitle: 'Read-only source fixture',
    language: 'mixed',
    revision: 1,
    status: 'draft',
    simulated: true,
  };
  const segments: TranscriptSegment[] = titles.map((title, i) => ({
    id: `${key}-speech-${i + 1}`,
    transcriptId: document.id,
    speakerId: `${key}-narrator`,
    startMs: boundaries[i],
    endMs: Math.max(
      boundaries[i] + 1,
      boundaries[i + 1] - Math.round((boundaries[i + 1] - boundaries[i]) * 0.08),
    ),
    language: i === 1 && !medical ? 'ar' : 'en',
    originalText:
      i === 1 && !medical
        ? 'نحدد المهمة والمدخلات، ثم نراجع النتيجة قبل التسليم.'
        : `In this teaching example, ${title.toLowerCase()} connects the explanation with its source context. Review the original material and its limitations before reusing this passage.`,
    correctedText: null,
    reviewStatus: 'unreviewed',
    flags: [],
  }));
  const ocr: OCRObservation[] = segments
    .filter((_, i) => i % 3 === 0)
    .map((s) => ({
      id: `${s.id}-ocr`,
      segmentId: s.id,
      timeMs: s.startMs + 1000,
      text: medical ? 'Teaching reference · CT findings' : 'Input → Review → Handoff',
      confidence: 0.9,
    }));
  const visuals: VisualObservation[] = segments.map((s, i) => ({
    id: `${key}-visual-${i + 1}`,
    segmentId: s.id,
    timeMs: s.startMs + 1000,
    label: titles[i],
    description: 'Illustrative reference observation; no video analysis was performed.',
    thumbnail: asset.thumbnail,
  }));
  return { asset, document, segments, ocr, visuals };
}
