import {
  clone,
  fingerprint,
  later,
  startClock,
  type Rule,
  type Category,
  type Target,
  type Policy,
  type Criticality,
  type Operation,
  type Role,
  type Inputs,
  type Template,
  type Capabilities,
  type Source,
} from './models.ts';
export const project = 'Correlation vs Causation';
function rule(
  id: string,
  title: string,
  module: string,
  entity: string,
  category: Category,
  criticality: Criticality,
  scope: string,
  fix: string,
  purpose: string,
  waivable = false,
  prerequisites: string[] = [],
): Rule {
  return {
    id,
    title,
    module,
    entity,
    type: id,
    category,
    criticality,
    scope,
    fix,
    purpose,
    waivable,
    prerequisites,
    owner: module,
    maxAgeHours: 168,
    method:
      id === 'setup'
        ? 'Deterministic probe'
        : id === 'access'
          ? 'Manual review'
          : 'Upstream receipt',
  };
}
export const rules: Rule[] = [
  rule(
    'script',
    'Approved script revision',
    'Script',
    'SB-042',
    'Approvals',
    'Required',
    'Gate',
    'Review the approved script',
    'Maintain the approved distinction between correlation and causation.',
  ),
  rule(
    'board',
    'Storyboard approved',
    'Storyboard',
    'S04-P1',
    'Approvals',
    'Required',
    'Gate',
    'Confirm panel approval',
    'Use the reviewed visual plan for the scientific explanation.',
  ),
  rule(
    'shots',
    'Shot list complete',
    'Shot List',
    'SH-043',
    'Validations',
    'Required',
    'Gate',
    'Validate shot coverage',
    'Confirm the diagram and interview coverage.',
  ),
  rule(
    'blueprint',
    'Blueprint contract locked',
    'Blueprint',
    'WP-004',
    'Validations',
    'Hard stop',
    'Gate',
    'Inspect the compiled contract',
    'Schedule only work covered by the approved deliverable contract.',
  ),
  rule(
    'runway',
    'Runway schedule validated',
    'Runway',
    'DEL-001',
    'Validations',
    'Required',
    'Gate',
    'Validate the approved baseline',
    'Confirm the handoff has a reviewed production schedule.',
  ),
  rule(
    'rights',
    'Archive rights cleared',
    'Library',
    'ARCH-S04',
    'Clearance',
    'Hard stop',
    'Scene 04 archive',
    'Obtain archive clearance',
    'Archive incorporation requires clearance for the specified usage.',
  ),
  rule(
    'setup',
    'NLE project setup compatible',
    'Studio',
    'NLE-01',
    'Validations',
    'Hard stop',
    'Gate',
    'Review Studio compatibility',
    'Test the receiving project against the supplied editing specification.',
  ),
  rule(
    'handoff',
    'Editor handoff package ready',
    'Studio',
    'PKG-EDT',
    'Validations',
    'Required',
    'Gate',
    'Validate editor handoff',
    'Confirm the manifest, edit notes and source links are present.',
  ),
  rule(
    'access',
    'Accessibility review',
    'Analyze',
    'CAP-04',
    'Approvals',
    'Required',
    'Captioned review',
    'Confirm caption review',
    'Review captions before preparing the captioned cut.',
    true,
  ),
  rule(
    'audio',
    'Audio direction approved',
    'Script',
    'VO-04',
    'Approvals',
    'Optional',
    'Voiceover',
    'Review audio direction',
    'Retain the approved pronunciation and delivery notes.',
    true,
  ),
  rule(
    'claim',
    'Scientific claim supported',
    'Research',
    'CL-014',
    'Validations',
    'Required',
    'Gate',
    'Review claim evidence',
    'Check the evidence supporting the scientific claim.',
  ),
  rule(
    'safety',
    'Location safety cleared',
    'Production',
    'LOC-01',
    'Clearance',
    'Hard stop',
    'Gate',
    'Confirm location safety',
    'Verify the planned shoot has a valid safety receipt.',
  ),
  rule(
    'qc',
    'Delivery preflight passed',
    'Studio',
    'MASTER-01',
    'Validations',
    'Hard stop',
    'Gate',
    'Run delivery preflight',
    'Check the final master and delivery specification.',
    false,
    ['handoff'],
  ),
  rule(
    'synthetic',
    'Synthetic asset disclosure',
    'AI System',
    'SYN-01',
    'Clearance',
    'Hard stop',
    'Gate',
    'Review synthetic asset disclosure',
    'Confirm synthetic material is identified and approved.',
  ),
  rule(
    'capture',
    'Screen capture permission',
    'Library',
    'SCR-01',
    'Clearance',
    'Hard stop',
    'Gate',
    'Verify capture permission',
    'Confirm capture rights for visible application content.',
  ),
];
const op = (
  id: string,
  label: string,
  scopes: string[],
  requires: string[] = [],
  depends: string[] = [],
): Operation => ({ id, label, scopes, requires, depends });
const prohibited = ['External release', 'External distribution', 'Use of unapproved assets'];
function target(id: string, title: string, stage: string, operations: Operation[]): Target {
  return {
    id,
    workspace: 'VAS',
    project,
    title,
    stage,
    action: id,
    policyId: 'POL-' + id,
    deliverables: ['DEL-001'],
    operations,
    forbidden: prohibited,
  };
}
export const targets = [
  target('MG', 'Start Motion Graphics', 'Diagram and animation build', [
    op('animate', 'Build approved graphics', ['Diagram']),
  ]),
  target('VO', 'Start Voiceover Recording', 'Narration and audio direction', [
    op('record', 'Record approved narration', ['Voiceover'], ['audio']),
  ]),
  target('EDIT', 'Start Editing in Studio', 'Editorial assembly and internal cuts', [
    op('open', 'Open Studio project', ['Project setup']),
    op('organize', 'Organize approved assets', ['Cleared assets'], [], ['open']),
    op('edit', 'Edit unaffected scenes', ['Cleared scenes'], [], ['organize']),
    op('rough', 'Create internal rough cut', ['Cleared scenes'], [], ['edit']),
    op('archive', 'Incorporate Scene 04 archive', ['Scene 04 archive'], ['rights'], ['edit']),
    op('caption', 'Prepare captioned archive cut', ['Captioned review'], ['access'], ['archive']),
  ]),
  target('SHOOT', 'Begin Principal Shoot', 'Location and crew clearance', [
    op('shoot', 'Begin location shoot', ['Location']),
  ]),
  target('REVIEW', 'Internal Review Handoff', 'Screening and review notes', [
    op('review', 'Share with internal reviewers', ['Captioned review'], ['access']),
  ]),
  target('FINAL', 'Final Delivery Preflight', 'Master and delivery checks', [
    op(
      'preflight',
      'Validate the delivery master',
      ['Scene 04 archive', 'Captioned review'],
      ['rights', 'access'],
    ),
  ]),
];
const profiles: Record<string, [string, string[], Role[], boolean]> = {
  MG: ['Motion build', ['board', 'blueprint', 'claim'], ['Production lead'], false],
  VO: ['Voice session', ['script', 'audio', 'runway'], ['Audio director'], false],
  EDIT: [
    'Studio Handoff',
    [
      'script',
      'board',
      'shots',
      'blueprint',
      'runway',
      'rights',
      'setup',
      'handoff',
      'access',
      'audio',
    ],
    ['Executive producer'],
    true,
  ],
  SHOOT: [
    'Principal shoot',
    ['shots', 'blueprint', 'safety'],
    ['Safety lead', 'Production lead'],
    false,
  ],
  REVIEW: ['Internal screening', ['script', 'handoff', 'access'], ['Production lead'], false],
  FINAL: [
    'Delivery preflight',
    ['blueprint', 'rights', 'handoff', 'access', 'qc', 'claim'],
    ['Executive producer', 'Production lead'],
    false,
  ],
};
export function basePolicy(t: Target): Policy {
  const [name, ids, roles, conditional] = profiles[t.id];
  const selected = ids.map((id) => clone(rules.find((r) => r.id === id)!));
  // Caption review is advisory during internal editing and required at the review and delivery gates.
  if (t.id === 'EDIT') selected.find((r) => r.id === 'access')!.criticality = 'Optional';
  if (t.id === 'VO') {
    const a = selected.find((r) => r.id === 'audio')!;
    a.criticality = 'Required';
    a.waivable = false;
  }
  return {
    id: t.policyId,
    version: t.id === 'EDIT' ? '2.4' : '1.0',
    name,
    action: t.action,
    template: 'Documentary',
    rules: selected,
    roles: [...roles],
    conditional,
    validityHours: 48,
  };
}
export function templateRevision(
  base: Policy,
  template: Template,
  conditional: boolean,
  extraReview: boolean,
  version: string,
): Policy {
  const p = clone(base);
  p.template = template;
  p.conditional = conditional;
  p.version = version;
  const ids: Record<Template, string[]> = {
    Documentary: [],
    'Motion Graphics': ['board'],
    'Live Action': ['safety'],
    'AI-Generated Content': ['synthetic'],
    Podcast: ['audio'],
    'Screen Recording': ['capture'],
  };
  // Rebuild from the target's safety floor when switching templates.
  const t = targets.find((t) => t.action === p.action);
  if (!t || !ids[template]) throw Error('Unsupported policy template or target.');
  const floor = basePolicy(t);
  p.rules = floor.rules;
  p.roles = floor.roles;
  for (const id of ids[template]) {
    let r = p.rules.find((r) => r.id === id);
    if (!r) {
      r = clone(rules.find((r) => r.id === id)!);
      p.rules.push(r);
    }
    if (r.criticality === 'Optional') r.criticality = 'Required';
    r.scope = 'Gate';
    r.waivable = false;
  }
  if (extraReview && !p.roles.includes('Safety lead')) p.roles.push('Safety lead');
  return p;
}
export const studioSpec: Capabilities = {
  revision: 'CAP-02',
  media: ['video/mp4', 'audio/wav'],
  assets: ['Approved diagram', 'Narration stem'],
  schema: '2',
  deliverables: ['DEL-001'],
  tracks: ['Picture', 'Voiceover', 'Captions'],
  audio: '48 kHz stereo',
  fps: 25,
  height: 1080,
  features: ['Source relink'],
};
const codes = [
  'SCR-0249',
  'SB-0186',
  'SL-0117',
  'BP-0098',
  'RW-0204',
  'RT-0072',
  'NLE-0039',
  'HND-0154',
  'ACC-0067',
  'AUD-0048',
  'CL-0014',
  'LOC-0001',
  'QC-0001',
  'SYN-0001',
  'CAP-0001',
];
export function fixtures(): Inputs {
  const sources: Source[] = rules.map((r) => ({
    project,
    module: r.module,
    entity: r.entity,
    revision: r.id === 'runway' ? 'RV-002' : r.id === 'blueprint' ? 'BP-002' : 'R2',
    facts: {
      verification:
        r.id === 'rights'
          ? 'Clearance outstanding'
          : r.id === 'access'
            ? 'Review outstanding'
            : r.id === 'qc'
              ? 'Master missing'
              : 'Confirmed',
      scope: r.scope,
    },
    label: r.title,
  }));
  return {
    sources,
    receipts: rules.flatMap((r, i) =>
      r.id === 'safety'
        ? []
        : [
            {
              id: 'RCPT-' + codes[i],
              project,
              module: r.module,
              entity: r.entity,
              revision: sources[i].revision,
              type: r.id,
              scope: r.scope,
              verified: later(startClock, -24),
              expires: later(startClock, 144),
              fingerprint: fingerprint(sources[i]),
              result:
                r.id === 'rights' || r.id === 'qc'
                  ? 'Failed'
                  : r.id === 'access'
                    ? 'Not evaluated'
                    : 'Passed',
              category: r.category,
              provenance: r.id === 'access' ? 'Local attestation' : 'Upstream fixture',
              detail: sources[i].facts.verification,
            },
          ],
    ),
    capabilities: clone(studioSpec),
    waivers: [],
  };
}
