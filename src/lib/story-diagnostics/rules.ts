import { validRange } from '../key-moments/domain.ts';
import type { Data, Finding, Revision, RuleResult } from './models.ts';
export const ruleDefinitions = [
  [
    'QA01',
    'Broken reference',
    'A required source/entity reference must exist in the supplied snapshot.',
  ],
  ['QA02', 'Missing payoff reference', 'Only a fixture-declared required payoff is checked.'],
  [
    'QA03',
    'Repeated text candidate',
    'NFKC, lowercase, punctuation and whitespace normalization; exact matching sentences of at least eight words across distinct units.',
  ],
  [
    'QA04',
    'Inconsistent entity attribute',
    'Compare explicit values of the same entity/attribute in different units.',
  ],
  [
    'QA05',
    'Revision mismatch',
    'Captured finding/proposal revisions must match the selected source revision.',
  ],
  ['QA06', 'Missing context anchor', 'Check explicitly required surrounding reference IDs.'],
  [
    'QA07',
    'Incomplete proposal',
    'A proposal needs a current revision, unit, operation, rationale and scoped references.',
  ],
  [
    'QA08',
    'Unverified resolution',
    'Sandbox receipts cannot qualify a production finding for resolution.',
  ],
  [
    'QA09',
    'Authored bridge annotation',
    'Check a fixture-declared bridge requirement. This cannot infer causality from prose.',
  ],
  [
    'QA10',
    'Source claim support',
    'Factual support needs independent Research review; not testable here.',
  ],
  ['QA11', 'Invalid transition', 'Lifecycle guards reject unsupported review transitions.'],
] as const;
export const normalizeText = (text: string) =>
  text
    .normalize('NFKC')
    .toLocaleLowerCase('en')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
export function sentences(text: string) {
  return [
    ...new Set(
      text
        .split(/[.!?。\n]+/)
        .map(normalizeText)
        .filter((s) => s.split(' ').length >= 8),
    ),
  ];
}
export function inspectSnapshot(r: Revision): RuleResult[] {
  const out: RuleResult[] = [];
  const add = (
    ruleId: string,
    targetId: string,
    category: RuleResult['category'],
    severity: RuleResult['severity'],
    result: RuleResult['result'],
    explanation: string,
    anchorIds: string[],
    suffix = '',
    limitations: string[] = [],
  ) =>
    out.push({
      key: ruleId + ':' + targetId + (suffix ? ':' + suffix : ''),
      ruleId,
      targetId,
      category,
      severity,
      result,
      explanation,
      anchorIds,
      limitations,
    });
  for (const u of r.units) {
    const absent = u.anchorIds.filter(
      (id) =>
        !r.catalog[id]?.available ||
        r.catalog[id].projectId !== r.projectId ||
        r.catalog[id].workspaceId !== r.workspaceId,
    );
    add(
      'QA01',
      u.id,
      'source-context',
      'high',
      absent.length ? 'triggered' : 'clear',
      absent.length
        ? 'Unavailable or foreign references: ' + absent.join(', ')
        : 'All required references exist in this snapshot.',
      u.anchorIds,
    );
    if (!validRange(u.range, r.asset.durationMs))
      add(
        'QA01',
        u.id,
        'continuity',
        'high',
        'triggered',
        'The source interval is outside the media bounds.',
        u.anchorIds,
        'range',
      );
    if (u.setupRequiresPayoff)
      add(
        'QA02',
        u.id,
        'structure',
        'medium',
        u.payoffId && r.units.some((x) => x.id === u.payoffId) ? 'clear' : 'triggered',
        u.payoffId
          ? 'Declared payoff target: ' + u.payoffId
          : 'A required payoff reference has not been assigned.',
        u.anchorIds,
        '',
        ['Checks the declared link, not whether a narrative promise is artistically fulfilled.'],
      );
    const missing = u.requiredContextIds.filter((id) => !r.catalog[id]?.available);
    add(
      'QA06',
      u.id,
      'clarity',
      'medium',
      missing.length ? 'triggered' : 'clear',
      missing.length
        ? 'Required context unavailable: ' + missing.join(', ')
        : 'Required context references are available.',
      u.requiredContextIds,
    );
    if (u.bridgeRequired)
      add(
        'QA09',
        u.id,
        'coherence',
        'high',
        u.bridgePresent ? 'clear' : 'triggered',
        u.bridgePresent
          ? 'The local draft marks the planned bridge as present.'
          : 'The authored fixture marks a required bridge as missing.',
        u.anchorIds,
        '',
        ['Authored annotation only; no natural-language causal inference or factual verification.'],
      );
    if (u.certainty !== 'unspecified')
      add(
        'QA10',
        u.id,
        'source-context',
        'high',
        'not-testable',
        'Independent source support is unavailable to this frontend check.',
        u.anchorIds,
        '',
        ['Qualification can change wording; it cannot establish the truth of a claim.'],
      );
  }
  for (let i = 0; i < r.units.length; i++)
    for (let j = i + 1; j < r.units.length; j++) {
      const a = r.units[i],
        b = r.units[j],
        matches = sentences(a.text).filter((s) => sentences(b.text).includes(s));
      if (matches.length) {
        const ids = [a.id, b.id].sort();
        add(
          'QA03',
          ids[0],
          'clarity',
          'low',
          'triggered',
          'Repeated sentence candidate: “' + matches[0] + '”',
          [...a.anchorIds, ...b.anchorIds],
          ids[1],
          ['Exact normalized sentence match; repetition can be an intentional creative choice.'],
        );
      }
      if (
        a.entity &&
        b.entity &&
        a.entity.id === b.entity.id &&
        a.entity.attribute === b.entity.attribute &&
        a.entity.value !== b.entity.value
      )
        add(
          'QA04',
          a.id,
          'continuity',
          'medium',
          'triggered',
          a.entity.id +
            ' / ' +
            a.entity.attribute +
            ': ' +
            a.entity.value +
            ' vs ' +
            b.entity.value,
          [...a.anchorIds, ...b.anchorIds],
          b.id,
          ['Compares fixture attributes only; identity or character motivation is not inferred.'],
        );
    }
  return out;
}
export function current(data: Data) {
  return data.revisions[data.currentRevisionId];
}
export function freshness(data: Data, f: Finding) {
  const r = current(data);
  if (
    !f.sourceAnchorIds.length ||
    f.sourceAnchorIds.some(
      (id) =>
        !r.catalog[id]?.available ||
        r.catalog[id].projectId !== data.id ||
        r.catalog[id].workspaceId !== data.workspaceId,
    )
  )
    return 'source-unavailable' as const;
  if (
    f.targetRevisionId !== data.currentRevisionId ||
    Object.entries(f.sourceVersions).some(([id, v]) => r.catalog[id]?.revision !== v)
  )
    return 'stale' as const;
  return 'current' as const;
}
export function proposalIssues(data: Data, p: Data['repairs'][number]) {
  const issues: string[] = [],
    r = current(data),
    f = data.findings.find((x) => x.id === p.findingId);
  if (!f) issues.push('Canonical finding is unavailable.');
  else if (freshness(data, f) !== 'current')
    issues.push('Reassess the finding against the current source revision.');
  if (
    p.targetRevisionId !== data.currentRevisionId ||
    Object.entries(p.sourceVersions).some(
      ([id, v]) => !r.catalog[id]?.available || r.catalog[id].revision !== v,
    )
  )
    issues.push('Proposal source capture is stale or unavailable.');
  if (
    !p.title.trim() ||
    !p.summary.trim() ||
    !p.rationale.trim() ||
    !r.units.some((u) => u.id === p.operation.unitId)
  )
    issues.push('Title, request, rationale and a valid target unit are required.');
  if (
    ['append', 'replace', 'setup', 'attribute'].includes(p.operation.kind) &&
    !p.operation.text.trim()
  )
    issues.push('The proposed wording must not be empty.');
  if (['payoff', 'context', 'evidence'].includes(p.operation.kind) && !p.operation.referenceId)
    issues.push('Choose a concrete reference for this operation.');
  if (p.operation.kind === 'payoff' && !r.units.some((u) => u.id === p.operation.referenceId))
    issues.push('The proposed payoff unit is unavailable.');
  if (
    ['context', 'evidence'].includes(p.operation.kind) &&
    !r.catalog[p.operation.referenceId]?.available
  )
    issues.push('The proposed context/evidence reference is unavailable.');
  if (
    p.operation.kind === 'reorder' &&
    (!Number.isInteger(p.operation.position) ||
      p.operation.position < 0 ||
      p.operation.position >= r.units.length)
  )
    issues.push('The proposed position is outside the sequence.');
  if (
    p.confirmedDependencies.some(
      (id) => !data.dependencies.some((d) => d.id === id && d.findingId === p.findingId),
    )
  )
    issues.push('Proposal dependencies must belong to this finding.');
  return issues;
}
export function diagnosticReview(data: Data) {
  const r = current(data),
    out = inspectSnapshot(r);
  for (const f of data.findings) {
    const fresh = freshness(data, f);
    if (fresh !== 'current')
      out.push({
        key: 'QA05:' + f.id,
        ruleId: 'QA05',
        targetId: f.targetEntityId,
        category: f.category,
        severity: 'high',
        result: 'triggered',
        explanation: f.id + ' is ' + fresh + ' against ' + r.id + '.',
        anchorIds: f.sourceAnchorIds,
        limitations: ['Source freshness does not replace the editorial disposition.'],
      });
    if (f.status === 'resolved')
      out.push({
        key: 'QA08:' + f.id,
        ruleId: 'QA08',
        targetId: f.targetEntityId,
        category: f.category,
        severity: 'critical',
        result: 'triggered',
        explanation: 'No trusted external revision verification exists for ' + f.id + '.',
        anchorIds: f.sourceAnchorIds,
        limitations: ['Sandbox checks cannot resolve production findings.'],
      });
  }
  for (const p of data.repairs) {
    const issues = proposalIssues(data, p);
    if (issues.length)
      out.push({
        key: 'QA07:' + p.id,
        ruleId: 'QA07',
        targetId: p.operation.unitId,
        category: 'structure',
        severity: 'medium',
        result: 'triggered',
        explanation: issues.join(' '),
        anchorIds: Object.keys(p.sourceVersions),
        limitations: ['Proposal validation only.'],
      });
  }
  return out;
}
