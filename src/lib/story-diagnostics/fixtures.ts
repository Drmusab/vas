import { createProject } from '../key-moments/fixtures.ts';
import { copy, approveRepair, simulate } from './domain.ts';
import type { Data, Revision, Source, Unit, Finding, Repair } from './models.ts';
export const repeated =
  'The team checks water levels each morning before planning the next intervention.';
const repeatedTask =
  'The team checks task duration and review time before expanding the delegation pilot.';
export const bridge =
  'The observed decline supports a limited local hypothesis, but additional measurements are needed before extending it to the whole ecosystem.';
const hrefs: Record<string, string> = {
  transcript: '/pre-production/transcript',
  beat: '/pre-production/story/narrative-structure',
  scene: '/pre-production/story/scenes-topics',
  moment: '/pre-production/story/key-moments',
  claim: '/pre-production/research',
  evidence: '/pre-production/research',
  script: '/pre-production/script',
};
export function makeRepair(
  d: Data,
  f: Finding,
  index: number,
  strategy: Repair['strategy'],
): Repair {
  const kinds: Record<Repair['strategy'], Repair['operation']['kind']> = {
    'Clarify Transition': 'append',
    'Qualify Claim': 'replace',
    'Add Setup Earlier': 'setup',
    'Reduce Repetition': 'replace',
    'Restore Context': 'context',
    'Rewrite a Narrative Bridge': 'replace',
    'Reorder a Proposed Beat': 'reorder',
    'Add Missing Evidence Reference': 'evidence',
    'Preserve Intentional Ambiguity': 'intent',
  };
  const r = d.revisions[d.currentRevisionId],
    unit = r.units.find((u) => u.id === f.targetEntityId)!;
  return {
    id: 'RP-' + f.id + '-' + index,
    findingId: f.id,
    targetRevisionId: r.id,
    targetModule: 'Script',
    title: strategy,
    strategy,
    summary: 'Propose ' + strategy.toLowerCase() + ' in ' + unit.title + '.',
    rationale:
      'Address ' +
      f.title.toLowerCase() +
      ' while preserving the surrounding evidence and source wording for review.',
    operation: {
      kind: kinds[strategy],
      unitId: unit.id,
      text:
        strategy === 'Clarify Transition'
          ? d.id === 'vsa'
            ? repeatedTask
            : repeated
          : strategy === 'Qualify Claim'
            ? d.id === 'vsa'
              ? 'The pilot suggests a gain on this task. Results for other workflows still need evidence.'
              : 'These observations suggest a possible local improvement; wider restoration remains uncertain.'
            : strategy === 'Reduce Repetition'
              ? 'The team records this observation for later comparison.'
              : d.id === 'vsa'
                ? 'The pilot compared completion time on one task. Check review costs before extending the finding to other workflows.'
                : bridge,
      referenceId:
        strategy === 'Restore Context'
          ? unit.anchorIds[0]
          : strategy === 'Add Missing Evidence Reference'
            ? (Object.values(r.catalog).find((s) => s.kind === 'evidence')?.id ?? '')
            : '',
      position: Math.max(0, r.units.findIndex((u) => u.id === unit.id) - 1),
    },
    confirmedDependencies: d.dependencies
      .filter((x) => x.findingId === f.id && x.basis === 'explicit-reference')
      .map((x) => x.id),
    assumedRiskIds: [],
    risks: [
      strategy === 'Add Setup Earlier'
        ? 'May change the opening emphasis.'
        : 'Check that the revision preserves surrounding context.',
    ],
    uncertainties: ['The editorial interpretation needs human review.'],
    evidenceRequired: ['Independent support for factual claims'],
    doesNotSolve: 'Does not establish causal truth or update production assets.',
    scope:
      strategy === 'Add Setup Earlier'
        ? 'Large'
        : strategy === 'Qualify Claim'
          ? 'Small'
          : 'Moderate',
    status: 'draft',
    version: 1,
    approvedEventId: null,
    sourceVersions: copy(f.sourceVersions),
    causeId: f.hypothesisIds[0] ?? null,
  };
}
export function createDiagnostics(key = 'valley'): Data {
  const technical = key === 'vsa',
    km = technical ? createProject('vsa') : null,
    id = technical ? 'vsa' : 'valley',
    workspaceId = km?.workspaceId ?? 'valley-workspace';
  const asset = km?.asset ?? {
    id: 'valley-source',
    name: 'Restoring the Valley — Documentary Episode',
    durationMs: 516000,
    thumbnail: null,
    playableUrl: null,
  };
  const catalog: Record<string, Source> = {};
  const add = (
    sid: string,
    kind: Source['kind'],
    text: string,
    start: number,
    end: number,
    available = true,
    snapshotOnly = true,
  ) => {
    catalog[sid] = {
      id: sid,
      kind,
      summary: text,
      revision: 1,
      available,
      review: 'illustrative',
      range: { startMs: start, endMs: end },
      workspaceId,
      assetId: asset.id,
      projectId: id,
      title: sid,
      owner: kind === 'script' ? 'Illustrative Script snapshot' : kind + ' fixture',
      href: hrefs[kind] ?? '',
      classification: 'Observed',
      snapshotOnly,
    };
    return sid;
  };
  if (km)
    for (const s of Object.values(km.records))
      catalog[s.id] = {
        ...copy(s),
        projectId: id,
        title: s.id,
        owner: 'Existing ' + s.kind + ' fixture',
        href: hrefs[s.kind] ?? '',
        classification: 'Observed',
        snapshotOnly: false,
      };
  const texts = technical
    ? [
        'سنشرح التفويض الذكي وحدود الأدلة — Intelligent delegation begins with a defined task.',
        repeatedTask,
        'Therefore, delegation is certain to increase productivity in every workflow.',
        repeatedTask,
        'A pilot is a useful starting point, not a general guarantee.',
        'Review the task, the evidence and the limits before scaling.',
      ]
    : [
        'We will return to whether restoration can endure through a dry season.',
        repeated,
        'Therefore, the project is certain to succeed in restoring the ecosystem.',
        repeated,
        'The next step is to scale the approach to the upper watershed.',
        'The valley story remains open; the next season will test the approach.',
      ];
  const bounds = [
    [0, 90000],
    [90000, 260000],
    [260000, 415000],
    [415000, 450000],
    [450000, 490000],
    [490000, 516000],
  ];
  const units: Unit[] = texts.map((text, i) => {
    const [start, end] = bounds[i],
      prefix = id + '-',
      t = add(prefix + 't' + (i + 1), 'transcript', text, start, end),
      b = add(prefix + 'beat' + (i + 1), 'beat', 'Illustrative beat ' + (i + 1), start, end),
      s = add(prefix + 'scene' + (i + 1), 'scene', 'Illustrative scene ' + (i + 1), start, end);
    return {
      id: prefix + 'section' + (i + 1),
      title: [
        'Opening promise',
        'Observation',
        'Causal conclusion',
        'Field method',
        'Scaling plan',
        'Closing reflection',
      ][i],
      text,
      anchorIds: [t, b, s],
      beatId: b,
      sceneId: s,
      range: { startMs: start, endMs: end },
      requiredContextIds: [],
      setupRequiresPayoff: i === 0,
      payoffId: '',
      bridgeRequired: i === 2,
      bridgePresent: false,
      certainty: i === 2 ? 'unqualified' : 'unspecified',
      entity:
        i === 1 || i === 5
          ? {
              id: 'narrator',
              attribute: 'stated role',
              value: i === 1 ? 'observer' : 'project lead',
            }
          : null,
    };
  });
  const before = add(
    id + '-before',
    'transcript',
    technical
      ? 'The pilot measured a task-specific change.'
      : 'The team observes a rapid decline in water levels across the valley.',
    358000,
    380000,
  );
  const flagged = add(id + '-flagged', 'transcript', texts[2], 380000, 392000);
  const after = add(id + '-after', 'transcript', texts[4], 392000, 415000);
  add(
    id + '-field',
    'evidence',
    'Illustrative field notes describe observations, with no independent causal validation.',
    358000,
    415000,
  );
  add(id + '-missing', 'transcript', 'Unavailable preceding explanation.', 250000, 260000, false);
  units[2].anchorIds.push(before, flagged, after, id + '-field');
  if (km) {
    const moment = km.moments.find((m) => m.status === 'approved');
    if (moment) {
      const momentRef = add(
        moment.id,
        'moment',
        moment.meaning,
        moment.range.startMs,
        moment.range.endMs,
        true,
        false,
      );
      units[2].anchorIds.push(
        momentRef,
        ...Object.keys(moment.refs).filter((ref) => catalog[ref]?.available),
      );
    }
  }
  units[4].requiredContextIds = [id + '-missing'];
  const r: Revision = {
    id: id + '-r1',
    label: 'Source r1 · supplied fixture',
    projectId: id,
    workspaceId,
    asset,
    catalog,
    units,
    sandbox: false,
    origin: technical
      ? 'Existing VSA source catalog plus explicitly illustrative script snapshots'
      : 'Fictional documentary transcript and editorial snapshots',
  };
  const r0 = copy(r);
  r0.id = id + '-r0';
  r0.label = 'Source r0 · earlier fixture';
  const r2 = copy(r);
  r2.id = id + '-r2';
  r2.label = 'Source r2 · changed claim';
  r2.catalog[flagged].revision = 2;
  r2.catalog[flagged].summary = technical
    ? 'The pilot suggests a productivity gain for the observed task. Other workflows still require testing.'
    : 'The project may improve local conditions; further measurement is required.';
  r2.units[2].text = r2.catalog[flagged].summary;
  r2.catalog[id + '-t3'].summary = r2.catalog[flagged].summary;
  r2.catalog[id + '-t3'].revision = 2;
  const d: Data = {
    id,
    title: technical
      ? 'Virtual Assistant Systems — Technical explainer'
      : 'Restoring the Valley — Documentary Episode',
    workspaceId,
    currentRevisionId: r.id,
    revisions: { [r0.id]: r0, [r.id]: r, [r2.id]: r2 },
    findings: [],
    hypotheses: [],
    dependencies: [],
    repairs: [],
    events: [],
    intents: [],
    debt: [],
    receipts: [],
    regressions: [],
    handoffs: [],
    runs: [],
    serial: 100,
  };
  const titles = [
    'Unsupported causal bridge',
    'Setup without payoff',
    'Repeated explanation',
    'Delayed context',
    'Claim stronger than source',
    'Weak transition into evidence',
    'Character/voice inconsistency',
  ];
  const targets = [2, 0, 1, 2, 2, 4, 5],
    cats: Finding['category'][] = [
      'coherence',
      'structure',
      'clarity',
      'clarity',
      'source-context',
      'coherence',
      'continuity',
    ];
  const statuses: Finding['status'][] = [
    'suspected',
    'confirmed',
    'confirmed',
    'intentional-exception',
    'suspected',
    'dismissed',
    'reopened',
  ];
  titles.forEach((title, i) => {
    const u = units[targets[i]],
      fid = 'DI-' + (421 + i).toString().padStart(5, '0'),
      refs = i === 5 ? [...u.anchorIds, id + '-missing'] : copy(u.anchorIds);
    const f: Finding = {
      id: fid,
      workspaceId,
      projectId: id,
      targetRevisionId: i === 6 ? r0.id : r.id,
      category: cats[i],
      title,
      explanation: [
        'The conclusion extends beyond the observation without an explicit causal link.',
        'The opening declares a payoff requirement with no linked payoff unit.',
        'The same full sentence appears in two editorial units.',
        'Context is deliberately withheld until the later explanation.',
        'The certainty of the conclusion exceeds the support represented in the field note.',
        'A surrounding explanation is unavailable, so transition adequacy cannot be assessed.',
        'The narrator has different declared roles in two fixture units.',
      ][i],
      severity: i === 0 || i === 4 ? 'high' : i === 2 ? 'low' : 'medium',
      evidenceStrength: i === 2 || i === 1 ? 'strong' : i === 5 ? 'unknown' : 'moderate',
      status: statuses[i],
      detectionBasis: [1, 2, 6].includes(i) ? 'deterministic-rule' : 'ai-hypothesis',
      sourceAnchorIds: refs,
      sourceVersions: Object.fromEntries(refs.map((x) => [x, catalog[x].revision])),
      targetEntityId: u.id,
      ruleKey:
        i === 0
          ? 'QA09:' + u.id
          : i === 1
            ? 'QA02:' + u.id
            : i === 2
              ? 'QA03:' + units[1].id + ':' + units[3].id
              : i === 4
                ? 'QA10:' + u.id
                : i === 5
                  ? 'QA06:' + u.id
                  : i === 6
                    ? 'QA04:' + units[1].id + ':' + u.id
                    : '',
      issueKey: [
        'causal-bridge',
        'missing-payoff',
        'repeated-explanation',
        'delayed-context',
        'claim-support',
        'transition',
        'voice-attribute',
      ][i],
      affectedBeatIds: [u.beatId],
      affectedSceneIds: [u.sceneId],
      affectedScriptSectionIds: [u.id],
      hypothesisIds: [],
      linkedFindingIds: i === 0 ? ['DI-00425'] : [],
      repairProposalIds: [],
      ownerModule: 'Editorial · Narrative',
      reviewRevision: 1,
      context:
        i === 0 || i === 3 || i === 4
          ? [before, flagged, after]
          : [
              i === 5 ? id + '-missing' : (units[targets[i] - 1]?.anchorIds[0] ?? ''),
              u.anchorIds[0],
              units[targets[i] + 1]?.anchorIds[0] ?? '',
            ],
      uncertainties: [
        'Interpretation is editorial and may be intentional.',
        'No independent source verification is available.',
      ],
      complexity: i === 0 ? 'Moderate' : 'Small',
      classification: [1, 2, 6].includes(i) ? 'Observed' : 'Inferred',
      interpretation: title,
      remedy: i === 0 ? 'clarify transition' : 'review ' + title.toLowerCase(),
      origins: ['Authored diagnostic fixture'],
      basisGroup: 'fixture-editorial-review',
      lastReview: '2026-11-19T10:00:00.000Z',
      still: technical ? -1 : [0, 1, 2, 4, 3, 5, 1][i],
    };
    d.findings.push(f);
    ['Missing explanation', 'Deliberate reveal', 'Overstated wording']
      .slice(0, i === 0 ? 3 : 1)
      .forEach((name, j) => {
        const hid = fid + '-cause' + j;
        f.hypothesisIds.push(hid);
        d.hypotheses.push({
          id: hid,
          findingId: fid,
          title: name,
          rationale:
            j === 1
              ? 'Delayed information may serve a reveal; confirm the editorial intent.'
              : f.explanation,
          supportingAnchorIds: [f.context[1]],
          contradictingAnchorIds: j === 0 ? [f.context[2]] : [],
          status: j === 0 ? 'supported' : 'needs-evidence',
          reviewNote: '',
        });
      });
    [u.beatId, u.sceneId, u.id, 'voiceover', 'caption', 'storyboard'].forEach((target, j) =>
      d.dependencies.push({
        id: fid + '-dep' + j,
        findingId: fid,
        sourceEntityId: u.id,
        targetEntityId: target,
        targetLabel: j < 3 ? target : ['Voiceover', 'Caption', 'Storyboard'][j - 3],
        relation: j < 3 ? 'direct' : 'hypothesized',
        basis: j < 3 ? 'explicit-reference' : 'local-inference',
        explanation:
          j < 3
            ? 'Explicit fixture reference; this is not a live production record.'
            : 'Potential downstream effect; no linked production asset was supplied.',
      }),
    );
    const choices: Repair['strategy'][] =
      i === 0
        ? ['Clarify Transition', 'Qualify Claim', 'Add Setup Earlier']
        : i === 2
          ? ['Reduce Repetition']
          : i === 3
            ? ['Preserve Intentional Ambiguity']
            : i === 4
              ? ['Qualify Claim']
              : i === 5
                ? ['Restore Context']
                : ['Rewrite a Narrative Bridge'];
    for (const [j, strategy] of choices.entries()) {
      const p = makeRepair(d, f, j, strategy);
      d.repairs.push(p);
      f.repairProposalIds.push(p.id);
    }
  });
  d.intents.push({
    id: 'INT-fixture',
    findingId: 'DI-00424',
    intention: 'Delay the full explanation until the reveal.',
    rationale: 'Preserve curiosity while avoiding a factual change.',
    scope: units[2].id,
    owner: 'Editorial · Narrative',
    revisionId: r.id,
    reconsider: 'Revisit when the adjacent conclusion or reveal changes.',
  });
  d.debt.push({
    id: 'DEBT-fixture',
    findingId: 'DI-00425',
    ownerId: 'Research review',
    priority: 'high',
    rationale: 'The field note cannot establish causal support.',
    revisitCondition: 'Independent evidence becomes available.',
    targetRevisionId: r.id,
    status: 'awaiting-evidence',
  });
  d.debt.push({
    id: 'DEBT-deferred',
    findingId: 'DI-00427',
    ownerId: 'Continuity editor',
    priority: 'medium',
    rationale: 'Wait for the updated role description before comparing introductions.',
    revisitCondition: 'The next narrator credit or source revision becomes available.',
    targetRevisionId: r.id,
    status: 'deferred',
  });
  d.debt.push({
    id: 'DEBT-intent',
    findingId: 'DI-00424',
    ownerId: 'Editorial · Narrative',
    priority: 'medium',
    rationale: 'Accepted timing exception applies only to delayed context.',
    revisitCondition: 'Reveal order or adjacent claim changes.',
    targetRevisionId: r.id,
    status: 'intentional',
  });
  approveRepair(
    d,
    d.findings[2].repairProposalIds[0],
    'Fixture review approved this local wording proposal; no source change applied.',
  );
  simulate(d, d.findings[4].repairProposalIds[0]);
  return d;
}

export function createSessionDiagnostics(seed: {
  workspaceId: string;
  projectId: string;
  title: string;
}): Data {
  const revId = `${seed.projectId}-r1`;
  const r: Revision = {
    id: revId,
    label: 'Session Revision 1',
    projectId: seed.projectId,
    workspaceId: seed.workspaceId,
    asset: {
      id: `asset-${seed.projectId}`,
      name: seed.title,
      durationMs: 0,
      thumbnail: null,
      playableUrl: null,
    },
    catalog: {},
    units: [],
    sandbox: false,
    origin: 'Project session',
  };
  return {
    id: seed.projectId,
    title: seed.title,
    workspaceId: seed.workspaceId,
    currentRevisionId: revId,
    revisions: { [revId]: r },
    findings: [],
    hypotheses: [],
    dependencies: [],
    repairs: [],
    events: [],
    intents: [],
    debt: [],
    receipts: [],
    regressions: [],
    handoffs: [],
    runs: [],
    serial: 0,
  };
}
