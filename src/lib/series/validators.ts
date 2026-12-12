import type { ResearchState } from '../research/models';
import type {
  ContinuityIssue,
  EpisodeDependency,
  ReadinessAssessment,
  ResearchReference,
  ResearchReferenceInspection,
  SeriesState,
} from './models';

export const entityTables = {
  series: 'series',
  season: 'seasons',
  blueprint: 'blueprints',
  audience: 'audiences',
  promise: 'promises',
  bible: 'bibles',
  canon: 'canon',
  'editorial-rule': 'editorialRules',
  'visual-rule': 'visualRules',
  episode: 'episodes',
  'episode-beat': 'episodeBeats',
  thread: 'threads',
  beat: 'arcBeats',
  dependency: 'dependencies',
  setup: 'setups',
} as const;
export function inspectResearchReference(
  reference: ResearchReference,
  research: ResearchState,
): ResearchReferenceInspection {
  if (research.workspace.id !== (reference.workspaceId ?? 'vas-workspace'))
    return {
      reference: { ...reference },
      source: undefined,
      snapshot: undefined,
      claim: undefined,
      evidence: undefined,
      finding: undefined,
      citation: 'Citation unavailable',
      issues: ['Research reference belongs to another workspace.'],
      stale: false,
      readOnly: true,
    };
  const source = research.sources.find((item) => item.id === reference.sourceId),
    snapshot = research.snapshots.find((item) => item.id === reference.sourceSnapshotId),
    claim = research.claims.find((item) => item.id === reference.claimId),
    evidence = research.evidence.find((item) => item.id === reference.evidenceId),
    finding = research.findings.find((item) => item.id === reference.findingId);
  const issues: string[] = [];
  let stale = false;
  if (!source || source.projectId !== reference.researchProjectId)
    issues.push('Source is missing or belongs to another research project.');
  if (!snapshot || snapshot.sourceId !== source?.id || snapshot.immutable !== true)
    issues.push('Located immutable source snapshot is missing.');
  if (source && source.currentSnapshotId !== reference.sourceSnapshotId) {
    stale = true;
    issues.push('Source has a newer snapshot; review this historical reference.');
  }
  if (reference.claimId) {
    if (!claim || claim.projectId !== reference.researchProjectId)
      issues.push('Claim reference is missing or belongs to another project.');
    else {
      if (claim.revision !== reference.claimRevision) {
        stale = true;
        issues.push('Claim revision changed.');
      }
      if (claim.status !== 'supported') issues.push(`Claim support is ${claim.status}.`);
    }
  }
  if (reference.required && reference.claimId && !reference.evidenceId)
    issues.push('Required claim reference lacks located supporting evidence.');
  if (reference.evidenceId) {
    const span = research.spans.find((item) => item.id === evidence?.sourceSpanId);
    if (
      !evidence ||
      evidence.projectId !== reference.researchProjectId ||
      span?.snapshotId !== snapshot?.id
    )
      issues.push('Evidence does not resolve to the captured source snapshot.');
    else if (evidence.reviewStatus !== 'approved')
      issues.push(`Evidence review is ${evidence.reviewStatus}.`);
    if (
      reference.claimId &&
      !research.links.some(
        (link) =>
          link.claimId === reference.claimId &&
          link.evidenceId === reference.evidenceId &&
          link.relation === 'supports' &&
          link.reviewStatus === 'approved',
      )
    )
      issues.push('A reviewed supporting claim-to-evidence link is missing.');
  }
  if (reference.findingId) {
    if (!finding || finding.projectId !== reference.researchProjectId)
      issues.push('Finding reference is missing or belongs to another project.');
    else {
      if (finding.revision !== reference.findingRevision) {
        stale = true;
        issues.push('Finding revision changed.');
      }
      if (finding.reviewStatus !== 'approved') issues.push('Finding requires editorial review.');
    }
  }
  if (reference.reviewState !== 'reviewed' || !reference.reviewedAt)
    issues.push('Series reference review remains pending.');
  return {
    reference: { ...reference },
    source: source ? structuredClone(source) : undefined,
    snapshot: snapshot ? structuredClone(snapshot) : undefined,
    claim: claim ? structuredClone(claim) : undefined,
    evidence: evidence ? structuredClone(evidence) : undefined,
    finding: finding ? structuredClone(finding) : undefined,
    citation: source?.citation ?? 'Citation unavailable',
    issues,
    stale,
    readOnly: true,
  };
}
function issue(
  state: SeriesState,
  code: string,
  id: string,
  episodeIds: string[],
  title: string,
  explanation: string,
  severity: ContinuityIssue['severity'] = 'blocking',
  extra: Partial<ContinuityIssue> = {},
): ContinuityIssue {
  const episode = state.episodes.find((item) => episodeIds.includes(item.id));
  return {
    id: `${code}:${id}`,
    seriesId: episode?.seriesId ?? extra.seriesId ?? '',
    seasonId: episode?.seasonId ?? extra.seasonId ?? '',
    code,
    severity,
    title,
    explanation,
    episodeIds: [...new Set(episodeIds)],
    threadIds: [],
    canonEntryIds: [],
    researchReferenceIds: [],
    suggestedAction: 'Inspect the linked records and submit an explicit reviewed correction.',
    ...extra,
  };
}
function globalOrder(state: SeriesState, id: string) {
  const ep = state.episodes.find((item) => item.id === id);
  if (!ep) return -1;
  return (state.seasons.find((item) => item.id === ep.seasonId)?.order ?? 0) * 100000 + ep.order;
}
export function validateDependencyCandidate(
  state: SeriesState,
  candidate: EpisodeDependency,
): string[] {
  const from = state.episodes.find((item) => item.id === candidate.fromEpisodeId),
    to = state.episodes.find((item) => item.id === candidate.toEpisodeId),
    season = state.seasons.find((item) => item.id === candidate.seasonId);
  const errors: string[] = [];
  if (
    !from ||
    !to ||
    !season ||
    from.seriesId !== candidate.seriesId ||
    to.seriesId !== candidate.seriesId ||
    season.seriesId !== candidate.seriesId ||
    to.seasonId !== candidate.seasonId
  )
    errors.push(
      'Dependency endpoints must be canonical episodes in the same series and destination season.',
    );
  if (candidate.type !== 'prerequisite') return errors;
  if (from?.id === to?.id) errors.push('A hard prerequisite cannot point to itself.');
  const edges = state.dependencies.filter(
    (item) =>
      item.status === 'approved' && item.type === 'prerequisite' && item.id !== candidate.id,
  );
  const visit = (id: string, seen: Set<string>): boolean => {
    if (id === candidate.fromEpisodeId) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return edges
      .filter((edge) => edge.fromEpisodeId === id)
      .some((edge) => visit(edge.toEpisodeId, seen));
  };
  if (visit(candidate.toEpisodeId, new Set())) errors.push('Hard prerequisite cycle detected.');
  return [...new Set(errors)];
}
export function validateContinuity(
  state: SeriesState,
  research: ResearchState,
  seasonId?: string,
): ContinuityIssue[] {
  const issues: ContinuityIssue[] = [];
  for (const edge of state.dependencies.filter((item) => item.status === 'approved')) {
    for (const error of validateDependencyCandidate(state, edge))
      issues.push(
        issue(
          state,
          'dependency-invalid',
          edge.id,
          [edge.fromEpisodeId, edge.toEpisodeId],
          'Invalid prerequisite or reference',
          error,
        ),
      );
    if (
      edge.type === 'prerequisite' &&
      globalOrder(state, edge.fromEpisodeId) >= globalOrder(state, edge.toEpisodeId)
    )
      issues.push(
        issue(
          state,
          'prerequisite-order',
          edge.id,
          [edge.fromEpisodeId, edge.toEpisodeId],
          'Prerequisite follows its dependent',
          'Hard prerequisites must occur earlier in presentation order. Reordering preserved the relationship; review its placement.',
        ),
      );
  }
  for (const episode of state.episodes) {
    for (const id of episode.canonEntryIds) {
      const entry = state.canon.find(
        (item) => item.id === id && item.seriesId === episode.seriesId,
      );
      if (!entry || entry.approval !== 'approved' || entry.needsReview)
        issues.push(
          issue(
            state,
            'canon-review',
            `${episode.id}:${id}`,
            [episode.id],
            'Canon reference needs review',
            !entry
              ? 'The referenced definition is missing.'
              : `Canon approval is ${entry.approval}; review flag ${entry.needsReview}.`,
            'blocking',
            { canonEntryIds: [id] },
          ),
        );
      if (entry)
        for (const referenceId of entry.researchReferenceIds) {
          const reference = state.researchReferences.find((r) => r.id === referenceId);
          if (
            !reference ||
            (reference.required && inspectResearchReference(reference, research).issues.length)
          )
            issues.push(
              issue(
                state,
                'canon-research',
                `${episode.id}:${referenceId}`,
                [episode.id],
                'Canon research basis requires review',
                'The approved canon links a missing, stale or unreviewed Research reference.',
                'blocking',
                { canonEntryIds: [entry.id], researchReferenceIds: [referenceId] },
              ),
            );
        }
    }
    const promise = state.promises.find(
      (item) => item.seriesId === episode.seriesId && item.status === 'approved',
    );
    if (promise && episode.audienceLevel !== promise.audienceLevel)
      issues.push(
        issue(
          state,
          'audience-mismatch',
          episode.id,
          [episode.id],
          'Audience level differs from the approved promise',
          `Series expects ${promise.audienceLevel}; this episode is configured for ${episode.audienceLevel}.`,
          'warning',
        ),
      );
    const text =
      `${episode.title} ${episode.viewerPromise} ${episode.objective} ${episode.takeaway}`.toLowerCase();
    for (const entry of state.canon.filter(
      (item) =>
        item.seriesId === episode.seriesId &&
        item.approval === 'approved' &&
        item.normative === 'forbidden' &&
        item.type === 'prohibited-framing',
    ))
      if (
        [entry.title, ...entry.aliases].some(
          (term) => term.trim().length > 3 && text.includes(term.toLowerCase()),
        )
      )
        issues.push(
          issue(
            state,
            'forbidden-framing',
            `${episode.id}:${entry.id}`,
            [episode.id],
            'Approved editorial prohibition is used',
            'The episode text contains a phrase explicitly marked forbidden in the approved Bible.',
            'blocking',
            { canonEntryIds: [entry.id] },
          ),
        );
    if (episode.needsReview)
      issues.push(
        issue(
          state,
          episode.status === 'locked' ? 'locked-impact' : 'editorial-impact',
          episode.id,
          [episode.id],
          episode.status === 'locked'
            ? 'Locked content is affected by a change'
            : 'Episode has an unresolved change impact',
          'A recorded editorial change affects this plan. Review it explicitly; no downstream text was rewritten.',
        ),
      );
    const refs = episode.researchReferenceIds.map((id) =>
      state.researchReferences.find((item) => item.id === id),
    );
    for (const [index, reference] of refs.entries()) {
      if (!reference) {
        issues.push(
          issue(
            state,
            'research-missing',
            `${episode.id}:${index}`,
            [episode.id],
            'Required research reference is missing',
            'Relink a canonical Research Lab record.',
          ),
        );
        continue;
      }
      const inspection = inspectResearchReference(reference, research);
      if (reference.required && inspection.issues.length)
        issues.push(
          issue(
            state,
            inspection.stale ? 'research-stale' : 'research-review',
            `${episode.id}:${reference.id}`,
            [episode.id],
            'Research reference requires review',
            inspection.issues.join(' '),
            'blocking',
            { researchReferenceIds: [reference.id] },
          ),
        );
    }
    for (const claimId of episode.requiredClaimIds)
      if (!refs.some((reference) => reference?.claimId === claimId && reference.required))
        issues.push(
          issue(
            state,
            'required-claim',
            `${episode.id}:${claimId}`,
            [episode.id],
            'Required claim is not linked',
            'Source counts do not replace a canonical claim reference.',
          ),
        );
  }
  for (const link of state.setups) {
    const setup = state.arcBeats.find((item) => item.id === link.setupBeatId),
      payoff = state.arcBeats.find((item) => item.id === link.payoffBeatId);
    const episodes = [setup?.episodeId, payoff?.episodeId].filter((id): id is string =>
      Boolean(id),
    );
    if (!setup || setup.type !== 'setup' || setup.threadId !== link.threadId)
      issues.push(
        issue(
          state,
          'setup-missing',
          link.id,
          episodes,
          'Setup beat is missing or invalid',
          'Setup links must identify an actual setup beat in the linked thread.',
          'blocking',
          { seriesId: link.seriesId, seasonId: link.seasonId, threadIds: [link.threadId] },
        ),
      );
    if (!payoff) {
      issues.push(
        issue(
          state,
          link.payoffBeatId ? 'payoff-missing' : 'payoff-open',
          link.id,
          episodes,
          'Setup has no resolved payoff',
          link.payoffBeatId
            ? 'The payoff beat reference does not exist.'
            : 'This narrative promise is intentionally still open and needs a planned payoff.',
          link.payoffBeatId || link.status === 'resolved' ? 'blocking' : 'warning',
          { seriesId: link.seriesId, seasonId: link.seasonId, threadIds: [link.threadId] },
        ),
      );
      continue;
    }
    if (payoff.threadId !== link.threadId || !['payoff', 'resolution'].includes(payoff.type))
      issues.push(
        issue(
          state,
          'payoff-type',
          link.id,
          episodes,
          'Payoff beat does not match its thread',
          'Select an explicit payoff or resolution beat from the same thread.',
          'blocking',
          { threadIds: [link.threadId] },
        ),
      );
    if (
      setup &&
      globalOrder(state, payoff.episodeId) <= globalOrder(state, setup.episodeId) &&
      !(
        link.nonlinearReviewed &&
        link.reviewStatus === 'approved' &&
        link.reviewRationale.trim().length >= 12
      )
    )
      issues.push(
        issue(
          state,
          'payoff-order',
          link.id,
          episodes,
          'Payoff precedes its setup',
          'Record an explicitly reviewed nonlinear relationship with a rationale, or change the order.',
          'blocking',
          { threadIds: [link.threadId] },
        ),
      );
  }
  for (const entry of state.canon.filter((item) => item.approval === 'approved'))
    for (const other of state.canon.filter(
      (item) =>
        item.id > entry.id && item.seriesId === entry.seriesId && item.approval === 'approved',
    ))
      if (
        entry.definition !== other.definition &&
        [entry.title, ...entry.aliases].some((term) =>
          [other.title, ...other.aliases].some(
            (value) => value.toLowerCase() === term.toLowerCase(),
          ),
        )
      )
        issues.push(
          issue(
            state,
            'terminology-overlap',
            `${entry.id}:${other.id}`,
            [...new Set([...entry.episodeIds, ...other.episodeIds])],
            'Approved terminology has overlapping definitions',
            'Matching titles or aliases have different definitions. This is an editorial review recommendation, not a semantic contradiction verdict.',
            'warning',
            { seriesId: entry.seriesId, canonEntryIds: [entry.id, other.id] },
          ),
        );
  return issues.filter(
    (item) =>
      !seasonId ||
      item.seasonId === seasonId ||
      item.episodeIds.some((id) =>
        state.episodes.some((episode) => episode.id === id && episode.seasonId === seasonId),
      ),
  );
}
export function assessEpisode(
  state: SeriesState,
  id: string,
  research: ResearchState,
  ancestors: Set<string> = new Set(),
): ReadinessAssessment {
  const episode = state.episodes.find((item) => item.id === id);
  if (!episode) throw new Error('Episode not found.');
  const visited = new Set(ancestors).add(id);
  const required = [
    'title',
    'centralQuestion',
    'viewerPromise',
    'objective',
    'takeaway',
    'narrativeFunction',
    'audienceLevel',
    'format',
    'opening',
    'resolution',
  ] as const;
  const missing = required.filter((key) => !episode[key].trim()).map(String);
  const issues = validateContinuity(state, research, episode.seasonId).filter((item) =>
    item.episodeIds.includes(id),
  );
  const evidenceReady =
    episode.requiredClaimIds.length > 0 &&
    episode.evidenceReview === 'approved' &&
    !issues.some((item) =>
      ['research-missing', 'research-stale', 'research-review', 'required-claim'].includes(
        item.code,
      ),
    );
  const prerequisites = state.dependencies.filter(
    (item) => item.status === 'approved' && item.type === 'prerequisite' && item.toEpisodeId === id,
  );
  const dependenciesReady =
    !issues.some(
      (item) =>
        item.severity === 'blocking' &&
        ['dependency-invalid', 'prerequisite-order'].includes(item.code),
    ) &&
    prerequisites.every((edge) =>
      state.episodes.some(
        (item) =>
          item.id === edge.fromEpisodeId &&
          ['ready-for-script', 'locked'].includes(item.status) &&
          !item.needsReview &&
          !visited.has(item.id) &&
          assessEpisode(state, item.id, research, visited).scriptEligible,
      ),
    );
  const canonReady = !issues.some(
    (item) =>
      item.severity === 'blocking' &&
      ['canon-review', 'canon-research', 'forbidden-framing'].includes(item.code),
  );
  const editorialReady = episode.editorialApproval === 'approved' && !episode.needsReview;
  const blockers = [
    ...missing.map((field) => `Complete ${field}.`),
    ...issues.filter((item) => item.severity === 'blocking').map((item) => item.title),
    ...(!evidenceReady ? ['Required evidence and reference reviews are incomplete.'] : []),
    ...(!dependenciesReady ? ['Required earlier episodes are not ready.'] : []),
    ...(!editorialReady ? ['Editorial approval or change review remains open.'] : []),
  ];
  return {
    episodeId: id,
    planning: { complete: required.length - missing.length, total: required.length, missing },
    evidenceReady,
    dependenciesReady,
    canonReady,
    editorialReady,
    scriptEligible: blockers.length === 0,
    issues,
    blockers: [...new Set(blockers)],
    assessedRevision: episode.revision,
  };
}
