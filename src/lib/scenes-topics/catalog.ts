import { createSceneSourceEdition } from '../transcript/scene-reference-fixtures.ts';
import { createResearchFixtures } from '../research/fixtures.ts';
import { researchSkills } from '../research/registry.generated.ts';
import type { AdvisorRole, EvidenceReference } from './models';

export const sceneTitles = [
  'Introduction',
  'Normal Brain Anatomy',
  'What Is Acute SDH',
  'CT Findings and Signs',
  'Midline Shift & Mass Effect',
  'Complications',
  'Management Principles',
  'Summary & Key Points',
];
export const workshopTitles = [
  'The delegation question',
  'تحديد المهمة والمدخلات',
  'Design the workflow',
  'Review checkpoints',
  'Automation & exceptions',
  'Hidden correction costs',
  'Handoff principles',
  'Summary & next steps',
];
export const mediaBoundaries = [0, 45000, 122000, 246000, 310000, 452000, 555000, 660000, 772000];
const configs = [
  { id: 'ct-long', count: 8, medical: true },
  { id: 'vsa-long', count: 8, medical: false },
  { id: 'vsa-50', count: 50, medical: false },
  { id: 'vsa-100', count: 100, medical: false },
  { id: 'empty', count: 0, medical: false },
];
export const sourceEditions = configs.map((c) => {
  const titles = Array.from({ length: c.count }, (_, i) =>
      c.count === 8 ? (c.medical ? sceneTitles : workshopTitles)[i] : `Workflow chapter ${i + 1}`,
    ),
    bounds =
      c.count === 8 ? mediaBoundaries : Array.from({ length: c.count + 1 }, (_, i) => i * 30000);
  const source = createSceneSourceEdition(
    c.id,
    titles,
    c.count === 8 ? 772000 : Math.max(30000, c.count * 30000),
    bounds,
    c.medical,
  );
  if (c.id === 'vsa-long')
    source.segments = source.segments.filter((s) => s.id !== 'vsa-long-speech-8');
  return { key: c.id, medical: c.medical, titles, boundaries: bounds, ...source };
});
const research = createResearchFixtures();
export function resolveReference(ref: EvidenceReference | undefined) {
  if (!ref)
    return {
      available: false,
      text: 'Reference record unavailable.',
      origin: 'Missing reference',
      status: 'unavailable',
    };
  for (const edition of sourceEditions) {
    const segment = edition.segments.find((s) => s.id === ref.targetId);
    if (ref.kind === 'transcript' && segment)
      return {
        available: true,
        text: segment.originalText,
        origin: `Transcript · ${edition.document.id} r${edition.document.revision}`,
        status: 'Read-only fixture',
      };
    const ocr = edition.ocr.find((o) => o.id === ref.targetId);
    if (ref.kind === 'ocr' && ocr)
      return {
        available: true,
        text: ocr.text,
        origin: 'Transcript / OCR observation',
        status: 'Simulated observation',
      };
    const visual = edition.visuals.find((v) => v.id === ref.targetId);
    if (ref.kind === 'visual' && visual)
      return {
        available: true,
        text: visual.description,
        origin: `Media observation · ${visual.label}`,
        status: 'Simulated observation',
      };
  }
  if (ref.kind === 'research') {
    const evidence = research.evidence.find((e) => e.id === ref.targetId);
    if (evidence) {
      const span = research.spans.find((s) => s.id === evidence.sourceSpanId),
        snapshot = research.snapshots.find((s) => s.id === span?.snapshotId),
        source = research.sources.find((s) => s.id === snapshot?.sourceId);
      return {
        available: true,
        text: span?.text ?? evidence.summary,
        origin: `Research Lab · ${source?.title ?? evidence.id} · snapshot ${snapshot?.version ?? 'unknown'}`,
        status: `Fixture evidence review: ${evidence.reviewStatus}`,
      };
    }
  }
  return {
    available: false,
    text: 'This target is not available in the connected frontend fixtures. It is retained for review; no evidence has been invented.',
    origin: `${ref.owner} · ${ref.targetId}`,
    status: 'Unavailable',
  };
}
const mappings: [string, AdvisorRole, string, string][] = [
  [
    'concept-to-scene-skill',
    'Teaching Designer',
    'Concept planning',
    'A source-linked scene outline',
  ],
  ['story-to-comparison-skill', 'Comparison Builder', 'Comparison', 'A bounded scene comparison'],
  ['visual-evidence-planner', 'Quality Reviewer', 'Evidence planning', 'Visual evidence cue plan'],
  ['educational-breakdown-skill', 'Teaching Designer', 'Teaching', 'Ordered explanation units'],
  ['content-gap-finder-skill', 'Content Optimizer', 'Opportunity', 'Contextual gap hypothesis'],
  ['story-scene-transition-skill', 'Teaching Designer', 'Transitions', 'Draft transition note'],
  ['story-to-b-roll-finder-skill', 'Content Optimizer', 'Visual planning', 'B-roll search brief'],
  ['story-to-visual-timeline', 'Teaching Designer', 'Visual timeline', 'Text-only timing plan'],
  ['story-visual-density-planner', 'Quality Reviewer', 'Visual review', 'Cadence review note'],
  ['story-red-team', 'Quality Reviewer', 'Editorial challenge', 'Source-bound review questions'],
  ['shareable-moment-designer-skill', 'Content Optimizer', 'Reuse', 'Draft shareable excerpt'],
  ['research-to-script-skill', 'Quality Reviewer', 'Handoff', 'Source-aware script brief'],
  ['scene-prompt-packager-skill', 'Content Optimizer', 'Packaging', 'Scene prompt draft'],
];
export const skillDescriptors = mappings.map(([alias, role, category, output]) => {
  const skill =
    researchSkills.find((s) => s.id === alias) ?? researchSkills.find((s) => s.name === alias);
  return {
    skillId: skill?.id ?? alias,
    name: skill?.name ?? alias,
    description: skill?.description ?? 'No descriptor available.',
    registryStatus: skill ? `${skill.registryStatus} · runtime unverified` : 'Unavailable',
    role,
    category,
    output,
  };
});
