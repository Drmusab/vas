import { researchSkills } from '../research/registry.generated.ts';
import { connected, type Plan, type Proposal, type Deliverable } from './models.ts';
const definitions = [
  [
    'story-asset-manifest',
    'List source assets and editable originals',
    'Identify each required input and its provenance.',
  ],
  [
    'visual-explanation-planner',
    'Specify the visual explanation',
    'Define the labeled sequence that explains the approved concept.',
  ],
  [
    'visual-evidence-planner',
    'Identify visible evidence references',
    'Keep the evidence reference alongside each visual claim.',
  ],
  [
    'image-generation-production-brief-skill',
    'Define the illustration brief',
    'Specify approved references, visual constraints and representation.',
  ],
  [
    'synthetic-voice-production-brief-skill',
    'Define the voice brief',
    'Document consent, language, pronunciation and required review.',
  ],
  [
    'scene-prompt-packager-skill',
    'Package scene reference instructions',
    'Define subject, setting and continuity references.',
  ],
  [
    'edit-effort-budgeter-skill',
    'Document effort assumptions',
    'Record which production inputs a later estimate depends on.',
  ],
  [
    'video-editor-handoff-skill',
    'Specify the editorial handoff',
    'List editable masters and source-linked production notes.',
  ],
  [
    'nle-project-setup-skill',
    'Define the editing project format',
    'Specify the frame format and named delivery variants.',
  ],
  [
    'story-to-faceless-video-skill',
    'Define a presenter-free visual treatment',
    'Describe how the visual communicates the point without an on-camera presenter.',
  ],
] as const;
export const descriptors = definitions.map(([name, title, rationale]) => ({
  name,
  title,
  rationale,
  registered: researchSkills.find(
    (s) => s.name === name || s.id === name || s.id === name + '-skill',
  )?.id,
}));
export function sample(p: Plan, d: Deliverable, id: string): Proposal {
  const s = descriptors.find((s) => s.registered === id);
  if (!s) throw Error('Descriptor unavailable in this registry.');
  const assigned = connected(p, d.id, 'Satisfaction', true);
  return {
    id: 'skill/' + id + '/' + d.id,
    rule: id,
    title: s.title,
    rationale: s.rationale,
    target: d.id,
    package: connected(p, d.id, 'Ownership', true)[0] ?? '',
    policy: 'General',
    sources: [
      ...new Set(
        p.nodes.flatMap((n) =>
          n.kind === 'Requirement' && assigned.includes(n.id)
            ? n.origins.flatMap((o) => (o.kind === 'external' ? [o.source] : []))
            : [],
        ),
      ),
    ],
    basis: d.revision,
    confidence: 'Simulated planning example',
    skill: id,
  };
}
