import { deriveEligibleConnectionRoutes } from '../connected-channels-v28-engine.ts';
import { utc } from '../publishing/contract.ts';
import {
  cases,
  columns,
  operation,
  valid,
  min,
  currentRelease,
  type Cap,
  type Case,
  type Ctx,
  type Health,
  type Level,
} from './domain.ts';
export const channels = ({ d, s }: Ctx) =>
  d.destinations.filter((a) => a.workspaceAccessRefs.includes(s.ws));
export const channelName = (q: Ctx, id: string) =>
  channels(q)
    .find((a) => a.id === id)
    ?.displayName.split(' — ')[0] ?? id;
export function evaluateCapabilityHealth(q: Ctx, id: string, cap: Cap) {
  const { d, s } = q,
    a = d.v28Connected,
    op = operation(cap);
  const dest = channels(q).some((x) => x.id === id)
    ? a.destinations.find((x) => x.id === id)
    : undefined;
  const permission = dest
    ? deriveEligibleConnectionRoutes({
        workspaceId: s.ws,
        destination: dest,
        operation: op,
        connections: a.connections,
        links: a.connectionLinks,
        grants: a.grants,
        credentials: a.credentialProjections,
        adapters: d.adapters,
        snapshots: a.currentSnapshots,
        evidenceRecords: a.capabilityEvidence,
        bindings: a.workspaceBindings,
        clockIso: new Date(s.now).toISOString(),
      })[0]?.permission
    : undefined;
  const snap = permission
    ? a.currentSnapshots.find(
        (x) =>
          x.destinationRef === id &&
          x.operation === op &&
          x.connectionRef === permission.connectionRef,
      )
    : undefined;
  const affected = cases(q).filter(
    (x) => x.channel === id && x.cap === cap && !x.mergedInto && x.phase !== 'Closed',
  );
  const stale = !!snap && (!snap.expiresAt || !(utc(snap.expiresAt) > s.now));
  const status = permission?.displayStatus;
  const allowed =
    !!permission &&
    !!snap &&
    !stale &&
    permission.routeCoherent &&
    permission.workspaceAccess === 'allowed' &&
    permission.grantStatus === 'granted' &&
    permission.evidenceFreshness === 'current' &&
    permission.layerResults.every(
      (layer) =>
        layer.outcome === 'pass' ||
        (!layer.mandatory && layer.outcome !== 'block' && layer.outcome !== 'unknown') ||
        (layer.layer === 'operation-restriction' &&
          permission.reasonCodes.every((r) =>
            ['SHORT_VERTICAL_LE_60S', 'ACTION_AUTH_REQUIRED'].includes(r),
          )),
    );
  let state: Health = !snap
    ? 'Unknown'
    : stale
      ? 'Stale'
      : status === 'unsupported'
        ? cap === 'publish' && snap.supportsManualPackagePrep
          ? 'Manual only'
          : 'N/A'
        : allowed
          ? 'Operational'
          : status === 'denied'
            ? 'Unavailable'
            : 'Restricted';
  for (const x of affected) {
    if (x.completed && !x.failure && ['Restored', 'Verifying'].includes(x.phase)) {
      if (state === 'Operational') state = 'Degraded';
      continue;
    }
    if (state !== 'Stale' && state !== 'Unavailable') state = x.fault;
  }
  return {
    id,
    cap,
    op,
    state,
    allowed,
    status,
    permission,
    affected,
    at: snap ? utc(snap.observedAt) : null,
    expires: snap?.expiresAt ?? null,
    scope: snap?.requiredScopeRefs ?? [],
    refs: [...(snap ? [snap.id] : []), ...affected.flatMap((x) => x.evidenceRefs)],
    limit:
      cap === 'sync' || cap === 'backfill'
        ? 'Read-path dependency only. Historical completeness needs separate evidence.'
        : permission?.reasonCodes.join(' · ') || 'No action authority implied.',
  };
}
export type Edge = {
  from: string;
  to: string;
  owner: string;
  kind: 'Required' | 'Optional' | 'Unknown' | 'Independent';
  why: string;
  ws: string;
};
export function dependencies(q: Ctx, x: Case) {
  const list: Edge[] = [];
  const add = (from: string, to: string, owner: string, kind: Edge['kind'], why: string) =>
    list.push({ from, to, owner, kind, why, ws: q.s.ws });
  const root = x.id,
    cap = x.channel + ' / ' + columns[x.cap],
    route = x.op?.operationRef ?? cap;
  add(root, cap, 'Connected Channels', 'Required', 'Reported capability fault');
  add(cap, x.channel, 'Connected Channels', 'Optional', 'Only this capability is implicated');
  const account = channels(q).find((c) => c.id === x.channel)?.accountRef;
  if (account)
    add(
      x.channel,
      account,
      'Connected Channels',
      'Optional',
      'Account review is scoped to this channel',
    );
  if (x.op) add(cap, route, 'Publishing', 'Required', 'Pinned operation under review');
  const deps = x.affectedReleaseRefs;
  for (const ref of deps) {
    const r = currentRelease(q, ref);
    add(
      route,
      ref,
      'Publishing',
      !r || x.unknownDependency ? 'Unknown' : 'Required',
      r ? 'Release depends on this route' : 'Missing or superseded revision',
    );
    if (!r) continue;
    if (r.calendarEventRef)
      add(
        ref,
        r.calendarEventRef,
        'Calendar',
        q.d.calendarEvents.some((z) => z.workspaceId === q.s.ws && z.id === r.calendarEventRef)
          ? 'Optional'
          : 'Unknown',
        'Window may need review',
      );
    add(ref, r.distributionPlanRef, 'Distribution', 'Optional', 'Variant exposure only');
    add(
      r.distributionPlanRef,
      r.sourceStoryRef + ' campaign',
      'Distribution',
      'Optional',
      'Review campaign continuity',
    );
  }
  if (!deps.length)
    for (const r of q.d.releasePackages.filter(
      (r) => r.workspaceId === q.s.ws && r.targetChannelRef === x.channel,
    ))
      add(
        cap,
        r.revisionId,
        'Publishing',
        x.cap === 'publish' ? 'Required' : 'Optional',
        'Review dependency on ' + columns[x.cap],
      );
  if (x.cap !== 'publish' || x.gaps.length) {
    add(cap, 'Audience sync', 'Audience', 'Optional', 'Read coverage may be incomplete');
    add(
      'Audience sync',
      'Performance snapshot',
      'Analyze',
      'Optional',
      'Check analytical coverage',
    );
  }
  add(
    root,
    'External observations',
    'Competitors',
    'Independent',
    'Separate public metadata source in this fixture',
  );
  add(root, 'Edit master', 'Studio', 'Independent', 'Offline editing has no delivery dependency');
  return list;
}
const weight = { Unaffected: 0, Potential: 1, Unknown: 2, Confirmed: 3 };
export function computeOperationalBlastRadius(q: Ctx, x: Case, edges = dependencies(q, x)) {
  const result = new Map<
    string,
    {
      ref: string;
      level: Level;
      path: string[];
      owner: string;
      why: string;
      at: number;
      refs: readonly string[];
    }
  >();
  if (!valid(q, x)) return [];
  const queue: { ref: string; path: string[]; level: Level }[] = [
    { ref: x.id, path: [x.id], level: x.phase === 'Closed' ? 'Unaffected' : 'Confirmed' },
  ];
  while (queue.length) {
    const node = queue.shift()!;
    for (const edge of edges) {
      if (edge.ws !== q.s.ws || edge.from !== node.ref || node.path.includes(edge.to)) continue;
      const level: Level =
        edge.kind === 'Unknown'
          ? 'Unknown'
          : edge.kind === 'Independent'
            ? 'Unaffected'
            : node.level === 'Confirmed' && edge.kind === 'Optional'
              ? 'Potential'
              : node.level;
      const prev = result.get(edge.to);
      if (prev && weight[prev.level] >= weight[level]) continue;
      const item = {
        ref: edge.to,
        level,
        path: [...node.path, edge.to],
        owner: edge.owner,
        why: edge.kind + ' · ' + edge.why,
        at: q.s.now,
        refs: x.evidenceRefs,
      };
      result.set(edge.to, item);
      queue.push(item);
    }
  }
  return [...result.values()];
}
export function calculateDeadlineSlack(
  deadline: number | null,
  now: number,
  remaining: number | null,
) {
  return deadline === null ||
    remaining === null ||
    remaining < 0 ||
    ![deadline, now, remaining].every(Number.isFinite)
    ? null
    : Math.floor((deadline - now) / min - remaining);
}
export function authorizedRelease(q: Ctx, ref: string) {
  const r = currentRelease(q, ref);
  return (
    r &&
    r.status === 'authorized' &&
    r.immutableLocked &&
    q.d.authorizations.some(
      (g) =>
        g.releaseRevisionRef === ref &&
        g.releaseFingerprint === r.releaseFingerprint &&
        g.destinationChannelRef === r.targetChannelRef &&
        g.deliveryMode === r.deliveryMode &&
        g.operation === 'publish' &&
        !g.revoked &&
        utc(g.validFrom) <= q.s.now &&
        !!g.expiresAt &&
        utc(g.expiresAt) > q.s.now,
    )
  );
}
export type Disposition =
  | 'Continue'
  | 'Limited'
  | 'Hold'
  | 'Manual fallback'
  | 'Alternative destination'
  | 'Requires review'
  | 'Unknown';
export function evaluateContinuityEligibility(q: Ctx, ref: string) {
  const r = currentRelease(q, ref);
  const incident = cases(q).filter(
    (x) =>
      x.phase !== 'Closed' &&
      !x.mergedInto &&
      (x.affectedReleaseRefs.includes(ref) || x.channel === r?.targetChannelRef),
  );
  const direct = incident.filter((x) => x.cap === 'publish' || x.affectedReleaseRefs.includes(ref));
  const slot = q.d.calendarEvents.find(
    (z) => z.workspaceId === q.s.ws && z.id === r?.calendarEventRef,
  );
  const binding = q.d.variantBindings.find(
    (b) => b.id === r?.variantBindingRef && b.distributionPlanRef === r?.distributionPlanRef,
  );
  const health = r ? evaluateCapabilityHealth(q, r.targetChannelRef, 'publish') : null;
  const estimate =
    binding?.estimatedPrepMinutes == null
      ? null
      : binding.estimatedPrepMinutes + (direct.length ? 60 : 0);
  const slack = calculateDeadlineSlack(
    slot && slot.status === 'confirmed' && !slot.dstAmbiguous ? utc(slot.normalizedUtcIso) : null,
    q.s.now,
    estimate,
  );
  function row(disposition: Disposition, reason: string) {
    return {
      ref,
      channel: r?.targetChannelRef ?? '',
      disposition,
      reason,
      estimate,
      slack,
      deadline: slot?.id ?? 'Unscheduled',
      impact: incident.map((x) => x.id),
      constraints: binding?.remainingDependencies ?? [],
      plan: r?.distributionPlanRef ?? 'Unknown',
    };
  }
  if (!r || !health) return row('Unknown', 'Release revision unavailable.');
  const deliveries = q.d.publicationRecords.filter(
    (p) => p.workspaceId === q.s.ws && p.releasePackageRevisionRef === ref,
  );
  if (deliveries.length)
    return row(
      'Hold',
      'Publishing has an existing submission. Confirm its outcome and avoid duplicate delivery.',
    );
  if (direct.some((x) => x.op || x.category === 'Unknown outcome'))
    return row('Hold', 'Reconcile delivery and verify the incident before resuming.');
  if (
    r.status === 'blocked' ||
    direct.some((x) => x.hardStop && x.kind !== 'manual-handoff-pending')
  )
    return row('Hold', 'A release or policy block cannot be bypassed.');
  if (direct.some((x) => x.unknownDependency) || !binding)
    return row('Unknown', 'Dependency proof missing.');
  if (
    r.deliveryMode === 'manual' &&
    authorizedRelease(q, ref) &&
    q.d.manualPackages.some(
      (p) =>
        p.workspaceId === q.s.ws &&
        p.destinationChannelRef === r.targetChannelRef &&
        p.releaseRevisionRef === ref &&
        p.releaseFingerprint === r.releaseFingerprint &&
        p.status === 'manual-ready',
    )
  )
    return row(
      'Manual fallback',
      'Review the existing manual passport. Owner confirmation required.',
    );
  if (r.deliveryMode === 'manual')
    return row(
      'Requires review',
      'No current manual package and matching authority. Ask Publishing to review.',
    );
  if (direct.length || !health.allowed || health.state !== 'Operational')
    return row(
      r.status === 'draft' ? 'Alternative destination' : 'Hold',
      'Publish route unavailable. Distribution must review alternatives.',
    );
  if (
    !authorizedRelease(q, ref) ||
    binding.remainingDependencies.length ||
    slack === null ||
    slack < 0
  )
    return row(
      'Requires review',
      'Confirm authorization, dependencies and scheduling with the owner.',
    );
  return incident.length
    ? row('Limited', 'Independent preparation only. Optional read signals are impaired.')
    : row(
        'Continue',
        'Preparation can proceed under current requirements. Publishing retains dispatch authority.',
      );
}
