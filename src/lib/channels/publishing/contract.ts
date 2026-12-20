import type {
  ChannelDeliveryMode,
  ChannelsFixtureDataset as Dataset,
  VariantMetadataSnapshot,
  ReleaseAuthorizationBinding,
} from '../domain.ts';
import type { DistributionIntentPayload as Intent } from '../distribution-v29-domain.ts';
import {
  computeDistributionIntentId,
  deriveIntentLifecycle,
  resolveBindingEligibility,
} from '../distribution-v29-engine.ts';
import { freeze } from '../../script/models.ts';

export const demoWorkspace = 'ws-ai-learning-demo';
export type Visibility = VariantMetadataSnapshot['visibility'];
export type WindowSpec = {
  ref: string | null;
  open: string;
  end: string;
  zone: string;
  owner: 'local' | 'platform' | 'external' | 'manual' | 'unknown';
  policy: 'strict' | 'grace' | 'reschedule' | 'manual fallback' | 'expire';
  graceSeconds: number;
};
type Format =
  | { kind: 'video'; duration: number | null; subtitles: string[]; chapters: string[] }
  | { kind: 'thread'; segments: string[] }
  | { kind: 'carousel'; items: string[] }
  | { kind: 'post' | 'newsletter' | 'article' | 'unsupported' };
export interface Payload {
  schema: 'vas.release/1';
  workspace: string;
  occurrence: string;
  intent: Intent;
  account: string;
  externalChannel: string | null;
  namespace: string | null;
  format: Format;
  media: { ref: string; digest: string | null; role: 'media' | 'cover' }[];
  metadata: Readonly<VariantMetadataSnapshot>;
  audience: string;
  visibility: Visibility;
  disclosures: string[];
  route: ChannelDeliveryMode;
  adapter: string | null;
  window: WindowSpec;
}
export type Revision = {
  readonly id: string;
  readonly number: number;
  readonly payload: Payload;
  readonly fingerprint: string;
  readonly created: string;
  readonly previous: string | null;
};
export type Authorization = ReleaseAuthorizationBinding & {
  workspace: string;
  action: 'publish' | 'retry';
  constraint: string;
};
export type Risk =
  | 'Clear'
  | 'Revoked rights'
  | 'Source correction'
  | 'Missing file'
  | 'Unknown requirement'
  | 'Stale capability'
  | 'Pending dependency'
  | 'Missed deadline'
  | 'Expired approval'
  | 'Revoked approval'
  | 'Changed proof policy';
export type Check = 'pass' | 'warn' | 'block' | 'unknown' | 'stale' | 'pending' | 'not applicable';
export type Finding = {
  gate: string;
  mandatory: boolean;
  outcome: Check;
  reason: string;
  evidence: string[];
  owner: string;
  remedy: string;
  revision: string;
  evaluatedAt: string;
  validUntil: string | null;
  code: string;
};
export const utc = (value: string) => {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{3})?Z$/.test(value)) return NaN;
  const ms = Date.parse(value);
  return Number.isFinite(ms) &&
    new Date(ms).toISOString() ===
      value.replace(/(\d\d)Z$/, (s) => (value.includes('.') ? s : s.slice(0, 2) + '.000Z'))
    ? ms
    : NaN;
};
export function canonical(value: unknown): string {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  )
    return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + Array.from(value, canonical).join(',') + ']';
  if (typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype)
    throw Error('Use finite JSON data and explicit nulls');
  const entries = Object.entries(value)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return '{' + entries.map(([k, v]) => JSON.stringify(k) + ':' + canonical(v)).join(',') + '}';
}
export function material(p: Payload) {
  const { createdAt, validationResultRefs, pendingPrerequisiteRefs, readiness, ...intent } =
    p.intent;
  // Mutable validation observations and handoff time are retained in the immutable intent only.
  void createdAt;
  void validationResultRefs;
  void pendingPrerequisiteRefs;
  void readiness;
  return {
    ...p,
    intent: {
      ...intent,
      objectiveRefs: [...intent.objectiveRefs].sort(),
      dependencyRefs: [...intent.dependencyRefs].sort(),
      rightsEvidenceRefs: [...intent.rightsEvidenceRefs].sort(),
      reviewEvidenceRefs: [...intent.reviewEvidenceRefs].sort(),
      integrityEvidenceRefs: [...intent.integrityEvidenceRefs].sort(),
    },
    disclosures: [...p.disclosures].sort(),
    metadata: { ...p.metadata, visibility: p.visibility },
  };
}
export async function fingerprint(p: Payload) {
  return digest(material(p));
}
export async function digest(value: unknown) {
  if (!globalThis.crypto?.subtle)
    throw Error('SHA-256 unavailable. Use a secure local context to lock releases.');
  const data = new TextEncoder().encode(canonical(value));
  const bytes = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', data));
  return Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('');
}
export function diff(
  a: unknown,
  b: unknown,
  path = '',
): { path: string; before: string; after: string }[] {
  if (canonical(a ?? null) === canonical(b ?? null)) return [];
  if (
    a &&
    b &&
    typeof a === 'object' &&
    typeof b === 'object' &&
    !Array.isArray(a) &&
    !Array.isArray(b)
  ) {
    const old = Object.fromEntries(Object.entries(a)),
      next = Object.fromEntries(Object.entries(b));
    return [...new Set([...Object.keys(old), ...Object.keys(next)])].flatMap((k) =>
      diff(old[k], next[k], path ? path + '.' + k : k),
    );
  }
  return [{ path, before: canonical(a ?? null), after: canonical(b ?? null) }];
}
export async function revision(
  id: string,
  p: Payload,
  previous: Revision | null,
  now: string,
): Promise<Revision> {
  const payload = freeze(JSON.parse(canonical(p)) as Payload);
  const number = (previous?.number ?? 0) + 1;
  return freeze({
    id: id + '@r' + number,
    number,
    payload,
    fingerprint: await fingerprint(payload),
    created: now,
    previous: previous?.id ?? null,
  });
}
export function intentIssue(d: Dataset, i: Intent | undefined, workspace: string) {
  if (
    !i ||
    i.workspaceId !== workspace ||
    !i.immutableFrozen ||
    i.grantsPublishingAuthority !== false ||
    !i.isSimulated
  )
    return 'Missing or foreign Distribution Intent';
  const v = d.v29Distribution;
  const lifecycle = deriveIntentLifecycle({ intentId: i.id, events: v.intentEvents });
  if (
    !['acknowledged', 'handed-off'].includes(lifecycle) ||
    !v.intentPayloads.some((x) => canonical(x) === canonical(i))
  )
    return 'Intent is ' + lifecycle + ' or changed';
  const plan = v.plans.find(
    (x) => x.workspaceId === workspace && x.revisionId === i.distributionPlanRevisionRef,
  );
  if (plan?.status !== 'approved') return 'Approve the current plan in Distribution';
  const b = v.bindings.find(
    (x) =>
      x.workspaceId === workspace &&
      x.revisionId === i.destinationBindingRevisionRef &&
      x.planId === plan.id,
  );
  const variant = v.contentFamilyVariants.find(
    (x) => x.workspaceId === workspace && x.revisionId === i.contentVariantRevisionRef,
  );
  if (
    !b ||
    b.intendedDeliveryMode === 'undecided' ||
    !plan.destinationBindingRevisionRefs.includes(b.revisionId) ||
    b.reviewState !== 'approved' ||
    b.assignmentState !== 'assigned' ||
    !variant ||
    variant.derivativeClass !== 'approved-deliverable' ||
    !i.metadataRevisionRef ||
    !i.sourceRevisionRefs.length ||
    !i.reviewEvidenceRefs.length
  )
    return 'Missing approved binding, source, metadata or deliverable';
  if (
    i.id !==
    computeDistributionIntentId({
      planRevisionRef: plan.revisionId,
      bindingRevisionRef: b.revisionId,
      sourceRevisionRefs: b.sourceRevisionRefs,
      variantRevisionRef: b.contentVariantRevisionRef,
      destinationChannelRef: b.destinationChannelRef,
      platformFormatRef: b.platformFormatRef,
      locale: b.locale,
      deliveryMode: b.intendedDeliveryMode,
    })
  )
    return 'Distribution Intent identity mismatch';
  const refs = [
    b.sourceRevisionRefs,
    b.assetRevisionRefs,
    b.metadataRevisionRef,
    b.destinationChannelRef,
    b.platformFormatRef,
    b.contentVariantRevisionRef,
    b.locale,
    b.marketRef,
    b.waveRef,
    b.intendedDeliveryMode,
    b.capabilitySnapshotRef,
    b.connectionRouteRef,
    b.requirementsRevisionRef,
    b.dependencyRefs,
    b.primaryPurpose,
    b.objectiveRefs,
    b.reviewEvidenceRefs,
    b.integrityResultRefs,
    variant.rightsEvidenceRefs,
    v.waves.find((x) => x.id === b.waveRef)?.calendarRequestRef ?? null,
  ];
  if (
    canonical(refs) !==
    canonical([
      i.sourceRevisionRefs,
      i.assetRevisionRefs,
      i.metadataRevisionRef,
      i.destinationChannelRef,
      i.platformFormatRef,
      i.contentVariantRevisionRef,
      i.locale,
      i.marketRef,
      i.waveRef,
      i.deliveryModePreference,
      i.capabilitySnapshotRef,
      i.connectionRouteRef,
      i.requirementsRevisionRef,
      i.dependencyRefs,
      i.communicationPurpose,
      i.objectiveRefs,
      i.reviewEvidenceRefs,
      i.integrityEvidenceRefs,
      i.rightsEvidenceRefs,
      i.calendarRequestRef,
    ])
  )
    return 'Distribution references changed. Request a fresh handoff';
  return '';
}
export function asset(d: Dataset, ws: string, ref: string) {
  return d.assets.find((x) => x.workspaceId === ws && x.id + '@' + x.revisionId === ref);
}
export function available(d: Dataset, ws: string, ref: string, risk: Risk) {
  const a = asset(d, ws, ref);
  return !!a?.localAssetAvailable && !a.withdrawn && risk !== 'Missing file';
}
export function compile(
  d: Dataset,
  i: Intent,
  occurrence: string,
  meta: VariantMetadataSnapshot,
  window: WindowSpec,
): Payload {
  const a = d.v28Connected;
  const dest = a.destinations.find((x) => x.id === i.destinationChannelRef);
  const local = d.destinations.find(
    (x) => x.id === i.destinationChannelRef && x.workspaceAccessRefs.includes(i.workspaceId),
  );
  const profile = d.formatProfiles.find((x) => x.id === i.platformFormatRef);
  if (
    !dest ||
    !local ||
    !profile ||
    !occurrence ||
    meta.id !== i.metadataRevisionRef ||
    meta.workspaceId !== i.workspaceId
  )
    throw Error('Missing scoped destination, profile or exact metadata');
  const refs = [...i.assetRevisionRefs];
  if (meta.coverAssetRevisionRef && !refs.includes(meta.coverAssetRevisionRef))
    refs.push(meta.coverAssetRevisionRef);
  const format: Format =
    i.platformFormatRef === 'FMT-X-THREAD'
      ? {
          kind: 'thread',
          segments: Array.from(
            { length: i.id.startsWith('DEMO-') ? 5 : 0 },
            (_, j) => i.contentVariantRevisionRef + '#post-' + (j + 1),
          ),
        }
      : i.platformFormatRef === 'FMT-IG-CAROUSEL'
        ? { kind: 'carousel', items: [...i.assetRevisionRefs] }
        : profile.category.includes('video') ||
            ['FMT-IG-REEL', 'FMT-TT-SHORT', 'FMT-YT-SHORT'].includes(profile.id)
          ? {
              kind: 'video',
              duration: asset(d, i.workspaceId, refs[0])?.durationSec ?? null,
              subtitles: meta.accessibilityCaptionsReady ? [meta.id + '#captions-' + i.locale] : [],
              chapters: meta.description.split('\n').filter((l) => /^\d+:\d+/.test(l)),
            }
          : {
              kind:
                profile.id === 'FMT-LI-POST'
                  ? 'post'
                  : profile.id === 'FMT-SUB-NEWSLETTER'
                    ? 'newsletter'
                    : profile.id === 'FMT-MED-ARTICLE'
                      ? 'article'
                      : 'unsupported',
            };
  return {
    schema: 'vas.release/1',
    workspace: i.workspaceId,
    occurrence,
    intent: i,
    account: local.accountRef,
    externalChannel: dest.externalDestinationId,
    namespace: dest.identifierNamespace,
    format,
    media: refs.map((ref, j) => ({
      ref,
      role: j && ref === meta.coverAssetRevisionRef ? 'cover' : 'media',
      digest: null,
    })),
    metadata: meta,
    audience: 'General · ' + i.marketRef,
    visibility: meta.visibility,
    disclosures: [
      ...(d.platformRequirements.find((x) => x.id === i.requirementsRevisionRef)
        ?.mandatoryDisclosures ?? []),
    ],
    route: i.deliveryModePreference,
    adapter:
      a.currentSnapshots.find((x) => x.id === i.capabilitySnapshotRef)?.adapterRevisionRef ?? null,
    window,
  };
}
export function deadline(w: WindowSpec, now: string) {
  const start = utc(w.open),
    end = utc(w.end),
    clock = utc(now);
  if (
    ![start, end, clock, w.graceSeconds].every(Number.isFinite) ||
    start >= end ||
    !Number.isSafeInteger(w.graceSeconds) ||
    w.graceSeconds < 0
  )
    return 'Invalid UTC window';
  if (!['local', 'manual', 'external', 'platform'].includes(w.owner))
    return 'Unknown execution owner';
  if (clock < start) return 'Window has not opened';
  if (clock >= end && !(w.policy === 'grace' && clock < end + w.graceSeconds * 1000))
    return 'Expired · ' + w.policy + ' · request Calendar review';
  return '';
}
export function routeEvidence(d: Dataset, i: Intent, now: string) {
  const a = d.v28Connected,
    v = d.v29Distribution;
  const binding = v.bindings.find(
    (x) => x.revisionId === i.destinationBindingRevisionRef && x.workspaceId === i.workspaceId,
  );
  if (!binding) return null;
  return resolveBindingEligibility({
    workspaceId: i.workspaceId,
    binding,
    variant: v.contentFamilyVariants.find(
      (x) => x.revisionId === i.contentVariantRevisionRef && x.workspaceId === i.workspaceId,
    ),
    assets: d.assets,
    rightsRecords: d.rightsRecords,
    formatProfiles: d.formatProfiles,
    stories: d.stories.filter((x) => x.workspaceId === i.workspaceId),
    integrityAssessments: v.integrityAssessments,
    v28Destinations: a.destinations,
    v28Connections: a.connections,
    v28Links: a.connectionLinks,
    v28Grants: a.grants,
    v28Credentials: a.credentialProjections,
    v28Snapshots: a.currentSnapshots,
    v28Evidence: a.capabilityEvidence,
    v28Bindings: a.workspaceBindings,
    adapters: d.adapters,
    clockIso: now,
  });
}
export function approval(
  auth: Authorization | undefined,
  r: Revision,
  now: string,
  action: Authorization['action'],
  risk: Risk,
) {
  const p = r.payload;
  if (!auth) return 'Not requested';
  if (auth.releaseRevisionRef !== r.id || auth.releaseFingerprint !== r.fingerprint)
    return 'Revision mismatch';
  if (
    auth.destinationChannelRef !== p.intent.destinationChannelRef ||
    auth.workspace !== p.workspace ||
    auth.operation !== 'publish' ||
    auth.action !== action ||
    auth.deliveryMode !== p.route ||
    auth.constraint !== canonical(p.window)
  )
    return 'Scope mismatch';
  if (auth.revoked || risk === 'Revoked approval') return 'Revoked';
  if (
    !(utc(auth.validFrom) <= utc(now)) ||
    !auth.expiresAt ||
    !(utc(now) < utc(auth.expiresAt)) ||
    risk === 'Expired approval'
  )
    return 'Expired';
  return 'Applicable';
}
