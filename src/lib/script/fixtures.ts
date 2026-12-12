import { researchSkills } from '../research/registry.generated.ts';
import {
  clone,
  newBlock,
  snapshot,
  type Draft,
  type Source,
  type Block,
  type Anchor,
  type Intent,
} from './models.ts';
export const projects = [
  ['valley', 'Restoring the Valley'],
  ['tutorial', 'Inside a Caption Workflow'],
  ['blank', 'Untitled script'],
  ['vsa', 'Virtual Assistant Systems'],
  ['ct', 'CT Interpretation · Episode 2'],
] as const;
export function fixture(project: string) {
  const tech = project === 'tutorial',
    blank = project === 'blank',
    title = projects.find((p) => p[0] === project)?.[1] ?? 'Untitled script';
  const claimId = tech ? 'CL-T01' : 'CL-014',
    sourceId = tech ? 'S-T01' : 'S-014';
  const sources: Source[] = [
    {
      id: claimId,
      module: 'Research Lab',
      title: tech ? 'Caption review finding' : 'Association observed in the valley',
      excerpt: tech
        ? 'A second reader may identify timing mistakes.'
        : 'The field team observed a possible relationship between the intervention and the measured change. The observations alone do not establish causation.',
      revision: 'r3',
      available: true,
    },
    {
      id: sourceId,
      module: 'Research Lab',
      title: tech ? 'Pilot caption log' : 'Field observation log',
      excerpt: tech
        ? 'Review the timing before publishing.'
        : 'We observed the river rise after the rain.',
      revision: 'r2',
      available: true,
    },
    {
      id: 'B-04',
      module: 'Narrative Structure',
      title: 'Core finding',
      excerpt: 'Introduce the finding and distinguish observation from inference.',
      revision: 'r2',
      available: true,
    },
    {
      id: 'Scene 06',
      module: 'Scenes & Topics',
      title: tech ? 'Caption edit' : 'Field interview',
      excerpt: 'Use the close view to illustrate the explanation.',
      revision: 'r1',
      available: true,
    },
    {
      id: 'SD-011',
      module: 'Story Diagnostics',
      title: 'Causal wording review',
      excerpt: 'Keep the qualification when shortening the narration.',
      revision: 'r1',
      available: true,
    },
    {
      id: 'KM-024',
      module: 'Key Moments',
      title: 'Selected interview moment',
      excerpt: 'The speaker clarifies the limits of the observation.',
      revision: 'r1',
      available: true,
    },
    {
      id: 'S-archive',
      module: 'Research Lab',
      title: 'Archive supplement',
      excerpt: 'The referenced supplement is unavailable in this fixture.',
      revision: 'r1',
      available: false,
    },
  ];
  const claim = tech
    ? 'A second reader may identify timing mistakes. Compare the captions with the speaker before revising.'
    : 'Researchers identified a possible relationship between the intervention and the observed change. That distinction matters because correlation does not, by itself, establish causation.';
  const sections = (
    tech
      ? [
          'What captions preserve',
          'Review procedure',
          'Worked example',
          'Source check',
          'Limitations',
          'Practice',
        ]
      : ['Hook', 'Context', 'Core Claim', 'Evidence', 'Counterpoint', 'Resolution']
  ).map((title, i) => ({
    id: 'SEC-' + (i + 1),
    title,
    status: 'Draft' as const,
    beats: i === 2 ? ['B-04'] : [],
    blocks: [] as Block[],
  }));
  const b = (n: number, type: Block['type'], text: string) => newBlock('SB-0' + n, type, text);
  sections[0].blocks = [
    b(
      40,
      'Narration',
      tech
        ? 'A caption can preserve a sentence while missing its timing.'
        : 'The first experiment produced an unexpected result. But that observation alone could not establish the underlying cause.',
    ),
    b(41, 'On-screen Text', tech ? 'Timing and wording' : 'Observation ≠ Causation'),
  ];
  const core = b(42, 'Narration', claim);
  core.status = 'Needs Review';
  core.links = [claimId, sourceId, 'B-04', 'Scene 06', 'SD-011'].map((target, i) => ({
    id: 'LINK-' + i,
    target,
    revision: sources[i].revision,
    relation: i === 0 ? 'supports' : i === 2 ? 'narrative-link' : 'context',
  }));
  const expected = tech ? 'may identify timing mistakes' : 'possible relationship';
  const anchor: Anchor = {
    id: 'AN-01',
    kind: 'claim',
    link: 'LINK-0',
    expected,
    start: claim.indexOf(expected),
    end: claim.indexOf(expected) + expected.length,
    textRevision: 1,
    state: 'valid',
    status: 'Needs Review',
  };
  core.anchors = [anchor];
  core.cues = [
    {
      id: 'CUE-01',
      blockId: core.id,
      type: 'Diagram',
      description: tech
        ? 'Compare the spoken and captioned lines.'
        : 'Compare the observation with the proposed causal explanation.',
      seconds: 8,
      scene: 'Scene 06',
      destination: 'Storyboard',
      status: 'Draft',
    },
  ];
  sections[2].blocks = [
    core,
    b(
      43,
      'Production Note',
      tech
        ? 'Show the caption track and the marked pause.'
        : 'Show a simple comparison diagram explaining correlation versus causation.',
    ),
  ];
  sections[3].blocks = [
    b(
      44,
      'Narration',
      tech
        ? 'Inspect the caption before and after the reviewer’s timing adjustment.'
        : 'Additional evidence, including a follow-up analysis, helped to clarify the mechanism and reduce alternative explanations.',
    ),
    b(45, 'Dialogue', sources[1].excerpt),
  ];
  const quote = sections[3].blocks[1];
  quote.speaker = tech ? 'Reviewer' : 'Field researcher';
  quote.links = [{ id: 'LQ', target: sourceId, revision: 'r2', relation: 'quotes' }];
  quote.anchors = [
    {
      ...anchor,
      id: 'AQ',
      kind: 'quote',
      link: 'LQ',
      expected: quote.text,
      start: 0,
      end: quote.text.length,
      status: 'Approved',
    },
  ];
  quote.status = 'Approved';
  sections[4].blocks = [
    b(
      46,
      'Narration',
      tech
        ? 'VAS keeps the spoken sentence beside its caption. راجع التوقيت قبل النشر.'
        : 'Seasonal rainfall in Baqubah could also explain part of the change. راجع سجل الملاحظات قبل الاستنتاج.',
    ),
  ];
  sections[4].blocks[0].links = [
    { id: 'LS', target: sourceId, revision: 'r1', relation: 'context' },
    { id: 'LM', target: 'S-archive', revision: 'r1', relation: 'context' },
  ];
  sections[5].blocks = [
    b(
      47,
      'Narration',
      tech
        ? 'Read the captions aloud and review the final pause.'
        : 'Return to the valley when the next season of observations is complete.',
    ),
  ];
  if (tech)
    sections[1].blocks = [
      b(
        48,
        'Narration',
        [
          'Listen to the interview once with the caption track hidden. Mark the point where the speaker finishes the question and the respondent begins. The silence between those points belongs to the conversation. A caption that appears during that silence can reveal the answer early.',
          'Now read the captions alongside the recording. Look for a line that crosses a change of speaker. Divide it at the change, then read each half aloud. Keep the speaker’s qualification with the phrase it qualifies. If that leaves too many words for one screen, shorten the surrounding explanation and check the result against the original line.',
          'For the final pass, turn the sound down and follow the exchange using only the captions. Write down the moment when you first understand the answer. Compare that moment with the point you marked in the recording. Ask a second reader to repeat the exercise without seeing your notes. Use the two sets of marks to decide which caption needs an earlier entrance or a longer pause.',
        ].join(' '),
      ),
    ];
  const draft: Draft = {
    id: project + '-v3',
    documentId: project + '-script',
    workspace: 'VAS',
    project,
    title: project === 'valley' ? 'Restoring the Valley — Documentary Script' : title,
    label: 'Draft v3',
    number: 3,
    parent: project + '-snap2',
    revision: 3,
    context: {
      format: tech ? 'Tutorial' : 'Documentary',
      genre: tech ? 'Technical education' : 'Field documentary',
      audience: tech ? 'Caption editors' : 'General audience',
      language: 'English + العربية',
      style: 'Evidence-aware',
      voice: 'Conversational',
      objective: tech
        ? 'Review a caption workflow.'
        : 'Explain the limits of an observed relationship.',
      promise: tech ? 'Time a caption accurately.' : 'Understand what the observations support.',
      series: '',
      structure: 'B-04',
      budget: 240,
      wpm: 150,
      rates: { 'Field researcher': 135 },
    },
    sections: blank ? [] : sections,
    terms: blank
      ? []
      : [
          {
            id: 'TERM-1',
            text: tech ? 'VAS' : 'Baqubah',
            hint: tech
              ? 'Read the initials individually.'
              : 'Check pronunciation with the field producer.',
            equivalent: tech ? 'في إيه إس' : 'بعقوبة',
            protected: true,
          },
        ],
    proposals: [],
    events: [],
    comments: [],
  };
  if (project === 'ct' || project === 'vsa') {
    draft.workspace = 'vas-workspace';
    draft.sections = [
      { id: 'SEC-1', title: 'Opening', status: 'Draft', beats: [], blocks: [newBlock('SB-042')] },
    ];
    draft.terms = [];
    draft.context = {
      ...draft.context,
      genre: 'Educational',
      format: 'Explainer',
      audience: 'Learners',
      objective: 'Explain the selected evidence.',
      promise: '',
      structure: '',
      rates: {},
    };
  }
  if (blank || project === 'ct' || project === 'vsa') {
    draft.number = 1;
    draft.revision = 1;
    draft.id = project + '-v1';
    draft.label = 'Draft v1';
    draft.parent = null;
    return { draft, history: [], sources: [] };
  }
  const v1 = clone(draft);
  Object.assign(v1, {
    id: project + '-v1',
    number: 1,
    label: 'Draft v1',
    revision: 1,
    parent: null,
  });
  v1.sections[2].blocks = [];
  v1.sections[5].blocks = [];
  const v2 = clone(draft);
  Object.assign(v2, {
    id: project + '-v2',
    number: 2,
    label: 'Draft v2',
    revision: 2,
    parent: project + '-snap1',
  });
  v2.sections[5].blocks = [];
  draft.proposals = [
    {
      id: 'RW-01',
      draftId: draft.id,
      blockId: core.id,
      textRevision: 1,
      before: claim,
      after: suggest(core, 'Improve clarity'),
      intention: 'Improve clarity',
      rationale: 'Use a shorter observation and keep its limitation explicit.',
      outcome: 'Proposed',
      status: 'Draft',
    },
    {
      id: 'RW-old',
      draftId: draft.id,
      blockId: quote.id,
      textRevision: 0,
      before: 'Working interview transcript',
      after: 'Earlier edited interview line.',
      intention: 'Shorten narration',
      rationale: 'Earlier draft excerpt.',
      outcome: 'Kept for review',
      status: 'Needs Review',
    },
  ];
  return {
    draft,
    history: [
      snapshot(v1, project + '-snap1', 'First outline', '2026-11-09T09:32:00Z'),
      snapshot(v2, project + '-snap2', 'Added the field evidence', '2026-11-12T16:07:00Z'),
    ],
    sources,
  };
}
export function suggest(b: Block, intent: Intent) {
  const text = b.text.trim();
  if (!text) return '';
  if (
    intent === 'Improve clarity' &&
    text.includes('Researchers identified a possible relationship')
  )
    return 'Researchers found an association between the intervention and the observed change. This association does not establish causation.';
  if (intent === 'Shorten narration' || intent === 'Reduce redundancy')
    return text.match(/^[^.!?؟]+[.!?؟]/u)?.[0] ?? text;
  if (intent === 'Add qualification' || intent === 'Preserve uncertainty')
    return text + ' The available evidence leaves room for other explanations.';
  if (intent === 'Expand explanation' || intent === 'Adapt for audience')
    return text + ' Consider one concrete example before drawing a conclusion.';
  if (intent === 'Improve transition')
    return 'With that context in mind, ' + text.charAt(0).toLowerCase() + text.slice(1);
  if (intent === 'Improve spoken flow') return text.replaceAll('; ', '. ').replaceAll(', ', '. ');
  if (intent === 'Adjust tone') return 'Consider the observation. ' + text;
  return text.replace(
    /identify|identified|utilize|demonstrate/gi,
    (m) =>
      ({ identify: 'find', identified: 'found', utilize: 'use', demonstrate: 'show' })[
        m.toLowerCase()
      ] ?? m,
  );
}
const catalog = [
  'story-to-script-skill',
  'research-to-script-skill',
  'long-form-builder',
  'script-beat-rhythm',
  'script-compression',
  'script-expansion',
  'voice-style',
  'pronunciation-lexicon-skill',
  'quote-to-content',
  'concept-compression-skill',
  'no-dead-air-skill',
  'story-hook-generator',
  'calm-long-form-narration',
  'story-red-team',
];
const examples = [
  'Outline a section for the selected beat.',
  'Retain the linked source revision beside the claim.',
  'Compare the longest section with the delivery budget.',
  'Read the transition aloud.',
  'Shorten the clause after the main observation.',
  'Add a concrete example after the claim.',
  'Use the project’s narration style.',
  'Add a pronunciation note before recording.',
  'Compare the quoted sentence with the source excerpt.',
  'Explain one concept per sentence.',
  'Review repeated wording in adjacent blocks.',
  'Open with an observable detail.',
  'Plan a pause after the key sentence.',
  'Check whether stronger wording needs another source.',
];
export const descriptors = catalog.map((key, i) => {
  const entry = researchSkills.find((s) => [s.id, s.name].includes(key) || s.id === key + '-skill');
  return {
    id: entry?.id ?? key,
    name: entry?.name ?? key,
    registry: entry?.registryStatus ?? 'Unavailable',
    capability: entry?.description ?? examples[i],
    input: 'Selected script passage and its editorial context',
    output: 'Local editorial recommendation',
    sample: examples[i],
    limit: 'Illustrative descriptor · not executed',
  };
});
