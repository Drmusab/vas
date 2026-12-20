import type {
  PublicationRecord,
  ChannelIncident,
  ChannelsFixtureDataset as Dataset,
} from '../domain.ts';
import type { PublicationRef, ContentFormat } from '../../analyze/domain.ts';
import type { Revision, Visibility } from './contract.ts';
import { canonical, utc } from './contract.ts';
import { freeze } from '../../script/models.ts';
export type Step =
  | 'dispatching'
  | 'uploading'
  | 'upload complete'
  | 'processing'
  | 'manual handoff'
  | 'acknowledged'
  | 'cancel requested'
  | 'cancelled'
  | 'unknown'
  | 'failed'
  | 'absence confirmed'
  | 'partial'
  | 'observed'
  | 'attested'
  | 'withdrawn'
  | 'restricted'
  | 'scheduled';
export type Observation = {
  destination: string;
  externalId: string;
  title: string;
  visibility: Visibility;
  format: string;
  caption: string;
  description: string;
  disclosures: string[];
  links: string[];
  audience: string;
  duration: number | null;
  subtitles: string[];
  segments: string[];
  cover: string | null;
  publishedAt: string;
};
export type Receipt = {
  id: string;
  sourceId: string;
  operation: string;
  attempt: string;
  destination: string;
  occurred: string | null;
  observed: string;
  origin: 'platform' | 'user' | 'adapter' | 'local';
  kind: Step;
  values: Partial<Observation>;
  support: string;
  simulated: true;
  bytes: number | null;
  total: number | null;
  component: number | null;
};
export function progress(bytes: number | null, total: number | null) {
  return bytes !== null &&
    total !== null &&
    Number.isSafeInteger(bytes) &&
    Number.isSafeInteger(total) &&
    total > 0 &&
    bytes >= 0 &&
    bytes <= total
    ? Math.floor((100 * bytes) / total)
    : null;
}
export function expected(r: Revision): Observation {
  const p = r.payload,
    m = p.metadata,
    f = p.format;
  return {
    destination: p.intent.destinationChannelRef,
    externalId: 'Stable platform ID',
    title: m.title,
    visibility: p.visibility,
    format: p.intent.platformFormatRef,
    caption: m.caption,
    description: m.description,
    disclosures: p.disclosures,
    links: m.ctaUrl ? [m.ctaUrl] : [],
    audience: p.audience,
    duration: f.kind === 'video' ? f.duration : null,
    subtitles: f.kind === 'video' ? f.subtitles : [],
    segments: f.kind === 'thread' ? f.segments : f.kind === 'carousel' ? f.items : [],
    cover: m.coverAssetRevisionRef,
    publishedAt: p.window.open + ' – ' + p.window.end,
  };
}
export function policy(r: Revision, changed = false) {
  const required: (keyof Observation)[] = [
    'externalId',
    'destination',
    'title',
    'visibility',
    'format',
    'publishedAt',
    'audience',
    'disclosures',
    'caption',
  ];
  if (r.payload.format.kind === 'video') required.push('duration', 'subtitles');
  if (['thread', 'carousel'].includes(r.payload.format.kind)) required.push('segments');
  if (changed) required.push('cover');
  return {
    id: r.payload.intent.platformFormatRef + '/proof-' + (changed ? 2 : 1),
    required,
    origin: 'platform',
    limitation: 'Remote bytes are not observable. Transcoding can change media hashes.',
  };
}
export function proof(r: Revision, event: Receipt, changed = false, priorId?: string) {
  const want = expected(r),
    scope = policy(r, changed);
  if (priorId) want.externalId = priorId;
  const fields = (Object.keys(want) as (keyof Observation)[]).map((key) => {
    const a = want[key],
      b = event.values[key],
      required = scope.required.includes(key);
    const method =
      key === 'duration'
        ? '±1 second'
        : key === 'publishedAt'
          ? 'UTC window'
          : key === 'externalId'
            ? 'Identity'
            : key === 'title'
              ? 'Unicode NFC'
              : 'Exact';
    const matches =
      key === 'externalId'
        ? priorId
          ? priorId === b
          : typeof b === 'string' && !!b.trim()
        : key === 'duration'
          ? typeof b === 'number' && typeof a === 'number' && Math.abs(b - a) <= 1
          : key === 'publishedAt'
            ? typeof b === 'string' &&
              utc(b) >= utc(r.payload.window.open) &&
              utc(b) <
                utc(r.payload.window.end) +
                  (r.payload.window.policy === 'grace' ? r.payload.window.graceSeconds * 1000 : 0)
            : key === 'title'
              ? typeof b === 'string' && b.normalize('NFC') === String(a).normalize('NFC')
              : canonical(a) === canonical(b ?? null);
    const result =
      !required && a === null
        ? 'Not applicable'
        : b == null || b === ''
          ? 'Unknown'
          : matches
            ? 'Match'
            : 'Mismatch';
    return { key, required, expected: a, observed: b, method, result };
  });
  const outcome =
    event.kind === 'withdrawn' || event.kind === 'restricted' || changed
      ? 'Revalidation required'
      : fields.some((x) => x.result === 'Mismatch')
        ? 'Mismatch'
        : event.origin === 'user'
          ? 'User confirmed'
          : event.kind === 'observed' &&
              event.origin === scope.origin &&
              !fields.some((x) => x.required && x.result !== 'Match')
            ? 'Verified within scope'
            : 'Insufficient evidence';
  return freeze({
    scope,
    fields,
    outcome,
    receipt: event.id,
    origin: event.origin,
    at: event.observed,
    revision: r.id,
    fingerprint: r.fingerprint,
  });
}
export const operationKey = (r: Revision) =>
  canonical([r.payload.workspace, r.payload.occurrence, r.payload.intent.destinationChannelRef]);
export function reduceEvents(log: readonly Receipt[]) {
  const events = [...log].sort((a, b) => utc(a.occurred ?? '') - utc(b.occurred ?? ''));
  const last = events.at(-1) as Receipt | undefined;
  const seen = new Map<string, string>();
  let conflict = false;
  const candidates = new Set<string>();
  for (const e of events) {
    const signature = canonical([e.kind, e.values, e.occurred]);
    if (
      !Number.isFinite(utc(e.occurred ?? '')) ||
      (seen.has(e.sourceId) && seen.get(e.sourceId) !== signature) ||
      (seen.has('@' + e.occurred) && seen.get('@' + e.occurred) !== signature)
    )
      conflict = true;
    seen.set(e.sourceId, signature);
    seen.set('@' + e.occurred, signature);
    if (e.values.externalId && e.origin === 'platform' && !e.component)
      candidates.add(e.values.externalId);
  }
  const published = events.filter((e) =>
    ['observed', 'attested', 'withdrawn', 'restricted'].includes(e.kind),
  );
  const observation = published.at(-1);
  const cancelled = events.some((e) => e.kind === 'cancel requested');
  const afterCancel = !!observation && cancelled;
  if (
    candidates.size > 1 ||
    (observation && last !== observation) ||
    (last?.kind === 'absence confirmed' && events.some((e) => e.component))
  )
    conflict = true;
  const state: Step | 'queued' = conflict ? 'unknown' : (last?.kind ?? 'queued');
  const retry =
    !conflict &&
    !observation &&
    last?.origin === 'platform' &&
    ['absence confirmed', 'cancelled'].includes(state) &&
    !events.some((e) => e.component);
  return {
    last,
    observation,
    conflict,
    candidates: [...candidates],
    state,
    retry,
    afterCancel,
    cancelled,
  };
}
export function reference(
  d: Dataset,
  r: Revision,
  record: PublicationRecord,
  report: ReturnType<typeof proof>,
  correctionRefs: string[],
) {
  const p = r.payload,
    i = p.intent;
  const dest = d.destinations.find((x) => x.id === i.destinationChannelRef);
  const story = d.stories.find(
    (x) =>
      x.workspaceId === p.workspace && i.sourceRevisionRefs.includes(x.id + '@' + x.revisionId),
  );
  if (
    !dest ||
    !story ||
    !record.externalPublicationId ||
    !record.publishedAt ||
    record.releasePackageRevisionRef !== r.id ||
    record.verificationState !== 'verified' ||
    report.outcome !== 'Verified within scope' ||
    report.fingerprint !== r.fingerprint ||
    report.revision !== r.id
  )
    return null;
  const format: ContentFormat =
    p.format.kind === 'video'
      ? i.platformFormatRef === 'FMT-YT-LONG'
        ? 'long-form'
        : 'short-video'
      : p.format.kind === 'post' || p.format.kind === 'unsupported'
        ? 'text-post'
        : p.format.kind;
  const base: PublicationRef = {
    publicationId: record.id,
    workspaceId: p.workspace,
    projectId: story.projectId,
    seriesId: story.seriesRef ?? undefined,
    episodeId: story.episodeRef ?? undefined,
    channelId: dest.id,
    channelName: dest.displayName,
    title: p.metadata.title,
    platform: dest.platformRef,
    contentFormat: format,
    topicTag: story.title,
    distributionMode: 'organic',
    publishedArtifactRef: {
      entityId: i.contentVariantRevisionRef.split('@')[0],
      revisionId: i.contentVariantRevisionRef,
    },
    productionRevisionRef: { entityId: story.id, revisionId: story.revisionId },
    metadataRevisionRef: { entityId: p.metadata.id, revisionId: p.metadata.revisionId },
    publishedAt: record.publishedAt,
    previewSource: { kind: 'unavailable', reason: 'Reference-only rehearsal' },
    dataOrigin: 'synthetic-fixture',
    freshnessState: 'import-pending',
  };
  return freeze({
    ...base,
    externalId: record.externalPublicationId,
    namespace: [dest.platformRef, p.account, dest.id],
    release: r.id,
    proof: report.scope.id,
    receipt: report.receipt,
    assets: i.assetRevisionRefs,
    correctionRefs,
  });
}
export function incident(
  r: Revision,
  log: Receipt[],
  now: string,
  reason: string,
): ChannelIncident {
  const last = log.at(-1);
  return {
    id: 'INC-PUB-' + r.id + '-' + log.length,
    workspaceId: r.payload.workspace,
    kind:
      reason === 'Mismatch'
        ? 'remote-state-changed'
        : last?.kind === 'partial'
          ? 'partial-release'
          : 'missing-remote-receipt',
    severity: 'high',
    title: reason + ' · ' + r.id,
    businessImpact: 'Possible duplicate or unexpected exposure',
    affectedReleaseRefs: [r.id],
    affectedDestinationRefs: [r.payload.intent.destinationChannelRef],
    operationRefs: last ? [last.operation] : [],
    runsObservabilityTraceRef: last ? 'TRACE-' + last.attempt : null,
    evolutionLabCaseProposalId: null,
    evidenceRefs: log.map((e) => e.id),
    responsibleOwner: 'Channels Operations',
    recommendedNextStep: 'Reconcile external identity and inspect evidence before retry',
    status: 'detected',
    createdAt: now,
  };
}
