import { utc } from '../publishing/contract.ts';
import type { Interaction, Scope } from './domain.ts';

export function publication({ d, items, ws }: Scope, i: Interaction) {
  const channel = d.destinations.find(
    (x) =>
      x.id === i.destinationChannelRef &&
      x.workspaceAccessRefs.includes(ws) &&
      x.platformRef === i.platformId,
  );
  const candidates = d.publicationRecords.filter(
    (x) =>
      channel &&
      i.workspaceId === ws &&
      x.workspaceId === ws &&
      x.destinationChannelRef === channel.id &&
      x.publicationOutcome === 'published' &&
      x.verificationState === 'verified' &&
      (!i.publicationRef || x.id === i.publicationRef) &&
      (!i.externalPublicationId || x.externalPublicationId === i.externalPublicationId),
  );
  const refs = candidates.map((x) => x.id);
  const record =
    candidates.length === 1 && (i.publicationRef || i.externalPublicationId) ? candidates[0] : null;
  const releases = items.filter((x) => x.head.payload.workspace === ws);
  const attempt =
    record &&
    releases
      .flatMap((x) => x.attempts)
      .find(
        (a) =>
          record.attemptRefs.includes(a.id) &&
          a.operation === record.operationRef &&
          a.revision.id === record.releasePackageRevisionRef,
      );
  const r = attempt?.revision,
    p = r?.payload;
  const mismatch =
    !!record &&
    ((!!i.expectedRevision && record.releasePackageRevisionRef !== i.expectedRevision) ||
      (!!i.created && !!record.publishedAt && utc(i.created) < utc(record.publishedAt)));
  const pinned =
    !mismatch &&
    p?.workspace === ws &&
    p.intent.destinationChannelRef === channel?.id &&
    p.account === channel?.accountRef &&
    p.occurrence === record?.publicationIntentRef
      ? r
      : null;
  const sources = pinned?.payload.intent.sourceRevisionRefs ?? [];
  const stories = sources.map((ref) =>
    d.stories.find((s) => s.workspaceId === ws && s.id + '@' + s.revisionId === ref),
  );
  const current =
    !!pinned &&
    !!stories.length &&
    stories.every(
      (s) =>
        s &&
        s.approvedForDistribution &&
        s.revisionId === s.latestAvailableRevisionId &&
        s.requiredClaimIds.every((id) => pinned.payload.metadata.includedClaimIds.includes(id)) &&
        s.requiredQualificationNotes.every((note) =>
          pinned.payload.metadata.includedQualifications.includes(note),
        ),
    );
  const status = mismatch
    ? 'Revision mismatch'
    : !record
      ? refs.length > 1
        ? 'Ambiguous'
        : refs.length
          ? 'Candidate only'
          : 'Unresolved'
      : !pinned
        ? 'No pinned payload'
        : !current
          ? 'Source review needed'
          : 'Published revision';
  const match = i.body.match(/(?:^|\s)(\d{1,3}):([0-5]\d)\b/);
  const second = match ? Number(match[1]) * 60 + Number(match[2]) : null;
  const duration = pinned?.payload.format.kind === 'video' ? pinned.payload.format.duration : null;
  const time = bindTime(second, duration, pinned?.id ?? null, []);
  const evidence = current && pinned?.payload.metadata.caption ? pinned.payload.metadata.id : null;
  const quote = evidence
    ? 'The published description says “' + pinned?.payload.metadata.caption + '”'
    : '';
  return {
    record,
    pinned,
    current,
    sources,
    status,
    refs,
    evidence,
    quote,
    time,
    duration,
    second,
    explicit: match?.[0].trim() ?? null,
    story: stories[0],
  };
}
export function bindTime(
  second: number | null,
  duration: number | null,
  revision: string | null,
  maps: readonly {
    revision: string;
    version: string;
    start: number;
    end: number;
    segment: string;
    approved: boolean;
  }[],
) {
  if (second === null) return 'No viewer timestamp';
  if (!Number.isFinite(second) || second < 0 || (duration !== null && second >= duration))
    return 'Outside published duration';
  const matches = maps.filter(
    (x) =>
      x.revision === revision &&
      x.start >= 0 &&
      x.start <= second &&
      x.end > second &&
      duration !== null &&
      x.end <= duration,
  );
  if (matches.length > 1) return 'Ambiguous segments';
  const m = matches[0];
  return m?.approved && m.version
    ? 'Mapped · ' + m.version + ' · ' + m.segment
    : m
      ? 'Unreviewed candidate'
      : 'Explicit only · no verified map';
}
