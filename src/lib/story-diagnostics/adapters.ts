import { researchSkills } from '../research/registry.generated.ts';
import {
  categories,
  severities,
  bases,
  type Candidate,
  type CandidateReport,
  type Data,
} from './models.ts';
import { current, normalizeText } from './rules.ts';
import { copy, finding, uid, stamp } from './domain.ts';
const aliases = [
  'story-red-team',
  'no-dead-air-skill',
  'no-boring-seconds-skill',
  'story-pacing',
  'script-beat-rhythm',
  'hook-payoff-bridge-skill',
  'story-beats',
  'canon-keeper-skill',
  'character-consistency-spec-skill',
  'story-reveal-timing',
  'video-preflight-checklist-skill',
];
const diagnosticRoles = [
  [
    'coherence',
    'Challenge an unsupported interpretation',
    'Check the step from observation to conclusion.',
  ],
  [
    'clarity',
    'Identify redundant text or setup',
    'Read the neighboring lines before cutting the repeated sentence.',
  ],
  [
    'clarity',
    'Review a timed segment’s contribution',
    'Check what the flagged passage adds to the explanation.',
  ],
  [
    'structure',
    'Review pacing in a text plan',
    'Compare the planned reveal with the earlier setup.',
  ],
  [
    'structure',
    'Inspect narration and beat rhythm',
    'Read the transition aloud against the next beat.',
  ],
  [
    'structure',
    'Trace a promise to its payoff',
    'Locate the unit that answers the opening question.',
  ],
  [
    'structure',
    'Review a nine-beat scaffold when appropriate',
    'Check the declared beat role against the editorial intention.',
  ],
  ['continuity', 'Inspect canon references', 'Compare the two recorded values for this attribute.'],
  [
    'continuity',
    'Review declared character specifications',
    'Ask the editor to reconcile the narrator’s stated role.',
  ],
  [
    'clarity',
    'Review the timing of contextual information',
    'Check which details are available before the reveal.',
  ],
  [
    'source-context',
    'Check the release package for missing references',
    'Route the unsupported claim to its evidence owner.',
  ],
] as const;
export const adapters = aliases.map((alias, index) => {
  const s = researchSkills.find(
    (x) => x.id === alias || x.name === alias || x.id === alias + '-skill',
  );
  return {
    category: diagnosticRoles[index][0],
    diagnosticRole: diagnosticRoles[index][1],
    example: diagnosticRoles[index][2],
    alias,
    id: s?.id ?? alias,
    name: s?.name ?? alias,
    description: s?.description ?? 'No catalog descriptor found.',
    registryStatus: s?.registryStatus ?? 'unavailable',
    scripts: s?.scriptReferences ?? [],
    stage: s?.lifecycleStage ?? 'unknown',
    runtime: 'Unavailable — descriptor only',
    inputTypes: ['text', 'references'],
    output: 'Unapproved diagnostic candidates',
    limitations: 'No Python scripts, media analysis or AI runtime is connected.',
  };
});
export const councils = [
  ['Story Red Team', 'Challenge unsupported assumptions', 'story-red-team'],
  ['Context Guard', 'Preserve source context', 'no-dead-air-skill'],
  ['Continuity Watch', 'Review explicit entity consistency', 'canon-keeper-skill'],
  ['Repair Planner', 'Compare reversible draft changes', 'script-beat-rhythm'],
  ['Source Auditor', 'Route factual questions to Research', 'video-preflight-checklist-skill'],
] as const;
export function parseCandidates(d: Data, text: string): CandidateReport {
  if (text.length > 250000) throw Error('Report exceeds the 250 KB text limit.');
  const raw: unknown = JSON.parse(text),
    r = current(d);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw Error('Expected a versioned report object.');
  const x = raw as Record<string, unknown>;
  if (
    x.schemaVersion !== 1 ||
    x.projectId !== d.id ||
    x.workspaceId !== d.workspaceId ||
    x.revisionId !== r.id
  )
    throw Error(
      'Report schema, project, workspace and source revision must match the current selection.',
    );
  if (!Array.isArray(x.candidates) || x.candidates.length > 200)
    throw Error('Expected at most 200 candidates.');
  const out: CandidateReport = { candidates: [], rejected: [], duplicates: [], conflicts: [] };
  for (const [i, rawItem] of x.candidates.entries()) {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      out.rejected.push('Row ' + (i + 1) + ': invalid object.');
      continue;
    }
    const c = rawItem as Candidate,
      label = 'Row ' + (i + 1);
    const strings = [
      'title',
      'explanation',
      'targetEntityId',
      'issueKey',
      'interpretation',
      'remedy',
      'origin',
      'basisGroup',
    ] as const;
    if (
      strings.some((k) => typeof c[k] !== 'string' || !c[k].trim() || c[k].length > 12000) ||
      !categories.includes(c.category) ||
      !severities.includes(c.severity) ||
      !bases.includes(c.detectionBasis)
    ) {
      out.rejected.push(label + ': missing or invalid fields.');
      continue;
    }
    if (!['text', 'references'].includes(c.inputType)) {
      out.rejected.push(label + ': video/media analysis is unavailable in this frontend.');
      continue;
    }
    if (c.skillId && !adapters.some((a) => a.id === c.skillId || a.alias === c.skillId)) {
      out.rejected.push(label + ': unsupported skill descriptor.');
      continue;
    }
    if (
      !r.units.some((u) => u.id === c.targetEntityId) ||
      !Array.isArray(c.sourceAnchorIds) ||
      !c.sourceAnchorIds.length ||
      c.sourceAnchorIds.some(
        (id) =>
          typeof id !== 'string' ||
          !r.catalog[id]?.available ||
          r.catalog[id].projectId !== d.id ||
          r.catalog[id].workspaceId !== d.workspaceId,
      )
    ) {
      out.rejected.push(label + ': missing, unavailable or out-of-scope anchors.');
      continue;
    }
    const candidate: Candidate = {
      title: c.title,
      category: c.category,
      severity: c.severity,
      explanation: c.explanation,
      targetEntityId: c.targetEntityId,
      sourceAnchorIds: [...new Set(c.sourceAnchorIds)],
      issueKey: c.issueKey,
      interpretation: c.interpretation,
      remedy: c.remedy,
      detectionBasis: c.detectionBasis === 'human-review' ? 'external-skill' : c.detectionBasis,
      origin: c.origin,
      basisGroup: c.basisGroup,
      inputType: c.inputType,
      skillId: c.skillId,
    };
    const equivalents = [...d.findings, ...out.candidates].filter(
      (f) =>
        f.category === c.category &&
        normalizeText(f.issueKey) === normalizeText(c.issueKey) &&
        f.sourceAnchorIds.some((id) => c.sourceAnchorIds.includes(id)),
    );
    const dup = equivalents.find(
      (f) =>
        normalizeText(f.interpretation) === normalizeText(c.interpretation) &&
        normalizeText(f.remedy) === normalizeText(c.remedy),
    );
    if (dup) {
      out.duplicates.push({ candidate: c.title, canonicalId: dup.id ?? dup.title });
      continue;
    }
    for (const f of equivalents)
      out.conflicts.push({
        candidate: c.title,
        canonicalId: f.id ?? f.title,
        reason:
          'Overlapping issue with a different interpretation or proposed remedy; retained separately.',
      });
    out.candidates.push(candidate);
  }
  return out;
}
export function importCandidates(d: Data, report: CandidateReport) {
  const r = current(d);
  for (const c of report.candidates) {
    const u = r.units.find((x) => x.id === c.targetEntityId)!;
    if (!u || c.sourceAnchorIds.some((id) => !r.catalog[id]?.available))
      throw Error('Candidate context changed; preview the report again.');
    d.findings.push({
      id: uid(d, 'DI-import'),
      workspaceId: d.workspaceId,
      projectId: d.id,
      targetRevisionId: r.id,
      category: c.category,
      title: c.title,
      explanation: c.explanation,
      severity: c.severity,
      evidenceStrength: 'unknown',
      status: 'suspected',
      detectionBasis: c.detectionBasis,
      sourceAnchorIds: copy(c.sourceAnchorIds),
      sourceVersions: Object.fromEntries(
        c.sourceAnchorIds.map((id) => [id, r.catalog[id].revision]),
      ),
      targetEntityId: u.id,
      ruleKey: '',
      issueKey: c.issueKey,
      affectedBeatIds: [u.beatId],
      affectedSceneIds: [u.sceneId],
      affectedScriptSectionIds: [u.id],
      hypothesisIds: [],
      linkedFindingIds: [],
      repairProposalIds: [],
      ownerModule: 'Editorial · Import review',
      reviewRevision: 1,
      context: [c.sourceAnchorIds[0], c.sourceAnchorIds[0], c.sourceAnchorIds.at(-1)!],
      uncertainties: ['Imported candidate; source support and editorial intent are unverified.'],
      complexity: 'Unknown',
      classification: 'Unverified',
      interpretation: c.interpretation,
      remedy: c.remedy,
      origins: [c.origin],
      basisGroup: c.basisGroup,
      lastReview: stamp(),
      still: -1,
    });
  }
}
export function mockReport(d: Data, role = 0, findingId = d.findings[0].id) {
  const f = finding(d, findingId),
    u = current(d).units.find((u) => u.id === f.targetEntityId)!;
  const roleName = councils[role][0];
  const recommendation = [
    f.remedy,
    'Read the surrounding passages before altering this unit.',
    'Compare its declared entities and source revision.',
    'Preview a smaller change to the affected beat.',
    'Request independent source support for this passage.',
  ][role];
  return JSON.stringify(
    {
      schemaVersion: 1,
      projectId: d.id,
      workspaceId: d.workspaceId,
      revisionId: d.currentRevisionId,
      recommendation: {
        role: roleName,
        findingId: f.id,
        recommendation,
        rationale: f.explanation,
        anchorIds: f.sourceAnchorIds,
        uncertainty: f.uncertainties,
        execution: 'Authored local fixture',
      },
      candidates: [
        {
          title: role === 0 ? f.title : 'Alternative diagnosis: ' + f.title,
          category: f.category,
          severity: f.severity,
          explanation: f.explanation,
          targetEntityId: u.id,
          sourceAnchorIds: f.sourceAnchorIds,
          issueKey: f.issueKey,
          interpretation: role === 0 ? f.interpretation : roleName + ' perspective on ' + f.title,
          remedy: recommendation,
          detectionBasis: 'ai-hypothesis',
          origin: 'Simulated ' + councils[role][0],
          basisGroup: 'fixture-editorial-review',
          inputType: 'text',
          skillId: adapters.find((a) => a.alias === councils[role][2])?.id,
        },
      ],
    },
    null,
    2,
  );
}
export function exportQA(d: Data) {
  return {
    schemaVersion: 1,
    mode: 'frontend-only',
    label: 'Local diagnostic review — no production changes',
    projectId: d.id,
    workspaceId: d.workspaceId,
    revisionId: d.currentRevisionId,
    exportedAt: stamp(),
    findings: d.findings,
    hypotheses: d.hypotheses,
    dependencies: d.dependencies,
    repairs: d.repairs,
    intents: d.intents,
    debt: d.debt,
    events: d.events,
    receipts: d.receipts,
    regressions: d.regressions,
    handoffs: d.handoffs,
    runs: d.runs,
    sourceSnapshots: d.revisions,
    limitations: [
      'All state is in memory until exported.',
      'Sandbox passes are not production verification.',
      'Handoff previews were not sent.',
    ],
  };
}
