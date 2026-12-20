import type { ResearchState } from '../research/models';
import type {
  ArcBeat,
  CanonEntry,
  ContinuityIssue,
  EpisodeConceptMapping,
  EpisodeDependency,
  EpisodePlan,
  ReadinessAssessment,
  ResearchReference,
  ResearchReferenceInspection,
  Season,
  SeriesState,
  SetupLinkClassification,
  SetupPayoffLink,
  ViewerEntryResult,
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

interface ResearchLookup {
  workspaceId: string;
  sources: Map<string, ResearchState['sources'][number]>;
  snapshots: Map<string, ResearchState['snapshots'][number]>;
  spans: Map<string, ResearchState['spans'][number]>;
  claims: Map<string, ResearchState['claims'][number]>;
  evidence: Map<string, ResearchState['evidence'][number]>;
  findings: Map<string, ResearchState['findings'][number]>;
  approvedSupportPairs: Set<string>;
}

function buildResearchLookup(research: ResearchState): ResearchLookup {
  const sources = new Map<string, ResearchState['sources'][number]>();
  for (const item of research.sources) sources.set(item.id, item);
  const snapshots = new Map<string, ResearchState['snapshots'][number]>();
  for (const item of research.snapshots) snapshots.set(item.id, item);
  const spans = new Map<string, ResearchState['spans'][number]>();
  for (const item of research.spans) spans.set(item.id, item);
  const claims = new Map<string, ResearchState['claims'][number]>();
  for (const item of research.claims) claims.set(item.id, item);
  const evidence = new Map<string, ResearchState['evidence'][number]>();
  for (const item of research.evidence) evidence.set(item.id, item);
  const findings = new Map<string, ResearchState['findings'][number]>();
  for (const item of research.findings) findings.set(item.id, item);
  const approvedSupportPairs = new Set<string>();
  for (const link of research.links) {
    if (link.relation === 'supports' && link.reviewStatus === 'approved') {
      approvedSupportPairs.add(`${link.claimId}::${link.evidenceId}`);
    }
  }
  return {
    workspaceId: research.workspace.id,
    sources,
    snapshots,
    spans,
    claims,
    evidence,
    findings,
    approvedSupportPairs,
  };
}

function inspectResearchReferenceIndexed(
  reference: ResearchReference,
  lookup: ResearchLookup,
  cloneOutput: boolean,
): ResearchReferenceInspection {
  if (lookup.workspaceId !== (reference.workspaceId ?? 'vas-workspace')) {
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
  }
  const source = lookup.sources.get(reference.sourceId),
    snapshot = lookup.snapshots.get(reference.sourceSnapshotId),
    claim = reference.claimId ? lookup.claims.get(reference.claimId) : undefined,
    evidence = reference.evidenceId ? lookup.evidence.get(reference.evidenceId) : undefined,
    finding = reference.findingId ? lookup.findings.get(reference.findingId) : undefined;
  const issues: string[] = [];
  let stale = false;
  if (!source || source.projectId !== reference.researchProjectId)
    issues.push('Source is missing or belongs to another research project.');
  if (!snapshot || snapshot.sourceId !== source?.id || snapshot.immutable !== true)
    issues.push('Located immutable source snapshot is missing.');
  if (source && source.currentSnapshotId !== reference.sourceSnapshotId) {
    stale = true;
    issues.push(
      `Source snapshot ${reference.sourceSnapshotId} is stale; current snapshot is ${source.currentSnapshotId}. Review this historical reference.`,
    );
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
    const span = evidence ? lookup.spans.get(evidence.sourceSpanId) : undefined;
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
      !lookup.approvedSupportPairs.has(`${reference.claimId}::${reference.evidenceId}`)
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
    source: source ? (cloneOutput ? structuredClone(source) : source) : undefined,
    snapshot: snapshot ? (cloneOutput ? structuredClone(snapshot) : snapshot) : undefined,
    claim: claim ? (cloneOutput ? structuredClone(claim) : claim) : undefined,
    evidence: evidence ? (cloneOutput ? structuredClone(evidence) : evidence) : undefined,
    finding: finding ? (cloneOutput ? structuredClone(finding) : finding) : undefined,
    citation: source?.citation ?? 'Citation unavailable',
    issues,
    stale,
    readOnly: true,
  };
}

export function inspectResearchReference(
  reference: ResearchReference,
  research: ResearchState,
): ResearchReferenceInspection {
  return inspectResearchReferenceIndexed(reference, buildResearchLookup(research), true);
}

interface StateLookup {
  seasons: Map<string, Season>;
  episodes: Map<string, EpisodePlan>;
  canon: Map<string, CanonEntry>;
  refs: Map<string, ResearchReference>;
  arcBeats: Map<string, ArcBeat>;
  approvedPromisesBySeries: Map<string, SeriesState['promises'][number]>;
  forbiddenBySeries: Map<string, CanonEntry[]>;
  approvedPrereqsFrom: Map<string, EpisodeDependency[]>;
  approvedPrereqsTo: Map<string, EpisodeDependency[]>;
  activeDepsByKey: Map<string, EpisodeDependency[]>;
}

function buildStateLookup(state: SeriesState): StateLookup {
  const seasons = new Map<string, Season>();
  for (const item of state.seasons) seasons.set(item.id, item);
  const episodes = new Map<string, EpisodePlan>();
  for (const item of state.episodes) episodes.set(item.id, item);
  const canon = new Map<string, CanonEntry>();
  const forbiddenBySeries = new Map<string, CanonEntry[]>();
  for (const item of state.canon) {
    canon.set(item.id, item);
    if (
      item.approval === 'approved' &&
      item.normative === 'forbidden' &&
      item.type === 'prohibited-framing'
    ) {
      const list = forbiddenBySeries.get(item.seriesId) ?? [];
      list.push(item);
      forbiddenBySeries.set(item.seriesId, list);
    }
  }
  const refs = new Map<string, ResearchReference>();
  for (const item of state.researchReferences) refs.set(item.id, item);
  const arcBeats = new Map<string, ArcBeat>();
  for (const item of state.arcBeats) arcBeats.set(item.id, item);
  const approvedPromisesBySeries = new Map<string, SeriesState['promises'][number]>();
  for (const item of state.promises) {
    if (item.status === 'approved' && !approvedPromisesBySeries.has(item.seriesId)) {
      approvedPromisesBySeries.set(item.seriesId, item);
    }
  }
  const approvedPrereqsFrom = new Map<string, EpisodeDependency[]>();
  const approvedPrereqsTo = new Map<string, EpisodeDependency[]>();
  const activeDepsByKey = new Map<string, EpisodeDependency[]>();
  for (const edge of state.dependencies) {
    if (edge.status !== 'withdrawn') {
      const key = `${edge.fromEpisodeId}::${edge.toEpisodeId}::${edge.type}`;
      const list = activeDepsByKey.get(key) ?? [];
      list.push(edge);
      activeDepsByKey.set(key, list);
    }
    if (edge.status === 'approved' && edge.type === 'prerequisite') {
      const fromList = approvedPrereqsFrom.get(edge.fromEpisodeId) ?? [];
      fromList.push(edge);
      approvedPrereqsFrom.set(edge.fromEpisodeId, fromList);
      const toList = approvedPrereqsTo.get(edge.toEpisodeId) ?? [];
      toList.push(edge);
      approvedPrereqsTo.set(edge.toEpisodeId, toList);
    }
  }
  return {
    seasons,
    episodes,
    canon,
    refs,
    arcBeats,
    approvedPromisesBySeries,
    forbiddenBySeries,
    approvedPrereqsFrom,
    approvedPrereqsTo,
    activeDepsByKey,
  };
}

function makeIssue(
  lookup: StateLookup,
  code: string,
  id: string,
  episodeIds: string[],
  title: string,
  explanation: string,
  severity: ContinuityIssue['severity'] = 'blocking',
  extra: Partial<ContinuityIssue> = {},
): ContinuityIssue {
  let episode: EpisodePlan | undefined;
  for (const epId of episodeIds) {
    episode = lookup.episodes.get(epId);
    if (episode) break;
  }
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

function globalOrderIndexed(lookup: StateLookup, id: string) {
  const ep = lookup.episodes.get(id);
  if (!ep) return -1;
  return (lookup.seasons.get(ep.seasonId)?.order ?? 0) * 100000 + ep.order;
}

function validateDependencyCandidateIndexed(
  lookup: StateLookup,
  candidate: EpisodeDependency,
): string[] {
  const from = lookup.episodes.get(candidate.fromEpisodeId),
    to = lookup.episodes.get(candidate.toEpisodeId),
    season = lookup.seasons.get(candidate.seasonId);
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
  if (from && to && from.id === to.id)
    errors.push('An episode relationship cannot point to itself.');
  const dupKey = `${candidate.fromEpisodeId}::${candidate.toEpisodeId}::${candidate.type}`;
  const existing = lookup.activeDepsByKey.get(dupKey) ?? [];
  if (existing.some((item) => item.id !== candidate.id)) {
    errors.push(
      'An active or pending relationship with the same episodes and type already exists.',
    );
  }
  if (candidate.type !== 'prerequisite') return [...new Set(errors)];
  const visit = (id: string, seen: Set<string>): boolean => {
    if (id === candidate.fromEpisodeId) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    const outgoing = lookup.approvedPrereqsFrom.get(id);
    if (!outgoing) return false;
    for (const edge of outgoing) {
      if (edge.id !== candidate.id && visit(edge.toEpisodeId, seen)) return true;
    }
    return false;
  };
  if (visit(candidate.toEpisodeId, new Set())) errors.push('Hard prerequisite cycle detected.');
  return [...new Set(errors)];
}

export function validateDependencyCandidate(
  state: SeriesState,
  candidate: EpisodeDependency,
): string[] {
  return validateDependencyCandidateIndexed(buildStateLookup(state), candidate);
}

export function classifySetupLink(
  state: Pick<SeriesState, 'arcBeats' | 'episodes' | 'seasons'>,
  link: SetupPayoffLink,
): SetupLinkClassification {
  const setup = state.arcBeats.find((item) => item.id === link.setupBeatId);
  const payoff = link.payoffBeatId
    ? state.arcBeats.find((item) => item.id === link.payoffBeatId)
    : undefined;
  if (!setup || setup.type !== 'setup' || setup.threadId !== link.threadId) {
    return 'broken-reference';
  }
  if (!link.payoffBeatId) {
    return link.status === 'resolved' ? 'broken-reference' : 'open-question';
  }
  if (
    !payoff ||
    payoff.threadId !== link.threadId ||
    !['payoff', 'resolution'].includes(payoff.type)
  ) {
    return 'broken-reference';
  }
  if (
    payoff.approval === 'approved' &&
    link.reviewStatus === 'approved' &&
    link.status === 'resolved'
  ) {
    return 'approved-resolution';
  }
  return 'linked-draft';
}

const forbiddenCheckedFields: {
  key: keyof Pick<
    EpisodePlan,
    | 'title'
    | 'viewerPromise'
    | 'objective'
    | 'takeaway'
    | 'centralQuestion'
    | 'opening'
    | 'resolution'
  >;
  label: string;
}[] = [
  { key: 'title', label: 'Title' },
  { key: 'centralQuestion', label: 'Central question' },
  { key: 'viewerPromise', label: 'Viewer promise' },
  { key: 'objective', label: 'Objective' },
  { key: 'takeaway', label: 'Takeaway' },
  { key: 'opening', label: 'Opening' },
  { key: 'resolution', label: 'Resolution' },
];

function findForbiddenMatch(episode: EpisodePlan, entry: CanonEntry) {
  const terms = [entry.title, ...entry.aliases].filter((term) => term.trim().length > 3);
  for (const field of forbiddenCheckedFields) {
    const raw = episode[field.key];
    if (!raw) continue;
    const lower = raw.toLowerCase();
    for (const term of terms) {
      if (lower.includes(term.toLowerCase())) {
        return { field: field.label, term, excerpt: raw };
      }
    }
  }
  return null;
}

function validateContinuityIndexed(
  state: SeriesState,
  stateLookup: StateLookup,
  researchLookup: ResearchLookup,
  refCache: Map<string, ResearchReferenceInspection>,
  seasonId?: string,
): ContinuityIssue[] {
  const inspectRef = (ref: ResearchReference) => {
    let cached = refCache.get(ref.id);
    if (!cached) {
      cached = inspectResearchReferenceIndexed(ref, researchLookup, false);
      refCache.set(ref.id, cached);
    }
    return cached;
  };
  const issues: ContinuityIssue[] = [];
  for (const edge of state.dependencies) {
    if (edge.status !== 'approved') continue;
    for (const error of validateDependencyCandidateIndexed(stateLookup, edge))
      issues.push(
        makeIssue(
          stateLookup,
          'dependency-invalid',
          edge.id,
          [edge.fromEpisodeId, edge.toEpisodeId],
          'Invalid prerequisite or reference',
          error,
          'blocking',
          {
            whyItMatters:
              'Invalid or cyclic dependencies break ordering guarantees and block downstream script handoff.',
            evidenceLocation: `Dependency ${edge.id}`,
          },
        ),
      );
    if (
      edge.type === 'prerequisite' &&
      globalOrderIndexed(stateLookup, edge.fromEpisodeId) >=
        globalOrderIndexed(stateLookup, edge.toEpisodeId)
    ) {
      const fromEp = stateLookup.episodes.get(edge.fromEpisodeId);
      const toEp = stateLookup.episodes.get(edge.toEpisodeId);
      issues.push(
        makeIssue(
          stateLookup,
          'prerequisite-order',
          edge.id,
          [edge.fromEpisodeId, edge.toEpisodeId],
          'Prerequisite follows its dependent',
          `${fromEp?.title ?? edge.fromEpisodeId} must precede ${toEp?.title ?? edge.toEpisodeId} in presentation order. Reordering preserved the relationship; review its placement.`,
          'blocking',
          {
            whyItMatters:
              'Viewers encounter the dependent episode before the required earlier explanation.',
            evidenceLocation: `Approved prerequisite ${edge.id}`,
            suggestedAction:
              'Reorder episodes in Series Builder or review the prerequisite link in Dependencies.',
          },
        ),
      );
    }
  }
  for (const episode of state.episodes) {
    for (const id of episode.canonEntryIds) {
      const entry = stateLookup.canon.get(id);
      const validEntry = entry && entry.seriesId === episode.seriesId ? entry : undefined;
      if (!validEntry || validEntry.approval !== 'approved' || validEntry.needsReview)
        issues.push(
          makeIssue(
            stateLookup,
            'canon-review',
            `${episode.id}:${id}`,
            [episode.id],
            'Canon reference needs review',
            !validEntry
              ? 'The referenced definition is missing.'
              : `${validEntry.title} (${validEntry.id}) has approval "${validEntry.approval}" and review flag ${validEntry.needsReview}.`,
            'blocking',
            {
              canonEntryIds: [id],
              whyItMatters:
                'Episodes relying on unapproved or modified canon risk inconsistent terminology.',
              evidenceLocation: `Series Bible · ${id}`,
              suggestedAction: 'Open Series Bible to inspect and review the linked canon entry.',
            },
          ),
        );
      if (validEntry) {
        for (const referenceId of validEntry.researchReferenceIds) {
          const reference = stateLookup.refs.get(referenceId);
          if (!reference || (reference.required && inspectRef(reference).issues.length))
            issues.push(
              makeIssue(
                stateLookup,
                'canon-research',
                `${episode.id}:${referenceId}`,
                [episode.id],
                'Canon research basis requires review',
                `Approved canon "${validEntry.title}" links a missing, stale or unreviewed Research reference (${referenceId}).`,
                'blocking',
                {
                  canonEntryIds: [validEntry.id],
                  researchReferenceIds: [referenceId],
                  whyItMatters:
                    'Shared definitions must remain traceable to current reviewed Research Lab snapshots.',
                  evidenceLocation: `Research reference ${referenceId}`,
                  suggestedAction:
                    'Inspect the linked source snapshot in Research Lab and record a reference review.',
                },
              ),
            );
        }
      }
    }
    const promise = stateLookup.approvedPromisesBySeries.get(episode.seriesId);
    if (promise && episode.audienceLevel !== promise.audienceLevel)
      issues.push(
        makeIssue(
          stateLookup,
          'audience-mismatch',
          episode.id,
          [episode.id],
          'Audience level differs from the approved promise',
          `Series expects ${promise.audienceLevel}; this episode is configured for ${episode.audienceLevel}.`,
          'warning',
          {
            whyItMatters:
              'Assumed prior knowledge may exceed the season promise without an explicit bridge.',
            evidenceLocation: `Series Promise (${promise.id}) vs ${episode.id}`,
            suggestedAction:
              'Confirm the step up in audience level or add an explicit recap bridge in Builder.',
          },
        ),
      );
    const forbiddenEntries = stateLookup.forbiddenBySeries.get(episode.seriesId);
    if (forbiddenEntries) {
      for (const entry of forbiddenEntries) {
        const match = findForbiddenMatch(episode, entry);
        if (match)
          issues.push(
            makeIssue(
              stateLookup,
              'forbidden-framing',
              `${episode.id}:${entry.id}`,
              [episode.id],
              'Approved editorial prohibition is used',
              `Episode ${match.field} contains forbidden framing "${match.term}" from approved Bible rule "${entry.title}": "${match.excerpt}"`,
              'blocking',
              {
                canonEntryIds: [entry.id],
                matchedField: match.field,
                matchedExcerpt: match.excerpt,
                whyItMatters:
                  'Approved prohibitions in the Series Bible remain binding even when the entry itself is approved.',
                evidenceLocation: `${episode.id} · ${match.field} ↔ Bible ${entry.id}`,
                suggestedAction:
                  'Revise the episode wording via a reviewed proposal or revisit the Bible rule.',
              },
            ),
          );
      }
    }
    if (episode.needsReview)
      issues.push(
        makeIssue(
          stateLookup,
          episode.status === 'locked' ? 'locked-impact' : 'editorial-impact',
          episode.id,
          [episode.id],
          episode.status === 'locked'
            ? 'Locked content is affected by a change'
            : 'Episode has an unresolved change impact',
          'A recorded editorial change affects this plan. Review it explicitly; no downstream text was rewritten.',
          'blocking',
          {
            whyItMatters:
              episode.status === 'locked'
                ? 'Locked content was preserved intact, but an upstream change may affect what this episode relies on.'
                : 'Upstream changes can invalidate assumptions or downstream handoffs until explicitly reviewed.',
            evidenceLocation: `Episode ${episode.id} (r${episode.revision})`,
            suggestedAction:
              episode.status === 'locked'
                ? 'Inspect the upstream change impact; unlock with a reason only if revisions are needed.'
                : 'Review the upstream change and propose an update or clear the review flag via proposal.',
          },
        ),
      );
    const refs = episode.researchReferenceIds.map((id) => stateLookup.refs.get(id));
    for (const [index, reference] of refs.entries()) {
      if (!reference) {
        issues.push(
          makeIssue(
            stateLookup,
            'research-missing',
            `${episode.id}:${index}`,
            [episode.id],
            'Required research reference is missing',
            'Relink a canonical Research Lab record.',
            'blocking',
            {
              whyItMatters: 'Claims cannot be verified without a canonical Research Lab reference.',
              evidenceLocation: `Episode ${episode.id}`,
              suggestedAction: 'Link a located Research Lab finding in Episode Planner.',
            },
          ),
        );
        continue;
      }
      const inspection = inspectRef(reference);
      if (reference.required && inspection.issues.length)
        issues.push(
          makeIssue(
            stateLookup,
            inspection.stale ? 'research-stale' : 'research-review',
            `${episode.id}:${reference.id}`,
            [episode.id],
            'Research reference requires review',
            inspection.issues.join(' '),
            'blocking',
            {
              researchReferenceIds: [reference.id],
              whyItMatters: inspection.stale
                ? 'The captured source or claim version predates Research Lab updates; downstream episodes depending on this episode are also blocked.'
                : 'Unreviewed or unsupported evidence cannot authorize a Script handoff.',
              evidenceLocation: `${reference.sourceId} · snapshot ${reference.sourceSnapshotId}${reference.claimId ? ` · claim ${reference.claimId}` : ''}`,
              suggestedAction:
                'Open the exact reference to compare captured vs current Research Lab snapshots.',
            },
          ),
        );
    }
    for (const claimId of episode.requiredClaimIds)
      if (!refs.some((reference) => reference?.claimId === claimId && reference.required))
        issues.push(
          makeIssue(
            stateLookup,
            'required-claim',
            `${episode.id}:${claimId}`,
            [episode.id],
            'Required claim is not linked',
            'Source counts do not replace a canonical claim reference.',
            'blocking',
            {
              whyItMatters:
                'Every declared required claim must point to located supporting evidence.',
              evidenceLocation: `Claim ${claimId} in ${episode.id}`,
              suggestedAction: 'Link a reviewed Research Lab reference supporting this claim ID.',
            },
          ),
        );
  }
  for (const link of state.setups) {
    const setup = stateLookup.arcBeats.get(link.setupBeatId),
      payoff = link.payoffBeatId ? stateLookup.arcBeats.get(link.payoffBeatId) : undefined;
    const episodes = [setup?.episodeId, payoff?.episodeId].filter((id): id is string =>
      Boolean(id),
    );
    if (!setup || setup.type !== 'setup' || setup.threadId !== link.threadId)
      issues.push(
        makeIssue(
          stateLookup,
          'setup-missing',
          link.id,
          episodes,
          'Setup beat is missing or invalid',
          'Setup links must identify an actual setup beat in the linked thread.',
          'blocking',
          {
            seriesId: link.seriesId,
            seasonId: link.seasonId,
            threadIds: [link.threadId],
            whyItMatters: 'Broken beat references sever thread traceability across episodes.',
            evidenceLocation: `Setup link ${link.id}`,
          },
        ),
      );
    if (!payoff) {
      issues.push(
        makeIssue(
          stateLookup,
          link.payoffBeatId ? 'payoff-missing' : 'payoff-open',
          link.id,
          episodes,
          'Setup has no resolved payoff',
          link.payoffBeatId
            ? `The payoff beat reference (${link.payoffBeatId}) does not exist.`
            : `This narrative promise ("${link.promise}") is intentionally still open and needs a planned payoff.`,
          link.payoffBeatId || link.status === 'resolved' ? 'blocking' : 'warning',
          {
            seriesId: link.seriesId,
            seasonId: link.seasonId,
            threadIds: [link.threadId],
            whyItMatters: link.payoffBeatId
              ? 'The referenced payoff beat was removed or never existed.'
              : 'Viewers receive a setup question without a scheduled resolution.',
            evidenceLocation: `Thread ${link.threadId} · ${link.setupBeatId}`,
            suggestedAction:
              'Propose a payoff or resolution beat in the same thread and review both the beat and link.',
          },
        ),
      );
      continue;
    }
    if (payoff.threadId !== link.threadId || !['payoff', 'resolution'].includes(payoff.type))
      issues.push(
        makeIssue(
          stateLookup,
          'payoff-type',
          link.id,
          episodes,
          'Payoff beat does not match its thread',
          'Select an explicit payoff or resolution beat from the same thread.',
          'blocking',
          {
            threadIds: [link.threadId],
            whyItMatters:
              'Matching labels across different threads do not resolve a setup promise.',
            evidenceLocation: `Setup link ${link.id} → ${payoff.id}`,
          },
        ),
      );
    if (
      setup &&
      globalOrderIndexed(stateLookup, payoff.episodeId) <=
        globalOrderIndexed(stateLookup, setup.episodeId) &&
      !(
        link.nonlinearReviewed &&
        link.reviewStatus === 'approved' &&
        link.reviewRationale.trim().length >= 12
      )
    )
      issues.push(
        makeIssue(
          stateLookup,
          'payoff-order',
          link.id,
          episodes,
          'Payoff precedes its setup',
          'Record an explicitly reviewed nonlinear relationship with a rationale, or change the order.',
          'blocking',
          {
            threadIds: [link.threadId],
            whyItMatters:
              'Viewers encounter the answer before the narrative setup unless an intentional nonlinear framing is reviewed.',
            evidenceLocation: `${setup.id} → ${payoff.id}`,
            suggestedAction:
              'Move the payoff after the setup or record a reviewed nonlinear exception (>= 12 chars).',
          },
        ),
      );
    if (
      payoff.threadId === link.threadId &&
      ['payoff', 'resolution'].includes(payoff.type) &&
      (payoff.approval !== 'approved' ||
        link.reviewStatus !== 'approved' ||
        link.status !== 'resolved')
    ) {
      issues.push(
        makeIssue(
          stateLookup,
          'payoff-draft',
          link.id,
          episodes,
          'Candidate payoff remains a draft',
          `Payoff beat "${payoff.title}" (${payoff.approval}) and link review (${link.reviewStatus}) are not both approved. Matching labels or draft links do not close the thread.`,
          'warning',
          {
            seriesId: link.seriesId,
            seasonId: link.seasonId,
            threadIds: [link.threadId],
            whyItMatters:
              'An unapproved draft answer must stay distinguishable from an approved resolution.',
            evidenceLocation: `${link.id} · beat ${payoff.id}`,
            suggestedAction:
              'Review and approve both the payoff beat and the setup/payoff relationship in Arc Timeline.',
          },
        ),
      );
    }
  }

  // O(C) terminology overlap index (grouped by series + normalized term/alias)
  const termBuckets = new Map<string, CanonEntry[]>();
  for (const entry of state.canon) {
    if (entry.approval !== 'approved') continue;
    const uniqueTerms = new Set(
      [entry.title, ...entry.aliases].map((t) => t.trim().toLowerCase()).filter(Boolean),
    );
    for (const term of uniqueTerms) {
      const bucketKey = `${entry.seriesId}::${term}`;
      const list = termBuckets.get(bucketKey) ?? [];
      list.push(entry);
      termBuckets.set(bucketKey, list);
    }
  }
  const seenOverlapPairs = new Set<string>();
  for (const [bucketKey, entries] of termBuckets) {
    if (entries.length < 2) continue;
    const matchedTerm = bucketKey.slice(bucketKey.indexOf('::') + 2);
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const a = entries[i].id < entries[j].id ? entries[i] : entries[j];
        const b = entries[i].id < entries[j].id ? entries[j] : entries[i];
        if (a.definition === b.definition) continue;
        const pairKey = `${a.id}:${b.id}`;
        if (seenOverlapPairs.has(pairKey)) continue;
        seenOverlapPairs.add(pairKey);
        issues.push(
          makeIssue(
            stateLookup,
            'terminology-overlap',
            pairKey,
            [...new Set([...a.episodeIds, ...b.episodeIds])],
            'Approved terminology has overlapping definitions',
            `Review suggestion: "${a.title}" and "${b.title}" share term/alias "${matchedTerm}" with different definitions. This is an editorial review recommendation, not a semantic contradiction verdict.`,
            'warning',
            {
              seriesId: a.seriesId,
              canonEntryIds: [a.id, b.id],
              matchedField: 'Title / Alias',
              matchedExcerpt: matchedTerm,
              whyItMatters:
                'Two approved definitions sharing the same term or alias can confuse writers across episodes.',
              evidenceLocation: `Series Bible · ${a.id} & ${b.id}`,
              suggestedAction:
                'Compare both entries in Series Bible and reconcile scope or wording through a reviewed proposal.',
            },
          ),
        );
      }
    }
  }

  if (!seasonId) return issues;
  const seasonEpisodeIds = new Set<string>();
  for (const ep of state.episodes) {
    if (ep.seasonId === seasonId) seasonEpisodeIds.add(ep.id);
  }
  return issues.filter(
    (item) => item.seasonId === seasonId || item.episodeIds.some((id) => seasonEpisodeIds.has(id)),
  );
}

const requiredEpisodeFields = [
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

export interface SeasonValidationContext {
  readonly seasonId: string | undefined;
  readonly issues: ContinuityIssue[];
  assess(episodeId: string, ancestors?: Set<string>): ReadinessAssessment;
  inspectReference(reference: ResearchReference): ResearchReferenceInspection;
}

export function createSeasonValidationContext(
  state: SeriesState,
  research: ResearchState,
  seasonId?: string,
): SeasonValidationContext {
  const stateLookup = buildStateLookup(state);
  const researchLookup = buildResearchLookup(research);
  const refCache = new Map<string, ResearchReferenceInspection>();
  const issues = validateContinuityIndexed(state, stateLookup, researchLookup, refCache, seasonId);
  const issuesByEpisode = new Map<string, ContinuityIssue[]>();
  for (const item of issues) {
    for (const epId of item.episodeIds) {
      const list = issuesByEpisode.get(epId) ?? [];
      list.push(item);
      issuesByEpisode.set(epId, list);
    }
  }
  // Cache for cross-season prerequisites if an approved prerequisite references another season
  const extraSeasonIssues = new Map<string, Map<string, ContinuityIssue[]>>();
  const issuesForEpisode = (episode: EpisodePlan): ContinuityIssue[] => {
    if (!seasonId || episode.seasonId === seasonId) {
      return issuesByEpisode.get(episode.id) ?? [];
    }
    let map = extraSeasonIssues.get(episode.seasonId);
    if (!map) {
      const seasonIssues = validateContinuityIndexed(
        state,
        stateLookup,
        researchLookup,
        refCache,
        episode.seasonId,
      );
      map = new Map();
      for (const item of seasonIssues) {
        for (const epId of item.episodeIds) {
          const list = map.get(epId) ?? [];
          list.push(item);
          map.set(epId, list);
        }
      }
      extraSeasonIssues.set(episode.seasonId, map);
    }
    return map.get(episode.id) ?? [];
  };

  const assessmentCache = new Map<string, ReadinessAssessment>();

  const assessInternal = (
    id: string,
    ancestors: Set<string>,
  ): { assessment: ReadinessAssessment; hitCycle: boolean } => {
    const episode = stateLookup.episodes.get(id);
    if (!episode) throw new Error('Episode not found.');
    if (ancestors.size === 0) {
      const cached = assessmentCache.get(id);
      if (cached) return { assessment: cached, hitCycle: false };
    }
    const visited = new Set(ancestors);
    visited.add(id);

    const missing = requiredEpisodeFields.filter((key) => !episode[key].trim()).map(String);
    const epIssues = issuesForEpisode(episode);
    const evidenceReady =
      episode.requiredClaimIds.length > 0 &&
      episode.evidenceReview === 'approved' &&
      !epIssues.some((item) =>
        ['research-missing', 'research-stale', 'research-review', 'required-claim'].includes(
          item.code,
        ),
      );
    const prerequisites = stateLookup.approvedPrereqsTo.get(id) ?? [];
    let hitCycle = false;
    let dependenciesReady = !epIssues.some(
      (item) =>
        item.severity === 'blocking' &&
        ['dependency-invalid', 'prerequisite-order'].includes(item.code),
    );
    if (dependenciesReady) {
      for (const edge of prerequisites) {
        const prereqEp = stateLookup.episodes.get(edge.fromEpisodeId);
        if (
          !prereqEp ||
          !['ready-for-script', 'locked'].includes(prereqEp.status) ||
          prereqEp.needsReview
        ) {
          dependenciesReady = false;
          break;
        }
        if (visited.has(prereqEp.id)) {
          hitCycle = true;
          dependenciesReady = false;
          break;
        }
        const cachedPrereq = assessmentCache.get(prereqEp.id);
        if (cachedPrereq) {
          if (!cachedPrereq.scriptEligible) {
            dependenciesReady = false;
            break;
          }
          continue;
        }
        const sub = assessInternal(prereqEp.id, visited);
        if (sub.hitCycle) hitCycle = true;
        if (!sub.assessment.scriptEligible) {
          dependenciesReady = false;
          break;
        }
      }
    }
    const canonReady = !epIssues.some(
      (item) =>
        item.severity === 'blocking' &&
        ['canon-review', 'canon-research', 'forbidden-framing'].includes(item.code),
    );
    const editorialReady = episode.editorialApproval === 'approved' && !episode.needsReview;
    const blockers = [
      ...missing.map((field) => `Complete ${field}.`),
      ...epIssues.filter((item) => item.severity === 'blocking').map((item) => item.title),
      ...(!evidenceReady ? ['Required evidence and reference reviews are incomplete.'] : []),
      ...(!dependenciesReady ? ['Required earlier episodes are not ready.'] : []),
      ...(!editorialReady ? ['Editorial approval or change review remains open.'] : []),
    ];
    const assessment: ReadinessAssessment = {
      episodeId: id,
      planning: {
        complete: requiredEpisodeFields.length - missing.length,
        total: requiredEpisodeFields.length,
        missing,
      },
      evidenceReady,
      dependenciesReady,
      canonReady,
      editorialReady,
      scriptEligible: blockers.length === 0,
      issues: epIssues,
      blockers: [...new Set(blockers)],
      assessedRevision: episode.revision,
    };
    if (!hitCycle) {
      assessmentCache.set(id, assessment);
    }
    return { assessment, hitCycle };
  };

  return {
    seasonId,
    issues,
    assess(episodeId: string, ancestors: Set<string> = new Set()) {
      return assessInternal(episodeId, ancestors).assessment;
    },
    inspectReference(reference: ResearchReference) {
      let cached = refCache.get(reference.id);
      if (!cached) {
        cached = inspectResearchReferenceIndexed(reference, researchLookup, false);
        refCache.set(reference.id, cached);
      }
      return cached;
    },
  };
}

export function validateContinuity(
  state: SeriesState,
  research: ResearchState,
  seasonId?: string,
): ContinuityIssue[] {
  return createSeasonValidationContext(state, research, seasonId).issues;
}

export function assessEpisode(
  state: SeriesState,
  id: string,
  research: ResearchState,
  ancestors: Set<string> = new Set(),
): ReadinessAssessment {
  const episode = state.episodes.find((item) => item.id === id);
  if (!episode) throw new Error('Episode not found.');
  return createSeasonValidationContext(state, research, episode.seasonId).assess(id, ancestors);
}

export function assessSeasonEpisodes(
  state: SeriesState,
  research: ResearchState,
  seasonId: string,
): Map<string, ReadinessAssessment> {
  const ctx = createSeasonValidationContext(state, research, seasonId);
  const result = new Map<string, ReadinessAssessment>();
  for (const episode of state.episodes) {
    if (episode.seasonId === seasonId) {
      result.set(episode.id, ctx.assess(episode.id));
    }
  }
  return result;
}

export function evaluateViewerEntry(
  state: SeriesState,
  episodeId: string,
  mode: 'first-visit' | 'in-order' | 'custom',
  customWatchedIds: string[],
  research: ResearchState,
  validationCtx?: SeasonValidationContext,
): ViewerEntryResult {
  const episode = state.episodes.find((item) => item.id === episodeId);
  if (!episode) {
    return {
      episodeId,
      mode,
      watchedEpisodeIds: [],
      mappingKnown: false,
      missingConcepts: [],
      coveredConcepts: [],
      upstreamIssues: [],
    };
  }
  const seasonEpisodes = state.episodes
    .filter((item) => item.seasonId === episode.seasonId)
    .toSorted((a, b) => a.order - b.order);
  const earlierEpisodes = seasonEpisodes.filter((item) => item.order < episode.order);
  const earlierIdSet = new Set(earlierEpisodes.map((item) => item.id));

  const watchedEpisodeIds =
    mode === 'first-visit'
      ? []
      : mode === 'in-order'
        ? earlierEpisodes.map((item) => item.id)
        : customWatchedIds.filter((id) => earlierIdSet.has(id));
  const watchedSet = new Set(watchedEpisodeIds);

  const seasonMappings: EpisodeConceptMapping[] = (state.conceptMappings ?? []).filter(
    (m) => m.seriesId === episode.seriesId && m.seasonId === episode.seasonId,
  );
  const mappings: EpisodeConceptMapping[] = seasonMappings.filter((m) =>
    m.requiredByEpisodeIds.includes(episode.id),
  );
  const hasApprovedPrereq = state.dependencies.some(
    (d) =>
      d.seasonId === episode.seasonId &&
      d.type === 'prerequisite' &&
      d.status === 'approved' &&
      d.toEpisodeId === episode.id,
  );

  const mappingKnown = seasonMappings.length > 0 && (mappings.length > 0 || !hasApprovedPrereq);
  const missingConcepts: ViewerEntryResult['missingConcepts'] = [];
  const coveredConcepts: ViewerEntryResult['coveredConcepts'] = [];

  for (const mapping of mappings) {
    const introEp = state.episodes.find((item) => item.id === mapping.introducedInEpisodeId);
    const introTitle = introEp?.title ?? mapping.introducedInEpisodeId;
    const introOrder = introEp?.order ?? 0;
    if (watchedSet.has(mapping.introducedInEpisodeId)) {
      coveredConcepts.push({
        conceptId: mapping.conceptId,
        label: mapping.label,
        introducedInEpisodeId: mapping.introducedInEpisodeId,
        introducedInEpisodeTitle: introTitle,
        introducedInEpisodeOrder: introOrder,
        introducedInBeatId: mapping.introducedInBeatId,
      });
    } else {
      missingConcepts.push({
        conceptId: mapping.conceptId,
        label: mapping.label,
        introducedInEpisodeId: mapping.introducedInEpisodeId,
        introducedInEpisodeTitle: introTitle,
        introducedInEpisodeOrder: introOrder,
        introducedInBeatId: mapping.introducedInBeatId,
        recapHint: mapping.recapHint,
      });
    }
  }

  // Trace approved prerequisite ancestors (cycle-safe) and concept-introducing episodes for upstream issues
  const upstreamEpisodeIds = new Set<string>();
  for (const m of mappings) upstreamEpisodeIds.add(m.introducedInEpisodeId);
  const queue = [episode.id];
  const seen = new Set<string>([episode.id]);
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of state.dependencies) {
      if (
        edge.status === 'approved' &&
        edge.type === 'prerequisite' &&
        edge.toEpisodeId === current &&
        !seen.has(edge.fromEpisodeId)
      ) {
        seen.add(edge.fromEpisodeId);
        upstreamEpisodeIds.add(edge.fromEpisodeId);
        queue.push(edge.fromEpisodeId);
      }
    }
  }

  const ctx = validationCtx ?? createSeasonValidationContext(state, research, episode.seasonId);
  const upstreamIssues: ViewerEntryResult['upstreamIssues'] = [];
  const seenIssueKeys = new Set<string>();
  for (const upId of upstreamEpisodeIds) {
    const upEp = state.episodes.find((item) => item.id === upId);
    if (!upEp) continue;
    const upAssess = ctx.assess(upId);
    for (const iss of upAssess.issues) {
      if (iss.severity !== 'blocking') continue;
      const key = `${upId}::${iss.id}`;
      if (seenIssueKeys.has(key)) continue;
      seenIssueKeys.add(key);
      upstreamIssues.push({
        episodeId: upId,
        episodeTitle: upEp.title,
        episodeOrder: upEp.order,
        code: iss.code,
        title: iss.title,
        explanation: iss.explanation,
        researchReferenceIds: [...iss.researchReferenceIds],
      });
    }
  }

  return {
    episodeId: episode.id,
    mode,
    watchedEpisodeIds,
    mappingKnown,
    missingConcepts,
    coveredConcepts,
    upstreamIssues,
  };
}

export interface EpisodePrimaryAction {
  kind:
    | 'review-stale-proposal'
    | 'unlock'
    | 'inspect-reference'
    | 'inspect-canon'
    | 'complete-fields'
    | 'review-handoff'
    | 'advance-workflow'
    | 'propose-edit';
  label: string;
  reason: string;
  targetId?: string;
}

export function primaryEpisodeAction(
  state: SeriesState,
  episode: EpisodePlan,
  assessment: ReadinessAssessment,
  staleProposalId?: string,
): EpisodePrimaryAction {
  if (staleProposalId) {
    return {
      kind: 'review-stale-proposal',
      label: 'Review updated diff',
      reason:
        'An open proposal for this episode became stale after a revision, dependency, or Research update.',
      targetId: staleProposalId,
    };
  }
  if (episode.status === 'locked') {
    return {
      kind: 'unlock',
      label: 'Unlock for editorial revision',
      reason:
        'This episode is locked. Provide an explicit unlock reason (>= 12 characters) before editing.',
      targetId: episode.id,
    };
  }
  const staleRefIssue = assessment.issues.find((item) => item.code === 'research-stale');
  if (staleRefIssue?.researchReferenceIds[0]) {
    const ref = state.researchReferences.find(
      (item) => item.id === staleRefIssue.researchReferenceIds[0],
    );
    return {
      kind: 'inspect-reference',
      label: `Review stale source (${ref?.sourceSnapshotId ?? staleRefIssue.researchReferenceIds[0]})`,
      reason: staleRefIssue.explanation,
      targetId: staleRefIssue.researchReferenceIds[0],
    };
  }
  const otherRefIssue = assessment.issues.find(
    (item) =>
      (item.code === 'research-review' || item.code === 'canon-research') &&
      item.researchReferenceIds[0],
  );
  if (otherRefIssue?.researchReferenceIds[0]) {
    return {
      kind: 'inspect-reference',
      label: 'Inspect required reference',
      reason: otherRefIssue.explanation,
      targetId: otherRefIssue.researchReferenceIds[0],
    };
  }
  const canonIssue = assessment.issues.find(
    (item) =>
      (item.code === 'forbidden-framing' || item.code === 'canon-review') && item.canonEntryIds[0],
  );
  if (canonIssue?.canonEntryIds[0]) {
    return {
      kind: 'inspect-canon',
      label: 'Inspect canon alert',
      reason: canonIssue.explanation,
      targetId: canonIssue.canonEntryIds[0],
    };
  }
  if (assessment.planning.missing.length > 0) {
    return {
      kind: 'complete-fields',
      label: `Complete ${assessment.planning.missing.length} missing plan fields`,
      reason: `Missing: ${assessment.planning.missing.join(', ')}.`,
      targetId: episode.id,
    };
  }
  if (assessment.scriptEligible && episode.status === 'ready-for-script') {
    return {
      kind: 'review-handoff',
      label: 'Review Script handoff',
      reason:
        'All readiness gates passed; inspect the traceable brief before approving a local handoff.',
      targetId: episode.id,
    };
  }
  if (assessment.scriptEligible) {
    return {
      kind: 'advance-workflow',
      label: 'Advance workflow stage',
      reason: 'Readiness gates allow advancing one reviewed workflow step.',
      targetId: episode.id,
    };
  }
  return {
    kind: 'propose-edit',
    label: 'Propose plan edit',
    reason: assessment.blockers[0] ?? 'Refine the episode plan through a reviewed proposal.',
    targetId: episode.id,
  };
}
