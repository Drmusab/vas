// Pure TypeScript Validators, Selectors & Deterministic Projections for VAS — Channels V27.
// Zero Svelte component coupling, zero live network/OAuth/API side effects, zero unexplained Booleans.

import {
  isValidIanaTimezone as kernelIsValidIanaTimezone,
  parseStrictUtcMs,
  validateExplicitOffsetInstant,
} from '../calendar/time.ts';
import {
  ALL_DISTRIBUTION_FORMAT_CATEGORIES,
  type ApprovedAssetRevisionRef,
  type ApprovedStorySourceRef,
  type AudienceInteractionRef,
  type AudienceRouteDestination,
  type CapabilityAvailability,
  type CapabilityDriftFinding,
  type CanonicalCalendarEventRef,
  type ChannelAccount,
  type ChannelAdapterInterface,
  type ChannelConnectionRef,
  type ChannelDeliveryMode,
  type ChannelDestination,
  type ChannelIncident,
  type ChannelMetricSnapshot,
  type ChannelOperation,
  type ChannelOperationalStatus,
  type ChannelsDecisionAssessment,
  type CompetitorObservation,
  type CrossModuleHandoffPreview,
  type DistributionCoverageCell,
  type DistributionCoverageStatus,
  type DistributionGenomeProjection,
  type DistributionPlan,
  type DistributionVariantBinding,
  type EvidenceFreshness,
  type FormatProfile,
  type ManualDeliveryPackage,
  type MessageIntegrityReport,
  type PlatformCapabilitySnapshot,
  type PlatformRequirementsRevision,
  type PublicationExecutionState,
  type PublicationReceipt,
  type PublicationRecord,
  type PublicationSettingsSnapshot,
  type PublicationVerificationState,
  type ReconciliationProposal,
  type ReleaseAuthorizationBinding,
  type ReleaseBlastRadiusItem,
  type ReleaseCollisionFinding,
  type ReleaseGateEvaluation,
  type ReleasePackage,
  type ReleaseQueueOperationalStatus,
  type ReleaseReadinessStages,
  type RemotePublicationDriftRecord,
  type RightsEvidenceRecordRef,
  type VariantMetadataSnapshot,
  type WorkspaceChannelBinding,
} from './domain.ts';

const MS_PER_DAY = 86_400_000;

function parseIsoMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function fnv1aHex(payload: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const partA = (hash >>> 0).toString(16).padStart(8, '0');
  let hashB = 0x9e3779b9;
  for (let i = payload.length - 1; i >= 0; i -= 1) {
    hashB ^= payload.charCodeAt(i);
    hashB = Math.imul(hashB, 0x85ebca6b);
  }
  const partB = (hashB >>> 0).toString(16).padStart(8, '0');
  return `rfp-v27-${partA}${partB}`;
}

// ---------------------------------------------------------------------------
// 1. Account & Capability Engineering
// ---------------------------------------------------------------------------

export function validateWorkspaceScope(input: {
  activeWorkspaceId: string;
  entityWorkspaceIds: readonly string[];
  entityId: string;
}): ChannelsDecisionAssessment<'authorized-scope' | 'blocked-cross-workspace'> {
  const allowed = input.entityWorkspaceIds.includes(input.activeWorkspaceId);
  if (allowed) {
    return {
      outcome: 'authorized-scope',
      reasonCodes: ['WORKSPACE_SCOPE_MATCH'],
      summary: `Entity ${input.entityId} is authorized within workspace ${input.activeWorkspaceId}.`,
      evidenceRefs: [input.entityId],
      affectedEntities: [input.entityId],
      recommendedRemediation: [],
      limitations: ['Local frontend workspace isolation check only.'],
    };
  }
  return {
    outcome: 'blocked-cross-workspace',
    reasonCodes: ['CROSS_WORKSPACE_ACCESS_DENIED'],
    summary: `Entity ${input.entityId} is not shared with workspace ${input.activeWorkspaceId}.`,
    evidenceRefs: [input.entityId],
    affectedEntities: [input.entityId],
    recommendedRemediation: [
      'Select a destination authorized for the active workspace or request explicit workspace sharing in Governance.',
    ],
    limitations: ['Cross-workspace records remain isolated and cannot be bound.'],
  };
}

export function evaluateConnectionState(input: {
  connection: ChannelConnectionRef | undefined;
  clockIso: string;
}): ChannelsDecisionAssessment<
  'eligible-simulated-connection' | 'manual-only-or-disconnected' | 'blocked-connection'
> {
  const { connection, clockIso } = input;
  if (!connection) {
    return {
      outcome: 'manual-only-or-disconnected',
      reasonCodes: ['CONNECTION_RECORD_ABSENT'],
      summary:
        'No external connection fixture is bound; direct adapter operations are unavailable.',
      evidenceRefs: [],
      affectedEntities: [],
      recommendedRemediation: [
        'Use first-class Manual Publishing Passport or bind a simulated connection fixture.',
      ],
      limitations: ['Simulated connection state does not verify live external access.'],
    };
  }
  const nowMs = parseIsoMs(clockIso);
  const expMs = parseIsoMs(connection.expiresAt);
  if (nowMs !== null && expMs !== null && expMs <= nowMs) {
    return {
      outcome: 'blocked-connection',
      reasonCodes: ['CONNECTION_AUTHORIZATION_EXPIRED'],
      summary: `Simulated connection ${connection.id} expired at ${connection.expiresAt}.`,
      evidenceRefs: [connection.id],
      affectedEntities: [connection.accountRef],
      recommendedRemediation: [
        'Run simulated reauthorization preview or review Manual Publishing Passport.',
      ],
      limitations: ['No live OAuth flow is executed in frontend mode.'],
    };
  }
  if (connection.status === 'connected') {
    return {
      outcome: 'eligible-simulated-connection',
      reasonCodes: ['SIMULATED_CONNECTION_ACTIVE'],
      summary: `Connection ${connection.id} is active in local simulation (not live platform access).`,
      evidenceRefs: [connection.id],
      affectedEntities: [connection.accountRef],
      recommendedRemediation: [],
      limitations: ['Simulated connection metadata does not prove external token validity.'],
    };
  }
  if (connection.status === 'not-connected' || connection.status === 'disconnected') {
    return {
      outcome: 'manual-only-or-disconnected',
      reasonCodes: [`CONNECTION_${connection.status.toUpperCase().replaceAll('-', '_')}`],
      summary: `Connection ${connection.id} is ${connection.status}; manual delivery remains available where permitted.`,
      evidenceRefs: [connection.id],
      affectedEntities: [connection.accountRef],
      recommendedRemediation: [
        'Prepare a Manual Publishing Passport or review connection recovery.',
      ],
      limitations: [
        'Manual delivery still requires full rights, disclosure, and message integrity checks.',
      ],
    };
  }
  return {
    outcome: 'blocked-connection',
    reasonCodes: [`CONNECTION_${connection.status.toUpperCase().replaceAll('-', '_')}`],
    summary: `Connection ${connection.id} is ${connection.status}; consequential adapter operations are blocked.`,
    evidenceRefs: [connection.id],
    affectedEntities: [connection.accountRef],
    recommendedRemediation: [
      'Inspect Connected Channels recovery preview and revalidate dependent release packages.',
    ],
    limitations: ['Simulated connection diagnosis only.'],
  };
}

export function validateChannelDestination(input: {
  workspaceId: string;
  destination: ChannelDestination | undefined;
  account: ChannelAccount | undefined;
  expectedAccountRef?: string;
}): ChannelsDecisionAssessment<'valid-destination' | 'invalid-destination'> {
  const { workspaceId, destination, account, expectedAccountRef } = input;
  if (!destination) {
    return {
      outcome: 'invalid-destination',
      reasonCodes: ['DESTINATION_MISSING'],
      summary: 'Target channel destination does not exist in the registry.',
      evidenceRefs: [],
      affectedEntities: [],
      recommendedRemediation: ['Select a registered workspace channel destination.'],
      limitations: ['Local registry validation.'],
    };
  }
  if (!account || destination.accountRef !== account.id) {
    return {
      outcome: 'invalid-destination',
      reasonCodes: ['ACCOUNT_DESTINATION_MISMATCH'],
      summary: `Channel ${destination.displayName} does not belong to the specified account.`,
      evidenceRefs: [destination.id],
      affectedEntities: [destination.id],
      recommendedRemediation: ['Bind the release to the owning account of the selected channel.'],
      limitations: ['Local topology validation.'],
    };
  }
  if (expectedAccountRef && expectedAccountRef !== account.id) {
    return {
      outcome: 'invalid-destination',
      reasonCodes: ['WRONG_DESTINATION_ACCOUNT_SELECTED'],
      summary: `Release references account ${expectedAccountRef}, which does not manage ${destination.displayName}.`,
      evidenceRefs: [destination.id, account.id],
      affectedEntities: [destination.id, account.id],
      recommendedRemediation: [
        'Rebind targetAccountRef to the channel owner and issue a new draft revision.',
      ],
      limitations: ['Local topology validation.'],
    };
  }
  const destScope = validateWorkspaceScope({
    activeWorkspaceId: workspaceId,
    entityWorkspaceIds: destination.workspaceAccessRefs,
    entityId: destination.id,
  });
  const accScope = validateWorkspaceScope({
    activeWorkspaceId: workspaceId,
    entityWorkspaceIds: account.workspaceAccessRefs,
    entityId: account.id,
  });
  if (
    destScope.outcome !== 'authorized-scope' ||
    accScope.outcome !== 'authorized-scope' ||
    !account.channelRefs.includes(destination.id)
  ) {
    return {
      outcome: 'invalid-destination',
      reasonCodes: ['WORKSPACE_DESTINATION_UNAUTHORIZED'],
      summary: `Channel ${destination.displayName} is not authorized for workspace ${workspaceId}.`,
      evidenceRefs: [destination.id, account.id],
      affectedEntities: [destination.id],
      recommendedRemediation: ['Choose a destination shared with the active workspace.'],
      limitations: ['Workspace boundary enforced locally.'],
    };
  }
  return {
    outcome: 'valid-destination',
    reasonCodes: ['DESTINATION_TOPOLOGY_VALID'],
    summary: `Destination ${destination.displayName} under account ${account.displayName} is valid for workspace ${workspaceId}.`,
    evidenceRefs: [destination.id, account.id],
    affectedEntities: [destination.id],
    recommendedRemediation: [],
    limitations: ['Simulated account topology fixture.'],
  };
}

export function deriveCapabilityFreshness(input: {
  checkedAt: string | null;
  expiresAt: string | null;
  clockIso: string;
  staleAfterDays?: number;
}): EvidenceFreshness {
  const nowMs = parseIsoMs(input.clockIso);
  const checkedMs = parseIsoMs(input.checkedAt);
  if (nowMs === null || checkedMs === null) return 'unknown';
  const expMs = parseIsoMs(input.expiresAt);
  if (expMs !== null && expMs <= nowMs) return 'expired';
  const staleDays = input.staleAfterDays ?? 14;
  if (nowMs - checkedMs > staleDays * MS_PER_DAY) return 'stale';
  return 'current';
}

export interface EffectiveCapabilityResolution {
  readonly availability: CapabilityAvailability;
  readonly freshness: EvidenceFreshness;
  readonly allowedDeliveryModes: readonly ChannelDeliveryMode[];
  readonly assessment: ChannelsDecisionAssessment<
    'operation-permitted-in-simulation' | 'manual-or-assisted-only' | 'operation-blocked'
  >;
}

export function resolveEffectiveCapability(input: {
  workspaceId: string;
  destination: ChannelDestination | undefined;
  account: ChannelAccount | undefined;
  connection: ChannelConnectionRef | undefined;
  snapshot: PlatformCapabilitySnapshot | undefined;
  adapter: ChannelAdapterInterface | undefined;
  operation: ChannelOperation;
  requestedDeliveryMode?: ChannelDeliveryMode;
  governancePolicyAllows?: boolean;
  hasOperationAuthorization?: boolean;
  clockIso: string;
}): EffectiveCapabilityResolution {
  const destCheck = validateChannelDestination({
    workspaceId: input.workspaceId,
    destination: input.destination,
    account: input.account,
  });
  if (destCheck.outcome !== 'valid-destination') {
    return {
      availability: 'unsupported',
      freshness: 'unknown',
      allowedDeliveryModes: [],
      assessment: {
        outcome: 'operation-blocked',
        reasonCodes: destCheck.reasonCodes,
        summary: destCheck.summary,
        evidenceRefs: destCheck.evidenceRefs,
        affectedEntities: destCheck.affectedEntities,
        recommendedRemediation: destCheck.recommendedRemediation,
        limitations: destCheck.limitations,
      },
    };
  }

  if (input.governancePolicyAllows === false) {
    return {
      availability: 'restricted',
      freshness: 'current',
      allowedDeliveryModes: [],
      assessment: {
        outcome: 'operation-blocked',
        reasonCodes: ['VAS_GOVERNANCE_POLICY_DENIED'],
        summary: `VAS Governance policy prohibits ${input.operation} on ${input.destination!.displayName}.`,
        evidenceRefs: [input.destination!.id],
        affectedEntities: [input.destination!.id],
        recommendedRemediation: ['Inspect AI System → Governance policy restrictions.'],
        limitations: ['Governance denial overrides adapter and platform availability.'],
      },
    };
  }

  if (!input.snapshot) {
    return {
      availability: 'unknown',
      freshness: 'unknown',
      allowedDeliveryModes: input.operation === 'publish' ? ['manual'] : [],
      assessment: {
        outcome: 'operation-blocked',
        reasonCodes: ['CAPABILITY_SNAPSHOT_UNKNOWN'],
        summary: `No capability snapshot exists for ${input.operation} on ${input.destination!.displayName}.`,
        evidenceRefs: [input.destination!.id],
        affectedEntities: [input.destination!.id],
        recommendedRemediation: [
          'Refresh local capability snapshot fixture or prepare a reviewed Manual Publishing Passport.',
        ],
        limitations: ['Unknown mandatory capabilities block direct automated operations.'],
      },
    };
  }

  const freshness = deriveCapabilityFreshness({
    checkedAt: input.snapshot.checkedAt,
    expiresAt: input.snapshot.expiresAt,
    clockIso: input.clockIso,
  });
  const connCheck = evaluateConnectionState({
    connection: input.connection,
    clockIso: input.clockIso,
  });
  const missingScopes = input.snapshot.requiredScopeRefs.filter(
    (req) => !(input.connection?.grantedScopeRefs ?? []).includes(req),
  );
  const adapterSupportsPlatform = input.adapter
    ? input.adapter.supportedPlatformRefs.includes(input.snapshot.platformRef)
    : false;

  const manualFallbackModes: readonly ChannelDeliveryMode[] = input.snapshot.deliveryModes.filter(
    (m) => m === 'manual' || m === 'assisted',
  );

  if (freshness === 'expired' || freshness === 'unknown') {
    return {
      availability: input.snapshot.availability,
      freshness,
      allowedDeliveryModes: manualFallbackModes,
      assessment: {
        outcome: manualFallbackModes.length > 0 ? 'manual-or-assisted-only' : 'operation-blocked',
        reasonCodes: [`CAPABILITY_EVIDENCE_${freshness.toUpperCase()}`],
        summary: `Capability snapshot ${input.snapshot.id} is ${freshness}; direct execution is blocked until re-verified.`,
        evidenceRefs: [input.snapshot.id],
        affectedEntities: [input.destination!.id],
        recommendedRemediation: [
          'Review capability snapshot freshness or explicitly authorize manual delivery.',
        ],
        limitations: ['Historical platform capability is never assumed valid indefinitely.'],
      },
    };
  }

  if (
    input.snapshot.availability === 'unsupported' ||
    input.snapshot.availability === 'unknown' ||
    !input.account?.accountType
  ) {
    const reasons = [
      input.snapshot.availability === 'unsupported'
        ? 'PLATFORM_OPERATION_UNSUPPORTED'
        : input.snapshot.availability === 'unknown'
          ? 'PLATFORM_OPERATION_UNKNOWN'
          : 'ACCOUNT_ELIGIBILITY_UNVERIFIED',
    ];
    return {
      availability: input.snapshot.availability,
      freshness,
      allowedDeliveryModes: manualFallbackModes,
      assessment: {
        outcome:
          manualFallbackModes.length > 0 &&
          (!input.requestedDeliveryMode ||
            manualFallbackModes.includes(input.requestedDeliveryMode))
            ? 'manual-or-assisted-only'
            : 'operation-blocked',
        reasonCodes: reasons,
        summary: `${input.operation} is ${input.snapshot.availability} via direct adapter on ${input.destination!.displayName}.`,
        evidenceRefs: [input.snapshot.id],
        affectedEntities: [input.destination!.id],
        recommendedRemediation:
          manualFallbackModes.length > 0
            ? ['Prepare a first-class Manual Publishing Passport with explicit authorization.']
            : ['Defer destination or select an alternative supported channel.'],
        limitations: ['Unverified platform operations remain blocked in simulation.'],
      },
    };
  }

  if (input.requestedDeliveryMode === 'manual' || input.requestedDeliveryMode === 'assisted') {
    if (!input.snapshot.deliveryModes.includes(input.requestedDeliveryMode)) {
      return {
        availability: 'restricted',
        freshness,
        allowedDeliveryModes: input.snapshot.deliveryModes,
        assessment: {
          outcome: 'operation-blocked',
          reasonCodes: ['DELIVERY_MODE_NOT_SUPPORTED_FOR_CHANNEL'],
          summary: `Delivery mode "${input.requestedDeliveryMode}" is not listed for ${input.destination!.displayName}.`,
          evidenceRefs: [input.snapshot.id],
          affectedEntities: [input.destination!.id],
          recommendedRemediation: [
            'Select an allowed delivery mode and request fresh authorization.',
          ],
          limitations: ['Simulated delivery contract check.'],
        },
      };
    }
    if (input.hasOperationAuthorization === false) {
      return {
        availability: input.snapshot.availability,
        freshness,
        allowedDeliveryModes: manualFallbackModes,
        assessment: {
          outcome: 'operation-blocked',
          reasonCodes: ['CURRENT_OPERATION_AUTHORIZATION_REQUIRED'],
          summary: `${input.requestedDeliveryMode} delivery is supported on ${input.destination!.displayName} but awaits explicit release authorization.`,
          evidenceRefs: [input.snapshot.id],
          affectedEntities: [input.destination!.id],
          recommendedRemediation: [
            'Authorize the exact release fingerprint for manual/assisted delivery.',
          ],
          limitations: ['Simulated authorization check.'],
        },
      };
    }
    return {
      availability: input.snapshot.availability,
      freshness,
      allowedDeliveryModes: input.snapshot.deliveryModes,
      assessment: {
        outcome: 'manual-or-assisted-only',
        reasonCodes: ['MANUAL_OR_ASSISTED_DELIVERY_ELIGIBLE'],
        summary: `${input.requestedDeliveryMode} delivery is eligible in local simulation for ${input.destination!.displayName}.`,
        evidenceRefs: [input.snapshot.id],
        affectedEntities: [input.destination!.id],
        recommendedRemediation: [],
        limitations: ['Manual handoff preparation never implies external publication.'],
      },
    };
  }

  // Direct adapter checks
  if (
    connCheck.outcome !== 'eligible-simulated-connection' ||
    missingScopes.length > 0 ||
    !adapterSupportsPlatform ||
    !input.snapshot.deliveryModes.includes('direct') ||
    input.snapshot.availability === 'restricted'
  ) {
    const codes: string[] = [];
    if (connCheck.outcome !== 'eligible-simulated-connection') codes.push(...connCheck.reasonCodes);
    if (missingScopes.length > 0) codes.push('MISSING_REQUIRED_AUTH_SCOPES');
    if (!adapterSupportsPlatform) codes.push('ADAPTER_SUPPORT_UNAVAILABLE');
    if (!input.snapshot.deliveryModes.includes('direct')) codes.push('DIRECT_DELIVERY_UNSUPPORTED');
    if (input.snapshot.availability === 'restricted')
      codes.push('DESTINATION_CAPABILITY_RESTRICTED');

    return {
      availability: input.snapshot.availability,
      freshness,
      allowedDeliveryModes: manualFallbackModes,
      assessment: {
        outcome:
          !input.requestedDeliveryMode && manualFallbackModes.length > 0
            ? 'manual-or-assisted-only'
            : 'operation-blocked',
        reasonCodes: codes,
        summary: `Direct ${input.operation} is blocked on ${input.destination!.displayName} (${codes.join(', ')}).`,
        evidenceRefs: [input.snapshot.id, ...(input.connection ? [input.connection.id] : [])],
        affectedEntities: [input.destination!.id],
        recommendedRemediation: [
          'Do not silently fall back from direct to manual; review connection scopes or re-authorize a manual release revision.',
        ],
        limitations: ['Simulated effective capability intersection.'],
      },
    };
  }

  if (input.hasOperationAuthorization === false) {
    return {
      availability: 'supported',
      freshness,
      allowedDeliveryModes: input.snapshot.deliveryModes,
      assessment: {
        outcome: 'operation-blocked',
        reasonCodes: ['CURRENT_OPERATION_AUTHORIZATION_REQUIRED'],
        summary: `Platform & connection prerequisites pass for ${input.destination!.displayName}, awaiting human release authorization.`,
        evidenceRefs: [input.snapshot.id],
        affectedEntities: [input.destination!.id],
        recommendedRemediation: ['Bind human authorization to the finalized release fingerprint.'],
        limitations: ['Simulated Governance authorization check.'],
      },
    };
  }

  return {
    availability: 'supported',
    freshness,
    allowedDeliveryModes: input.snapshot.deliveryModes,
    assessment: {
      outcome: 'operation-permitted-in-simulation',
      reasonCodes:
        freshness === 'stale'
          ? ['EFFECTIVE_CAPABILITY_ELIGIBLE_WITH_STALE_WARNING']
          : ['EFFECTIVE_CAPABILITY_VERIFIED_IN_FIXTURE'],
      summary: `Simulated ${input.operation} is eligible on ${input.destination!.displayName}.`,
      evidenceRefs: [input.snapshot.id],
      affectedEntities: [input.destination!.id],
      recommendedRemediation:
        freshness === 'stale' ? ['Refresh stale capability snapshot before dispatch.'] : [],
      limitations: ['Frontend mock adapter only; zero live external API execution.'],
    },
  };
}

export function deriveChannelOperationalStatus(input: {
  destination: ChannelDestination;
  account: ChannelAccount | undefined;
  connection: ChannelConnectionRef | undefined;
  publishSnapshot: PlatformCapabilitySnapshot | undefined;
  openIncidents: readonly ChannelIncident[];
  clockIso: string;
}): {
  status: ChannelOperationalStatus;
  explanation: string;
  reasonCodes: readonly string[];
} {
  if (!input.account) {
    return {
      status: 'unknown',
      explanation: 'Account binding missing in local fixture.',
      reasonCodes: ['ACCOUNT_MISSING'],
    };
  }
  const criticalIncident = input.openIncidents.find(
    (inc) =>
      inc.affectedDestinationRefs.includes(input.destination.id) &&
      inc.status !== 'resolved' &&
      inc.status !== 'closed' &&
      (inc.severity === 'critical' || inc.severity === 'high'),
  );
  const conn = evaluateConnectionState({ connection: input.connection, clockIso: input.clockIso });
  if (conn.outcome === 'blocked-connection') {
    return {
      status: 'blocked',
      explanation: conn.summary,
      reasonCodes: conn.reasonCodes,
    };
  }
  if (!input.publishSnapshot || input.publishSnapshot.availability === 'unknown') {
    return {
      status: 'unknown',
      explanation: 'Publishing capability snapshot is unknown or unverified.',
      reasonCodes: ['PUBLISH_CAPABILITY_UNKNOWN'],
    };
  }
  const freshness = deriveCapabilityFreshness({
    checkedAt: input.publishSnapshot.checkedAt,
    expiresAt: input.publishSnapshot.expiresAt,
    clockIso: input.clockIso,
  });
  if (freshness === 'expired') {
    return {
      status: 'blocked',
      explanation: 'Publishing capability evidence expired; revalidation required.',
      reasonCodes: ['CAPABILITY_SNAPSHOT_EXPIRED'],
    };
  }
  if (input.publishSnapshot.availability === 'unsupported') {
    if (input.publishSnapshot.deliveryModes.includes('manual')) {
      return {
        status: 'restricted',
        explanation:
          'Direct API publishing unsupported; first-class Manual Publishing Passport active.',
        reasonCodes: ['MANUAL_DELIVERY_ONLY'],
      };
    }
    return {
      status: 'blocked',
      explanation: 'Publishing unsupported on this destination tier.',
      reasonCodes: ['PUBLISHING_UNSUPPORTED'],
    };
  }
  if (input.publishSnapshot.availability === 'restricted') {
    return {
      status: 'restricted',
      explanation: `Restricted operations (${input.publishSnapshot.restrictionRefs.join(', ') || 'account tier limit'}).`,
      reasonCodes: ['CAPABILITY_RESTRICTED'],
    };
  }
  if (criticalIncident || freshness === 'stale') {
    return {
      status: 'attention-required',
      explanation: criticalIncident
        ? `${criticalIncident.title} (${criticalIncident.status})`
        : 'Capability snapshot is stale (> 14 days).',
      reasonCodes: criticalIncident ? [criticalIncident.kind] : ['CAPABILITY_SNAPSHOT_STALE'],
    };
  }
  return {
    status: 'operational',
    explanation: 'Simulated connection, scopes, and capability evidence are current.',
    reasonCodes: ['OPERATIONAL_IN_SIMULATION'],
  };
}

export function deriveAffectedReleases(input: {
  channelId: string;
  variants: readonly DistributionVariantBinding[];
  releases: readonly ReleasePackage[];
  manualPackages: readonly ManualDeliveryPackage[];
  interactions: readonly AudienceInteractionRef[];
}) {
  const affectedVariants = input.variants
    .filter((v) => v.targetChannelRef === input.channelId)
    .map((v) => v.id);
  const channelReleases = input.releases.filter(
    (r) => r.targetChannelRef === input.channelId && r.status !== 'superseded',
  );
  const affectedReleases = channelReleases.map((r) => r.revisionId);
  const affectedScheduled = channelReleases
    .filter((r) => r.calendarEventRef !== null)
    .map((r) => r.revisionId);
  const affectedManual = input.manualPackages
    .filter((m) => m.destinationChannelRef === input.channelId)
    .map((m) => m.id);
  const affectedCommunity = input.interactions
    .filter((i) => i.destinationChannelRef === input.channelId && i.reviewStatus !== 'resolved')
    .map((i) => i.id);
  return {
    affectedVariants,
    affectedReleases,
    affectedScheduled,
    affectedManual,
    affectedCommunity,
  };
}

export function detectCapabilityDrift(input: {
  workspaceId: string;
  destinations: readonly ChannelDestination[];
  connections: readonly ChannelConnectionRef[];
  snapshots: readonly PlatformCapabilitySnapshot[];
  variants: readonly DistributionVariantBinding[];
  releases: readonly ReleasePackage[];
  manualPackages: readonly ManualDeliveryPackage[];
  interactions: readonly AudienceInteractionRef[];
  clockIso: string;
}): readonly CapabilityDriftFinding[] {
  const findings: CapabilityDriftFinding[] = [];
  const wsDestIds = new Set(
    input.destinations
      .filter((d) => d.workspaceAccessRefs.includes(input.workspaceId))
      .map((d) => d.id),
  );

  for (const snap of input.snapshots) {
    if (!wsDestIds.has(snap.channelRef)) continue;
    const conn = input.connections.find((c) => c.id === snap.connectionRef);
    const freshness = deriveCapabilityFreshness({
      checkedAt: snap.checkedAt,
      expiresAt: snap.expiresAt,
      clockIso: input.clockIso,
    });
    const impact = deriveAffectedReleases({
      channelId: snap.channelRef,
      variants: input.variants,
      releases: input.releases,
      manualPackages: input.manualPackages,
      interactions: input.interactions,
    });

    if (conn && (conn.status === 'expired' || conn.status === 'revoked')) {
      findings.push({
        id: `drift-auth-${snap.id}`,
        channelRef: snap.channelRef,
        operation: snap.operation,
        driftKind: 'expired-authorization',
        severity: 'critical',
        summary: `Connection ${conn.id} is ${conn.status}; ${snap.operation} requires revalidation without silently altering dependent releases.`,
        affectedVariantRefs: impact.affectedVariants,
        affectedReleaseRefs: impact.affectedReleases,
        affectedScheduledRefs: impact.affectedScheduled,
        affectedManualRefs: impact.affectedManual,
        affectedCommunityRefs: impact.affectedCommunity,
        detectedAt: input.clockIso,
      });
      continue;
    }

    const missingScope = snap.requiredScopeRefs.some(
      (s) => !(conn?.grantedScopeRefs ?? []).includes(s),
    );
    if (missingScope && snap.deliveryModes.includes('direct')) {
      findings.push({
        id: `drift-scope-${snap.id}`,
        channelRef: snap.channelRef,
        operation: snap.operation,
        driftKind: 'removed-publishing-permission',
        severity: 'high',
        summary: `Required scope (${snap.requiredScopeRefs.join(', ')}) missing from active connection for ${snap.operation}.`,
        affectedVariantRefs: impact.affectedVariants,
        affectedReleaseRefs: impact.affectedReleases,
        affectedScheduledRefs: impact.affectedScheduled,
        affectedManualRefs: impact.affectedManual,
        affectedCommunityRefs: impact.affectedCommunity,
        detectedAt: input.clockIso,
      });
    } else if (freshness === 'expired' || freshness === 'stale') {
      findings.push({
        id: `drift-fresh-${snap.id}`,
        channelRef: snap.channelRef,
        operation: snap.operation,
        driftKind: 'stale-capability-evidence',
        severity: freshness === 'expired' ? 'high' : 'medium',
        summary: `Capability snapshot ${snap.id} for ${snap.operation} is ${freshness} (checked ${snap.checkedAt}).`,
        affectedVariantRefs: impact.affectedVariants,
        affectedReleaseRefs: impact.affectedReleases,
        affectedScheduledRefs: impact.affectedScheduled,
        affectedManualRefs: impact.affectedManual,
        affectedCommunityRefs: impact.affectedCommunity,
        detectedAt: input.clockIso,
      });
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// 2. Distribution Engineering
// ---------------------------------------------------------------------------

export function validateDistributionPlan(input: {
  plan: DistributionPlan;
  story: ApprovedStorySourceRef | undefined;
}): ChannelsDecisionAssessment<'valid-plan' | 'blocked-plan'> {
  const { plan, story } = input;
  if (!story || story.workspaceId !== plan.workspaceId) {
    return {
      outcome: 'blocked-plan',
      reasonCodes: ['SOURCE_STORY_MISSING_OR_OUT_OF_SCOPE'],
      summary: `Distribution plan ${plan.id} references an unavailable or foreign story source.`,
      evidenceRefs: [plan.id],
      affectedEntities: [plan.id],
      recommendedRemediation: [
        'Bind an approved story revision owned within the active workspace.',
      ],
      limitations: ['Local source reference check.'],
    };
  }
  if (!story.approvedForDistribution) {
    return {
      outcome: 'blocked-plan',
      reasonCodes: ['SOURCE_STORY_NOT_APPROVED'],
      summary: `Story ${story.title} (${story.revisionLabel}) is not approved for distribution.`,
      evidenceRefs: [story.id, plan.id],
      affectedEntities: [plan.id],
      recommendedRemediation: ['Complete editorial review in Story Intelligence / Script first.'],
      limitations: ['Channels does not own story approval.'],
    };
  }
  if (plan.variantBindingRefs.length === 0) {
    return {
      outcome: 'blocked-plan',
      reasonCodes: ['NO_VARIANT_BINDINGS'],
      summary: `Distribution plan ${plan.id} has zero destination variant bindings.`,
      evidenceRefs: [plan.id],
      affectedEntities: [plan.id],
      recommendedRemediation: [
        'Bind at least one approved platform variant to a workspace channel.',
      ],
      limitations: ['Local plan completeness validation.'],
    };
  }
  return {
    outcome: 'valid-plan',
    reasonCodes: ['DISTRIBUTION_PLAN_VALID'],
    summary: `Distribution plan ${plan.id} (rev ${plan.revision}) is linked to ${story.title} (${plan.sourceRevisionRef}).`,
    evidenceRefs: [plan.id, story.id],
    affectedEntities: [plan.id],
    recommendedRemediation: [],
    limitations: ['Synthetic distribution fixture.'],
  };
}

export function validateVariantBinding(input: {
  binding: DistributionVariantBinding;
  story: ApprovedStorySourceRef | undefined;
  destination: ChannelDestination | undefined;
  assets: readonly ApprovedAssetRevisionRef[];
  metadata: VariantMetadataSnapshot | undefined;
  formatProfile: FormatProfile | undefined;
  rightsRecords: readonly RightsEvidenceRecordRef[];
}): ChannelsDecisionAssessment<'variant-ready' | 'variant-review-required' | 'variant-blocked'> {
  const { binding, story, destination, assets, metadata, formatProfile, rightsRecords } = input;
  const reasons: string[] = [];
  const remediation: string[] = [];

  if (!story || binding.sourceRevisionRef !== story.revisionId) {
    reasons.push('SOURCE_REVISION_MISMATCH');
    remediation.push('Align variant source revision with the plan-approved story revision.');
  }
  if (!destination) {
    reasons.push('TARGET_CHANNEL_MISSING');
    remediation.push('Select a registered workspace channel.');
  }
  const boundAssets = binding.assetRevisionRefs
    .map((id) => assets.find((a) => `${a.id}@${a.revisionId}` === id || a.id === id))
    .filter((a): a is ApprovedAssetRevisionRef => Boolean(a));

  if (boundAssets.length === 0 || boundAssets.length < binding.assetRevisionRefs.length) {
    reasons.push('APPROVED_ASSET_MISSING');
    remediation.push('Attach approved Media Library asset revisions.');
  }
  if (boundAssets.some((a) => a.withdrawn)) {
    reasons.push('WITHDRAWN_ASSET_REFERENCED');
    remediation.push('Replace withdrawn Media Library asset with a currently cleared revision.');
  }
  if (!metadata || !metadata.caption.trim()) {
    reasons.push('CAPTION_MISSING');
    remediation.push('Provide platform-formatted caption and metadata snapshot.');
  }
  if (
    formatProfile?.maxDurationSec &&
    boundAssets.some((a) => a.durationSec !== null && a.durationSec > formatProfile.maxDurationSec!)
  ) {
    reasons.push('DURATION_EXCEEDS_PLATFORM_PROFILE');
    remediation.push(
      `Use a variant cut <= ${formatProfile.maxDurationSec}s for ${formatProfile.displayName}.`,
    );
  }
  const boundRights = rightsRecords.filter((r) => binding.rightsEvidenceRefs.includes(r.id));
  if (boundRights.length === 0 || boundRights.some((r) => r.status !== 'cleared')) {
    reasons.push('RIGHTS_EVIDENCE_MISSING_OR_UNCLEARED');
    remediation.push('Attach cleared Media Library rights evidence for all bound assets.');
  }

  if (reasons.length > 0) {
    return {
      outcome: 'variant-blocked',
      reasonCodes: reasons,
      summary: `Variant ${binding.id} is blocked (${reasons.join(', ')}).`,
      evidenceRefs: [binding.id],
      affectedEntities: [binding.id],
      recommendedRemediation: remediation,
      limitations: ['Local variant binding validation.'],
    };
  }
  if (binding.status === 'review-required' || binding.status === 'awaiting-production') {
    return {
      outcome: 'variant-review-required',
      reasonCodes: [`VARIANT_${binding.status.toUpperCase().replaceAll('-', '_')}`],
      summary: `Variant ${binding.id} is ${binding.status}.`,
      evidenceRefs: [binding.id],
      affectedEntities: [binding.id],
      recommendedRemediation: ['Complete variant preparation and message integrity review.'],
      limitations: ['Local variant state.'],
    };
  }
  return {
    outcome: 'variant-ready',
    reasonCodes: ['VARIANT_BINDING_READY'],
    summary: `Variant ${binding.id} satisfies format, asset, caption, and rights prerequisites.`,
    evidenceRefs: [binding.id],
    affectedEntities: [binding.id],
    recommendedRemediation: [],
    limitations: ['Illustrative format profile validation.'],
  };
}

export function deriveDistributionGenome(input: {
  plan: DistributionPlan;
  binding: DistributionVariantBinding;
  destination: ChannelDestination | undefined;
  requirementsRevisionRef: string | null;
  releases: readonly ReleasePackage[];
}): DistributionGenomeProjection {
  const linked = input.releases
    .filter((r) => r.variantBindingRef === input.binding.id)
    .map((r) => r.revisionId);
  return {
    variantBindingId: input.binding.id,
    storyOriginRef: input.plan.sourceStoryRef,
    approvedSourceRevisionRef: input.binding.sourceRevisionRef,
    canonicalVariantRevisionRef: input.binding.canonicalVariantRevisionRef,
    assetRevisionRefs: input.binding.assetRevisionRefs,
    metadataRevisionRef: input.binding.metadataRevisionRef,
    destinationAccountRef: input.destination?.accountRef ?? 'unassigned-account',
    destinationChannelRef: input.binding.targetChannelRef,
    platformRef: input.destination?.platformRef ?? 'unknown-platform',
    formatProfileRef: input.binding.formatProfileRef,
    platformRequirementsRevisionRef: input.requirementsRevisionRef,
    rightsEvidenceRefs: input.binding.rightsEvidenceRefs,
    requiredDisclosureRefs: input.binding.requiredDisclosureRefs,
    deliveryMode: input.binding.proposedDeliveryMode,
    linkedReleasePackageRefs: linked,
  };
}

export function calculateDistributionCoverage(input: {
  plan: DistributionPlan;
  bindings: readonly DistributionVariantBinding[];
  formatProfiles: readonly FormatProfile[];
  destinations: readonly ChannelDestination[];
  releases: readonly ReleasePackage[];
  publications: readonly PublicationRecord[];
}): readonly DistributionCoverageCell[] {
  const planBindings = input.bindings.filter((b) => b.distributionPlanRef === input.plan.id);
  return ALL_DISTRIBUTION_FORMAT_CATEGORIES.map((category) => {
    const plannedByPlan = input.plan.plannedFormatCategories.includes(category);
    const matching = planBindings.filter((b) => {
      const fp = input.formatProfiles.find((f) => f.id === b.formatProfileRef);
      return fp?.category === category;
    });
    const destLabels = matching.map(
      (b) =>
        input.destinations.find((d) => d.id === b.targetChannelRef)?.displayName ??
        b.targetChannelRef,
    );

    if (!plannedByPlan && matching.length === 0) {
      return {
        formatCategory: category,
        plannedByPlan: false,
        status: 'not-required' as DistributionCoverageStatus,
        variantBindingIds: [],
        destinationLabels: [],
        explanation: 'Explicitly not required by the approved distribution plan.',
      };
    }
    if (matching.length === 0) {
      return {
        formatCategory: category,
        plannedByPlan: true,
        status: 'planned' as DistributionCoverageStatus,
        variantBindingIds: [],
        destinationLabels: [],
        explanation: 'Planned in distribution plan; awaiting variant binding.',
      };
    }

    const matchingReleases = input.releases.filter((r) =>
      matching.some((m) => m.id === r.variantBindingRef),
    );
    const anyPublished = matchingReleases.some((r) =>
      input.publications.some(
        (p) => p.releasePackageRevisionRef === r.revisionId && p.publicationOutcome === 'published',
      ),
    );

    let status: DistributionCoverageStatus = 'available';
    if (anyPublished) status = 'released';
    else if (matching.some((m) => m.status === 'blocked')) status = 'blocked';
    else if (matching.some((m) => m.status === 'awaiting-production'))
      status = 'awaiting-production';
    else if (matching.some((m) => m.status === 'review-required')) status = 'review-required';

    return {
      formatCategory: category,
      plannedByPlan,
      status,
      variantBindingIds: matching.map((m) => m.id),
      destinationLabels: destLabels,
      explanation: `${matching.length} variant(s) mapped (${destLabels.join(', ')}).`,
    };
  });
}

export function inspectMessageIntegrityEvidence(input: {
  binding: DistributionVariantBinding;
  story: ApprovedStorySourceRef | undefined;
  metadata: VariantMetadataSnapshot | undefined;
}): MessageIntegrityReport {
  if (!input.story || !input.metadata) {
    return {
      variantBindingId: input.binding.id,
      status: 'missing-source',
      missingQualifications: [],
      missingDisclaimers: [],
      missingClaims: [],
      ctaConsistent: false,
      titleContentConsistent: false,
      notes: ['Approved story source or variant metadata snapshot is unavailable.'],
    };
  }
  const missingClaims = input.story.requiredClaimIds.filter(
    (c) => !input.metadata!.includedClaimIds.includes(c),
  );
  const missingQualifications = input.story.requiredQualificationNotes.filter(
    (q) => !input.metadata!.includedQualifications.includes(q),
  );
  const missingDisclaimers = input.story.requiredSafetyDisclaimers.filter(
    (d) => !input.metadata!.includedDisclaimers.includes(d),
  );
  const ctaConsistent = Boolean(input.metadata.ctaText.trim());
  const titleContentConsistent = Boolean(input.metadata.title.trim());

  const needsReview =
    missingClaims.length > 0 ||
    missingQualifications.length > 0 ||
    missingDisclaimers.length > 0 ||
    !ctaConsistent ||
    !titleContentConsistent;

  const notes: string[] = [];
  if (missingQualifications.length > 0) {
    notes.push(
      `Shortened adaptation omits required source qualification(s): "${missingQualifications.join('; ')}" — flagged for editorial review without autonomous rewriting.`,
    );
  }
  if (missingDisclaimers.length > 0) {
    notes.push(`Missing required safety/educational disclaimer: ${missingDisclaimers.join('; ')}.`);
  }
  if (!needsReview) {
    notes.push('All required source claims, qualifications, and disclaimers are preserved.');
  }

  return {
    variantBindingId: input.binding.id,
    status: needsReview ? 'review-required' : 'preserved',
    missingQualifications,
    missingDisclaimers,
    missingClaims,
    ctaConsistent,
    titleContentConsistent,
    notes,
  };
}

export function calculateReleaseBlastRadius(input: {
  story: ApprovedStorySourceRef;
  variants: readonly DistributionVariantBinding[];
  releases: readonly ReleasePackage[];
  manualPackages: readonly ManualDeliveryPackage[];
  publications: readonly PublicationRecord[];
  destinations: readonly ChannelDestination[];
  evidenceInvalidated?: boolean;
}): readonly ReleaseBlastRadiusItem[] {
  const items: ReleaseBlastRadiusItem[] = [];
  const hasNewerUpstream = input.story.latestAvailableRevisionId !== input.story.revisionId;

  const destLabel = (channelId: string) =>
    input.destinations.find((d) => d.id === channelId)?.displayName ?? channelId;

  for (const v of input.variants) {
    if (v.sourceRevisionRef !== input.story.revisionId) continue;
    items.push({
      entityKind: 'variant-binding',
      entityId: v.id,
      destinationLabel: destLabel(v.targetChannelRef),
      pinnedSourceRevision: v.sourceRevisionRef,
      upstreamLatestRevision: input.story.latestAvailableRevisionId,
      impactClassification: input.evidenceInvalidated
        ? 'mandatory-review-required'
        : hasNewerUpstream
          ? 'new-source-version-available'
          : 'pinned-version-still-valid',
      explanation: hasNewerUpstream
        ? `Variant remains pinned to ${v.sourceRevisionRef}; ${input.story.latestAvailableRevisionId} is available for opt-in comparison without silent asset replacement.`
        : `Variant pinned to latest approved ${v.sourceRevisionRef}.`,
    });
  }

  for (const rel of input.releases) {
    if (rel.sourceStoryRef !== input.story.id || rel.status === 'superseded') continue;
    const pub = input.publications.find((p) => p.releasePackageRevisionRef === rel.revisionId);
    const kind: ReleaseBlastRadiusItem['entityKind'] =
      pub && pub.publicationOutcome === 'published'
        ? 'published-record'
        : rel.status === 'draft'
          ? 'draft-release'
          : rel.deliveryMode === 'manual'
            ? 'manual-package'
            : rel.calendarEventRef
              ? 'scheduled-release'
              : rel.status === 'authorized'
                ? 'authorized-release'
                : 'draft-release';

    let classification: ReleaseBlastRadiusItem['impactClassification'] =
      'pinned-version-still-valid';
    if (input.evidenceInvalidated && kind !== 'published-record') {
      classification = 'release-suspended-invalidated-evidence';
    } else if (hasNewerUpstream) {
      classification =
        kind === 'draft-release'
          ? 'updated-release-revision-required'
          : kind === 'published-record'
            ? 'pinned-version-still-valid'
            : 'new-source-version-available';
    }

    items.push({
      entityKind: kind,
      entityId: rel.revisionId,
      destinationLabel: destLabel(rel.targetChannelRef),
      pinnedSourceRevision: rel.sourceRevisionRef,
      upstreamLatestRevision: input.story.latestAvailableRevisionId,
      impactClassification: classification,
      explanation:
        classification === 'release-suspended-invalidated-evidence'
          ? `Pinned release ${rel.revisionId} suspended because upstream supporting evidence was invalidated.`
          : hasNewerUpstream
            ? `Pinned release ${rel.revisionId} keeps ${rel.sourceRevisionRef} intact; creating an updated release for ${input.story.latestAvailableRevisionId} requires a new revision and fresh authorization.`
            : `Pinned release ${rel.revisionId} matches ${rel.sourceRevisionRef}.`,
    });
  }

  for (const mp of input.manualPackages) {
    const rel = input.releases.find((r) => r.revisionId === mp.releaseRevisionRef);
    if (!rel || rel.sourceStoryRef !== input.story.id) continue;
    items.push({
      entityKind: 'manual-package',
      entityId: mp.id,
      destinationLabel: destLabel(mp.destinationChannelRef),
      pinnedSourceRevision: rel.sourceRevisionRef,
      upstreamLatestRevision: input.story.latestAvailableRevisionId,
      impactClassification: hasNewerUpstream
        ? 'new-source-version-available'
        : 'pinned-version-still-valid',
      explanation: hasNewerUpstream
        ? `Manual Publishing Passport ${mp.id} remains bound to fingerprint ${mp.releaseFingerprint} (${rel.sourceRevisionRef}).`
        : `Manual Publishing Passport ${mp.id} is aligned with ${rel.sourceRevisionRef}.`,
    });
  }

  return items;
}

// ---------------------------------------------------------------------------
// 3. Release Engineering (Immutable Revisions, Fingerprint, 15 Gates, Collisions)
// ---------------------------------------------------------------------------

export function calculateReleaseFingerprint(
  pkg: Pick<
    ReleasePackage,
    | 'workspaceId'
    | 'projectId'
    | 'sourceStoryRef'
    | 'sourceRevisionRef'
    | 'contentVariantRevisionRef'
    | 'assetRevisionRefs'
    | 'metadataRevisionRef'
    | 'targetAccountRef'
    | 'targetChannelRef'
    | 'deliveryMode'
    | 'platformRequirementsRevisionRef'
    | 'publicationSettingsRef'
    | 'rightsEvidenceRefs'
    | 'disclosureRefs'
    | 'calendarEventRef'
  >,
): string {
  // Explicitly excludes authorization IDs & status fields to avoid circular identity dependencies (Section 12.3).
  const normalized = JSON.stringify({
    ws: pkg.workspaceId,
    proj: pkg.projectId,
    story: pkg.sourceStoryRef,
    storyRev: pkg.sourceRevisionRef,
    variantRev: pkg.contentVariantRevisionRef,
    assets: [...pkg.assetRevisionRefs].sort(),
    metaRev: pkg.metadataRevisionRef,
    account: pkg.targetAccountRef,
    channel: pkg.targetChannelRef,
    mode: pkg.deliveryMode,
    reqRev: pkg.platformRequirementsRevisionRef,
    settings: pkg.publicationSettingsRef,
    rights: [...pkg.rightsEvidenceRefs].sort(),
    disclosures: [...pkg.disclosureRefs].sort(),
    calendar: pkg.calendarEventRef ?? null,
  });
  return fnv1aHex(normalized);
}

export function validateReleasePackage(input: {
  release: ReleasePackage;
}): ChannelsDecisionAssessment<'valid-package-structure' | 'fingerprint-mismatch-or-incomplete'> {
  const expectedFp = calculateReleaseFingerprint(input.release);
  if (!input.release.releaseFingerprint || input.release.releaseFingerprint !== expectedFp) {
    return {
      outcome: 'fingerprint-mismatch-or-incomplete',
      reasonCodes: ['RELEASE_FINGERPRINT_MISMATCH'],
      summary: `Release ${input.release.revisionId} fingerprint (${input.release.releaseFingerprint ?? 'null'}) does not match normalized payload (${expectedFp}).`,
      evidenceRefs: [input.release.revisionId],
      affectedEntities: [input.release.revisionId],
      recommendedRemediation: [
        'Recompute deterministic release fingerprint on a draft revision and request fresh authorization.',
      ],
      limitations: [
        'Local fingerprint is an integrity aid, not a cryptographic signature or provider idempotency key.',
      ],
    };
  }
  return {
    outcome: 'valid-package-structure',
    reasonCodes: ['RELEASE_PACKAGE_FINGERPRINT_VERIFIED'],
    summary: `Release ${input.release.revisionId} matches deterministic fingerprint ${expectedFp}.`,
    evidenceRefs: [input.release.revisionId],
    affectedEntities: [input.release.revisionId],
    recommendedRemediation: [],
    limitations: ['Local payload integrity check only.'],
  };
}

export function createReleaseRevision(input: {
  previous: ReleasePackage;
  changes: Partial<
    Pick<
      ReleasePackage,
      | 'sourceRevisionRef'
      | 'contentVariantRevisionRef'
      | 'assetRevisionRefs'
      | 'metadataRevisionRef'
      | 'targetChannelRef'
      | 'targetAccountRef'
      | 'deliveryMode'
      | 'publicationSettingsRef'
      | 'rightsEvidenceRefs'
      | 'disclosureRefs'
      | 'calendarEventRef'
      | 'releaseWindowLabel'
    >
  >;
  createdAt: string;
}): {
  readonly nextDraft: ReleasePackage;
  readonly preservedPrevious: ReleasePackage;
} {
  // Never mutates the finalized/authorized revision in place (Section 12.2).
  const nextRevNumber = input.previous.revision + 1;
  const baseNext: ReleasePackage = {
    ...input.previous,
    ...input.changes,
    revision: nextRevNumber,
    revisionId: `${input.previous.id}-r${nextRevNumber}`,
    immutableLocked: false,
    supersedesRevisionId: input.previous.revisionId,
    status: 'draft',
    releaseFingerprint: null,
    createdAt: input.createdAt,
  };
  const fp = calculateReleaseFingerprint(baseNext);
  return {
    nextDraft: {
      ...baseNext,
      releaseFingerprint: fp,
    },
    preservedPrevious: input.previous,
  };
}

export function validateAuthorizationBinding(input: {
  release: ReleasePackage;
  authorization: ReleaseAuthorizationBinding | undefined;
  expectedOperation?: ChannelOperation;
  clockIso: string;
}): ChannelsDecisionAssessment<'authorization-valid-in-simulation' | 'authorization-invalid'> {
  const { release, authorization, clockIso } = input;
  const expectedOp = input.expectedOperation ?? 'publish';
  if (!authorization) {
    return {
      outcome: 'authorization-invalid',
      reasonCodes: ['HUMAN_AUTHORIZATION_MISSING'],
      summary: `Release ${release.revisionId} has no bound Governance authorization.`,
      evidenceRefs: [release.revisionId],
      affectedEntities: [release.revisionId],
      recommendedRemediation: [
        'Review all 15 preflight gates and authorize this exact release fingerprint.',
      ],
      limitations: ['Simulated frontend authorization binding.'],
    };
  }
  if (authorization.revoked) {
    return {
      outcome: 'authorization-invalid',
      reasonCodes: ['AUTHORIZATION_REVOKED'],
      summary: `Authorization ${authorization.id} was revoked.`,
      evidenceRefs: [authorization.id, release.revisionId],
      affectedEntities: [release.revisionId],
      recommendedRemediation: [
        'Request a new human authorization after resolving policy or content issues.',
      ],
      limitations: ['Simulated revocation check.'],
    };
  }
  const actualFp = calculateReleaseFingerprint(release);
  if (
    authorization.releaseRevisionRef !== release.revisionId ||
    authorization.releaseFingerprint !== actualFp ||
    release.releaseFingerprint !== actualFp
  ) {
    return {
      outcome: 'authorization-invalid',
      reasonCodes: ['AUTHORIZATION_FINGERPRINT_MISMATCH'],
      summary: `Authorization ${authorization.id} is bound to ${authorization.releaseFingerprint}, not current payload ${actualFp}.`,
      evidenceRefs: [authorization.id, release.revisionId],
      affectedEntities: [release.revisionId],
      recommendedRemediation: [
        'Previous authorization never transfers to a modified payload; authorize the new revision.',
      ],
      limitations: ['Prevents stale or replayed authorization.'],
    };
  }
  if (
    authorization.destinationChannelRef !== release.targetChannelRef ||
    authorization.deliveryMode !== release.deliveryMode ||
    authorization.operation !== expectedOp
  ) {
    return {
      outcome: 'authorization-invalid',
      reasonCodes: ['AUTHORIZATION_SCOPE_OR_DELIVERY_MODE_MISMATCH'],
      summary: `Authorization ${authorization.id} only permits ${authorization.deliveryMode} ${authorization.operation} on ${authorization.destinationChannelRef}.`,
      evidenceRefs: [authorization.id, release.revisionId],
      affectedEntities: [release.revisionId],
      recommendedRemediation: [
        'Changing delivery mode (e.g., direct → manual) or destination requires a new authorization.',
      ],
      limitations: ['Delivery contract integrity guard.'],
    };
  }
  const nowMs = parseIsoMs(clockIso);
  const fromMs = parseIsoMs(authorization.validFrom);
  const expMs = parseIsoMs(authorization.expiresAt);
  if (
    nowMs !== null &&
    ((fromMs !== null && nowMs < fromMs) || (expMs !== null && expMs <= nowMs))
  ) {
    return {
      outcome: 'authorization-invalid',
      reasonCodes: ['AUTHORIZATION_WINDOW_EXPIRED_OR_NOT_YET_VALID'],
      summary: `Authorization ${authorization.id} is outside validity window (${authorization.validFrom} → ${authorization.expiresAt ?? 'open'}).`,
      evidenceRefs: [authorization.id, release.revisionId],
      affectedEntities: [release.revisionId],
      recommendedRemediation: ['Re-authorize release for an active publication window.'],
      limitations: ['Injected evaluation clock check.'],
    };
  }
  return {
    outcome: 'authorization-valid-in-simulation',
    reasonCodes: ['AUTHORIZATION_BOUND_TO_EXACT_FINGERPRINT'],
    summary: `Simulated authorization ${authorization.id} matches fingerprint ${actualFp} (${release.deliveryMode}).`,
    evidenceRefs: [authorization.id, release.revisionId],
    affectedEntities: [release.revisionId],
    recommendedRemediation: [],
    limitations: [
      'Frontend simulation referencing Governance; grants zero real external authority.',
    ],
  };
}

export function validateCalendarReference(input: {
  release: ReleasePackage;
  calendarEvent: CanonicalCalendarEventRef | undefined;
  clockIso: string;
}): ChannelsDecisionAssessment<
  'calendar-valid' | 'calendar-warning' | 'calendar-blocked' | 'calendar-unscheduled'
> {
  if (!input.release.calendarEventRef) {
    return {
      outcome: 'calendar-unscheduled',
      reasonCodes: ['CALENDAR_EVENT_NOT_BOUND'],
      summary: 'No canonical Calendar event is linked yet.',
      evidenceRefs: [input.release.revisionId],
      affectedEntities: [input.release.revisionId],
      recommendedRemediation: [
        'Link an existing Calendar event or use immediate/manual handoff window.',
      ],
      limitations: ['Calendar owns canonical scheduling events.'],
    };
  }
  if (!input.calendarEvent || input.calendarEvent.workspaceId !== input.release.workspaceId) {
    return {
      outcome: 'calendar-blocked',
      reasonCodes: ['CALENDAR_EVENT_MISSING_OR_FOREIGN'],
      summary: `Referenced Calendar event ${input.release.calendarEventRef} is missing or belongs to another workspace.`,
      evidenceRefs: [input.release.revisionId],
      affectedEntities: [input.release.revisionId],
      recommendedRemediation: ['Bind a valid Calendar event in the active workspace.'],
      limitations: ['Cross-module reference check.'],
    };
  }
  if (!input.calendarEvent.timezone.trim()) {
    return {
      outcome: 'calendar-blocked',
      reasonCodes: ['CALENDAR_TIMEZONE_MISSING'],
      summary: `Calendar event ${input.calendarEvent.id} is missing an explicit timezone.`,
      evidenceRefs: [input.calendarEvent.id],
      affectedEntities: [input.release.revisionId],
      recommendedRemediation: ['Specify explicit IANA timezone in Calendar.'],
      limitations: ['Timezone integrity guard.'],
    };
  }
  const nowMs = parseIsoMs(input.clockIso);
  const eventMs = parseIsoMs(input.calendarEvent.normalizedUtcIso);
  if (
    input.calendarEvent.status === 'past-window' ||
    (nowMs !== null && eventMs !== null && eventMs < nowMs - 3_600_000)
  ) {
    return {
      outcome: 'calendar-blocked',
      reasonCodes: ['SCHEDULED_WINDOW_IN_PAST'],
      summary: `Calendar event ${input.calendarEvent.id} (${input.calendarEvent.scheduledLocalIso} ${input.calendarEvent.timezone}) is in the past.`,
      evidenceRefs: [input.calendarEvent.id],
      affectedEntities: [input.release.revisionId],
      recommendedRemediation: [
        'Propose a new Calendar window; past scheduled releases are never assumed eligible indefinitely.',
      ],
      limitations: ['Dispatch-time schedule guard.'],
    };
  }
  if (input.calendarEvent.dstAmbiguous || input.calendarEvent.status === 'conflict-flagged') {
    return {
      outcome: 'calendar-warning',
      reasonCodes: input.calendarEvent.dstAmbiguous
        ? ['DST_TRANSITION_AMBIGUITY']
        : ['CALENDAR_CONFLICT_FLAGGED'],
      summary: input.calendarEvent.dstAmbiguous
        ? `Calendar event ${input.calendarEvent.id} falls in a daylight-saving transition hour; verify UTC timestamp (${input.calendarEvent.normalizedUtcIso}).`
        : `Calendar event ${input.calendarEvent.id} has a scheduling conflict warning.`,
      evidenceRefs: [input.calendarEvent.id],
      affectedEntities: [input.release.revisionId],
      recommendedRemediation: ['Confirm normalized UTC timestamp in Calendar before dispatch.'],
      limitations: ['Calendar handoff preview only.'],
    };
  }
  return {
    outcome: 'calendar-valid',
    reasonCodes: ['CALENDAR_REFERENCE_VERIFIED'],
    summary: `Linked to Calendar event ${input.calendarEvent.id} (${input.calendarEvent.scheduledLocalIso} ${input.calendarEvent.timezone}).`,
    evidenceRefs: [input.calendarEvent.id],
    affectedEntities: [input.release.revisionId],
    recommendedRemediation: [],
    limitations: ['Read-only reference to canonical Calendar module.'],
  };
}

export function isValidIanaTimezone(zone: string | null | undefined): boolean {
  return kernelIsValidIanaTimezone(zone);
}

export function validateCalendarEventTemporalIntegrity(
  event: CanonicalCalendarEventRef,
  clockIso: string,
): ChannelsDecisionAssessment<'temporal-valid' | 'temporal-blocked'> {
  const zone = event.timezone.trim();
  if (!kernelIsValidIanaTimezone(zone)) {
    return {
      outcome: 'temporal-blocked',
      reasonCodes: ['INVALID_IANA_TIMEZONE'],
      summary: `Calendar event ${event.id} has an invalid or missing IANA timezone ("${event.timezone}").`,
      evidenceRefs: [event.id],
      affectedEntities: [event.id],
      recommendedRemediation: ['Configure a valid IANA timezone before linking this window.'],
      limitations: ['D4 unified temporal policy fails closed on invalid zones.'],
    };
  }

  const utcMs = parseStrictUtcMs(event.normalizedUtcIso);
  if (!Number.isFinite(utcMs)) {
    return {
      outcome: 'temporal-blocked',
      reasonCodes: ['INVALID_NORMALIZED_UTC_ISO'],
      summary: `Calendar event ${event.id} does not contain a valid strict UTC instant ("${event.normalizedUtcIso}").`,
      evidenceRefs: [event.id],
      affectedEntities: [event.id],
      recommendedRemediation: ['Resolve the event to an unambiguous UTC instant in Calendar.'],
      limitations: ['D4 unified temporal policy requires strict UTC execution instants.'],
    };
  }

  const explicit = validateExplicitOffsetInstant(
    event.scheduledLocalIso,
    zone,
    event.normalizedUtcIso,
  );
  if (!explicit.ok) {
    const mappedCode =
      explicit.code === 'OFFSET_MISMATCH_FOR_IANA_ZONE'
        ? 'OFFSET_MISMATCH_FOR_IANA_ZONE'
        : 'INCONSISTENT_OFFSET_OR_LOCAL_ISO';
    return {
      outcome: 'temporal-blocked',
      reasonCodes: [mappedCode],
      summary: `Calendar event ${event.id}: ${explicit.message}`,
      evidenceRefs: [event.id],
      affectedEntities: [event.id],
      recommendedRemediation: [
        'Choose a valid local wall-clock instant and explicit offset for the configured IANA timezone.',
      ],
      limitations: ['D4 unified temporal policy blocks nonexistent gaps and inconsistent offsets.'],
    };
  }

  if (event.dstAmbiguous) {
    return {
      outcome: 'temporal-blocked',
      reasonCodes: ['UNRESOLVED_DST_AMBIGUITY'],
      summary: `Calendar event ${event.id} falls in an unresolved DST transition fold (${event.scheduledLocalIso} ${zone}); explicit disambiguation is required before confirmation.`,
      evidenceRefs: [event.id],
      affectedEntities: [event.id],
      recommendedRemediation: [
        'Explicitly select the earlier or later DST instant in Calendar and clear ambiguity before linking.',
      ],
      limitations: ['D4 unified temporal policy blocks unresolved DST folds.'],
    };
  }

  if (event.status === 'conflict-flagged') {
    return {
      outcome: 'temporal-blocked',
      reasonCodes: ['CALENDAR_CONFLICT_FLAGGED'],
      summary: `Calendar event ${event.id} is conflict-flagged and cannot be linked until resolved.`,
      evidenceRefs: [event.id],
      affectedEntities: [event.id],
      recommendedRemediation: ['Resolve the scheduling conflict in Calendar before linking.'],
      limitations: ['Prevents confirming conflict-flagged windows.'],
    };
  }

  const nowMs = parseIsoMs(clockIso);
  if (event.status === 'past-window' || (nowMs !== null && utcMs <= nowMs)) {
    return {
      outcome: 'temporal-blocked',
      reasonCodes: ['SCHEDULED_WINDOW_IN_PAST'],
      summary: `Calendar event ${event.id} (${event.normalizedUtcIso}) is already in the past relative to ${clockIso}.`,
      evidenceRefs: [event.id],
      affectedEntities: [event.id],
      recommendedRemediation: ['Select or create a future confirmed Calendar window.'],
      limitations: ['Past windows cannot be confirmed for upcoming dispatch.'],
    };
  }

  return {
    outcome: 'temporal-valid',
    reasonCodes: ['CALENDAR_TEMPORAL_INTEGRITY_VERIFIED'],
    summary: `Calendar event ${event.id} verified at ${event.normalizedUtcIso} (${zone}).`,
    evidenceRefs: [event.id],
    affectedEntities: [event.id],
    recommendedRemediation: [],
    limitations: ['D4 temporal validation over explicit UTC instant and IANA zone.'],
  };
}

export interface ReleaseCalendarMutationInput {
  readonly workspaceId: string;
  readonly projectId?: string | null;
  readonly readOnly?: boolean;
  readonly workspaceArchived?: boolean;
  readonly projectArchived?: boolean;
  readonly canSchedulePermission?: boolean;
  readonly releaseRevisionId: string;
  readonly expectedRevision?: number;
  readonly expectedFingerprint?: string | null;
  readonly calendarEventId: string;
  readonly releases: readonly ReleasePackage[];
  readonly calendarEvents: readonly CanonicalCalendarEventRef[];
  readonly authorizations: readonly ReleaseAuthorizationBinding[];
  readonly publications: readonly PublicationRecord[];
  readonly workspaceBindings?: readonly WorkspaceChannelBinding[];
  readonly clockIso: string;
}

export interface ReleaseCalendarMutationResult {
  readonly outcome: 'linked' | 'branched' | 'blocked';
  readonly updatedRelease: ReleasePackage | null;
  readonly nextReleases: readonly ReleasePackage[];
  readonly nextAuthorizations: readonly ReleaseAuthorizationBinding[];
  readonly invalidatedAuthorizationIds: readonly string[];
  readonly assessment: ChannelsDecisionAssessment<'linked' | 'branched' | 'blocked'>;
}

function guardReleaseCalendarScopeAndTarget(input: ReleaseCalendarMutationInput):
  | {
      readonly ok: true;
      readonly release: ReleasePackage;
      readonly calendarEvent: CanonicalCalendarEventRef;
      readonly hasHistoricalPublication: boolean;
      readonly activeAuthorizations: readonly ReleaseAuthorizationBinding[];
    }
  | {
      readonly ok: false;
      readonly assessment: ChannelsDecisionAssessment<'blocked'>;
    } {
  const block = (
    reasonCodes: readonly string[],
    summary: string,
    evidenceRefs: readonly string[],
    affectedEntities: readonly string[],
    recommendedRemediation: readonly string[],
  ) => ({
    ok: false as const,
    assessment: {
      outcome: 'blocked' as const,
      reasonCodes,
      summary,
      evidenceRefs,
      affectedEntities,
      recommendedRemediation,
      limitations: ['CAL-01 Slice 0.1 fail-closed scheduling safety guard.'],
    },
  });

  if (input.readOnly || input.workspaceArchived || input.projectArchived) {
    const reasons: string[] = [];
    if (input.readOnly) reasons.push('PROJECT_OR_WORKSPACE_READ_ONLY');
    if (input.workspaceArchived) reasons.push('WORKSPACE_ARCHIVED');
    if (input.projectArchived) reasons.push('PROJECT_ARCHIVED');
    return block(
      reasons,
      `BLOCKED: Cannot modify release scheduling in a read-only or archived scope (${reasons.join(', ')}).`,
      [input.workspaceId, input.releaseRevisionId],
      [input.releaseRevisionId],
      ['Restore the workspace/project or resume it to Draft/Active before scheduling changes.'],
    );
  }

  if (input.canSchedulePermission === false) {
    return block(
      ['SCHEDULE_PERMISSION_DENIED'],
      `BLOCKED: Current scope lacks permission to modify scheduling for ${input.releaseRevisionId}.`,
      [input.releaseRevisionId],
      [input.releaseRevisionId],
      ['Obtain scheduling permission in the active workspace before updating release windows.'],
    );
  }

  const release = input.releases.find((r) => r.revisionId === input.releaseRevisionId);
  if (
    !release ||
    release.workspaceId !== input.workspaceId ||
    (input.projectId && release.projectId !== input.projectId)
  ) {
    return block(
      ['RELEASE_NOT_FOUND_OR_OUT_OF_SCOPE'],
      `BLOCKED: Release ${input.releaseRevisionId} does not exist in active workspace "${input.workspaceId}"${input.projectId ? ` / project "${input.projectId}"` : ''}.`,
      [input.workspaceId, input.releaseRevisionId],
      [input.releaseRevisionId],
      ['Select a release package belonging strictly to the active workspace and project.'],
    );
  }

  if (input.workspaceBindings && input.workspaceBindings.length > 0) {
    const binding = input.workspaceBindings.find(
      (b) => b.workspaceId === input.workspaceId && b.destinationRef === release.targetChannelRef,
    );
    if (binding && (binding.status !== 'active' || binding.accessLevel === 'read-only')) {
      return block(
        ['CHANNEL_BINDING_READ_ONLY_OR_INACTIVE'],
        `BLOCKED: Channel destination ${release.targetChannelRef} binding is "${binding.status}" (${binding.accessLevel}) in workspace ${input.workspaceId}.`,
        [binding.id, release.revisionId],
        [release.revisionId],
        ['Activate a writable workspace channel binding in Connected Channels before scheduling.'],
      );
    }
  }

  if (input.expectedRevision !== undefined && release.revision !== input.expectedRevision) {
    return block(
      ['STALE_RELEASE_REVISION'],
      `BLOCKED: Stale revision for ${release.revisionId} (expected r${input.expectedRevision}, current r${release.revision}).`,
      [release.revisionId],
      [release.revisionId],
      ['Reload the latest release revision before submitting scheduling changes.'],
    );
  }

  if (
    input.expectedFingerprint !== undefined &&
    release.releaseFingerprint !== input.expectedFingerprint
  ) {
    return block(
      ['STALE_RELEASE_FINGERPRINT'],
      `BLOCKED: Release ${release.revisionId} fingerprint changed since preview (expected ${input.expectedFingerprint ?? 'null'}, current ${release.releaseFingerprint ?? 'null'}).`,
      [release.revisionId],
      [release.revisionId],
      ['Re-inspect the latest release revision and fingerprint before proceeding.'],
    );
  }

  const calendarEvent = input.calendarEvents.find((c) => c.id === input.calendarEventId);
  if (
    !calendarEvent ||
    calendarEvent.workspaceId !== input.workspaceId ||
    calendarEvent.workspaceId !== release.workspaceId
  ) {
    return block(
      ['CALENDAR_EVENT_MISSING_OR_FOREIGN'],
      `BLOCKED: Calendar event "${input.calendarEventId}" does not exist in workspace "${input.workspaceId}" (cross-workspace references are prohibited).`,
      [input.releaseRevisionId, input.calendarEventId],
      [input.releaseRevisionId],
      ['Select a canonical Calendar event owned by the same workspace as the release package.'],
    );
  }

  const temporalCheck = validateCalendarEventTemporalIntegrity(calendarEvent, input.clockIso);
  if (temporalCheck.outcome !== 'temporal-valid') {
    return block(
      temporalCheck.reasonCodes,
      `BLOCKED: ${temporalCheck.summary}`,
      [...temporalCheck.evidenceRefs, release.revisionId],
      [release.revisionId, calendarEvent.id],
      temporalCheck.recommendedRemediation,
    );
  }

  const hasHistoricalPublication = input.publications.some(
    (p) =>
      p.workspaceId === release.workspaceId && p.releasePackageRevisionRef === release.revisionId,
  );
  const activeAuthorizations = input.authorizations.filter(
    (a) => a.releaseRevisionRef === release.revisionId && !a.revoked,
  );

  return {
    ok: true,
    release,
    calendarEvent,
    hasHistoricalPublication,
    activeAuthorizations,
  };
}

/**
 * Links a validated same-workspace Calendar event strictly to an UNLOCKED, UNPUBLISHED draft release.
 * Rejects locked/authorized/published/superseded releases, never rebinds authorizations silently,
 * and revokes any stale authorization record if a draft fingerprint changes.
 */
export function linkReleaseCalendarEvent(
  input: ReleaseCalendarMutationInput,
): ReleaseCalendarMutationResult {
  const checked = guardReleaseCalendarScopeAndTarget(input);
  if (!checked.ok) {
    return {
      outcome: 'blocked',
      updatedRelease: null,
      nextReleases: input.releases,
      nextAuthorizations: input.authorizations,
      invalidatedAuthorizationIds: [],
      assessment: checked.assessment,
    };
  }

  const { release, calendarEvent, hasHistoricalPublication, activeAuthorizations } = checked;

  if (hasHistoricalPublication) {
    return {
      outcome: 'blocked',
      updatedRelease: null,
      nextReleases: input.releases,
      nextAuthorizations: input.authorizations,
      invalidatedAuthorizationIds: [],
      assessment: {
        outcome: 'blocked',
        reasonCodes: ['HISTORICAL_PUBLICATION_EVIDENCE_IMMUTABLE'],
        summary: `BLOCKED: Release ${release.revisionId} already has historical delivery/publication evidence and cannot be mutated in place.`,
        evidenceRefs: [release.revisionId, calendarEvent.id],
        affectedEntities: [release.revisionId],
        recommendedRemediation: [
          'Preserve historical publication receipts untouched and branch a new occurrence/draft revision if a new release is intended.',
        ],
        limitations: ['Historical receipts, publishedAt timestamps, and proof remain immutable.'],
      },
    };
  }

  if (release.status === 'superseded' || release.status === 'suspended') {
    return {
      outcome: 'blocked',
      updatedRelease: null,
      nextReleases: input.releases,
      nextAuthorizations: input.authorizations,
      invalidatedAuthorizationIds: [],
      assessment: {
        outcome: 'blocked',
        reasonCodes: ['RELEASE_REVISION_NOT_EDITABLE'],
        summary: `BLOCKED: Release ${release.revisionId} is "${release.status}" and cannot be edited directly.`,
        evidenceRefs: [release.revisionId],
        affectedEntities: [release.revisionId],
        recommendedRemediation: [
          'Branch a new draft release revision and obtain fresh human authorization.',
        ],
        limitations: ['Superseded and suspended revisions are immutable history.'],
      },
    };
  }

  if (
    release.immutableLocked ||
    release.status === 'authorized' ||
    activeAuthorizations.length > 0
  ) {
    return {
      outcome: 'blocked',
      updatedRelease: null,
      nextReleases: input.releases,
      nextAuthorizations: input.authorizations,
      invalidatedAuthorizationIds: [],
      assessment: {
        outcome: 'blocked',
        reasonCodes: ['LOCKED_OR_AUTHORIZED_RELEASE_IMMUTABLE'],
        summary: `BLOCKED: Release ${release.revisionId} is immutable/authorized (${release.releaseFingerprint}). Direct Calendar edits and silent authorization rebinding are prohibited; branch a new draft revision and obtain fresh human authorization.`,
        evidenceRefs: [
          release.revisionId,
          calendarEvent.id,
          ...activeAuthorizations.map((a) => a.id),
        ],
        affectedEntities: [release.revisionId],
        recommendedRemediation: [
          'Use "Branch Draft for Calendar Slot" to create a new draft revision and explicitly authorize its new fingerprint.',
        ],
        limitations: [
          'Approved release snapshots are immutable and existing authorizations never transfer.',
        ],
      },
    };
  }

  const updatedBase: ReleasePackage = {
    ...release,
    calendarEventRef: calendarEvent.id,
    releaseWindowLabel: calendarEvent.windowLabel,
  };
  const nextFp = calculateReleaseFingerprint(updatedBase);
  const updatedRelease: ReleasePackage = {
    ...updatedBase,
    releaseFingerprint: nextFp,
  };

  const fingerprintChanged = nextFp !== release.releaseFingerprint;
  const invalidatedAuthorizationIds: string[] = [];
  const nextAuthorizations = input.authorizations.map((a) => {
    if (a.releaseRevisionRef === release.revisionId && !a.revoked && fingerprintChanged) {
      invalidatedAuthorizationIds.push(a.id);
      return { ...a, revoked: true };
    }
    return a;
  });

  const nextReleases = input.releases.map((r) =>
    r.revisionId === release.revisionId ? updatedRelease : r,
  );

  return {
    outcome: 'linked',
    updatedRelease,
    nextReleases,
    nextAuthorizations,
    invalidatedAuthorizationIds,
    assessment: {
      outcome: 'linked',
      reasonCodes: ['DRAFT_CALENDAR_EVENT_LINKED'],
      summary: `Linked canonical Calendar event ${calendarEvent.id} (${calendarEvent.windowLabel}) to draft ${release.revisionId} with fingerprint ${nextFp}. Human authorization is required before dispatch.`,
      evidenceRefs: [release.revisionId, calendarEvent.id],
      affectedEntities: [release.revisionId],
      recommendedRemediation: [
        'Review all preflight gates and explicitly authorize this draft fingerprint.',
      ],
      limitations: ['Linking a Calendar event on a draft never grants publishing authority.'],
    },
  };
}

/**
 * Safely branches a new unlocked draft release revision with an updated Calendar window,
 * preserving the prior revision snapshot and all historical publication evidence untouched,
 * and revoking any active authorization on an un-dispatched superseded revision.
 */
export function branchReleaseWithCalendarEvent(
  input: ReleaseCalendarMutationInput,
): ReleaseCalendarMutationResult {
  const checked = guardReleaseCalendarScopeAndTarget(input);
  if (!checked.ok) {
    return {
      outcome: 'blocked',
      updatedRelease: null,
      nextReleases: input.releases,
      nextAuthorizations: input.authorizations,
      invalidatedAuthorizationIds: [],
      assessment: checked.assessment,
    };
  }

  const { release, calendarEvent, hasHistoricalPublication } = checked;

  if (release.status === 'superseded') {
    return {
      outcome: 'blocked',
      updatedRelease: null,
      nextReleases: input.releases,
      nextAuthorizations: input.authorizations,
      invalidatedAuthorizationIds: [],
      assessment: {
        outcome: 'blocked',
        reasonCodes: ['CANNOT_BRANCH_SUPERSEDED_REVISION'],
        summary: `BLOCKED: Release ${release.revisionId} is already superseded. Select the latest revision before branching.`,
        evidenceRefs: [release.revisionId],
        affectedEntities: [release.revisionId],
        recommendedRemediation: ['Open the latest non-superseded revision of this release.'],
        limitations: ['Prevents branching from stale superseded history.'],
      },
    };
  }

  const maxRev = input.releases
    .filter((r) => r.workspaceId === release.workspaceId && r.id === release.id)
    .reduce((max, r) => Math.max(max, r.revision), release.revision);

  const { nextDraft: rawDraft } = createReleaseRevision({
    previous: { ...release, revision: maxRev },
    changes: {
      calendarEventRef: calendarEvent.id,
      releaseWindowLabel: calendarEvent.windowLabel,
    },
    createdAt: input.clockIso,
  });
  const nextDraft: ReleasePackage = {
    ...rawDraft,
    supersedesRevisionId: release.revisionId,
  };

  const invalidatedAuthorizationIds: string[] = [];
  const nextAuthorizations = input.authorizations.map((a) => {
    if (!hasHistoricalPublication && a.releaseRevisionRef === release.revisionId && !a.revoked) {
      invalidatedAuthorizationIds.push(a.id);
      return { ...a, revoked: true };
    }
    return a;
  });

  // Preserve historical published revisions completely untouched; mark un-dispatched prior revision superseded
  // while keeping its immutable snapshot fields (fingerprint, calendarEventRef, releaseWindowLabel) intact.
  const nextReleases = [
    ...input.releases.map((r) =>
      !hasHistoricalPublication && r.revisionId === release.revisionId
        ? { ...r, status: 'superseded' as const }
        : r,
    ),
    nextDraft,
  ];

  return {
    outcome: 'branched',
    updatedRelease: nextDraft,
    nextReleases,
    nextAuthorizations,
    invalidatedAuthorizationIds,
    assessment: {
      outcome: 'branched',
      reasonCodes: [
        'RELEASE_BRANCHED_FOR_CALENDAR_CHANGE',
        ...(invalidatedAuthorizationIds.length > 0
          ? ['PRIOR_AUTHORIZATION_INVALIDATED_NO_TRANSFER']
          : []),
      ],
      summary: `Created draft revision ${nextDraft.revisionId} (${nextDraft.releaseFingerprint}) linked to ${calendarEvent.id}. Prior revision ${release.revisionId} snapshot and historical evidence preserved${invalidatedAuthorizationIds.length > 0 ? `; invalidated ${invalidatedAuthorizationIds.length} prior authorization(s) without transfer` : ''}. Fresh human authorization required.`,
      evidenceRefs: [release.revisionId, nextDraft.revisionId, calendarEvent.id],
      affectedEntities: [release.revisionId, nextDraft.revisionId],
      recommendedRemediation: [
        'Inspect preflight gates on the new draft revision and issue a fresh human authorization.',
      ],
      limitations: ['Prior authorization never transfers across scheduling revisions.'],
    },
  };
}

/**
 * Invalidates active authorizations and suspends un-dispatched approved releases when an external
 * Calendar scheduling change alters the referenced window contract, while strictly preserving
 * approved release snapshots and all historical delivery receipts / timestamps / verification proof.
 */
export function invalidateAuthorizationsForSchedulingChange(input: {
  readonly workspaceId: string;
  readonly calendarEventId: string;
  readonly releases: readonly ReleasePackage[];
  readonly authorizations: readonly ReleaseAuthorizationBinding[];
  readonly publications: readonly PublicationRecord[];
}): {
  readonly invalidatedReleaseRevisionIds: readonly string[];
  readonly invalidatedAuthorizationIds: readonly string[];
  readonly preservedHistoricalReleaseRevisionIds: readonly string[];
  readonly nextReleases: readonly ReleasePackage[];
  readonly nextAuthorizations: readonly ReleaseAuthorizationBinding[];
} {
  const invalidatedReleaseRevisionIds: string[] = [];
  const preservedHistoricalReleaseRevisionIds: string[] = [];
  const publishedRevisionSet = new Set(
    input.publications
      .filter((p) => p.workspaceId === input.workspaceId)
      .map((p) => p.releasePackageRevisionRef),
  );

  const nextReleases = input.releases.map((rel) => {
    if (
      rel.workspaceId !== input.workspaceId ||
      rel.calendarEventRef !== input.calendarEventId ||
      rel.status === 'superseded'
    ) {
      return rel;
    }

    if (publishedRevisionSet.has(rel.revisionId)) {
      preservedHistoricalReleaseRevisionIds.push(rel.revisionId);
      return rel;
    }

    const hasActiveAuth = input.authorizations.some(
      (a) => a.releaseRevisionRef === rel.revisionId && !a.revoked,
    );
    if (rel.immutableLocked || rel.status === 'authorized' || hasActiveAuth) {
      invalidatedReleaseRevisionIds.push(rel.revisionId);
      // Preserve immutable approved snapshot fields untouched; suspend dispatch until a new revision is authorized.
      return { ...rel, status: 'suspended' as const };
    }

    return rel;
  });

  const invSet = new Set(invalidatedReleaseRevisionIds);
  const invalidatedAuthorizationIds: string[] = [];
  const nextAuthorizations = input.authorizations.map((a) => {
    if (invSet.has(a.releaseRevisionRef) && !a.revoked) {
      invalidatedAuthorizationIds.push(a.id);
      return { ...a, revoked: true };
    }
    return a;
  });

  return {
    invalidatedReleaseRevisionIds,
    invalidatedAuthorizationIds,
    preservedHistoricalReleaseRevisionIds,
    nextReleases,
    nextAuthorizations,
  };
}

export function evaluateReleaseGates(input: {
  release: ReleasePackage;
  story: ApprovedStorySourceRef | undefined;
  binding: DistributionVariantBinding | undefined;
  destination: ChannelDestination | undefined;
  account: ChannelAccount | undefined;
  connection: ChannelConnectionRef | undefined;
  publishSnapshot: PlatformCapabilitySnapshot | undefined;
  adapter: ChannelAdapterInterface | undefined;
  formatProfile: FormatProfile | undefined;
  requirements: PlatformRequirementsRevision | undefined;
  assets: readonly ApprovedAssetRevisionRef[];
  rightsRecords: readonly RightsEvidenceRecordRef[];
  metadata: VariantMetadataSnapshot | undefined;
  settings: PublicationSettingsSnapshot | undefined;
  authorization: ReleaseAuthorizationBinding | undefined;
  calendarEvent: CanonicalCalendarEventRef | undefined;
  clockIso: string;
}): {
  readonly gates: readonly ReleaseGateEvaluation[];
  readonly nonCompensatoryVerdict: 'eligible' | 'eligible-with-warnings' | 'blocked';
  readonly blockingGateCategories: readonly string[];
} {
  const { release, clockIso } = input;
  const gates: ReleaseGateEvaluation[] = [];

  const pushGate = (
    category: ReleaseGateEvaluation['category'],
    label: string,
    mandatory: boolean,
    outcome: ReleaseGateEvaluation['outcome'],
    reasonCodes: readonly string[],
    evidenceRefs: readonly string[],
    responsibleOwner: string,
    remediationProposal: string,
  ) => {
    gates.push({
      id: `gate-${release.revisionId}-${category}`,
      releaseRevisionRef: release.revisionId,
      gateDefinitionRef: `GATEDEF-V27-${category.toUpperCase()}`,
      category,
      label,
      ruleRevision: 'v27.1',
      mandatory,
      outcome,
      evidenceRefs,
      reasonCodes,
      validatedAt: clockIso,
      responsibleOwner,
      remediationProposal,
      origin: 'local-deterministic',
    });
  };

  // 1. Source approval
  const sourceOk = Boolean(input.story && input.story.approvedForDistribution);
  pushGate(
    'source-approval',
    'Source Story Approval',
    true,
    sourceOk ? 'pass' : 'block',
    sourceOk ? ['SOURCE_APPROVED'] : ['SOURCE_UNAPPROVED_OR_MISSING'],
    input.story ? [input.story.id] : [],
    'Story Intelligence / Script',
    sourceOk ? 'None' : 'Approve canonical story revision before building release.',
  );

  // 2. Asset availability
  const boundAssets = release.assetRevisionRefs
    .map((id) => input.assets.find((a) => `${a.id}@${a.revisionId}` === id || a.id === id))
    .filter((a): a is ApprovedAssetRevisionRef => Boolean(a));
  const assetsAllPresent =
    boundAssets.length > 0 &&
    boundAssets.length === release.assetRevisionRefs.length &&
    boundAssets.every((a) => !a.withdrawn);
  const localBinaryMissing = boundAssets.some((a) => !a.localAssetAvailable);
  pushGate(
    'asset-availability',
    'Approved Media Asset Availability',
    true,
    !assetsAllPresent
      ? 'block'
      : localBinaryMissing && release.deliveryMode === 'direct'
        ? 'block'
        : localBinaryMissing
          ? 'warn'
          : 'pass',
    !assetsAllPresent
      ? ['ASSET_MISSING_OR_WITHDRAWN']
      : localBinaryMissing
        ? ['LOCAL_DEMO_BINARY_UNAVAILABLE']
        : ['ASSETS_VERIFIED'],
    boundAssets.map((a) => `${a.id}@${a.revisionId}`),
    'Media Library',
    !assetsAllPresent
      ? 'Attach non-withdrawn Media Library asset revisions.'
      : localBinaryMissing
        ? 'Local binary absent in frontend demo; complete export claims remain blocked.'
        : 'None',
  );

  // 3. Source revision integrity
  const fpValid = validateReleasePackage({ release }).outcome === 'valid-package-structure';
  const revAligned = Boolean(
    input.story &&
    release.sourceRevisionRef === input.story.revisionId &&
    (!input.binding || input.binding.sourceRevisionRef === release.sourceRevisionRef) &&
    fpValid,
  );
  const newerAvailable = Boolean(
    input.story && input.story.latestAvailableRevisionId !== release.sourceRevisionRef,
  );
  pushGate(
    'source-revision-integrity',
    'Source Revision & Fingerprint Integrity',
    true,
    !fpValid || !input.story ? 'block' : newerAvailable ? 'warn' : revAligned ? 'pass' : 'warn',
    !fpValid
      ? ['RELEASE_FINGERPRINT_TAMPER_OR_MISMATCH']
      : newerAvailable
        ? ['NEWER_UPSTREAM_SOURCE_REVISION_AVAILABLE']
        : ['REVISION_PIN_VERIFIED'],
    [release.revisionId],
    'Channels Release Engineering',
    !fpValid
      ? 'Create a fresh draft release revision and recompute Release Fingerprint.'
      : newerAvailable
        ? 'Pinned revision remains valid; review Release Blast Radius if upgrading.'
        : 'None',
  );

  // 4. Destination eligibility
  const destValid = validateChannelDestination({
    workspaceId: release.workspaceId,
    destination: input.destination,
    account: input.account,
    expectedAccountRef: release.targetAccountRef,
  });
  const capRes = resolveEffectiveCapability({
    workspaceId: release.workspaceId,
    destination: input.destination,
    account: input.account,
    connection: input.connection,
    snapshot: input.publishSnapshot,
    adapter: input.adapter,
    operation: 'publish',
    requestedDeliveryMode: release.deliveryMode,
    hasOperationAuthorization: true, // Evaluated separately in Gate 15
    clockIso,
  });
  const destEligible =
    destValid.outcome === 'valid-destination' && capRes.assessment.outcome !== 'operation-blocked';
  pushGate(
    'destination-eligibility',
    'Destination & Delivery Mode Eligibility',
    true,
    destEligible ? 'pass' : 'block',
    destEligible
      ? capRes.assessment.reasonCodes
      : [...destValid.reasonCodes, ...capRes.assessment.reasonCodes],
    [...destValid.evidenceRefs, ...capRes.assessment.evidenceRefs],
    'Channels → Connected Channels',
    destEligible
      ? 'None'
      : (capRes.assessment.recommendedRemediation[0] ??
          'Resolve destination account topology or unsupported delivery capability.'),
  );

  // 5. Platform format requirements
  const reqFresh = input.requirements
    ? deriveCapabilityFreshness({
        checkedAt: input.requirements.effectiveDate,
        expiresAt: null,
        clockIso,
        staleAfterDays: input.requirements.staleAfterDays,
      })
    : 'unknown';
  const durationExceeded = Boolean(
    input.formatProfile?.maxDurationSec &&
    boundAssets.some(
      (a) => a.durationSec !== null && a.durationSec > input.formatProfile!.maxDurationSec!,
    ),
  );
  const coverMissing = Boolean(
    input.formatProfile?.requiresCoverAsset && !input.metadata?.coverAssetRevisionRef,
  );
  pushGate(
    'platform-format-requirements',
    'Platform Format & Requirements Profile',
    true,
    !input.formatProfile || !input.requirements || durationExceeded || coverMissing
      ? 'block'
      : reqFresh === 'stale'
        ? 'warn'
        : 'pass',
    durationExceeded
      ? ['DURATION_EXCEEDS_FORMAT_LIMIT']
      : coverMissing
        ? ['REQUIRED_COVER_ASSET_MISSING']
        : reqFresh === 'stale'
          ? ['PLATFORM_REQUIREMENTS_REVISION_STALE']
          : ['FORMAT_PROFILE_SATISFIED'],
    input.formatProfile ? [input.formatProfile.id] : [],
    'Media Intelligence / Channels',
    durationExceeded || coverMissing
      ? 'Bind a compliant format cut and required cover/thumbnail revision.'
      : reqFresh === 'stale'
        ? 'Review platform requirements specification revision.'
        : 'None',
  );

  // 6. Metadata completeness
  const metaComplete = Boolean(
    input.metadata && input.metadata.title.trim() && input.metadata.ctaText.trim(),
  );
  pushGate(
    'metadata-completeness',
    'Release Metadata Completeness',
    true,
    metaComplete ? 'pass' : 'block',
    metaComplete ? ['METADATA_COMPLETE'] : ['METADATA_TITLE_OR_CTA_MISSING'],
    input.metadata ? [input.metadata.id] : [],
    'Channels → Distribution',
    metaComplete ? 'None' : 'Complete release title, description, and CTA metadata snapshot.',
  );

  // 7. Caption requirements
  const charLimit = input.formatProfile?.maxCharacters ?? null;
  const captionPresent = Boolean(input.metadata && input.metadata.caption.trim());
  const captionOverLimit = Boolean(
    charLimit && input.metadata && input.metadata.caption.length > charLimit,
  );
  pushGate(
    'caption-requirements',
    'Caption & Character Bounds',
    true,
    !captionPresent || captionOverLimit ? 'block' : 'pass',
    !captionPresent
      ? ['CAPTION_EMPTY']
      : captionOverLimit
        ? ['CAPTION_EXCEEDS_MAX_CHARACTERS']
        : ['CAPTION_VALID'],
    input.metadata ? [input.metadata.id] : [],
    'Channels → Distribution',
    !captionPresent || captionOverLimit
      ? 'Provide a platform-compliant caption within character limits.'
      : 'None',
  );

  // 8. Rights evidence (STRICT NON-COMPENSATORY MANDATORY GATE)
  const boundRights = input.rightsRecords.filter((r) => release.rightsEvidenceRefs.includes(r.id));
  const platformId = input.destination?.platformRef ?? '';
  const rightsCleared =
    boundRights.length > 0 &&
    boundRights.every((r) => {
      const expMs = parseIsoMs(r.expiresAt);
      const nowMs = parseIsoMs(clockIso);
      const notExpired = expMs === null || nowMs === null || expMs > nowMs;
      return r.status === 'cleared' && r.allowedPlatforms.includes(platformId) && notExpired;
    });
  pushGate(
    'rights-evidence',
    'Media Rights & Platform License Clearance',
    true,
    rightsCleared ? 'pass' : 'block',
    rightsCleared ? ['RIGHTS_CLEARED_FOR_PLATFORM'] : ['RIGHTS_EVIDENCE_MISSING_OR_RESTRICTED'],
    boundRights.map((r) => r.id),
    'Media Library',
    rightsCleared
      ? 'None'
      : 'Attach cleared Media Library rights evidence covering this platform (non-compensatory hard block).',
  );

  // 9. Disclosure requirements
  const reqDisclosures = input.requirements?.mandatoryDisclosures ?? [];
  const unknownDisclosure = release.disclosureRefs.includes('DISCLOSURE-UNKNOWN');
  const missingDisclosures = reqDisclosures.filter((d) => !release.disclosureRefs.includes(d));
  pushGate(
    'disclosure-requirements',
    'Mandatory Platform & Educational Disclosures',
    true,
    unknownDisclosure ? 'unknown' : missingDisclosures.length > 0 ? 'block' : 'pass',
    unknownDisclosure
      ? ['DISCLOSURE_REQUIREMENT_UNKNOWN']
      : missingDisclosures.length > 0
        ? ['MANDATORY_DISCLOSURE_MISSING']
        : ['DISCLOSURES_SATISFIED'],
    release.disclosureRefs,
    'Channels Compliance',
    unknownDisclosure || missingDisclosures.length > 0
      ? `Include mandatory disclosures (${missingDisclosures.join(', ') || 'verify platform policy'}).`
      : 'None',
  );

  // 10. Privacy and safety requirements
  const restrictedVis = input.settings?.visibility === 'restricted';
  pushGate(
    'privacy-and-safety',
    'Privacy, Visibility & Workspace Safety',
    true,
    restrictedVis ? 'warn' : 'pass',
    restrictedVis ? ['RESTRICTED_VISIBILITY_REVIEW'] : ['PRIVACY_SAFETY_OK'],
    input.settings ? [input.settings.id] : [],
    'AI System → Governance',
    restrictedVis ? 'Confirm restricted visibility audience eligibility.' : 'None',
  );

  // 11. Accessibility requirements
  const needsA11y = input.requirements?.requiresAccessibilityAltOrCaptions ?? false;
  const a11yOk = !needsA11y || Boolean(input.metadata?.accessibilityCaptionsReady);
  pushGate(
    'accessibility-requirements',
    'Closed Captions & Alt-Text Accessibility',
    false,
    !needsA11y ? 'not-applicable' : a11yOk ? 'pass' : 'warn',
    !needsA11y
      ? ['A11Y_NOT_REQUIRED_FOR_FORMAT']
      : a11yOk
        ? ['A11Y_CAPTIONS_READY']
        : ['A11Y_CAPTIONS_PENDING'],
    input.metadata ? [input.metadata.id] : [],
    'Media Library / Transcript',
    a11yOk ? 'None' : 'Attach reviewed subtitle/alt-text track before publishing.',
  );

  // 12. Message integrity
  const msgReport = input.binding
    ? inspectMessageIntegrityEvidence({
        binding: input.binding,
        story: input.story,
        metadata: input.metadata,
      })
    : null;
  const msgOutcome: ReleaseGateEvaluation['outcome'] = !msgReport
    ? 'unknown'
    : msgReport.missingDisclaimers.length > 0
      ? 'block'
      : msgReport.status === 'review-required'
        ? 'warn'
        : 'pass';
  pushGate(
    'message-integrity',
    'Source Claim & Qualification Integrity',
    true,
    msgOutcome,
    msgOutcome === 'pass'
      ? ['MESSAGE_INTEGRITY_PRESERVED']
      : ['ADAPTATION_OMITS_QUALIFICATION_OR_DISCLAIMER'],
    input.binding ? [input.binding.id] : [],
    'Story Intelligence / Research Lab',
    msgOutcome === 'pass'
      ? 'None'
      : (msgReport?.notes[0] ?? 'Review omitted source qualification in shortened adaptation.'),
  );

  // 13. Scheduling consistency
  const calCheck = validateCalendarReference({
    release,
    calendarEvent: input.calendarEvent,
    clockIso,
  });
  pushGate(
    'scheduling-consistency',
    'Canonical Calendar Window Consistency',
    release.deliveryMode !== 'manual',
    calCheck.outcome === 'calendar-blocked'
      ? 'block'
      : calCheck.outcome === 'calendar-warning'
        ? 'warn'
        : calCheck.outcome === 'calendar-unscheduled' && release.deliveryMode === 'manual'
          ? 'not-applicable'
          : calCheck.outcome === 'calendar-unscheduled'
            ? 'warn'
            : 'pass',
    calCheck.reasonCodes,
    calCheck.evidenceRefs,
    'Calendar',
    calCheck.recommendedRemediation[0] ?? 'None',
  );

  // 14. Capability freshness
  const capFresh = input.publishSnapshot
    ? deriveCapabilityFreshness({
        checkedAt: input.publishSnapshot.checkedAt,
        expiresAt: input.publishSnapshot.expiresAt,
        clockIso,
      })
    : 'unknown';
  pushGate(
    'capability-freshness',
    'Platform Capability Snapshot Freshness',
    true,
    capFresh === 'current' ? 'pass' : capFresh === 'stale' ? 'warn' : 'block',
    [`CAPABILITY_FRESHNESS_${capFresh.toUpperCase()}`],
    input.publishSnapshot ? [input.publishSnapshot.id] : [],
    'Channels → Connected Channels',
    capFresh === 'current' ? 'None' : 'Refresh capability snapshot evidence.',
  );

  // 15. Human authorization
  const authCheck = validateAuthorizationBinding({
    release,
    authorization: input.authorization,
    expectedOperation: 'publish',
    clockIso,
  });
  pushGate(
    'human-authorization',
    'Fingerprint-Bound Human Authorization',
    true,
    authCheck.outcome === 'authorization-valid-in-simulation' ? 'pass' : 'block',
    authCheck.reasonCodes,
    authCheck.evidenceRefs,
    'Human Reviewer / Governance',
    authCheck.recommendedRemediation[0] ?? 'None',
  );

  // Non-compensatory verdict: ANY mandatory 'block' or 'unknown' blocks release — zero percentage averaging!
  const blockingGates = gates.filter(
    (g) => g.mandatory && (g.outcome === 'block' || g.outcome === 'unknown'),
  );
  const warningGates = gates.filter((g) => g.outcome === 'warn');

  return {
    gates,
    nonCompensatoryVerdict:
      blockingGates.length > 0
        ? 'blocked'
        : warningGates.length > 0
          ? 'eligible-with-warnings'
          : 'eligible',
    blockingGateCategories: blockingGates.map((g) => g.category),
  };
}

export function deriveReleaseReadinessStages(input: {
  release: ReleasePackage;
  gates: readonly ReleaseGateEvaluation[];
  publication: PublicationRecord | undefined;
}): ReleaseReadinessStages {
  const gateMap = new Map(input.gates.map((g) => [g.category, g]));
  const contentCats: ReleaseGateEvaluation['category'][] = [
    'source-approval',
    'asset-availability',
    'source-revision-integrity',
    'metadata-completeness',
    'caption-requirements',
    'rights-evidence',
    'disclosure-requirements',
    'message-integrity',
  ];
  const contentBlocked = contentCats.some((c) => {
    const o = gateMap.get(c)?.outcome;
    return o === 'block' || o === 'unknown';
  });
  const contentWarn = contentCats.some((c) => gateMap.get(c)?.outcome === 'warn');
  const contentValidation: ReleaseReadinessStages['contentValidation'] = contentBlocked
    ? 'blocked'
    : contentWarn
      ? 'review-required'
      : 'ready';

  const destOutcome = gateMap.get('destination-eligibility')?.outcome;
  const freshOutcome = gateMap.get('capability-freshness')?.outcome;
  const destinationCapability: ReleaseReadinessStages['destinationCapability'] =
    destOutcome === 'block' || freshOutcome === 'block'
      ? 'blocked'
      : destOutcome === 'unknown' || freshOutcome === 'unknown'
        ? 'unknown'
        : freshOutcome === 'warn'
          ? 'restricted'
          : 'eligible';

  const preflightBlocking = input.gates.some(
    (g) =>
      g.category !== 'human-authorization' &&
      g.mandatory &&
      (g.outcome === 'block' || g.outcome === 'unknown'),
  );
  const preflightWarn = input.gates.some(
    (g) => g.category !== 'human-authorization' && g.outcome === 'warn',
  );
  const releasePreflight: ReleaseReadinessStages['releasePreflight'] = preflightBlocking
    ? 'blocked'
    : preflightWarn
      ? 'warnings'
      : 'passed';

  const authGate = gateMap.get('human-authorization');
  const humanAuthorization: ReleaseReadinessStages['humanAuthorization'] =
    authGate?.outcome === 'pass'
      ? 'authorized-in-simulation'
      : authGate?.reasonCodes.some(
            (r) => r.includes('REVOKED') || r.includes('MISMATCH') || r.includes('EXPIRED'),
          )
        ? 'invalidated'
        : 'awaiting-authorization';

  const schedGate = gateMap.get('scheduling-consistency');
  const scheduleOrManualReadiness: ReleaseReadinessStages['scheduleOrManualReadiness'] =
    preflightBlocking
      ? 'blocked'
      : input.release.deliveryMode === 'manual'
        ? 'manual-ready'
        : input.release.calendarEventRef && schedGate?.outcome !== 'block'
          ? 'scheduled'
          : 'awaiting-schedule';

  const allMandatoryPass = !input.gates.some(
    (g) => g.mandatory && (g.outcome === 'block' || g.outcome === 'unknown'),
  );
  const dispatchEligibility: ReleaseReadinessStages['dispatchEligibility'] = !allMandatoryPass
    ? 'blocked'
    : input.release.deliveryMode === 'manual'
      ? 'manual-handoff-only'
      : 'eligible-in-simulation';

  const pub = input.publication;
  const publicationVerification: ReleaseReadinessStages['publicationVerification'] = !pub
    ? 'not-published'
    : pub.publicationOutcome === 'outcome-unknown'
      ? 'outcome-unknown'
      : pub.verificationState === 'verified'
        ? 'verified-in-simulation'
        : pub.verificationState === 'user-reported'
          ? 'user-reported'
          : pub.publicationOutcome === 'published'
            ? 'verification-pending'
            : 'not-published';

  let headlineVerdict: ReleaseReadinessStages['headlineVerdict'] = 'content-ready';
  if (pub?.publicationOutcome === 'outcome-unknown' || pub?.reconciliationState === 'required') {
    headlineVerdict = 'outcome-requires-reconciliation';
  } else if (publicationVerification === 'verified-in-simulation') {
    headlineVerdict = 'verified-in-simulation';
  } else if (preflightBlocking) {
    headlineVerdict = 'blocked';
  } else if (input.release.deliveryMode === 'manual' && allMandatoryPass) {
    headlineVerdict = 'manual-ready';
  } else if (humanAuthorization !== 'authorized-in-simulation') {
    headlineVerdict = 'awaiting-authorization';
  } else if (allMandatoryPass) {
    headlineVerdict = 'authorized-in-simulation';
  } else if (destinationCapability === 'eligible') {
    headlineVerdict = 'destination-eligible';
  }

  return {
    contentValidation,
    destinationCapability,
    releasePreflight,
    humanAuthorization,
    scheduleOrManualReadiness,
    dispatchEligibility,
    publicationVerification,
    headlineVerdict,
  };
}

export function deriveQueueOperationalStatus(input: {
  release: ReleasePackage;
  stages: ReleaseReadinessStages;
  publication: PublicationRecord | undefined;
}): ReleaseQueueOperationalStatus {
  const pub = input.publication;
  if (pub) {
    if (pub.publicationOutcome === 'outcome-unknown') return 'outcome-unknown';
    if (pub.executionState === 'dispatching') return 'dispatching-simulation';
    if (pub.executionState === 'processing') return 'processing-simulation';
    if (pub.verificationState === 'verified') return 'verified-simulation';
  }
  if (input.release.status === 'draft') return 'draft';
  if (input.stages.releasePreflight === 'blocked') return 'blocked';
  if (input.release.deliveryMode === 'manual') {
    return input.stages.humanAuthorization === 'authorized-in-simulation'
      ? 'manual-ready'
      : 'awaiting-authorization';
  }
  if (input.stages.humanAuthorization !== 'authorized-in-simulation') {
    return input.stages.contentValidation === 'review-required'
      ? 'review-required'
      : 'awaiting-authorization';
  }
  if (input.release.calendarEventRef) return 'scheduled';
  return 'awaiting-schedule';
}

export function detectReleaseCollisions(input: {
  releases: readonly ReleasePackage[];
  publications: readonly PublicationRecord[];
  settings: readonly PublicationSettingsSnapshot[];
  assets: readonly ApprovedAssetRevisionRef[];
  destinations: readonly ChannelDestination[];
}): readonly ReleaseCollisionFinding[] {
  const findings: ReleaseCollisionFinding[] = [];
  const active = input.releases.filter((r) => r.status !== 'superseded');

  // 1. Unknown outcome lock on same destination
  for (const pub of input.publications) {
    if (pub.publicationOutcome === 'outcome-unknown') {
      const siblingQueued = active.filter(
        (r) =>
          r.targetChannelRef === pub.destinationChannelRef &&
          r.revisionId !== pub.releasePackageRevisionRef,
      );
      if (siblingQueued.length > 0) {
        findings.push({
          id: `col-unknown-${pub.id}`,
          severity: 'hard-block',
          kind: 'unknown-outcome-pending',
          releaseRevisionRefs: [
            pub.releasePackageRevisionRef,
            ...siblingQueued.map((s) => s.revisionId),
          ],
          destinationChannelRef: pub.destinationChannelRef,
          summary: `Destination has unresolved publication ${pub.id} with unknown external outcome; duplicate dispatch risk.`,
          remediation:
            'Reconcile unknown outcome in Channels → Operations before dispatching same-channel duplicates.',
        });
      }
    }
  }

  // 2. Duplicate payload / fingerprint on same destination vs intentional repost
  const byDestAndVariant = new Map<string, ReleasePackage[]>();
  for (const r of active) {
    const key = `${r.targetChannelRef}::${r.contentVariantRevisionRef}`;
    const list = byDestAndVariant.get(key) ?? [];
    list.push(r);
    byDestAndVariant.set(key, list);
  }
  for (const [, group] of byDestAndVariant) {
    if (group.length > 1) {
      const anyIntentional = group.some((r) => {
        const s = input.settings.find((st) => st.id === r.publicationSettingsRef);
        return Boolean(s?.intentionalRepost && s.repostJustification);
      });
      findings.push({
        id: `col-dup-${group[0].revisionId}`,
        severity: anyIntentional ? 'reviewed-repost' : 'hard-block',
        kind: anyIntentional ? 'duplicate-pending-intent' : 'same-payload-queued',
        releaseRevisionRefs: group.map((g) => g.revisionId),
        destinationChannelRef: group[0].targetChannelRef,
        summary: anyIntentional
          ? `Intentional repost documented across ${group.map((g) => g.revisionId).join(', ')} with separate publication intent.`
          : `Duplicate payload (${group[0].contentVariantRevisionRef}) queued multiple times for ${group[0].targetChannelRef}.`,
        remediation: anyIntentional
          ? 'Separate logical publication intent verified.'
          : 'Supersede duplicate draft or explicitly document an intentional repost justification.',
      });
    }
  }

  // 3. Wrong account binding & withdrawn asset reuse
  for (const r of active) {
    const dest = input.destinations.find((d) => d.id === r.targetChannelRef);
    if (dest && dest.accountRef !== r.targetAccountRef) {
      findings.push({
        id: `col-acct-${r.revisionId}`,
        severity: 'hard-block',
        kind: 'wrong-account-binding',
        releaseRevisionRefs: [r.revisionId],
        destinationChannelRef: r.targetChannelRef,
        summary: `Release ${r.revisionId} binds account ${r.targetAccountRef}, but channel ${dest.displayName} is owned by ${dest.accountRef}.`,
        remediation: 'Create a new draft release revision bound to the owning account.',
      });
    }
    const usesWithdrawn = r.assetRevisionRefs.some((ar) =>
      input.assets.some((a) => (`${a.id}@${a.revisionId}` === ar || a.id === ar) && a.withdrawn),
    );
    if (usesWithdrawn) {
      findings.push({
        id: `col-withdrawn-${r.revisionId}`,
        severity: 'hard-block',
        kind: 'withdrawn-asset-reuse',
        releaseRevisionRefs: [r.revisionId],
        destinationChannelRef: r.targetChannelRef,
        summary: `Release ${r.revisionId} references a withdrawn Media Library asset.`,
        remediation: 'Suspend release and replace with an active approved asset revision.',
      });
    }
  }

  return findings;
}

export function assessDispatchEligibility(input: {
  release: ReleasePackage;
  gates: readonly ReleaseGateEvaluation[];
  collisions: readonly ReleaseCollisionFinding[];
  existingPublication: PublicationRecord | undefined;
}): ChannelsDecisionAssessment<'dispatch-eligible-in-simulation' | 'dispatch-blocked'> {
  const blockingGates = input.gates.filter(
    (g) => g.mandatory && (g.outcome === 'block' || g.outcome === 'unknown'),
  );
  const hardCollisions = input.collisions.filter(
    (c) => c.severity === 'hard-block' && c.releaseRevisionRefs.includes(input.release.revisionId),
  );
  const unresolvedAttempt = Boolean(
    input.existingPublication &&
    (input.existingPublication.publicationOutcome === 'outcome-unknown' ||
      input.existingPublication.executionState === 'dispatching' ||
      input.existingPublication.executionState === 'processing' ||
      input.existingPublication.publicationOutcome === 'published'),
  );

  if (input.release.deliveryMode === 'manual') {
    return {
      outcome: 'dispatch-blocked',
      reasonCodes: ['MANUAL_DELIVERY_USES_PASSPORT_WORKFLOW'],
      summary: `Release ${input.release.revisionId} uses first-class Manual Publishing Passport, not automated adapter dispatch.`,
      evidenceRefs: [input.release.revisionId],
      affectedEntities: [input.release.revisionId],
      recommendedRemediation: ['Complete handoff via the Manual Publishing Passport panel.'],
      limitations: ['Delivery contract separation.'],
    };
  }

  if (blockingGates.length > 0 || hardCollisions.length > 0 || unresolvedAttempt) {
    const codes = [
      ...blockingGates.map((g) => `GATE_BLOCKED:${g.category}`),
      ...hardCollisions.map((c) => `COLLISION:${c.kind}`),
      ...(unresolvedAttempt ? ['UNRESOLVED_OR_COMPLETED_PUBLICATION_ATTEMPT'] : []),
    ];
    return {
      outcome: 'dispatch-blocked',
      reasonCodes: codes,
      summary: `Dispatch-time revalidation blocked ${input.release.revisionId} (${codes.join(', ')}).`,
      evidenceRefs: [input.release.revisionId],
      affectedEntities: [input.release.revisionId],
      recommendedRemediation: [
        blockingGates[0]?.remediationProposal ??
          hardCollisions[0]?.remediation ??
          'Reconcile existing publication attempt before re-dispatching.',
      ],
      limitations: ['Dispatch-time revalidation guard.'],
    };
  }

  return {
    outcome: 'dispatch-eligible-in-simulation',
    reasonCodes: ['DISPATCH_REVALIDATION_PASSED'],
    summary: `Release ${input.release.revisionId} passed all 15 dispatch-time revalidation checks for simulated dispatch.`,
    evidenceRefs: [input.release.revisionId],
    affectedEntities: [input.release.revisionId],
    recommendedRemediation: [],
    limitations: ['Simulated frontend dispatch only; zero external network requests.'],
  };
}

// ---------------------------------------------------------------------------
// 4. Publication Operations, Unknown Outcome Guard & Reconciliation
// ---------------------------------------------------------------------------

export function validatePublicationTransition(input: {
  fromExecution: PublicationExecutionState;
  toExecution: PublicationExecutionState;
  trigger:
    | 'simulate-dispatch'
    | 'simulate-processing'
    | 'load-synthetic-receipt'
    | 'simulate-lost-response'
    | 'manual-package-opened-or-copied'
    | 'user-report-manual-url';
}): ChannelsDecisionAssessment<'transition-valid' | 'transition-blocked'> {
  if (input.trigger === 'manual-package-opened-or-copied') {
    return {
      outcome: 'transition-blocked',
      reasonCodes: ['MANUAL_OPEN_OR_EXPORT_IS_NOT_PUBLICATION'],
      summary:
        'Opening, copying, or exporting a Manual Publishing Passport never marks content as published.',
      evidenceRefs: [],
      affectedEntities: [],
      recommendedRemediation: [
        'Record publication only after the user explicitly reports an external URL/ID, keeping verification pending.',
      ],
      limitations: ['Section 15.2 manual lifecycle rule.'],
    };
  }
  if (
    input.fromExecution === 'unknown' &&
    input.toExecution === 'dispatching' &&
    input.trigger === 'simulate-dispatch'
  ) {
    return {
      outcome: 'transition-blocked',
      reasonCodes: ['AUTOMATIC_RETRY_BLOCKED_ON_UNKNOWN_OUTCOME'],
      summary: 'Cannot dispatch a new attempt while previous execution outcome is unknown.',
      evidenceRefs: [],
      affectedEntities: [],
      recommendedRemediation: [
        'Complete reconciliation and confirm failure before requesting an authorized retry.',
      ],
      limitations: ['Section 17.1 unknown-outcome safety invariant.'],
    };
  }
  return {
    outcome: 'transition-valid',
    reasonCodes: ['PUBLICATION_TRANSITION_PERMITTED'],
    summary: `Transition ${input.fromExecution} → ${input.toExecution} via ${input.trigger} is valid in local simulation.`,
    evidenceRefs: [],
    affectedEntities: [],
    recommendedRemediation: [],
    limitations: ['Local state machine transition.'],
  };
}

export function validateReceiptBinding(input: {
  receipt: PublicationReceipt;
  publication: PublicationRecord;
}): ChannelsDecisionAssessment<'receipt-valid-in-fixture' | 'receipt-rejected'> {
  if (
    input.receipt.publicationRecordRef !== input.publication.id ||
    input.receipt.destinationChannelRef !== input.publication.destinationChannelRef
  ) {
    return {
      outcome: 'receipt-rejected',
      reasonCodes: ['RECEIPT_PUBLICATION_OR_CHANNEL_MISMATCH'],
      summary: `Receipt ${input.receipt.id} does not match publication ${input.publication.id}.`,
      evidenceRefs: [input.receipt.id],
      affectedEntities: [input.publication.id],
      recommendedRemediation: [
        'Bind receipts strictly to the matching publication record and destination.',
      ],
      limitations: ['Local receipt binding check.'],
    };
  }
  if (
    (input.receipt.kind === 'provider-confirmation' ||
      input.receipt.kind === 'remote-verification') &&
    input.receipt.origin !== 'synthetic-fixture' &&
    input.receipt.origin !== 'imported-reviewed'
  ) {
    return {
      outcome: 'receipt-rejected',
      reasonCodes: ['UNVERIFIED_LIVE_PROVIDER_RECEIPT_PROHIBITED'],
      summary: 'Frontend simulation cannot fabricate live provider confirmation receipts.',
      evidenceRefs: [input.receipt.id],
      affectedEntities: [input.publication.id],
      recommendedRemediation: [
        'Label demonstration receipts explicitly as synthetic-fixture or user-reported.',
      ],
      limitations: ['Simulation honesty invariant (Section 16.2).'],
    };
  }
  return {
    outcome: 'receipt-valid-in-fixture',
    reasonCodes: ['SYNTHETIC_OR_REPORTED_RECEIPT_BOUND'],
    summary: `Receipt ${input.receipt.id} (${input.receipt.kind}, ${input.receipt.origin}) bound to ${input.publication.id}.`,
    evidenceRefs: [input.receipt.id],
    affectedEntities: [input.publication.id],
    recommendedRemediation: [],
    limitations: ['Synthetic or user-reported local evidence only.'],
  };
}

export function derivePublicationVerification(input: {
  publication: PublicationRecord;
  receipts: readonly PublicationReceipt[];
}): PublicationVerificationState {
  if (input.publication.publicationOutcome === 'outcome-unknown') return 'unknown';
  if (input.publication.publicationOutcome !== 'published') return 'not-required';
  const bound = input.receipts.filter((r) => r.publicationRecordRef === input.publication.id);
  if (bound.length === 0) return 'pending';
  if (bound.some((r) => r.kind === 'synthetic' && r.origin === 'synthetic-fixture')) {
    return 'verified';
  }
  if (bound.some((r) => r.kind === 'user-reported')) {
    return 'user-reported';
  }
  return 'pending';
}

export function detectDuplicatePublicationRisk(input: {
  publication: PublicationRecord;
}): 'low' | 'high' | 'unknown' {
  if (input.publication.publicationOutcome === 'outcome-unknown') {
    return input.publication.providerIdempotencySupported ? 'unknown' : 'high';
  }
  if (input.publication.publicationOutcome === 'published') return 'high';
  if (input.publication.publicationOutcome === 'failed-confirmed') return 'low';
  return 'low';
}

export function evaluateRetryEligibility(input: {
  publication: PublicationRecord;
  reconciliationProposal: ReconciliationProposal | undefined;
}): ChannelsDecisionAssessment<'retry-eligible-with-authorization' | 'retry-blocked'> {
  const dupRisk = detectDuplicatePublicationRisk({ publication: input.publication });
  if (input.publication.publicationOutcome === 'outcome-unknown') {
    return {
      outcome: 'retry-blocked',
      reasonCodes: ['OUTCOME_UNKNOWN_AUTOMATIC_AND_BLIND_RETRY_BLOCKED'],
      summary: `Publication ${input.publication.id} was dispatched with lost response; external outcome is unknown (duplicate risk: ${dupRisk}).`,
      evidenceRefs: [input.publication.id],
      affectedEntities: [input.publication.id],
      recommendedRemediation: [
        'Inspect remote status or confirm failure via authoritative evidence before requesting an authorized retry.',
      ],
      limitations: ['Local duplicate detector never guarantees external exactly-once delivery.'],
    };
  }
  if (input.publication.publicationOutcome === 'published') {
    return {
      outcome: 'retry-blocked',
      reasonCodes: ['ALREADY_PUBLISHED'],
      summary: `Publication ${input.publication.id} is already recorded as published.`,
      evidenceRefs: [input.publication.id],
      affectedEntities: [input.publication.id],
      recommendedRemediation: ['No retry permitted.'],
      limitations: ['Local publication ledger check.'],
    };
  }
  if (
    input.publication.publicationOutcome === 'failed-confirmed' &&
    input.reconciliationProposal?.proposedAction === 'request-authorized-retry' &&
    input.reconciliationProposal.status === 'approved-in-simulation'
  ) {
    return {
      outcome: 'retry-eligible-with-authorization',
      reasonCodes: ['CONFIRMED_FAILURE_AND_AUTHORIZED_RETRY_PROPOSAL'],
      summary: `Confirmed failed publication ${input.publication.id} is eligible for a new authorized retry attempt in simulation.`,
      evidenceRefs: [input.publication.id, input.reconciliationProposal.id],
      affectedEntities: [input.publication.id],
      recommendedRemediation: [],
      limitations: ['Simulated retry eligibility only; executes zero external calls.'],
    };
  }
  return {
    outcome: 'retry-blocked',
    reasonCodes: ['RETRY_AUTHORIZATION_OR_FAILURE_CONFIRMATION_MISSING'],
    summary: `Retry remains blocked for ${input.publication.id} until failure is confirmed and retry proposal is authorized.`,
    evidenceRefs: [input.publication.id],
    affectedEntities: [input.publication.id],
    recommendedRemediation: [
      'Confirm failure and approve a request-authorized-retry reconciliation proposal.',
    ],
    limitations: ['Governed retry guard.'],
  };
}

export interface PartialReleaseBatchProjection {
  readonly distributionPlanId: string;
  readonly campaignOverallVerdict:
    | 'no-releases'
    | 'all-destinations-verified-in-simulation'
    | 'partial-or-mixed-outcomes'
    | 'all-blocked-or-pending';
  readonly totalPlannedDestinations: number;
  readonly releasedDestinations: number;
  readonly verifiedDestinations: number;
  readonly pendingDestinations: number;
  readonly blockedDestinations: number;
  readonly failedDestinations: number;
  readonly unknownOutcomes: number;
  readonly manualHandoffs: number;
}

export function derivePartialReleaseOutcome(input: {
  plan: DistributionPlan;
  releases: readonly ReleasePackage[];
  publications: readonly PublicationRecord[];
  readinessByReleaseId: ReadonlyMap<string, ReleaseReadinessStages>;
}): PartialReleaseBatchProjection {
  const planReleases = input.releases.filter(
    (r) => r.distributionPlanRef === input.plan.id && r.status !== 'superseded',
  );
  let released = 0;
  let verified = 0;
  let pending = 0;
  let blocked = 0;
  let failed = 0;
  let unknown = 0;
  let manual = 0;

  for (const rel of planReleases) {
    const pub = input.publications.find((p) => p.releasePackageRevisionRef === rel.revisionId);
    const stages = input.readinessByReleaseId.get(rel.revisionId);
    if (rel.deliveryMode === 'manual') manual += 1;

    if (pub?.publicationOutcome === 'outcome-unknown') {
      unknown += 1;
    } else if (pub?.publicationOutcome === 'failed-confirmed') {
      failed += 1;
    } else if (pub?.publicationOutcome === 'published') {
      released += 1;
      if (pub.verificationState === 'verified') verified += 1;
    } else if (stages?.releasePreflight === 'blocked' || rel.status === 'blocked') {
      blocked += 1;
    } else {
      pending += 1;
    }
  }

  const total = Math.max(input.plan.variantBindingRefs.length, planReleases.length);
  const unboundCount = Math.max(0, total - planReleases.length);
  pending += unboundCount;

  const verdict: PartialReleaseBatchProjection['campaignOverallVerdict'] =
    total === 0
      ? 'no-releases'
      : verified === total && total > 0
        ? 'all-destinations-verified-in-simulation'
        : released > 0 || unknown > 0 || failed > 0
          ? 'partial-or-mixed-outcomes'
          : 'all-blocked-or-pending';

  return {
    distributionPlanId: input.plan.id,
    campaignOverallVerdict: verdict,
    totalPlannedDestinations: total,
    releasedDestinations: released,
    verifiedDestinations: verified,
    pendingDestinations: pending,
    blockedDestinations: blocked,
    failedDestinations: failed,
    unknownOutcomes: unknown,
    manualHandoffs: manual,
  };
}

export function buildReconciliationProposal(input: {
  id: string;
  workspaceId: string;
  incident: ChannelIncident;
  publication: PublicationRecord;
  proposedAction: ReconciliationProposal['proposedAction'];
  notes: string;
}): ReconciliationProposal {
  const duplicateRisk = detectDuplicatePublicationRisk({ publication: input.publication });
  const requiresAuth =
    input.proposedAction === 'request-authorized-retry' ||
    input.proposedAction === 'accept-remote-observation';
  return {
    id: input.id,
    workspaceId: input.workspaceId,
    incidentRef: input.incident.id,
    publicationRecordRef: input.publication.id,
    proposedAction: input.proposedAction,
    evidenceRefs: [...input.incident.evidenceRefs, input.publication.id],
    reasonCodes: [
      `INCIDENT_${input.incident.kind.toUpperCase().replaceAll('-', '_')}`,
      `DUPLICATE_RISK_${duplicateRisk.toUpperCase()}`,
    ],
    duplicateRisk,
    requiresAuthorization: requiresAuth,
    notes: input.notes,
    status: 'draft',
  };
}

export function compareRemotePublicationSnapshots(record: RemotePublicationDriftRecord): {
  readonly hasNativeDrift: boolean;
  readonly changedFromApproved: readonly string[];
  readonly changedSinceLastKnownRemote: readonly string[];
  readonly summary: string;
} {
  const changedFromApproved: string[] = [];
  const changedSinceLastKnownRemote: string[] = [];

  const a = record.originallyApproved;
  const l = record.lastKnownRemote;
  const c = record.currentObservedRemote;

  if (a.title !== c.title) changedFromApproved.push('title');
  if (a.captionExcerpt !== c.captionExcerpt) changedFromApproved.push('caption');
  if (a.thumbnailRef !== c.thumbnailRef) changedFromApproved.push('thumbnail');
  if (a.visibility !== c.visibility) changedFromApproved.push('visibility');
  if (a.availabilityState !== c.availabilityState) changedFromApproved.push('availabilityState');

  if (l.title !== c.title) changedSinceLastKnownRemote.push('title');
  if (l.captionExcerpt !== c.captionExcerpt) changedSinceLastKnownRemote.push('caption');
  if (l.thumbnailRef !== c.thumbnailRef) changedSinceLastKnownRemote.push('thumbnail');
  if (l.visibility !== c.visibility) changedSinceLastKnownRemote.push('visibility');
  if (l.availabilityState !== c.availabilityState)
    changedSinceLastKnownRemote.push('availabilityState');

  return {
    hasNativeDrift: changedFromApproved.length > 0,
    changedFromApproved,
    changedSinceLastKnownRemote,
    summary:
      changedFromApproved.length === 0
        ? 'Remote snapshot matches originally approved VAS release.'
        : `Observed native platform drift on [${changedFromApproved.join(', ')}]; VAS preserves external state without auto-overwriting.`,
  };
}

// ---------------------------------------------------------------------------
// 5. Native Metrics, Community, Competitors & Cross-Module Handoffs
// ---------------------------------------------------------------------------

export function deriveMetricFreshness(input: {
  snapshot: ChannelMetricSnapshot;
  clockIso: string;
}): EvidenceFreshness {
  if (
    input.snapshot.availability === 'unavailable' ||
    input.snapshot.availability === 'unsupported' ||
    input.snapshot.availability === 'permission-required'
  ) {
    return 'unknown';
  }
  if (input.snapshot.availability === 'stale') return 'stale';
  return deriveCapabilityFreshness({
    checkedAt: input.snapshot.observedAt,
    expiresAt: null,
    clockIso: input.clockIso,
    staleAfterDays: 7,
  });
}

export function validateMetricSnapshot(
  snapshot: ChannelMetricSnapshot,
): ChannelsDecisionAssessment<'metric-valid' | 'metric-missing-preserved-null' | 'metric-invalid'> {
  if (snapshot.value === null) {
    return {
      outcome: 'metric-missing-preserved-null',
      reasonCodes: [`METRIC_NULL_${snapshot.availability.toUpperCase().replaceAll('-', '_')}`],
      summary: `${snapshot.metricLabel} is ${snapshot.availability} (preserved as null, never coerced to 0).`,
      evidenceRefs: [snapshot.id],
      affectedEntities: [snapshot.destinationChannelRef],
      recommendedRemediation: ['Inspect platform metric availability or permission scope.'],
      limitations: ['Null metrics are excluded from numeric sums and rates.'],
    };
  }
  if (!Number.isFinite(snapshot.value) || snapshot.value < 0) {
    return {
      outcome: 'metric-invalid',
      reasonCodes: ['METRIC_VALUE_NON_FINITE_OR_NEGATIVE'],
      summary: `${snapshot.metricLabel} contains invalid numeric value.`,
      evidenceRefs: [snapshot.id],
      affectedEntities: [snapshot.destinationChannelRef],
      recommendedRemediation: ['Quarantine malformed imported metric snapshot.'],
      limitations: ['Client-side numeric validation.'],
    };
  }
  return {
    outcome: 'metric-valid',
    reasonCodes: snapshot.value === 0 ? ['GENUINE_ZERO_OBSERVATION'] : ['METRIC_OBSERVATION_VALID'],
    summary:
      snapshot.value === 0
        ? `${snapshot.metricLabel} recorded a genuine 0 observation (${snapshot.metricDefinitionVersion}).`
        : `${snapshot.metricLabel}: ${snapshot.value} ${snapshot.unit} (${snapshot.metricDefinitionVersion}).`,
    evidenceRefs: [snapshot.id],
    affectedEntities: [snapshot.destinationChannelRef],
    recommendedRemediation: [],
    limitations: ['Synthetic native metric fixture.'],
  };
}

export function calculateNativeEngagementRate(input: {
  interactions: number | null;
  denominator: number | null;
  denominatorKind: 'reach' | 'followers' | 'impressions' | 'views';
}): {
  readonly percentage: number | null;
  readonly formulaLabel: string;
  readonly reasonCode: string;
} {
  const label = `Interactions / ${input.denominatorKind[0].toUpperCase()}${input.denominatorKind.slice(1)}`;
  if (input.interactions === null || input.denominator === null) {
    return {
      percentage: null,
      formulaLabel: label,
      reasonCode: 'MISSING_NUMERATOR_OR_DENOMINATOR',
    };
  }
  if (input.denominator <= 0) {
    return {
      percentage: null,
      formulaLabel: label,
      reasonCode: 'ZERO_DENOMINATOR_DIVISION_BLOCKED',
    };
  }
  const pct = Number(((input.interactions / input.denominator) * 100).toFixed(2));
  return {
    percentage: pct,
    formulaLabel: label,
    reasonCode: 'DENOMINATOR_EXPLICIT_RATE',
  };
}

export function assessMetricComparability(
  a: ChannelMetricSnapshot,
  b: ChannelMetricSnapshot,
): ChannelsDecisionAssessment<'comparable' | 'comparable-with-window-disclosure' | 'incompatible'> {
  // Block cross-platform unique follower summation / reach-vs-impressions / mismatched denominators
  if (
    a.metricDefinitionRef.includes('followers') &&
    b.metricDefinitionRef.includes('followers') &&
    a.platformRef !== b.platformRef
  ) {
    return {
      outcome: 'incompatible',
      reasonCodes: ['CROSS_PLATFORM_FOLLOWERS_NON_ADDITIVE_NON_UNIQUE'],
      summary: `Cannot sum or equate ${a.platformRef} followers and ${b.platformRef} subscribers/followers as unique individuals.`,
      evidenceRefs: [a.id, b.id],
      affectedEntities: [a.destinationChannelRef, b.destinationChannelRef],
      recommendedRemediation: [
        'Display per-platform audience counts separately; route cohort analysis to Analyze → Audience.',
      ],
      limitations: [
        'Audience overlap across platforms is unknown without identity tracking (prohibited).',
      ],
    };
  }
  if (a.comparabilityGroup !== b.comparabilityGroup || a.denominatorKind !== b.denominatorKind) {
    return {
      outcome: 'incompatible',
      reasonCodes: ['METRIC_DEFINITION_OR_DENOMINATOR_MISMATCH'],
      summary: `${a.metricLabel} (denom: ${a.denominatorKind}, group: ${a.comparabilityGroup}) is not interchangeable with ${b.metricLabel} (denom: ${b.denominatorKind}, group: ${b.comparabilityGroup}).`,
      evidenceRefs: [a.id, b.id],
      affectedEntities: [a.destinationChannelRef, b.destinationChannelRef],
      recommendedRemediation: [
        'Compare only metrics sharing the exact denominator and semantic definition version.',
      ],
      limitations: ['Section 19.2 semantic comparability guard.'],
    };
  }
  const windowA = `${a.periodStart}..${a.periodEnd}`;
  const windowB = `${b.periodStart}..${b.periodEnd}`;
  if (windowA !== windowB) {
    return {
      outcome: 'comparable-with-window-disclosure',
      reasonCodes: ['UNEQUAL_OBSERVATION_WINDOWS_DISCLOSURE_REQUIRED'],
      summary: `Same semantic definition (${a.comparabilityGroup}), but observation windows differ (${windowA} vs ${windowB}).`,
      evidenceRefs: [a.id, b.id],
      affectedEntities: [a.destinationChannelRef, b.destinationChannelRef],
      recommendedRemediation: [
        'Disclose unequal observation windows before forwarding to Analyze.',
      ],
      limitations: ['Temporal window mismatch.'],
    };
  }
  return {
    outcome: 'comparable',
    reasonCodes: ['SEMANTIC_DEFINITION_AND_WINDOW_ALIGNED'],
    summary: `${a.metricLabel} and ${b.metricLabel} share definition group ${a.comparabilityGroup} and window ${windowA}.`,
    evidenceRefs: [a.id, b.id],
    affectedEntities: [a.destinationChannelRef, b.destinationChannelRef],
    recommendedRemediation: [],
    limitations: ['Native metric snapshot comparison only; causal analysis belongs to Analyze.'],
  };
}

export function routeAudienceCategoryToDestination(
  category: AudienceInteractionRef['category'],
): AudienceRouteDestination {
  switch (category) {
    case 'question':
    case 'source-request':
    case 'correction':
      return 'Research Lab';
    case 'content-suggestion':
      return 'Idea Lab';
    case 'clarification':
    case 'accessibility':
      return 'Analyze → Audience';
    case 'policy-concern':
    case 'complaint':
      return 'Channels → Operations';
    default:
      return 'Local Community Review';
  }
}

export function validateCommunityHandoff(input: {
  interaction: AudienceInteractionRef;
  targetDestination: AudienceRouteDestination;
}): ChannelsDecisionAssessment<'handoff-valid' | 'handoff-blocked'> {
  if (!input.interaction.redactedExcerpt.trim()) {
    return {
      outcome: 'handoff-blocked',
      reasonCodes: ['INTERACTION_CONTENT_EMPTY'],
      summary: 'Cannot route an empty interaction reference.',
      evidenceRefs: [input.interaction.id],
      affectedEntities: [input.interaction.id],
      recommendedRemediation: ['Verify redacted interaction excerpt before routing.'],
      limitations: [
        'Single interaction is never treated as representative of the entire audience.',
      ],
    };
  }
  return {
    outcome: 'handoff-valid',
    reasonCodes: ['COMMUNITY_HANDOFF_PREVIEW_READY'],
    summary: `Interaction ${input.interaction.id} (${input.interaction.category}) staged for ${input.targetDestination}.`,
    evidenceRefs: [input.interaction.id],
    affectedEntities: [input.interaction.id],
    recommendedRemediation: [],
    limitations: [
      'Single comment does not establish aggregate audience demand; external replies are never auto-sent.',
    ],
  };
}

const PROHIBITED_PRIVATE_COMPETITOR_TERMS = [
  'private ctr',
  'internal retention curve',
  'ad revenue',
  'net revenue',
  'private audience overlap',
  'production budget',
  'internal conversion rate',
] as const;

export function validateCompetitorObservation(input: {
  observation: CompetitorObservation;
  clockIso: string;
}): ChannelsDecisionAssessment<
  'public-observation-valid' | 'stale-public-observation' | 'blocked-private-or-unsourced'
> {
  const { observation, clockIso } = input;
  const textLower =
    `${observation.observation} ${observation.privateMetricClaimAttempted ?? ''}`.toLowerCase();
  const matchedPrivate = PROHIBITED_PRIVATE_COMPETITOR_TERMS.find((term) =>
    textLower.includes(term),
  );
  if (matchedPrivate || observation.privateMetricClaimAttempted) {
    return {
      outcome: 'blocked-private-or-unsourced',
      reasonCodes: ['PROHIBITED_PRIVATE_COMPETITOR_METRIC_FABRICATION'],
      summary: `Observation ${observation.id} attempts to claim unsupported private competitor metric (${observation.privateMetricClaimAttempted ?? matchedPrivate}).`,
      evidenceRefs: [observation.id],
      affectedEntities: [observation.competitorRef],
      recommendedRemediation: [
        'Record only publicly observable formats, cadence, topics, packaging, and public view counts.',
      ],
      limitations: ['Section 20.4 anti-fabrication invariant.'],
    };
  }
  if (observation.publicSourceRefs.length === 0 || !observation.observedAt) {
    return {
      outcome: 'blocked-private-or-unsourced',
      reasonCodes: ['PUBLIC_SOURCE_OR_TIMESTAMP_MISSING'],
      summary: `Observation ${observation.id} lacks a dated public source reference.`,
      evidenceRefs: [observation.id],
      affectedEntities: [observation.competitorRef],
      recommendedRemediation: ['Attach public URL/reference ID and observation timestamp.'],
      limitations: ['Public evidence requirement.'],
    };
  }
  const freshness = deriveCapabilityFreshness({
    checkedAt: observation.observedAt,
    expiresAt: null,
    clockIso,
    staleAfterDays: 30,
  });
  if (freshness === 'stale' || freshness === 'expired') {
    return {
      outcome: 'stale-public-observation',
      reasonCodes: ['COMPETITOR_OBSERVATION_STALE'],
      summary: `Public observation ${observation.id} is > 30 days old (${observation.observedAt}); refresh before strategic reuse.`,
      evidenceRefs: observation.publicSourceRefs,
      affectedEntities: [observation.competitorRef],
      recommendedRemediation: [
        'Re-verify public channel state before forwarding to Opportunities or Strategy.',
      ],
      limitations: ['Public observation only.'],
    };
  }
  return {
    outcome: 'public-observation-valid',
    reasonCodes: ['PUBLIC_EVIDENCE_LINKED'],
    summary: `Observation ${observation.id} linked to ${observation.publicSourceRefs.length} public source(s).`,
    evidenceRefs: observation.publicSourceRefs,
    affectedEntities: [observation.competitorRef],
    recommendedRemediation: [],
    limitations: observation.limitations,
  };
}

export interface AttentionQueueItem {
  readonly id: string;
  readonly priorityRank: number;
  readonly category:
    | 'uncertain-publication-outcome'
    | 'missing-rights-evidence'
    | 'expired-permission'
    | 'wrong-destination'
    | 'upcoming-blocked-release'
    | 'pending-manual-handoff'
    | 'community-interaction'
    | 'stale-platform-data';
  readonly severity: 'critical' | 'high' | 'medium';
  readonly title: string;
  readonly detail: string;
  readonly targetView:
    'connected-channels' | 'distribution' | 'publishing' | 'audience' | 'operations';
  readonly entityRef: string;
}

export function deriveAttentionQueue(input: {
  publications: readonly PublicationRecord[];
  releases: readonly ReleasePackage[];
  gatesByReleaseId: ReadonlyMap<string, readonly ReleaseGateEvaluation[]>;
  driftFindings: readonly CapabilityDriftFinding[];
  collisions: readonly ReleaseCollisionFinding[];
  manualPackages: readonly ManualDeliveryPackage[];
  interactions: readonly AudienceInteractionRef[];
}): readonly AttentionQueueItem[] {
  const items: AttentionQueueItem[] = [];

  for (const pub of input.publications) {
    if (pub.publicationOutcome === 'outcome-unknown') {
      items.push({
        id: `attn-unknown-${pub.id}`,
        priorityRank: 1,
        category: 'uncertain-publication-outcome',
        severity: 'critical',
        title: `Outcome Unknown: ${pub.releasePackageRevisionRef}`,
        detail:
          'Dispatch succeeded in simulation but remote response was lost; automatic retry blocked.',
        targetView: 'operations',
        entityRef: pub.id,
      });
    }
  }

  for (const rel of input.releases) {
    if (rel.status === 'superseded') continue;
    const gates = input.gatesByReleaseId.get(rel.revisionId) ?? [];
    const rightsBlock = gates.find(
      (g) => g.category === 'rights-evidence' && g.outcome === 'block',
    );
    if (rightsBlock) {
      items.push({
        id: `attn-rights-${rel.revisionId}`,
        priorityRank: 2,
        category: 'missing-rights-evidence',
        severity: 'critical',
        title: `Missing Rights Clearance: ${rel.title}`,
        detail: rightsBlock.remediationProposal,
        targetView: 'publishing',
        entityRef: rel.revisionId,
      });
    }
  }

  for (const drift of input.driftFindings) {
    if (
      drift.driftKind === 'expired-authorization' ||
      drift.driftKind === 'removed-publishing-permission'
    ) {
      items.push({
        id: `attn-perm-${drift.id}`,
        priorityRank: 3,
        category: 'expired-permission',
        severity: 'high',
        title: `Expired/Revoked Capability: ${drift.channelRef} (${drift.operation})`,
        detail: drift.summary,
        targetView: 'connected-channels',
        entityRef: drift.channelRef,
      });
    } else if (drift.driftKind === 'stale-capability-evidence') {
      items.push({
        id: `attn-stale-${drift.id}`,
        priorityRank: 8,
        category: 'stale-platform-data',
        severity: 'medium',
        title: `Stale Capability Snapshot: ${drift.channelRef}`,
        detail: drift.summary,
        targetView: 'connected-channels',
        entityRef: drift.channelRef,
      });
    }
  }

  for (const col of input.collisions) {
    if (col.kind === 'wrong-account-binding') {
      items.push({
        id: `attn-wrongdest-${col.id}`,
        priorityRank: 4,
        category: 'wrong-destination',
        severity: 'high',
        title: `Wrong Account Binding: ${col.releaseRevisionRefs.join(', ')}`,
        detail: col.summary,
        targetView: 'publishing',
        entityRef: col.releaseRevisionRefs[0],
      });
    }
  }

  for (const rel of input.releases) {
    if (rel.status === 'superseded') continue;
    const gates = input.gatesByReleaseId.get(rel.revisionId) ?? [];
    const hasRightsBlock = gates.some(
      (g) => g.category === 'rights-evidence' && g.outcome === 'block',
    );
    const otherBlock = gates.find(
      (g) =>
        g.mandatory &&
        (g.outcome === 'block' || g.outcome === 'unknown') &&
        g.category !== 'rights-evidence',
    );
    if (!hasRightsBlock && otherBlock) {
      items.push({
        id: `attn-blocked-${rel.revisionId}`,
        priorityRank: 5,
        category: 'upcoming-blocked-release',
        severity: 'high',
        title: `Release Gate Blocked (${otherBlock.category}): ${rel.title}`,
        detail: otherBlock.remediationProposal,
        targetView: 'publishing',
        entityRef: rel.revisionId,
      });
    }
  }

  for (const mp of input.manualPackages) {
    if (
      mp.status === 'manual-ready' ||
      mp.status === 'handed-off' ||
      mp.status === 'publication-reported' ||
      mp.status === 'verification-pending'
    ) {
      items.push({
        id: `attn-manual-${mp.id}`,
        priorityRank: 6,
        category: 'pending-manual-handoff',
        severity: 'medium',
        title: `Manual Publishing Passport (${mp.status}): ${mp.releaseRevisionRef}`,
        detail:
          mp.status === 'publication-reported' || mp.status === 'verification-pending'
            ? 'User reported external URL; independent verification pending.'
            : 'First-class manual package ready for native platform upload.',
        targetView: 'publishing',
        entityRef: mp.releaseRevisionRef,
      });
    }
  }

  for (const inter of input.interactions) {
    if (inter.priority === 'high' && inter.reviewStatus === 'pending') {
      items.push({
        id: `attn-comm-${inter.id}`,
        priorityRank: 7,
        category: 'community-interaction',
        severity: 'medium',
        title: `Community ${inter.category}: ${inter.routedModule}`,
        detail: inter.redactedExcerpt,
        targetView: 'audience',
        entityRef: inter.id,
      });
    }
  }

  return items.sort((a, b) => a.priorityRank - b.priorityRank);
}

export function assessRequiredApproval(input: {
  actionKind:
    | 'suggest-variants'
    | 'recommend-time'
    | 'edit-draft-metadata'
    | 'draft-community-response'
    | 'authorize-release-publish'
    | 'authorize-post-update'
    | 'authorize-post-delete'
    | 'authorize-retry';
}): ChannelsDecisionAssessment<
  'editable-local-proposal' | 'human-review-required' | 'explicit-governance-authorization-required'
> {
  if (
    input.actionKind === 'suggest-variants' ||
    input.actionKind === 'recommend-time' ||
    input.actionKind === 'edit-draft-metadata'
  ) {
    return {
      outcome: 'editable-local-proposal',
      reasonCodes: ['PROPOSAL_ONLY_NO_EXTERNAL_SIDE_EFFECT'],
      summary: `Action ${input.actionKind} creates an editable local draft or handoff proposal.`,
      evidenceRefs: [],
      affectedEntities: [],
      recommendedRemediation: [],
      limitations: ['Draft proposals never execute external operations.'],
    };
  }
  if (input.actionKind === 'draft-community-response') {
    return {
      outcome: 'human-review-required',
      reasonCodes: ['HUMAN_RESPONSE_REVIEW_MANDATORY'],
      summary:
        'Community response drafts require explicit human review and manual external posting.',
      evidenceRefs: [],
      affectedEntities: [],
      recommendedRemediation: [
        'Review response draft locally; auto-replies are strictly prohibited.',
      ],
      limitations: ['Zero automated external replies.'],
    };
  }
  return {
    outcome: 'explicit-governance-authorization-required',
    reasonCodes: ['CONSEQUENTIAL_RELEASE_OPERATION_REQUIRES_FINGERPRINT_AUTHORIZATION'],
    summary: `Consequential operation ${input.actionKind} requires explicit human authorization bound to the exact release fingerprint.`,
    evidenceRefs: [],
    affectedEntities: [],
    recommendedRemediation: [
      'Verify all mandatory preflight gates and bind simulated Governance authorization.',
    ],
    limitations: ['Frontend authorization simulation only.'],
  };
}

const HANDOFF_HREFS: Record<CrossModuleHandoffPreview['destinationModule'], string> = {
  Analyze: '/analyze/overview',
  'Analyze → Audience': '/analyze/audience',
  'Analyze → Opportunities': '/analyze/opportunities',
  'Analyze → Experiments': '/analyze/experiments',
  'Analyze → Learning': '/analyze/learning',
  'Research Lab': '/pre-production/research/sources-evidence',
  'Idea Lab': '/pre-production/ideas?view=board',
  'Series Studio': '/series-studio/episodes',
  'Media Intelligence': '/media-intelligence/semantic-search',
  Script: '/pre-production/script',
  'Story Intelligence': '/pre-production/story/narrative-structure',
  'Studio Hub': '/studio/execution-hub',
  'Creative Workflows': '/pre-production/creative-workflows/library',
  Calendar: '/calendar',
  Strategy: '/strategy',
  'Channels → Publishing': '/channels/publishing',
  'Channels → Operations': '/channels/operations',
  'Channels → Connected Channels': '/channels/connected-channels',
  'Channels → Distribution': '/channels/distribution',
  'AI System → Skills & Tools': '/ai-system/skills-tools',
  'AI System → Agents': '/ai-system/agents',
  'AI System → Governance': '/ai-system/governance',
  'AI System → Runs & Observability': '/ai-system/runs-observability',
  'AI System → Evolution Lab': '/ai-system/evolution-lab',
};

export function buildCrossModuleHandoff(input: {
  id: string;
  workspaceId: string;
  destinationModule: CrossModuleHandoffPreview['destinationModule'];
  sourceEntityRef: string;
  title: string;
  payloadSummary: string;
  createdAt: string;
}): CrossModuleHandoffPreview {
  return {
    id: input.id,
    workspaceId: input.workspaceId,
    sourceModule: 'Channels',
    destinationModule: input.destinationModule,
    destinationHref: HANDOFF_HREFS[input.destinationModule],
    sourceEntityRef: input.sourceEntityRef,
    title: input.title,
    payloadSummary: input.payloadSummary,
    requiresHumanReview: true,
    status: 'preview-staged',
    createdAt: input.createdAt,
  };
}

export * from './connected-channels-v28-engine.ts';
export * from './distribution-v29-engine.ts';
