// Pure TypeScript Services, Validators & Deterministic Resolvers for
// VAS — Channels / Connected Channels V28.
// Zero Svelte component coupling, zero live OAuth/network calls, zero credential storage,
// and zero unexplained Boolean decisions.

import {
  ALL_CHANNEL_OPERATIONS,
  type AdapterMigrationPreview,
  type AudienceInteractionRef,
  type AuthorizationGrantRef,
  type CapabilityAvailability,
  type CapabilityDrift,
  type CapabilityEvidence,
  type CapabilityMatrixDisplayStatus,
  type CanonicalCalendarEventRef,
  type ChannelAdapterInterface,
  type ChannelConnection,
  type ChannelDeliveryMode,
  type ChannelOperation,
  type ConnectionDestinationLink,
  type ConnectionHealthPassport,
  type ConnectionImpactItem,
  type ConnectionImpactReport,
  type ConnectionLifecycle,
  type ConnectionRecoveryProposal,
  type ConnectionTestCaseResult,
  type CredentialStatusProjection,
  type DataCollectionAvailabilityEntry,
  type DeliveryEligibility,
  type DerivedConnectionHealthCategory,
  type DisconnectOrRevokePreview,
  type DistributionVariantBinding,
  type DuplicateDestinationAssessment,
  type EffectivePermission,
  type EvidenceConflictFinding,
  type ExternalIdentityRef,
  type GrantStatus,
  type IdentityReplacementAssessment,
  type PermissionLayerResult,
  type PermissionScopeDiffReport,
  type PublicationRecord,
  type ReleasePackage,
  type TopologyAtlasEdge,
  type TopologyAtlasMode,
  type TopologyAtlasNode,
  type TransientAuthorizationAttemptOutcome,
  type V28CapabilitySnapshot,
  type V28ChannelDestination,
  type V28Decision,
  type WorkspaceChannelBinding,
} from './domain.ts';
import { deriveCapabilityFreshness } from './engine.ts';

const WRITE_OPERATIONS = new Set<ChannelOperation>([
  'publish',
  'schedule',
  'reply',
  'update-post',
  'delete-post',
]);

// ---------------------------------------------------------------------------
// 1. Identity Engineering (Section 5 & Section 29)
// ---------------------------------------------------------------------------

export function resolveDestinationIdentity(
  destination: V28ChannelDestination,
): V28Decision<
  'identity-verified-in-fixture' | 'identity-unverified-manual' | 'identity-mismatch'
> {
  if (destination.identityStatus === 'mismatch') {
    return {
      outcome: 'identity-mismatch',
      reasonCodes: ['DESTINATION_IDENTITY_MISMATCH'],
      summary: `Destination ${destination.v28Code} (${destination.displayName}) has an unresolved external identity mismatch.`,
      evidenceRefs: destination.identityEvidenceRefs,
      affectedEntities: [destination.id],
      recommendedRemediation: [
        'Block silent replacement; inspect mismatch and either keep original identity or register a separate destination.',
      ],
      limitations: ['Synthetic identity fixture only.'],
    };
  }
  if (
    !destination.externalDestinationId ||
    !destination.identifierNamespace ||
    destination.identityStatus === 'unverified'
  ) {
    return {
      outcome: 'identity-unverified-manual',
      reasonCodes: ['EXTERNAL_IDENTIFIER_ABSENT_OR_UNVERIFIED'],
      summary: `Destination ${destination.v28Code} (${destination.displayName}) lacks a verified external identifier; manual registration retained.`,
      evidenceRefs: destination.identityEvidenceRefs,
      affectedEntities: [destination.id],
      recommendedRemediation: [
        'Retain explicit unverified state for manual delivery or run identity verification through a supported connection route.',
      ],
      limitations: [
        'Mutable handle or display name never substitutes for a platform-defined external ID.',
      ],
    };
  }
  return {
    outcome: 'identity-verified-in-fixture',
    reasonCodes: ['STABLE_NAMESPACE_EXTERNAL_ID_MATCHED'],
    summary: `Destination ${destination.v28Code} verified in fixture under ${destination.identifierNamespace}:${destination.externalDestinationId}.`,
    evidenceRefs: destination.identityEvidenceRefs,
    affectedEntities: [destination.id],
    recommendedRemediation: [],
    limitations: ['Fixture identity verification does not establish live external authentication.'],
  };
}

export function compareExternalIdentifiers(input: {
  a: Pick<
    V28ChannelDestination,
    'platformRef' | 'identifierNamespace' | 'externalDestinationId' | 'handle'
  >;
  b: Pick<
    V28ChannelDestination,
    'platformRef' | 'identifierNamespace' | 'externalDestinationId' | 'handle'
  >;
}): 'same-external-identity' | 'different-external-identity' | 'insufficient-external-id' {
  if (input.a.platformRef !== input.b.platformRef) return 'different-external-identity';
  if (
    !input.a.externalDestinationId ||
    !input.b.externalDestinationId ||
    !input.a.identifierNamespace ||
    !input.b.identifierNamespace
  ) {
    return 'insufficient-external-id';
  }
  if (
    input.a.identifierNamespace === input.b.identifierNamespace &&
    input.a.externalDestinationId === input.b.externalDestinationId
  ) {
    // Mutable handle differences are ignored when namespace + immutable external ID match (Section 5.3 & 37).
    return 'same-external-identity';
  }
  return 'different-external-identity';
}

export function detectDuplicateDestination(input: {
  candidate: {
    label: string;
    platformRef: string;
    identifierNamespace: string | null;
    externalDestinationId: string | null;
    handle: string | null;
  };
  existingDestinations: readonly V28ChannelDestination[];
}): DuplicateDestinationAssessment {
  const { candidate, existingDestinations } = input;
  const samePlatform = existingDestinations.filter((d) => d.platformRef === candidate.platformRef);

  for (const existing of samePlatform) {
    const cmp = compareExternalIdentifiers({
      a: candidate,
      b: existing,
    });
    if (cmp === 'same-external-identity') {
      return {
        candidateLabel: candidate.label,
        matchedDestinationId: existing.id,
        classification: 'confirmed-duplicate',
        reasonCodes: ['EXACT_NAMESPACE_EXTERNAL_ID_MATCH'],
        explanation: `Candidate shares exact immutable identifier ${existing.identifierNamespace}:${existing.externalDestinationId} with registered destination ${existing.v28Code} (${existing.displayName}). Attach new adapter route to ${existing.v28Code} instead of creating a duplicate record.`,
        autoMergePermitted: false,
      };
    }
  }

  // Same handle with different external IDs -> distinct destination (never merge by handle!)
  if (candidate.externalDestinationId && candidate.identifierNamespace) {
    const sameHandleDiffId = samePlatform.find(
      (d) =>
        d.handle &&
        candidate.handle &&
        d.handle.toLowerCase() === candidate.handle.toLowerCase() &&
        d.externalDestinationId &&
        d.externalDestinationId !== candidate.externalDestinationId,
    );
    if (sameHandleDiffId) {
      return {
        candidateLabel: candidate.label,
        matchedDestinationId: null,
        classification: 'distinct-destination',
        reasonCodes: ['SAME_HANDLE_DIFFERENT_IMMUTABLE_EXTERNAL_ID'],
        explanation: `Handle ${candidate.handle} matches ${sameHandleDiffId.v28Code}, but external ID (${candidate.externalDestinationId} != ${sameHandleDiffId.externalDestinationId}) proves a distinct destination.`,
        autoMergePermitted: false,
      };
    }
    return {
      candidateLabel: candidate.label,
      matchedDestinationId: null,
      classification: 'distinct-destination',
      reasonCodes: ['UNIQUE_NAMESPACE_EXTERNAL_ID'],
      explanation: `External identifier ${candidate.identifierNamespace}:${candidate.externalDestinationId} is distinct from all registered destinations.`,
      autoMergePermitted: false,
    };
  }

  // Missing external ID (e.g., manual destination)
  const manualHandleCollision = samePlatform.find(
    (d) =>
      d.handle && candidate.handle && d.handle.toLowerCase() === candidate.handle.toLowerCase(),
  );
  if (manualHandleCollision) {
    return {
      candidateLabel: candidate.label,
      matchedDestinationId: manualHandleCollision.id,
      classification: 'possible-duplicate',
      reasonCodes: ['MANUAL_HANDLE_OVERLAP_WITHOUT_EXTERNAL_ID'],
      explanation: `Manual candidate shares handle ${candidate.handle} with ${manualHandleCollision.v28Code} without an immutable external ID. Review manually; automatic merge is prohibited.`,
      autoMergePermitted: false,
    };
  }

  return {
    candidateLabel: candidate.label,
    matchedDestinationId: null,
    classification: 'insufficient-identity-evidence',
    reasonCodes: ['NO_EXTERNAL_DESTINATION_ID_SUPPLIED'],
    explanation:
      'No external destination identifier available; registering as an explicitly unverified manual destination.',
    autoMergePermitted: false,
  };
}

export function validateIdentityReplacement(input: {
  existing: V28ChannelDestination;
  discoveredPlatformRef: string;
  discoveredNamespace: string | null;
  discoveredExternalId: string | null;
}): IdentityReplacementAssessment {
  const { existing, discoveredPlatformRef, discoveredNamespace, discoveredExternalId } = input;
  const nsMatch =
    existing.platformRef === discoveredPlatformRef &&
    existing.identifierNamespace !== null &&
    existing.identifierNamespace === discoveredNamespace;

  if (!existing.externalDestinationId || !discoveredExternalId) {
    return {
      previousDestinationId: existing.id,
      previousExternalId: existing.externalDestinationId,
      candidateExternalId: discoveredExternalId,
      namespaceMatch: nsMatch,
      outcome: 'unverified-manual-identity',
      reasonCodes: ['UNVERIFIED_OR_MANUAL_IDENTITY_REQUIRES_HUMAN_REVIEW'],
      explanation: `One side lacks a verified external identifier (${existing.externalDestinationId ?? 'null'} -> ${discoveredExternalId ?? 'null'}); explicit human identity confirmation required before binding.`,
      allowedOptions: [
        'keep-original-destination',
        'review-identity-mismatch',
        'prepare-reviewed-migration-proposal',
      ],
    };
  }

  if (!nsMatch || existing.externalDestinationId !== discoveredExternalId) {
    return {
      previousDestinationId: existing.id,
      previousExternalId: existing.externalDestinationId,
      candidateExternalId: discoveredExternalId,
      namespaceMatch: nsMatch,
      outcome: 'blocked-identity-mismatch',
      reasonCodes: ['SILENT_DESTINATION_REPLACEMENT_BLOCKED'],
      explanation: `BLOCKED: Reconnection returned external ID ${discoveredExternalId} instead of ${existing.externalDestinationId} for ${existing.v28Code} (${existing.displayName}). Existing release bindings remain locked to ${existing.v28Code}.`,
      allowedOptions: [
        'keep-original-destination',
        'review-identity-mismatch',
        'register-separate-destination',
        'prepare-reviewed-migration-proposal',
      ],
    };
  }

  return {
    previousDestinationId: existing.id,
    previousExternalId: existing.externalDestinationId,
    candidateExternalId: discoveredExternalId,
    namespaceMatch: true,
    outcome: 'same-identity-verified',
    reasonCodes: ['IMMUTABLE_EXTERNAL_ID_PRESERVED'],
    explanation: `Verified same destination identity (${existing.identifierNamespace}:${existing.externalDestinationId}) for ${existing.v28Code}.`,
    allowedOptions: ['keep-original-destination'],
  };
}

export function deriveAccountTopology(input: {
  activeWorkspaceId: string;
  mode: TopologyAtlasMode;
  destinations: readonly V28ChannelDestination[];
  identities: readonly ExternalIdentityRef[];
  connections: readonly ChannelConnection[];
  links: readonly ConnectionDestinationLink[];
  grants: readonly AuthorizationGrantRef[];
  bindings: readonly WorkspaceChannelBinding[];
  adapters: readonly ChannelAdapterInterface[];
}): {
  readonly nodes: readonly TopologyAtlasNode[];
  readonly edges: readonly TopologyAtlasEdge[];
} {
  const nodes = new Map<string, TopologyAtlasNode>();
  const edges: TopologyAtlasEdge[] = [];

  const activeWsBindings = input.bindings.filter(
    (b) => b.workspaceId === input.activeWorkspaceId && b.status !== 'revoked',
  );
  const boundDestIds = new Set(activeWsBindings.map((b) => b.destinationRef));

  const targetDestinations =
    input.mode === 'unassigned'
      ? input.destinations.filter(
          (d) => !input.bindings.some((b) => b.destinationRef === d.id && b.status === 'active'),
        )
      : input.destinations.filter((d) => boundDestIds.has(d.id));

  for (const dest of targetDestinations) {
    const foreignBindingsCount = input.bindings.filter(
      (b) =>
        b.destinationRef === dest.id &&
        b.workspaceId !== input.activeWorkspaceId &&
        b.status === 'active',
    ).length;

    const destNodeId = `node-dest-${dest.id}`;
    nodes.set(destNodeId, {
      id: destNodeId,
      kind: 'destination',
      label: `${dest.v28Code} · ${dest.displayName}`,
      subtitle: `${dest.handle ?? 'no-handle'} · ${dest.externalDestinationId ?? 'unverified-manual'}`,
      statusBadge: dest.identityStatus,
      columnIndex: 3,
      evidenceRefs: dest.identityEvidenceRefs,
      ...(foreignBindingsCount > 0
        ? {
            restrictedForeignSummary: `Shared with ${foreignBindingsCount} other authorized workspace(s) [details redacted]`,
          }
        : {}),
    });

    // Platform node
    const platNodeId = `node-plat-${dest.platformRef}`;
    if (!nodes.has(platNodeId)) {
      nodes.set(platNodeId, {
        id: platNodeId,
        kind: 'platform',
        label: dest.platformRef.toUpperCase(),
        subtitle: 'External platform ecosystem',
        statusBadge: 'target',
        columnIndex: 0,
        evidenceRefs: [],
      });
    }

    // Workspace binding node (only current workspace visible — Section 9.5)
    const wsBinding = activeWsBindings.find((b) => b.destinationRef === dest.id);
    if (wsBinding) {
      const bindNodeId = `node-bind-${wsBinding.id}`;
      nodes.set(bindNodeId, {
        id: bindNodeId,
        kind: 'workspace-binding',
        label: `Binding ${wsBinding.id}`,
        subtitle: `${wsBinding.sharingPolicy} · ${wsBinding.accessLevel}`,
        statusBadge: wsBinding.status,
        columnIndex: 4,
        evidenceRefs: wsBinding.reviewEvidenceRefs,
      });
      edges.push({
        id: `edge-bind-${wsBinding.id}`,
        fromNodeId: destNodeId,
        toNodeId: bindNodeId,
        kind: 'binding-permits-workspace-access',
        label: `${wsBinding.allowedOperations.length} ops`,
        status: wsBinding.status === 'active' ? 'active' : 'restricted',
      });
    }

    // Connection & Identity & Grant links (strictly platform-specific grants, never universal cross-platform grant!)
    const destLinks = input.links.filter((l) => l.destinationRef === dest.id);
    for (const link of destLinks) {
      const conn = input.connections.find((c) => c.id === link.connectionRef);
      if (!conn) continue;

      const connNodeId = `node-conn-${conn.id}`;
      if (!nodes.has(connNodeId)) {
        nodes.set(connNodeId, {
          id: connNodeId,
          kind: 'connection',
          label: `${conn.id} (${conn.method})`,
          subtitle: `Platform: ${conn.platformRef}`,
          statusBadge: conn.lifecycle,
          columnIndex: 2,
          evidenceRefs: link.evidenceRefs,
        });
      }

      edges.push({
        id: `edge-conn-dest-${link.id}`,
        fromNodeId: connNodeId,
        toNodeId: destNodeId,
        kind: 'connection-exposes-destination',
        label: link.isPrimaryRoute
          ? `Primary (${link.destinationRole})`
          : `Alt (${link.destinationRole})`,
        status:
          conn.lifecycle === 'connected' && link.status === 'active'
            ? 'active'
            : conn.lifecycle === 'expired' || conn.lifecycle === 'revoked'
              ? 'stale-or-expired'
              : 'restricted',
      });

      if (conn.externalIdentityRef) {
        const extId = input.identities.find((i) => i.id === conn.externalIdentityRef);
        if (extId) {
          const idNodeId = `node-id-${extId.id}`;
          if (!nodes.has(idNodeId)) {
            nodes.set(idNodeId, {
              id: idNodeId,
              kind: 'external-identity',
              label: extId.displayLabel,
              subtitle: extId.maskedIdentifier ?? 'masked-id',
              statusBadge: extId.verificationStatus,
              columnIndex: 1,
              evidenceRefs: extId.evidenceRefs,
            });
          }
          if (!edges.some((e) => e.id === `edge-id-dest-${extId.id}-${dest.id}`)) {
            edges.push({
              id: `edge-id-dest-${extId.id}-${dest.id}`,
              fromNodeId: idNodeId,
              toNodeId: destNodeId,
              kind: 'identity-controls-destination',
              label: 'controls',
              status: extId.verificationStatus === 'verified' ? 'active' : 'restricted',
            });
          }
        }
      }

      for (const grantId of link.grantRefs) {
        const grant = input.grants.find((g) => g.id === grantId);
        if (!grant) continue;
        const grantNodeId = `node-grant-${grant.id}`;
        if (!nodes.has(grantNodeId)) {
          nodes.set(grantNodeId, {
            id: grantNodeId,
            kind: 'authorization-grant',
            label: `${grant.id} (${grant.platformRef})`,
            subtitle: `${grant.grantedScopeRefs.length} granted scope(s)`,
            statusBadge: grant.status,
            columnIndex: 1,
            evidenceRefs: grant.evidenceRefs,
          });
        }
        if (!edges.some((e) => e.id === `edge-grant-conn-${grant.id}-${conn.id}`)) {
          edges.push({
            id: `edge-grant-conn-${grant.id}-${conn.id}`,
            fromNodeId: grantNodeId,
            toNodeId: connNodeId,
            kind: 'connection-references-grant',
            label: grant.status,
            status:
              grant.status === 'granted'
                ? 'active'
                : grant.status === 'revoked' || grant.status === 'denied'
                  ? 'stale-or-expired'
                  : 'restricted',
          });
        }
      }

      if (conn.adapterRevisionRef && input.mode === 'dependency') {
        const adp = input.adapters.find((a) => a.adapterId === conn.adapterRevisionRef);
        if (adp) {
          const adpNodeId = `node-adp-${adp.adapterId}`;
          if (!nodes.has(adpNodeId)) {
            nodes.set(adpNodeId, {
              id: adpNodeId,
              kind: 'adapter-route',
              label: adp.adapterId,
              subtitle: adp.adapterKind,
              statusBadge: 'inert-mock',
              columnIndex: 0,
              evidenceRefs: [],
            });
          }
          if (!edges.some((e) => e.id === `edge-adp-conn-${adp.adapterId}-${conn.id}`)) {
            edges.push({
              id: `edge-adp-conn-${adp.adapterId}-${conn.id}`,
              fromNodeId: adpNodeId,
              toNodeId: connNodeId,
              kind: 'adapter-supports-operation',
              label: 'mock-contract',
              status: 'active',
            });
          }
        }
      }
    }
  }

  return {
    nodes: [...nodes.values()],
    edges,
  };
}

// ---------------------------------------------------------------------------
// 2. Workspace Access & Binding Resolution (Section 21 & Section 29)
// ---------------------------------------------------------------------------

export function validateWorkspaceBinding(
  binding: WorkspaceChannelBinding | undefined,
): V28Decision<'binding-active' | 'binding-read-only-or-restricted' | 'binding-blocked'> {
  if (!binding) {
    return {
      outcome: 'binding-blocked',
      reasonCodes: ['DESTINATION_UNASSIGNED_TO_WORKSPACE'],
      summary: 'Destination has no workspace binding for the active workspace.',
      evidenceRefs: [],
      affectedEntities: [],
      recommendedRemediation: ['Create and approve an explicit WorkspaceChannelBinding.'],
      limitations: ['Existence in global registry never implies workspace access.'],
    };
  }
  if (
    binding.status === 'suspended' ||
    binding.status === 'revoked' ||
    binding.status === 'draft'
  ) {
    return {
      outcome: 'binding-blocked',
      reasonCodes: [`WORKSPACE_BINDING_${binding.status.toUpperCase()}`],
      summary: `Workspace binding ${binding.id} (${binding.sharingPolicy}, ${binding.accessLevel}) is ${binding.status}.`,
      evidenceRefs: [binding.id, ...binding.reviewEvidenceRefs],
      affectedEntities: [binding.destinationRef],
      recommendedRemediation: [
        binding.status === 'draft'
          ? 'Approve draft workspace binding before executing operations.'
          : 'Restore suspended/revoked workspace binding through reviewed governance approval.',
      ],
      limitations: ['Frontend scope enforcement preview only.'],
    };
  }
  if (binding.accessLevel === 'read-only' || binding.accessLevel === 'restricted-operation-set') {
    return {
      outcome: 'binding-read-only-or-restricted',
      reasonCodes: [`BINDING_${binding.accessLevel.toUpperCase().replaceAll('-', '_')}`],
      summary: `Binding ${binding.id} (${binding.sharingPolicy}) restricts workspace to [${binding.allowedOperations.join(', ')}].`,
      evidenceRefs: [binding.id],
      affectedEntities: [binding.destinationRef],
      recommendedRemediation: [],
      limitations: ['Orthogonal sharing & access dimensions preserved.'],
    };
  }
  return {
    outcome: 'binding-active',
    reasonCodes: ['WORKSPACE_BINDING_ACTIVE'],
    summary: `Binding ${binding.id} (${binding.sharingPolicy}) permits configured operations in workspace ${binding.workspaceId}.`,
    evidenceRefs: [binding.id, ...binding.reviewEvidenceRefs],
    affectedEntities: [binding.destinationRef],
    recommendedRemediation: [],
    limitations: ['Trusted runtime enforcement deferred to future native service.'],
  };
}

export function resolveWorkspaceAccess(input: {
  workspaceId: string;
  destinationRef: string;
  operation: ChannelOperation;
  bindings: readonly WorkspaceChannelBinding[];
}): 'allowed' | 'restricted' | 'denied' | 'unknown' {
  const binding = input.bindings.find(
    (b) => b.workspaceId === input.workspaceId && b.destinationRef === input.destinationRef,
  );
  if (!binding) return 'denied';
  if (
    binding.status === 'revoked' ||
    binding.status === 'suspended' ||
    binding.status === 'draft'
  ) {
    return 'denied';
  }
  if (binding.accessLevel === 'read-only' && WRITE_OPERATIONS.has(input.operation)) {
    return 'denied';
  }
  if (!binding.allowedOperations.includes(input.operation)) {
    return 'restricted';
  }
  return 'allowed';
}

export function deriveVisibleDestinations(input: {
  workspaceId: string;
  destinations: readonly V28ChannelDestination[];
  bindings: readonly WorkspaceChannelBinding[];
  includeUnassigned?: boolean;
}): readonly V28ChannelDestination[] {
  return input.destinations.filter((dest) => {
    const hasWsBinding = input.bindings.some(
      (b) =>
        b.workspaceId === input.workspaceId &&
        b.destinationRef === dest.id &&
        b.status !== 'revoked',
    );
    if (hasWsBinding) return true;
    if (input.includeUnassigned) {
      const hasAnyActiveBinding = input.bindings.some(
        (b) => b.destinationRef === dest.id && b.status === 'active',
      );
      return !hasAnyActiveBinding;
    }
    return false;
  });
}

export function validateScopeTransition(input: {
  nextWorkspaceId: string;
  previousDestinationId: string;
  destinations: readonly V28ChannelDestination[];
  bindings: readonly WorkspaceChannelBinding[];
}): {
  readonly retainedSelection: boolean;
  readonly nextDestinationId: string;
  readonly reasonCode: string;
} {
  const visible = deriveVisibleDestinations({
    workspaceId: input.nextWorkspaceId,
    destinations: input.destinations,
    bindings: input.bindings,
  });
  if (visible.some((d) => d.id === input.previousDestinationId)) {
    return {
      retainedSelection: true,
      nextDestinationId: input.previousDestinationId,
      reasonCode: 'SELECTION_VALID_IN_TARGET_WORKSPACE',
    };
  }
  return {
    retainedSelection: false,
    nextDestinationId: visible[0]?.id ?? '',
    reasonCode: 'CLEARED_INCOMPATIBLE_WORKSPACE_SELECTION',
  };
}

// ---------------------------------------------------------------------------
// 3. Capability Evidence Normalization & 10-Layer Permission Intersection
// ---------------------------------------------------------------------------

export function normalizeCapabilityEvidence(input: {
  destinationRef: string;
  operation: ChannelOperation;
  evidenceRecords: readonly CapabilityEvidence[];
}): {
  readonly matching: readonly CapabilityEvidence[];
  readonly conflict: EvidenceConflictFinding | null;
} {
  const matching = input.evidenceRecords.filter(
    (e) =>
      e.operation === input.operation &&
      (e.destinationRef === input.destinationRef || e.destinationRef === null),
  );
  const distinctClaims = [...new Set(matching.map((m) => m.claimedAvailability))];
  if (
    distinctClaims.includes('supported') &&
    (distinctClaims.includes('unsupported') || distinctClaims.includes('restricted'))
  ) {
    // Section 13.4: Documentation vs account-level provider response contradiction -> preserve both & block/restrict!
    const hasAccountOrProviderBlock = matching.some(
      (m) =>
        (m.evidenceSource === 'provider-response' ||
          m.evidenceSource === 'authorized-verification') &&
        m.claimedAvailability !== 'supported',
    );
    return {
      matching,
      conflict: {
        destinationRef: input.destinationRef,
        operation: input.operation,
        evidenceIds: matching.map((m) => m.id),
        conflictingClaims: matching.map(
          (m) => `${m.id} (${m.evidenceSource}/${m.evidenceScope}): ${m.claimedAvailability}`,
        ),
        resolutionPolicy:
          'Documented platform capability never overrides missing account/application entitlement; unresolved contradiction prevents eligible verdict.',
        resolvedAvailability: hasAccountOrProviderBlock ? 'restricted' : 'unknown',
      },
    };
  }
  return { matching, conflict: null };
}

export function validateCapabilitySnapshot(input: {
  snapshot: V28CapabilitySnapshot | undefined;
  clockIso: string;
}): V28Decision<'snapshot-valid' | 'snapshot-stale' | 'snapshot-expired-or-missing'> {
  if (!input.snapshot) {
    return {
      outcome: 'snapshot-expired-or-missing',
      reasonCodes: ['CAPABILITY_SNAPSHOT_MISSING'],
      summary: 'No capability snapshot recorded for this destination and operation.',
      evidenceRefs: [],
      affectedEntities: [],
      recommendedRemediation: [
        'Discover capability evidence via Connection Wizard or refresh fixture.',
      ],
      limitations: ['Missing capability snapshots default to unknown/blocked.'],
    };
  }
  const freshness = deriveCapabilityFreshness({
    checkedAt: input.snapshot.observedAt,
    expiresAt: input.snapshot.expiresAt,
    clockIso: input.clockIso,
  });
  if (freshness === 'expired' || freshness === 'unknown') {
    return {
      outcome: 'snapshot-expired-or-missing',
      reasonCodes: [`SNAPSHOT_${freshness.toUpperCase()}`],
      summary: `Snapshot ${input.snapshot.id} (rev ${input.snapshot.revision}) is ${freshness}.`,
      evidenceRefs: [input.snapshot.id, ...input.snapshot.evidenceRefs],
      affectedEntities: [input.snapshot.destinationRef],
      recommendedRemediation: [
        'Revalidate connection and create a new immutable capability snapshot.',
      ],
      limitations: ['Expired capability evidence prevents direct execution eligibility.'],
    };
  }
  if (freshness === 'stale') {
    return {
      outcome: 'snapshot-stale',
      reasonCodes: ['SNAPSHOT_STALE_GT_14D'],
      summary: `Snapshot ${input.snapshot.id} is stale (observed ${input.snapshot.observedAt}).`,
      evidenceRefs: [input.snapshot.id],
      affectedEntities: [input.snapshot.destinationRef],
      recommendedRemediation: [
        'Run simulated capability refresh before scheduling high-risk operations.',
      ],
      limitations: ['Clock-derived freshness check.'],
    };
  }
  return {
    outcome: 'snapshot-valid',
    reasonCodes: ['SNAPSHOT_CURRENT_AND_TRACEABLE'],
    summary: `Snapshot ${input.snapshot.id} (rev ${input.snapshot.revision}) is current.`,
    evidenceRefs: [input.snapshot.id, ...input.snapshot.evidenceRefs],
    affectedEntities: [input.snapshot.destinationRef],
    recommendedRemediation: [],
    limitations: ['Synthetic fixture snapshot.'],
  };
}

export function resolveTechnicalAvailability(input: {
  snapshot: V28CapabilitySnapshot | undefined;
  evidenceRecords: readonly CapabilityEvidence[];
  requestedFormatRef?: string;
}): {
  readonly availability: CapabilityAvailability;
  readonly conflict: EvidenceConflictFinding | null;
  readonly formatSupported: boolean;
} {
  if (!input.snapshot) {
    return { availability: 'unknown', conflict: null, formatSupported: false };
  }
  const norm = normalizeCapabilityEvidence({
    destinationRef: input.snapshot.destinationRef,
    operation: input.snapshot.operation,
    evidenceRecords: input.evidenceRecords,
  });
  const formatSupported =
    !input.requestedFormatRef ||
    input.snapshot.applicableFormatRefs.length === 0 ||
    input.snapshot.applicableFormatRefs.includes(input.requestedFormatRef);

  if (norm.conflict) {
    return {
      availability: norm.conflict.resolvedAvailability,
      conflict: norm.conflict,
      formatSupported,
    };
  }
  if (!formatSupported) {
    return { availability: 'restricted', conflict: null, formatSupported: false };
  }
  return {
    availability: input.snapshot.technicalAvailability,
    conflict: null,
    formatSupported: true,
  };
}

export function evaluateCapabilityRestrictions(input: {
  snapshot: V28CapabilitySnapshot | undefined;
  requestedFormatRef?: string;
}): {
  readonly restricted: boolean;
  readonly hardBlocked: boolean;
  readonly reasonCodes: readonly string[];
} {
  if (!input.snapshot) {
    return { restricted: false, hardBlocked: true, reasonCodes: ['NO_SNAPSHOT'] };
  }
  const codes: string[] = [...input.snapshot.restrictionRefs];
  let hardBlocked = false;
  if (input.snapshot.quotaState === 'quota-exhausted') {
    codes.push('QUOTA_EXHAUSTED');
    hardBlocked = true;
  } else if (input.snapshot.quotaState === 'near-limit') {
    codes.push('QUOTA_NEAR_LIMIT');
  }
  if (
    input.requestedFormatRef &&
    input.snapshot.applicableFormatRefs.length > 0 &&
    !input.snapshot.applicableFormatRefs.includes(input.requestedFormatRef)
  ) {
    codes.push(`FORMAT_UNSUPPORTED:${input.requestedFormatRef}`);
    hardBlocked = true;
  }
  if (input.snapshot.operation === 'schedule' && !input.snapshot.supportsNativeExternalScheduling) {
    codes.push('NATIVE_EXTERNAL_SCHEDULING_UNSUPPORTED_LOCAL_CALENDAR_ONLY');
  }
  return {
    restricted: codes.length > 0,
    hardBlocked,
    reasonCodes: codes,
  };
}

export function resolveEffectivePermission(input: {
  workspaceId: string;
  destination: V28ChannelDestination;
  operation: ChannelOperation;
  connection: ChannelConnection | undefined;
  link: ConnectionDestinationLink | undefined;
  grant: AuthorizationGrantRef | undefined;
  credential: CredentialStatusProjection | undefined;
  adapter: ChannelAdapterInterface | undefined;
  snapshot: V28CapabilitySnapshot | undefined;
  evidenceRecords: readonly CapabilityEvidence[];
  bindings: readonly WorkspaceChannelBinding[];
  governancePolicyDecision?: 'allow' | 'deny' | 'conditional';
  specificActionAuthorization?:
    'authorized' | 'required' | 'denied' | 'expired' | 'not-applicable' | 'unknown';
  requestedFormatRef?: string;
  clockIso: string;
}): EffectivePermission {
  // Section 12.6 Route Coherence Guard: connection, link, grant, credential, snapshot, and adapter MUST belong to the exact same route!
  const connId = input.connection?.id ?? null;
  const routeCoherent = Boolean(
    (!connId && !input.link && !input.grant) ||
    (connId &&
      (!input.link ||
        (input.link.connectionRef === connId &&
          input.link.destinationRef === input.destination.id)) &&
      (!input.grant ||
        (input.grant.connectionRef === connId &&
          (!input.link || input.link.grantRefs.includes(input.grant.id)))) &&
      (!input.credential || input.credential.connectionRef === connId) &&
      (!input.snapshot ||
        input.snapshot.connectionRef === null ||
        input.snapshot.connectionRef === connId) &&
      (!input.adapter ||
        !input.connection?.adapterRevisionRef ||
        input.adapter.adapterId === input.connection.adapterRevisionRef)),
  );

  const tech = resolveTechnicalAvailability({
    snapshot: input.snapshot,
    evidenceRecords: input.evidenceRecords,
    requestedFormatRef: input.requestedFormatRef,
  });
  const freshness = input.snapshot
    ? deriveCapabilityFreshness({
        checkedAt: input.snapshot.observedAt,
        expiresAt: input.snapshot.expiresAt,
        clockIso: input.clockIso,
      })
    : 'unknown';
  const wsAccess = resolveWorkspaceAccess({
    workspaceId: input.workspaceId,
    destinationRef: input.destination.id,
    operation: input.operation,
    bindings: input.bindings,
  });
  const restrictions = evaluateCapabilityRestrictions({
    snapshot: input.snapshot,
    requestedFormatRef: input.requestedFormatRef,
  });

  const missingScopes = (input.snapshot?.requiredScopeRefs ?? []).filter(
    (req) => !(input.grant?.grantedScopeRefs ?? []).includes(req),
  );
  const effectiveGrantStatus: GrantStatus = !routeCoherent
    ? 'not-granted'
    : !input.snapshot
      ? 'unknown'
      : input.snapshot.requiredScopeRefs.length === 0 && input.connection?.method === 'manual'
        ? 'not-granted'
        : !input.grant
          ? input.snapshot.grantStatus
          : input.grant.status === 'revoked' || input.grant.status === 'denied'
            ? input.grant.status
            : missingScopes.length === 0
              ? 'granted'
              : (input.grant.grantedScopeRefs.length ?? 0) > 0
                ? 'partial'
                : 'not-granted';

  const actionAuth: EffectivePermission['actionAuthorization'] =
    input.specificActionAuthorization ??
    (WRITE_OPERATIONS.has(input.operation) ? 'required' : 'not-applicable');

  const layers: PermissionLayerResult[] = [
    {
      layer: 'platform-support',
      label: '1. Platform Operation Support',
      mandatory: true,
      outcome:
        tech.availability === 'supported'
          ? 'pass'
          : tech.availability === 'restricted'
            ? 'restricted'
            : tech.availability === 'unsupported'
              ? 'block'
              : 'unknown',
      reasonCodes: tech.conflict
        ? ['CONFLICTING_CAPABILITY_EVIDENCE']
        : [`PLATFORM_${tech.availability.toUpperCase()}`],
      evidenceRefs: input.snapshot?.evidenceRefs ?? [],
    },
    {
      layer: 'application-entitlement',
      label: '2. Application Entitlement',
      mandatory: true,
      outcome: !input.snapshot
        ? 'unknown'
        : input.snapshot.applicationEntitlement === 'entitled'
          ? 'pass'
          : input.snapshot.applicationEntitlement === 'review-required'
            ? 'restricted'
            : input.snapshot.applicationEntitlement === 'denied'
              ? 'block'
              : 'unknown',
      reasonCodes: [
        `APP_ENTITLEMENT_${(input.snapshot?.applicationEntitlement ?? 'unknown').toUpperCase().replaceAll('-', '_')}`,
      ],
      evidenceRefs: input.snapshot ? [input.snapshot.id] : [],
    },
    {
      layer: 'destination-role',
      label: '3. Destination Identity & Role',
      mandatory: true,
      outcome: !routeCoherent
        ? 'block'
        : input.destination.identityStatus === 'mismatch' ||
            input.destination.registrationStatus === 'archived'
          ? 'block'
          : !input.link
            ? input.destination.identityStatus === 'unverified'
              ? 'restricted'
              : 'unknown'
            : input.link.status === 'active'
              ? 'pass'
              : input.link.status === 'restricted'
                ? 'restricted'
                : 'block',
      reasonCodes: !routeCoherent
        ? ['INCOHERENT_CROSS_CONNECTION_ROUTE_MIX_BLOCKED']
        : input.destination.identityStatus === 'mismatch'
          ? ['DESTINATION_IDENTITY_MISMATCH']
          : [`LINK_${(input.link?.status ?? 'absent').toUpperCase()}`],
      evidenceRefs: input.destination.identityEvidenceRefs,
    },
    {
      layer: 'external-grant',
      label: '4. External Grant & Credential Projection',
      mandatory: true,
      outcome:
        !routeCoherent ||
        input.connection?.lifecycle === 'revoked' ||
        input.connection?.lifecycle === 'expired' ||
        input.connection?.lifecycle === 'disconnected' ||
        input.credential?.state === 'expired' ||
        input.credential?.state === 'revoked' ||
        effectiveGrantStatus === 'not-granted' ||
        effectiveGrantStatus === 'denied' ||
        effectiveGrantStatus === 'revoked'
          ? 'block'
          : effectiveGrantStatus === 'partial'
            ? missingScopes.length > 0
              ? 'block'
              : 'restricted'
            : effectiveGrantStatus === 'granted'
              ? 'pass'
              : 'unknown',
      reasonCodes: !routeCoherent
        ? ['GRANT_FROM_UNRELATED_CONNECTION_REJECTED']
        : missingScopes.length > 0
          ? [`MISSING_SCOPES:${missingScopes.join(',')}`]
          : [`GRANT_${effectiveGrantStatus.toUpperCase().replaceAll('-', '_')}`],
      evidenceRefs: input.grant ? [input.grant.id] : [],
    },
    {
      layer: 'adapter-support',
      label: '5. Provider-Neutral Adapter Compatibility',
      mandatory: true,
      outcome: !input.connection
        ? 'block'
        : input.adapter &&
            input.adapter.supportedPlatformRefs.includes(input.destination.platformRef)
          ? 'pass'
          : 'block',
      reasonCodes:
        input.adapter && input.adapter.supportedPlatformRefs.includes(input.destination.platformRef)
          ? ['MOCK_ADAPTER_CONTRACT_COMPATIBLE']
          : ['ADAPTER_UNAVAILABLE_OR_INCOMPATIBLE'],
      evidenceRefs: input.adapter ? [input.adapter.adapterId] : [],
    },
    {
      layer: 'workspace-binding',
      label: '6. Workspace Channel Binding',
      mandatory: true,
      outcome:
        wsAccess === 'allowed'
          ? 'pass'
          : wsAccess === 'restricted'
            ? 'restricted'
            : wsAccess === 'denied'
              ? 'block'
              : 'unknown',
      reasonCodes: [`WORKSPACE_ACCESS_${wsAccess.toUpperCase()}`],
      evidenceRefs: [],
    },
    {
      layer: 'governance-policy',
      label: '7. VAS Governance Policy',
      mandatory: true,
      outcome:
        input.governancePolicyDecision === 'deny'
          ? 'block'
          : input.governancePolicyDecision === 'conditional'
            ? 'restricted'
            : 'pass',
      reasonCodes: [`GOVERNANCE_${(input.governancePolicyDecision ?? 'allow').toUpperCase()}`],
      evidenceRefs: [],
    },
    {
      layer: 'evidence-freshness',
      label: '8. Capability Evidence Freshness',
      mandatory: true,
      outcome:
        freshness === 'current'
          ? 'pass'
          : freshness === 'stale'
            ? 'restricted'
            : freshness === 'expired'
              ? 'block'
              : 'unknown',
      reasonCodes: [`EVIDENCE_FRESHNESS_${freshness.toUpperCase()}`],
      evidenceRefs: input.snapshot ? [input.snapshot.id] : [],
    },
    {
      layer: 'operation-restriction',
      label: '9. Format, Quota & Operation Restrictions',
      mandatory: true,
      outcome: restrictions.hardBlocked ? 'block' : restrictions.restricted ? 'restricted' : 'pass',
      reasonCodes:
        restrictions.reasonCodes.length > 0 ? restrictions.reasonCodes : ['NO_RESTRICTIONS'],
      evidenceRefs: [],
    },
    {
      layer: 'action-authorization',
      label: '10. Specific Action Authorization (Owned by Publishing / Governance)',
      mandatory: false, // Evaluated separately from destinationEligibility (Section 12.3 & 28.12)!
      outcome:
        actionAuth === 'authorized'
          ? 'pass'
          : actionAuth === 'not-applicable'
            ? 'not-applicable'
            : actionAuth === 'denied' || actionAuth === 'expired'
              ? 'block'
              : 'restricted',
      reasonCodes: [`ACTION_AUTH_${actionAuth.toUpperCase().replaceAll('-', '_')}`],
      evidenceRefs: [],
    },
  ];

  // Destination eligibility uses Layers 1..9 non-compensatorily (Layer 10 remains separate!)
  const destLayers = layers.filter((l) => l.layer !== 'action-authorization');
  const hasBlock = destLayers.some((l) => l.mandatory && l.outcome === 'block');
  const hasUnknown = destLayers.some((l) => l.mandatory && l.outcome === 'unknown');
  const hasRestricted = destLayers.some((l) => l.outcome === 'restricted');

  const destinationEligibility: EffectivePermission['destinationEligibility'] = hasBlock
    ? 'blocked'
    : hasUnknown
      ? 'unknown'
      : hasRestricted
        ? 'conditional'
        : 'eligible';

  // Derive readable matrix status from underlying dimensions (never stored as sole source of truth!)
  let displayStatus: CapabilityMatrixDisplayStatus = 'available';
  if (wsAccess === 'denied' || input.governancePolicyDecision === 'deny') {
    displayStatus = 'denied';
  } else if (tech.availability === 'unsupported') {
    displayStatus = 'unsupported';
  } else if (freshness === 'stale' && !hasBlock) {
    displayStatus = 'stale';
  } else if (
    effectiveGrantStatus === 'not-granted' ||
    effectiveGrantStatus === 'revoked' ||
    missingScopes.length > 0
  ) {
    displayStatus = 'not-granted';
  } else if (destinationEligibility === 'unknown' || tech.availability === 'unknown') {
    displayStatus = 'unknown';
  } else if (hasBlock) {
    displayStatus = 'denied';
  } else if (destinationEligibility === 'conditional') {
    displayStatus = 'restricted';
  }

  const allReasons = layers.flatMap((l) => (l.outcome === 'pass' ? [] : l.reasonCodes));
  const remediations: string[] = [];
  if (!routeCoherent) {
    remediations.push(
      'Select a single coherent connection route; cross-route grant mixing is prohibited.',
    );
  }
  if (missingScopes.length > 0) {
    remediations.push(
      `Request missing scope(s) [${missingScopes.join(', ')}] only if ${input.operation} is required.`,
    );
  }
  if (freshness === 'stale' || freshness === 'expired') {
    remediations.push('Revalidate capability snapshot freshness.');
  }
  if (wsAccess !== 'allowed') {
    remediations.push('Review WorkspaceChannelBinding operation permissions.');
  }

  return {
    workspaceId: input.workspaceId,
    destinationRef: input.destination.id,
    connectionRef: connId,
    operation: input.operation,
    technicalAvailability: tech.availability,
    grantStatus: effectiveGrantStatus,
    evidenceFreshness: freshness,
    workspaceAccess: wsAccess,
    actionAuthorization: actionAuth,
    destinationEligibility,
    displayStatus,
    routeCoherent,
    layerResults: layers,
    reasonCodes: allReasons.length > 0 ? allReasons : ['ALL_DESTINATION_LAYERS_ELIGIBLE'],
    remediationProposals: remediations,
    evaluatedAt: input.clockIso,
  };
}

// ---------------------------------------------------------------------------
// 4. Delivery Eligibility Engine (Direct / Assisted / Manual Independent — Section 18)
// ---------------------------------------------------------------------------

export function resolveDirectEligibility(input: {
  workspaceId: string;
  destination: V28ChannelDestination;
  publishPermission: EffectivePermission;
  snapshot: V28CapabilitySnapshot | undefined;
  binding: WorkspaceChannelBinding | undefined;
  clockIso: string;
}): DeliveryEligibility {
  const modeAllowedByBinding = Boolean(input.binding?.allowedDeliveryModes.includes('direct'));
  const modeSupportedBySnap = Boolean(input.snapshot?.supportedDeliveryModes.includes('direct'));
  const identityOk = input.destination.identityStatus === 'verified';

  if (
    !modeAllowedByBinding ||
    !modeSupportedBySnap ||
    !identityOk ||
    input.publishPermission.destinationEligibility === 'blocked' ||
    input.publishPermission.evidenceFreshness === 'expired'
  ) {
    const codes: string[] = [];
    if (!identityOk) codes.push('VERIFIED_DESTINATION_IDENTITY_REQUIRED_FOR_DIRECT');
    if (!modeSupportedBySnap) codes.push('DIRECT_MODE_UNSUPPORTED_BY_SNAPSHOT');
    if (!modeAllowedByBinding) codes.push('DIRECT_MODE_NOT_ENABLED_IN_WORKSPACE_BINDING');
    if (input.publishPermission.destinationEligibility === 'blocked')
      codes.push(...input.publishPermission.reasonCodes);

    return {
      destinationRef: input.destination.id,
      workspaceId: input.workspaceId,
      mode: 'direct',
      connectionRef: input.publishPermission.connectionRef,
      outcome: 'blocked',
      prerequisiteRefs: ['verified-identity', 'publish-grant', 'current-capability-evidence'],
      evidenceRefs: input.snapshot ? [input.snapshot.id] : [],
      reasonCodes: codes,
      limitations: ['Frontend simulation only; no live external publishing calls exist.'],
      remediation: ['Use Manual Publishing Passport or reauthorize a direct connection route.'],
      requiresHumanAction: true,
      requiresReleaseReview: true,
      evaluatedAt: input.clockIso,
    };
  }

  if (input.publishPermission.destinationEligibility === 'unknown') {
    return {
      destinationRef: input.destination.id,
      workspaceId: input.workspaceId,
      mode: 'direct',
      connectionRef: input.publishPermission.connectionRef,
      outcome: 'unknown',
      prerequisiteRefs: ['capability-verification'],
      evidenceRefs: [],
      reasonCodes: ['DIRECT_CAPABILITY_UNKNOWN'],
      limitations: ['Unknown capability evidence blocks direct dispatch.'],
      remediation: ['Run capability discovery in Connection Wizard.'],
      requiresHumanAction: true,
      requiresReleaseReview: true,
      evaluatedAt: input.clockIso,
    };
  }

  return {
    destinationRef: input.destination.id,
    workspaceId: input.workspaceId,
    mode: 'direct',
    connectionRef: input.publishPermission.connectionRef,
    outcome:
      input.publishPermission.destinationEligibility === 'conditional' ? 'conditional' : 'eligible',
    prerequisiteRefs: ['fingerprint-bound-release-authorization-in-publishing'],
    evidenceRefs: input.snapshot ? [input.snapshot.id] : [],
    reasonCodes:
      input.publishPermission.destinationEligibility === 'conditional'
        ? ['DIRECT_ELIGIBLE_WITH_CONDITIONS']
        : ['DIRECT_ROUTE_ELIGIBLE_IN_SIMULATION'],
    limitations: [
      'Destination eligibility is NOT release authorization; Publishing still requires exact release fingerprint approval.',
    ],
    remediation: [],
    requiresHumanAction: false,
    requiresReleaseReview: true,
    evaluatedAt: input.clockIso,
  };
}

export function resolveAssistedEligibility(input: {
  workspaceId: string;
  destination: V28ChannelDestination;
  snapshot: V28CapabilitySnapshot | undefined;
  binding: WorkspaceChannelBinding | undefined;
  clockIso: string;
}): DeliveryEligibility {
  const bindingOk = Boolean(
    input.binding &&
    input.binding.status === 'active' &&
    input.binding.allowedDeliveryModes.includes('assisted') &&
    input.binding.accessLevel !== 'read-only',
  );
  const snapSupportsAssisted = Boolean(input.snapshot?.supportedDeliveryModes.includes('assisted'));

  if (!bindingOk || !snapSupportsAssisted || input.destination.identityStatus === 'mismatch') {
    return {
      destinationRef: input.destination.id,
      workspaceId: input.workspaceId,
      mode: 'assisted',
      connectionRef: input.snapshot?.connectionRef ?? null,
      outcome: 'blocked',
      prerequisiteRefs: ['official-assisted-handoff-mechanism'],
      evidenceRefs: input.snapshot ? [input.snapshot.id] : [],
      reasonCodes: !snapSupportsAssisted
        ? ['NO_OFFICIAL_ASSISTED_SHARING_MECHANISM']
        : ['ASSISTED_MODE_NOT_PERMITTED_BY_BINDING_OR_IDENTITY'],
      limitations: ['Not every platform exposes an official assisted sharing handoff.'],
      remediation: ['Use first-class Manual Publishing Passport instead.'],
      requiresHumanAction: true,
      requiresReleaseReview: true,
      evaluatedAt: input.clockIso,
    };
  }

  return {
    destinationRef: input.destination.id,
    workspaceId: input.workspaceId,
    mode: 'assisted',
    connectionRef: input.snapshot?.connectionRef ?? null,
    outcome: 'conditional',
    prerequisiteRefs: ['creator-native-app-completion-step', 'publishing-preflight-approval'],
    evidenceRefs: input.snapshot ? [input.snapshot.id] : [],
    reasonCodes: ['ASSISTED_HANDOFF_ELIGIBLE_WITH_USER_COMPLETION'],
    limitations: [
      'Assisted handoff prepares payload locally and requires human completion on device.',
    ],
    remediation: [],
    requiresHumanAction: true,
    requiresReleaseReview: true,
    evaluatedAt: input.clockIso,
  };
}

export function resolveManualEligibility(input: {
  workspaceId: string;
  destination: V28ChannelDestination;
  snapshot: V28CapabilitySnapshot | undefined;
  binding: WorkspaceChannelBinding | undefined;
  clockIso: string;
}): DeliveryEligibility {
  // Manual delivery does NOT require OAuth, active connection, or direct publishing API (Section 18.3)!
  const bindingAllowsManual = Boolean(
    input.binding &&
    input.binding.status === 'active' &&
    input.binding.allowedDeliveryModes.includes('manual') &&
    input.binding.accessLevel !== 'read-only',
  );
  const identityBlocked =
    input.destination.identityStatus === 'mismatch' ||
    input.destination.registrationStatus === 'archived';
  const localPrepSupported = input.snapshot?.supportsManualPackagePrep ?? true;

  if (!bindingAllowsManual || identityBlocked || !localPrepSupported) {
    return {
      destinationRef: input.destination.id,
      workspaceId: input.workspaceId,
      mode: 'manual',
      connectionRef: null,
      outcome: 'blocked',
      prerequisiteRefs: ['active-workspace-binding', 'non-mismatched-destination'],
      evidenceRefs: [],
      reasonCodes: identityBlocked
        ? ['DESTINATION_IDENTITY_MISMATCH_OR_ARCHIVED']
        : ['WORKSPACE_BINDING_BLOCKS_MANUAL_DELIVERY'],
      limitations: [
        'Read-only or suspended workspace bindings cannot prepare publication packages.',
      ],
      remediation: ['Activate workspace binding with manual delivery enabled.'],
      requiresHumanAction: true,
      requiresReleaseReview: true,
      evaluatedAt: input.clockIso,
    };
  }

  return {
    destinationRef: input.destination.id,
    workspaceId: input.workspaceId,
    mode: 'manual',
    connectionRef: null,
    outcome: input.destination.identityStatus === 'unverified' ? 'conditional' : 'eligible',
    prerequisiteRefs: [
      'human-destination-confirmation',
      'publishing-rights-disclosure-and-authorization-gates',
    ],
    evidenceRefs: input.binding ? [input.binding.id] : [],
    reasonCodes: ['FIRST_CLASS_MANUAL_PASSPORT_ELIGIBLE_WITHOUT_OAUTH'],
    limitations: [
      'Manual delivery NEVER bypasses Publishing rights clearance, mandatory disclosures, or release authorization.',
    ],
    remediation: [],
    requiresHumanAction: true,
    requiresReleaseReview: true,
    evaluatedAt: input.clockIso,
  };
}

export function deriveEligibleConnectionRoutes(input: {
  workspaceId: string;
  destination: V28ChannelDestination;
  operation: ChannelOperation;
  connections: readonly ChannelConnection[];
  links: readonly ConnectionDestinationLink[];
  grants: readonly AuthorizationGrantRef[];
  credentials: readonly CredentialStatusProjection[];
  adapters: readonly ChannelAdapterInterface[];
  snapshots: readonly V28CapabilitySnapshot[];
  evidenceRecords: readonly CapabilityEvidence[];
  bindings: readonly WorkspaceChannelBinding[];
  clockIso: string;
}): readonly {
  readonly connection: ChannelConnection;
  readonly link: ConnectionDestinationLink;
  readonly permission: EffectivePermission;
}[] {
  const destLinks = input.links.filter((l) => l.destinationRef === input.destination.id);
  return destLinks
    .map((link) => {
      const connection = input.connections.find((c) => c.id === link.connectionRef);
      if (!connection) return null;
      const grant = input.grants.find(
        (g) => g.connectionRef === connection.id && link.grantRefs.includes(g.id),
      );
      const credential = input.credentials.find((cr) => cr.connectionRef === connection.id);
      const adapter = input.adapters.find((a) => a.adapterId === connection.adapterRevisionRef);
      const snapshot =
        input.snapshots.find(
          (s) =>
            s.destinationRef === input.destination.id &&
            s.operation === input.operation &&
            s.connectionRef === connection.id,
        ) ??
        input.snapshots.find(
          (s) =>
            s.destinationRef === input.destination.id &&
            s.operation === input.operation &&
            s.connectionRef === null,
        );

      const permission = resolveEffectivePermission({
        workspaceId: input.workspaceId,
        destination: input.destination,
        operation: input.operation,
        connection,
        link,
        grant,
        credential,
        adapter,
        snapshot,
        evidenceRecords: input.evidenceRecords,
        bindings: input.bindings,
        clockIso: input.clockIso,
      });

      return { connection, link, permission };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);
}

// ---------------------------------------------------------------------------
// 5. Connection Reliability, Health Passport & Drift / Scope Diff
// ---------------------------------------------------------------------------

export function validateConnectionTransition(input: {
  existingConnection: ChannelConnection | undefined;
  transientAttemptOutcome: TransientAuthorizationAttemptOutcome;
}): {
  readonly nextLifecycle: ConnectionLifecycle;
  readonly preservesEstablishedConnection: boolean;
  readonly explanation: string;
} {
  // Section 15.2: Denied or cancelled reauth attempt does NOT imply an already-connected route was externally revoked!
  if (
    input.existingConnection?.lifecycle === 'connected' &&
    (input.transientAttemptOutcome === 'cancelled' || input.transientAttemptOutcome === 'denied')
  ) {
    return {
      nextLifecycle: 'connected',
      preservesEstablishedConnection: true,
      explanation: `Transient authorization attempt was ${input.transientAttemptOutcome}; existing established connection ${input.existingConnection.id} remains preserved without false revocation.`,
    };
  }
  switch (input.transientAttemptOutcome) {
    case 'granted':
    case 'partially-granted':
      return {
        nextLifecycle: 'connected',
        preservesEstablishedConnection: false,
        explanation: `Simulated authorization ${input.transientAttemptOutcome}.`,
      };
    case 'expired':
      return {
        nextLifecycle: 'expired',
        preservesEstablishedConnection: false,
        explanation: 'Simulated authorization expired.',
      };
    case 'denied':
    case 'cancelled':
      return {
        nextLifecycle: input.existingConnection?.lifecycle ?? 'not-connected',
        preservesEstablishedConnection: Boolean(input.existingConnection),
        explanation: `Authorization attempt ${input.transientAttemptOutcome}; no active connection committed.`,
      };
    default:
      return {
        nextLifecycle: 'unknown',
        preservesEstablishedConnection: false,
        explanation: 'Authorization attempt outcome unknown.',
      };
  }
}

export function deriveConnectionHealth(input: {
  workspaceId: string;
  destination: V28ChannelDestination;
  selectedOperation: ChannelOperation;
  connection: ChannelConnection | undefined;
  credential: CredentialStatusProjection | undefined;
  binding: WorkspaceChannelBinding | undefined;
  permissionsByOperation: ReadonlyMap<ChannelOperation, EffectivePermission>;
  deliveryByMode: ReadonlyMap<ChannelDeliveryMode, DeliveryEligibility>;
  latestSnapshotObservedAt: string | null;
}): ConnectionHealthPassport {
  const selectedPerm = input.permissionsByOperation.get(input.selectedOperation);
  const unaffected: ChannelOperation[] = [];
  const restrictedOrBlocked: ChannelOperation[] = [];

  for (const op of ALL_CHANNEL_OPERATIONS) {
    const p = input.permissionsByOperation.get(op);
    if (p?.destinationEligibility === 'eligible') unaffected.push(op);
    else restrictedOrBlocked.push(op);
  }

  const lifecycle = input.connection?.lifecycle ?? 'not-connected';
  const credState = input.credential?.state ?? 'not-required';
  const prefEligibility =
    input.deliveryByMode.get(input.destination.preferredDeliveryMode)?.outcome ?? 'unknown';

  let category: DerivedConnectionHealthCategory = 'unknown';
  let headline = 'Capability or connection state requires inspection.';

  if (input.destination.identityStatus === 'mismatch') {
    category = 'blocked-for-selected-operation';
    headline = 'Identity mismatch detected; silent destination replacement and operations blocked.';
  } else if (lifecycle === 'disconnected' || lifecycle === 'not-connected') {
    if (
      input.destination.preferredDeliveryMode === 'manual' &&
      prefEligibility !== 'blocked' &&
      input.selectedOperation === 'publish'
    ) {
      category = 'connected-with-restrictions';
      headline = 'No OAuth connection configured; first-class Manual Publishing Passport eligible.';
    } else {
      category = 'disconnected';
      headline = `Destination is ${lifecycle}; external adapter operations unavailable.`;
    }
  } else if (
    lifecycle === 'revalidation-required' ||
    lifecycle === 'expired' ||
    credState === 'expired' ||
    selectedPerm?.evidenceFreshness === 'stale' ||
    selectedPerm?.evidenceFreshness === 'expired'
  ) {
    category = 'revalidation-required';
    headline = `Connection or capability evidence for ${input.selectedOperation} requires revalidation.`;
  } else if (selectedPerm?.destinationEligibility === 'eligible') {
    if (restrictedOrBlocked.length > 0) {
      category = 'connected-with-restrictions';
      headline = `Operational for ${input.selectedOperation} in fixture; operation-specific restrictions on [${restrictedOrBlocked.slice(0, 3).join(', ')}].`;
    } else {
      category = 'operational-for-selected-operation';
      headline = `Operational for ${input.selectedOperation} in local simulation.`;
    }
  } else if (selectedPerm?.destinationEligibility === 'conditional') {
    category = 'attention-required';
    headline = `${input.selectedOperation} is conditional (${selectedPerm.reasonCodes.join(', ')}).`;
  } else if (selectedPerm?.destinationEligibility === 'blocked') {
    category = 'blocked-for-selected-operation';
    headline = `Blocked for ${input.selectedOperation} (${selectedPerm.reasonCodes[0] ?? 'missing grant'}). Unaffected: [${unaffected.join(', ') || 'none'}].`;
  }

  return {
    destinationRef: input.destination.id,
    connectionRef: input.connection?.id ?? null,
    selectedOperation: input.selectedOperation,
    category,
    headlineAssessment: headline,
    dimensions: {
      destinationRegistration: input.destination.registrationStatus,
      identityVerification: input.destination.identityStatus,
      connectionLifecycle: lifecycle,
      credentialValidity: credState,
      externalGrantStatus: selectedPerm?.grantStatus ?? 'unknown',
      workspaceBindingState: input.binding?.status ?? 'unassigned',
      evidenceFreshness: selectedPerm?.evidenceFreshness ?? 'unknown',
      operationAvailability: selectedPerm?.displayStatus ?? 'unknown',
      preferredDeliveryEligibility: prefEligibility,
    },
    freshnessClock: {
      lastIdentityVerification: input.destination.lastIdentityCheckAt ?? 'Not reported',
      lastCapabilityObservation: input.latestSnapshotObservedAt ?? 'Not reported',
      lastConnectionInspection: input.connection?.lastVerifiedAt ?? 'Not reported',
      knownCredentialExpiration: input.credential?.expiresAt ?? 'Not reported',
      nextRecommendedReview: 'Within 14 days of capability observation (local policy)',
    },
    unaffectedOperations: unaffected,
    restrictedOrBlockedOperations: restrictedOrBlocked,
  };
}

export function comparePermissionScopes(input: {
  connectionRef: string;
  destinationRef: string;
  grant: AuthorizationGrantRef | undefined;
  snapshots: readonly V28CapabilitySnapshot[];
  binding: WorkspaceChannelBinding | undefined;
  activeRequiredOperations: readonly ChannelOperation[];
}): PermissionScopeDiffReport {
  const requested = input.grant?.requestedScopeRefs ?? [];
  const granted = input.grant?.grantedScopeRefs ?? [];
  const missingRequested = requested.filter((r) => !granted.includes(r));

  const allowedOps = new Set(input.binding?.allowedOperations ?? []);
  const effectiveScopes = granted.filter((scope) => {
    const matchingSnaps = input.snapshots.filter(
      (s) => s.destinationRef === input.destinationRef && s.requiredScopeRefs.includes(scope),
    );
    if (matchingSnaps.length === 0) return true;
    return matchingSnaps.some((s) => allowedOps.has(s.operation));
  });

  // Section 16.6 Permission Minimization Advisor
  const requiredByActiveOps = new Set(
    input.snapshots
      .filter(
        (s) =>
          s.destinationRef === input.destinationRef &&
          input.activeRequiredOperations.includes(s.operation),
      )
      .flatMap((s) => s.requiredScopeRefs),
  );

  const minimizationFindings = granted
    .filter((scope) => !requiredByActiveOps.has(scope))
    .map((scope) => ({
      scopeRef: scope,
      reason: `Granted scope "${scope}" is not required by active workspace operations [${input.activeRequiredOperations.join(', ')}].`,
      saferAlternative:
        scope.includes('delete') || scope.includes('manage') || scope.includes('force_ssl')
          ? 'Drop destructive/write scope in next reviewed reauthorization proposal; keep read-only + publish scopes.'
          : 'Review scope necessity during next connection review (never auto-removed).',
    }));

  return {
    connectionRef: input.connectionRef,
    destinationRef: input.destinationRef,
    requestedScopes: requested,
    grantedScopes: granted,
    missingRequestedScopes: missingRequested,
    effectiveScopesAfterPolicy: effectiveScopes,
    minimizationFindings,
  };
}

export function compareCapabilitySnapshots(input: {
  previous: V28CapabilitySnapshot;
  current: V28CapabilitySnapshot;
  clockIso: string;
}): CapabilityDrift {
  const { previous, current, clockIso } = input;
  if (
    previous.destinationRef !== current.destinationRef ||
    previous.operation !== current.operation
  ) {
    return {
      id: `drift-incomp-${previous.id}-${current.id}`,
      destinationRef: current.destinationRef,
      previousSnapshotRef: previous.id,
      currentSnapshotRef: current.id,
      operation: current.operation,
      kind: 'api',
      previousValue: `${previous.destinationRef}:${previous.operation}`,
      currentValue: `${current.destinationRef}:${current.operation}`,
      change: 'incomparable',
      explanation: 'Snapshots reference different destinations or operations and are incomparable.',
      confirmedCauseRef: null,
      evidenceRefs: [previous.id, current.id],
      recommendedNextStep: 'Compare snapshots belonging to the same destination and operation.',
      detectedAt: clockIso,
    };
  }

  const curFresh = deriveCapabilityFreshness({
    checkedAt: current.observedAt,
    expiresAt: current.expiresAt,
    clockIso,
  });

  if (previous.grantStatus !== current.grantStatus) {
    const reduced =
      previous.grantStatus === 'granted' &&
      (current.grantStatus === 'not-granted' ||
        current.grantStatus === 'revoked' ||
        current.grantStatus === 'partial' ||
        current.grantStatus === 'denied');
    return {
      id: `drift-perm-${current.id}`,
      destinationRef: current.destinationRef,
      previousSnapshotRef: previous.id,
      currentSnapshotRef: current.id,
      operation: current.operation,
      kind: 'permission',
      previousValue: `grant:${previous.grantStatus} (${previous.effectivePermissionRefs.join(',') || 'none'})`,
      currentValue: `grant:${current.grantStatus} (${current.effectivePermissionRefs.join(',') || 'none'})`,
      change: reduced ? 'reduced' : 'expanded',
      explanation: `External grant for ${current.operation} changed from ${previous.grantStatus} to ${current.grantStatus}.`,
      confirmedCauseRef: null,
      evidenceRefs: [previous.id, current.id, ...current.evidenceRefs],
      recommendedNextStep: reduced
        ? `Preview operation-specific reauthorization only if ${current.operation} is needed; unaffected operations remain intact.`
        : 'Verify expanded permission against least-privilege workspace binding.',
      detectedAt: clockIso,
    };
  }

  if (previous.technicalAvailability !== current.technicalAvailability) {
    return {
      id: `drift-api-${current.id}`,
      destinationRef: current.destinationRef,
      previousSnapshotRef: previous.id,
      currentSnapshotRef: current.id,
      operation: current.operation,
      kind: 'api',
      previousValue: previous.technicalAvailability,
      currentValue: current.technicalAvailability,
      change:
        current.technicalAvailability === 'unsupported'
          ? 'removed'
          : current.technicalAvailability === 'unknown'
            ? 'unknown'
            : 'restriction-changed',
      explanation: `Technical availability for ${current.operation} shifted from ${previous.technicalAvailability} to ${current.technicalAvailability}.`,
      confirmedCauseRef: null,
      evidenceRefs: [previous.id, current.id],
      recommendedNextStep:
        'Inspect platform requirements revision and eligible alternative delivery modes.',
      detectedAt: clockIso,
    };
  }

  if (curFresh === 'expired' || curFresh === 'stale') {
    return {
      id: `drift-fresh-${current.id}`,
      destinationRef: current.destinationRef,
      previousSnapshotRef: previous.id,
      currentSnapshotRef: current.id,
      operation: current.operation,
      kind: 'freshness',
      previousValue: 'current',
      currentValue: curFresh,
      change: 'expired',
      explanation: `Capability snapshot ${current.id} became ${curFresh} under evaluation clock ${clockIso}.`,
      confirmedCauseRef: 'CLOCK_FRESHNESS_WINDOW_ELAPSED',
      evidenceRefs: [current.id],
      recommendedNextStep: 'Refresh capability observation before relying on direct execution.',
      detectedAt: clockIso,
    };
  }

  if (previous.restrictionRefs.join('|') !== current.restrictionRefs.join('|')) {
    return {
      id: `drift-rest-${current.id}`,
      destinationRef: current.destinationRef,
      previousSnapshotRef: previous.id,
      currentSnapshotRef: current.id,
      operation: current.operation,
      kind: 'quota',
      previousValue: previous.restrictionRefs.join(', ') || 'none',
      currentValue: current.restrictionRefs.join(', ') || 'none',
      change: 'restriction-changed',
      explanation: `Restrictions changed on ${current.operation}.`,
      confirmedCauseRef: null,
      evidenceRefs: [previous.id, current.id],
      recommendedNextStep: 'Review updated operation restrictions.',
      detectedAt: clockIso,
    };
  }

  return {
    id: `drift-same-${current.id}`,
    destinationRef: current.destinationRef,
    previousSnapshotRef: previous.id,
    currentSnapshotRef: current.id,
    operation: current.operation,
    kind: 'api',
    previousValue: current.technicalAvailability,
    currentValue: current.technicalAvailability,
    change: 'unchanged',
    explanation: `No capability or permission drift detected on ${current.operation}.`,
    confirmedCauseRef: null,
    evidenceRefs: [previous.id, current.id],
    recommendedNextStep: 'None',
    detectedAt: clockIso,
  };
}

export function detectV28CapabilityDrift(input: {
  historicalSnapshots: readonly V28CapabilitySnapshot[];
  currentSnapshots: readonly V28CapabilitySnapshot[];
  clockIso: string;
}): readonly CapabilityDrift[] {
  const drifts: CapabilityDrift[] = [];
  for (const cur of input.currentSnapshots) {
    const prev = input.historicalSnapshots.find(
      (h) =>
        h.destinationRef === cur.destinationRef &&
        h.operation === cur.operation &&
        (h.connectionRef === cur.connectionRef || h.connectionRef === null),
    );
    if (!prev) continue;
    const diff = compareCapabilitySnapshots({
      previous: prev,
      current: cur,
      clockIso: input.clockIso,
    });
    if (diff.change !== 'unchanged') {
      drifts.push(diff);
    }
  }
  return drifts;
}

// ---------------------------------------------------------------------------
// 6. Dependency Intelligence, Shared Grant Blast Radius & Data Collection Map
// ---------------------------------------------------------------------------

export function detectAlternativeRoutes(input: {
  destinationRef: string;
  excludingConnectionRef: string | null;
  links: readonly ConnectionDestinationLink[];
  connections: readonly ChannelConnection[];
}): readonly string[] {
  return input.links
    .filter(
      (l) =>
        l.destinationRef === input.destinationRef &&
        l.connectionRef !== input.excludingConnectionRef &&
        l.status === 'active' &&
        input.connections.some((c) => c.id === l.connectionRef && c.lifecycle === 'connected'),
    )
    .map((l) => l.connectionRef);
}

export function resolveGrantDependencies(input: {
  grantId: string;
  links: readonly ConnectionDestinationLink[];
  snapshots: readonly V28CapabilitySnapshot[];
  grants: readonly AuthorizationGrantRef[];
}): {
  readonly affectedDestinationRefs: readonly string[];
  readonly dependentOperationsByDestination: ReadonlyMap<string, readonly ChannelOperation[]>;
} {
  const grant = input.grants.find((g) => g.id === input.grantId);
  if (!grant) {
    return {
      affectedDestinationRefs: [],
      dependentOperationsByDestination: new Map(),
    };
  }
  const matchingLinks = input.links.filter((l) => l.grantRefs.includes(grant.id));
  const destRefs = [...new Set(matchingLinks.map((l) => l.destinationRef))];
  const map = new Map<string, readonly ChannelOperation[]>();

  for (const destId of destRefs) {
    const ops = input.snapshots
      .filter(
        (s) =>
          s.destinationRef === destId &&
          s.connectionRef === grant.connectionRef &&
          s.requiredScopeRefs.some((req) => grant.grantedScopeRefs.includes(req)),
      )
      .map((s) => s.operation);
    map.set(destId, [...new Set(ops)]);
  }
  return {
    affectedDestinationRefs: destRefs,
    dependentOperationsByDestination: map,
  };
}

export function calculateConnectionImpact(input: {
  workspaceId: string;
  triggerKind: ConnectionImpactReport['triggerKind'];
  triggerRef: string;
  connectionRef: string | null;
  targetDestinationRefs: readonly string[];
  lostOperations: readonly ChannelOperation[];
  links: readonly ConnectionDestinationLink[];
  connections: readonly ChannelConnection[];
  bindings: readonly WorkspaceChannelBinding[];
  variants: readonly DistributionVariantBinding[];
  releases: readonly ReleasePackage[];
  calendarEvents: readonly CanonicalCalendarEventRef[];
  interactions: readonly AudienceInteractionRef[];
  publications: readonly PublicationRecord[];
  clockIso: string;
}): ConnectionImpactReport {
  const lostSet = new Set(input.lostOperations);
  const unaffectedOps = ALL_CHANNEL_OPERATIONS.filter((op) => !lostSet.has(op));
  const destSet = new Set(input.targetDestinationRefs);
  const items: ConnectionImpactItem[] = [];
  const seenEntityKeys = new Set<string>();

  const pushUnique = (item: ConnectionImpactItem) => {
    const key = `${item.ownerModule}::${item.affectedEntityRef}`;
    if (seenEntityKeys.has(key)) return;
    seenEntityKeys.add(key);
    items.push(item);
  };

  for (const destId of destSet) {
    const altRoutes = detectAlternativeRoutes({
      destinationRef: destId,
      excludingConnectionRef: input.connectionRef,
      links: input.links,
      connections: input.connections,
    });

    // 1. Publishing & Calendar & Distribution ONLY affected when 'publish' or 'schedule' is in lostOperations! (Scenario B!)
    if (lostSet.has('publish') || lostSet.has('schedule')) {
      for (const rel of input.releases) {
        if (
          rel.workspaceId !== input.workspaceId ||
          rel.targetChannelRef !== destId ||
          rel.status === 'superseded'
        ) {
          continue;
        }
        if (rel.deliveryMode === 'manual') {
          pushUnique({
            ownerModule: 'publishing',
            affectedEntityRef: rel.revisionId,
            entityLabel: `${rel.revisionId} (${rel.title})`,
            operation: 'publish',
            dependency: 'optional',
            impact: 'unaffected',
            reasonCodes: ['MANUAL_PASSPORT_INDEPENDENT_OF_DIRECT_CONNECTION'],
            alternativeRouteRefs: ['ADP-MOCK-MANUAL-PASSPORT-V27'],
          });
          continue;
        }
        pushUnique({
          ownerModule: 'publishing',
          affectedEntityRef: rel.revisionId,
          entityLabel: `${rel.revisionId} (${rel.title})`,
          operation: 'publish',
          dependency: altRoutes.length > 0 ? 'alternative-route' : 'mandatory',
          impact: altRoutes.length > 0 ? 'revalidation-required' : 'blocked',
          reasonCodes:
            altRoutes.length > 0
              ? ['ALTERNATIVE_CONNECTION_ROUTE_AVAILABLE_REQUIRES_REVIEW']
              : [
                  `PUBLISH_DEPENDENCY_IMPACTED_BY_${input.triggerKind.toUpperCase().replaceAll('-', '_')}`,
                ],
          alternativeRouteRefs: altRoutes,
        });

        if (rel.calendarEventRef) {
          const cal = input.calendarEvents.find((c) => c.id === rel.calendarEventRef);
          pushUnique({
            ownerModule: 'calendar',
            affectedEntityRef: rel.calendarEventRef,
            entityLabel: cal ? `${cal.id} (${cal.windowLabel})` : rel.calendarEventRef,
            operation: 'schedule',
            dependency: 'mandatory',
            impact: 'review-required',
            reasonCodes: ['SCHEDULED_RELEASE_CONNECTION_REQUIRES_ATTENTION'],
            alternativeRouteRefs: altRoutes,
          });
        }
      }

      for (const v of input.variants) {
        if (v.targetChannelRef !== destId) continue;
        pushUnique({
          ownerModule: 'distribution',
          affectedEntityRef: v.id,
          entityLabel: `Variant ${v.id} (${v.canonicalVariantRevisionRef})`,
          operation: 'publish',
          dependency: v.proposedDeliveryMode === 'manual' ? 'optional' : 'mandatory',
          impact: v.proposedDeliveryMode === 'manual' ? 'unaffected' : 'revalidation-required',
          reasonCodes: ['VARIANT_DELIVERY_ROUTE_ELIGIBILITY_CHANGED'],
          alternativeRouteRefs: altRoutes,
        });
      }
    } else {
      // Explicitly prove unaffected releases when only 'reply' or 'read-comments' is lost (Scenario B)!
      for (const rel of input.releases) {
        if (
          rel.workspaceId === input.workspaceId &&
          rel.targetChannelRef === destId &&
          rel.status !== 'superseded'
        ) {
          pushUnique({
            ownerModule: 'publishing',
            affectedEntityRef: rel.revisionId,
            entityLabel: `${rel.revisionId} (${rel.title})`,
            operation: 'publish',
            dependency: 'historical',
            impact: 'unaffected',
            reasonCodes: ['PUBLISH_CAPABILITY_UNAFFECTED_BY_NON_PUBLISH_PERMISSION_CHANGE'],
            alternativeRouteRefs: [],
          });
        }
      }
    }

    // 2. Audience Community Replies affected when 'reply' or 'read-comments' is lost
    if (lostSet.has('reply') || lostSet.has('read-comments')) {
      for (const inter of input.interactions) {
        if (inter.workspaceId !== input.workspaceId || inter.destinationChannelRef !== destId) {
          continue;
        }
        pushUnique({
          ownerModule: 'audience',
          affectedEntityRef: inter.id,
          entityLabel: `Community Interaction ${inter.id} (${inter.category})`,
          operation: lostSet.has('reply') ? 'reply' : 'read-comments',
          dependency: 'optional',
          impact: 'review-required',
          reasonCodes: ['COMMUNITY_REPLY_OR_COMMENT_SYNC_RESTRICTED_MANUAL_ONLY'],
          alternativeRouteRefs: altRoutes,
        });
      }
    }

    // 3. Analyze future data gap when 'read-analytics' is lost
    if (lostSet.has('read-analytics')) {
      pushUnique({
        ownerModule: 'analyze',
        affectedEntityRef: `ANALYZE-FEED-${destId}`,
        entityLabel: `Analyze Future Metric Ingestion (${destId})`,
        operation: 'read-analytics',
        dependency: 'optional',
        impact: 'potential-data-gap',
        reasonCodes: ['FUTURE_NATIVE_ANALYTICS_COLLECTION_PAUSED_HISTORICAL_PRESERVED'],
        alternativeRouteRefs: altRoutes,
      });
    }

    // 4. Unresolved unknown-outcome publication operations
    for (const pub of input.publications) {
      if (
        pub.workspaceId === input.workspaceId &&
        pub.destinationChannelRef === destId &&
        pub.publicationOutcome === 'outcome-unknown'
      ) {
        pushUnique({
          ownerModule: 'operations',
          affectedEntityRef: pub.id,
          entityLabel: `Unresolved Publication ${pub.id} (outcome-unknown)`,
          operation: 'read-publication-status',
          dependency: 'mandatory',
          impact: 'review-required',
          reasonCodes: ['UNRESOLVED_PUBLICATION_UNCERTAINTY_PRESERVED'],
          alternativeRouteRefs: altRoutes,
        });
      }
    }
  }

  const hiddenForeignCount = input.bindings.filter(
    (b) =>
      destSet.has(b.destinationRef) && b.workspaceId !== input.workspaceId && b.status === 'active',
  ).length;

  const hasBlocked = items.some((i) => i.impact === 'blocked');
  const hasReval = items.some(
    (i) => i.impact === 'revalidation-required' || i.impact === 'review-required',
  );

  return {
    id: `IMPACT-${input.triggerKind.toUpperCase()}-${input.triggerRef}`,
    connectionRef: input.connectionRef,
    workspaceId: input.workspaceId,
    triggerKind: input.triggerKind,
    triggerRef: input.triggerRef,
    affectedOperations: [...lostSet],
    unaffectedOperations: unaffectedOps,
    affectedDestinationRefs: [...destSet],
    hiddenForeignWorkspaceDependencyCount: hiddenForeignCount,
    items,
    evidenceRefs: [input.triggerRef],
    severity: hasBlocked ? 'critical' : hasReval ? 'medium' : 'low',
    limitations: [
      'Read-only impact projection; Connected Channels never directly mutates ReleasePackages, Calendar events, or PublicationRecords.',
    ],
    generatedAt: input.clockIso,
  };
}

export function calculateSharedGrantBlastRadius(input: {
  workspaceId: string;
  grantId: string;
  grants: readonly AuthorizationGrantRef[];
  links: readonly ConnectionDestinationLink[];
  connections: readonly ChannelConnection[];
  snapshots: readonly V28CapabilitySnapshot[];
  bindings: readonly WorkspaceChannelBinding[];
  variants: readonly DistributionVariantBinding[];
  releases: readonly ReleasePackage[];
  calendarEvents: readonly CanonicalCalendarEventRef[];
  interactions: readonly AudienceInteractionRef[];
  publications: readonly PublicationRecord[];
  clockIso: string;
}): ConnectionImpactReport {
  const grant = input.grants.find((g) => g.id === input.grantId);
  const deps = resolveGrantDependencies({
    grantId: input.grantId,
    links: input.links,
    snapshots: input.snapshots,
    grants: input.grants,
  });
  const allDependentOps = [...new Set([...deps.dependentOperationsByDestination.values()].flat())];

  return calculateConnectionImpact({
    workspaceId: input.workspaceId,
    triggerKind: 'external-revocation',
    triggerRef: input.grantId,
    connectionRef: grant?.connectionRef ?? null,
    targetDestinationRefs: deps.affectedDestinationRefs,
    lostOperations: allDependentOps,
    links: input.links,
    connections: input.connections,
    bindings: input.bindings,
    variants: input.variants,
    releases: input.releases,
    calendarEvents: input.calendarEvents,
    interactions: input.interactions,
    publications: input.publications,
    clockIso: input.clockIso,
  });
}

export function deriveDataCollectionAvailability(input: {
  destination: V28ChannelDestination;
  connection: ChannelConnection | undefined;
  permissionsByOperation: ReadonlyMap<ChannelOperation, EffectivePermission>;
}): readonly DataCollectionAvailabilityEntry[] {
  const analyticsPerm = input.permissionsByOperation.get('read-analytics');
  const commentsPerm = input.permissionsByOperation.get('read-comments');
  const replyPerm = input.permissionsByOperation.get('reply');
  const statusPerm = input.permissionsByOperation.get('read-publication-status');

  const mapPermToCollectionStatus = (
    p: EffectivePermission | undefined,
  ): DataCollectionAvailabilityEntry['status'] => {
    if (
      !input.connection ||
      input.connection.lifecycle === 'not-connected' ||
      input.connection.lifecycle === 'disconnected'
    ) {
      return 'data-import-required';
    }
    if (input.connection.lifecycle === 'expired' || input.connection.lifecycle === 'revoked') {
      return 'connection-unavailable';
    }
    if (!p) return 'unknown';
    if (p.technicalAvailability === 'unsupported') return 'capability-unsupported';
    if (p.evidenceFreshness === 'stale' || p.evidenceFreshness === 'expired')
      return 'evidence-stale';
    if (p.grantStatus === 'not-granted' || p.grantStatus === 'denied') return 'permission-missing';
    if (p.destinationEligibility === 'eligible') return 'current-access-available';
    if (p.destinationEligibility === 'conditional') return 'access-restricted';
    return 'unknown';
  };

  return [
    {
      destinationRef: input.destination.id,
      domain: 'native-analytics',
      label: 'Native Post & Video Analytics',
      status: mapPermToCollectionStatus(analyticsPerm),
      historicalSnapshotsPreserved: true,
      explanation:
        'Historical snapshots in Channels → Audience and Analyze remain intact (never rewritten to zero).',
    },
    {
      destinationRef: input.destination.id,
      domain: 'native-account-metrics',
      label: 'Account Audience & Follower Snapshots',
      status: mapPermToCollectionStatus(analyticsPerm),
      historicalSnapshotsPreserved: true,
      explanation: 'Per-platform follower snapshots remain non-additive across platforms.',
    },
    {
      destinationRef: input.destination.id,
      domain: 'comment-retrieval',
      label: 'Comment Thread Retrieval',
      status: mapPermToCollectionStatus(commentsPerm),
      historicalSnapshotsPreserved: true,
      explanation: 'Controls future comment sync for Community Attention Queue.',
    },
    {
      destinationRef: input.destination.id,
      domain: 'community-interactions',
      label: 'Assisted Community Reply Eligibility',
      status: mapPermToCollectionStatus(replyPerm),
      historicalSnapshotsPreserved: true,
      explanation: 'Auto-replies remain prohibited by VAS Governance even when granted.',
    },
    {
      destinationRef: input.destination.id,
      domain: 'publication-status-retrieval',
      label: 'Remote Publication Status & Drift Polling',
      status: mapPermToCollectionStatus(statusPerm),
      historicalSnapshotsPreserved: true,
      explanation: 'Supports reconciliation of unknown outcomes in future native runtime.',
    },
    {
      destinationRef: input.destination.id,
      domain: 'public-observation-imports',
      label: 'Reviewed Public Observation / CSV Import',
      status: 'current-access-available',
      historicalSnapshotsPreserved: true,
      explanation: 'Local user-reviewed data import remains available without live OAuth.',
    },
  ];
}

// ---------------------------------------------------------------------------
// 7. Safe Reauthorization, Disconnect, Revoke, Test Lab & Adapter Migration
// ---------------------------------------------------------------------------

export function buildConnectionRecoveryProposal(input: {
  id: string;
  destination: V28ChannelDestination;
  connectionRef: string | null;
  action: ConnectionRecoveryProposal['action'];
  requestedScopeRefs: readonly string[];
  currentlyGrantedScopeRefs: readonly string[];
  discoveredExternalId?: string | null;
  impactReportRef: string | null;
}): ConnectionRecoveryProposal {
  const identityCheck = validateIdentityReplacement({
    existing: input.destination,
    discoveredPlatformRef: input.destination.platformRef,
    discoveredNamespace: input.destination.identifierNamespace,
    discoveredExternalId:
      input.discoveredExternalId === undefined
        ? input.destination.externalDestinationId
        : input.discoveredExternalId,
  });

  const newlyExpanded = input.requestedScopeRefs.filter(
    (s) => !input.currentlyGrantedScopeRefs.includes(s),
  );
  const blockedByIdentity = identityCheck.outcome === 'blocked-identity-mismatch';

  return {
    id: input.id,
    destinationRef: input.destination.id,
    connectionRef: input.connectionRef,
    action: input.action,
    requestedScopeRefs: input.requestedScopeRefs,
    newlyExpandedScopeRefs: newlyExpanded,
    impactReportRef: input.impactReportRef,
    identityCheck,
    resumesBlockedExecutionAutomatically: false,
    contactsExternalProvider: false,
    evidenceRefs: input.destination.identityEvidenceRefs,
    reasonCodes: [
      ...identityCheck.reasonCodes,
      ...(newlyExpanded.length > 0 ? ['PERMISSION_EXPANSION_REQUIRES_EXPLICIT_REVIEW'] : []),
      'RECOVERY_NEVER_AUTO_RESUMES_PUBLISHING',
    ],
    status: blockedByIdentity ? 'rejected' : 'under-review',
    requiresHumanReview: true,
  };
}

export function previewReauthorization(input: {
  destination: V28ChannelDestination;
  connectionRef: string | null;
  requestedScopeRefs: readonly string[];
  currentlyGrantedScopeRefs: readonly string[];
  discoveredExternalId?: string | null;
  impactReportRef: string | null;
}): ConnectionRecoveryProposal {
  return buildConnectionRecoveryProposal({
    id: `REC-REAUTH-${input.destination.v28Code}`,
    destination: input.destination,
    connectionRef: input.connectionRef,
    action: 'reauthorize-preview',
    requestedScopeRefs: input.requestedScopeRefs,
    currentlyGrantedScopeRefs: input.currentlyGrantedScopeRefs,
    discoveredExternalId: input.discoveredExternalId,
    impactReportRef: input.impactReportRef,
  });
}

export function validateReconnectedIdentity(input: {
  existing: V28ChannelDestination;
  discoveredExternalId: string | null;
}): IdentityReplacementAssessment {
  return validateIdentityReplacement({
    existing: input.existing,
    discoveredPlatformRef: input.existing.platformRef,
    discoveredNamespace: input.existing.identifierNamespace,
    discoveredExternalId: input.discoveredExternalId,
  });
}

export function buildDisconnectPreview(input: {
  activeWorkspaceId: string;
  connection: ChannelConnection;
  links: readonly ConnectionDestinationLink[];
  connections: readonly ChannelConnection[];
  grants: readonly AuthorizationGrantRef[];
  bindings: readonly WorkspaceChannelBinding[];
  publications: readonly PublicationRecord[];
}): DisconnectOrRevokePreview {
  const connLinks = input.links.filter((l) => l.connectionRef === input.connection.id);
  const affectedDests = [...new Set(connLinks.map((l) => l.destinationRef))];
  const sharedGrants = input.grants
    .filter((g) => g.connectionRef === input.connection.id)
    .map((g) => g.id);
  const altRoutes = affectedDests.flatMap((destId) =>
    detectAlternativeRoutes({
      destinationRef: destId,
      excludingConnectionRef: input.connection.id,
      links: input.links,
      connections: input.connections,
    }),
  );

  const visibleBindings = input.bindings.filter(
    (b) => affectedDests.includes(b.destinationRef) && b.workspaceId === input.activeWorkspaceId,
  );
  const hiddenForeign = input.bindings.filter(
    (b) =>
      affectedDests.includes(b.destinationRef) &&
      b.workspaceId !== input.activeWorkspaceId &&
      b.status === 'active',
  ).length;

  const matchingPubs = input.publications.filter((p) =>
    affectedDests.includes(p.destinationChannelRef),
  );
  const unknownPubs = matchingPubs.filter((p) => p.publicationOutcome === 'outcome-unknown');

  return {
    kind: 'local-disconnect',
    connectionRef: input.connection.id,
    affectedDestinationRefs: affectedDests,
    visibleWorkspaceIds: [...new Set(visibleBindings.map((b) => b.workspaceId))],
    hiddenForeignWorkspaceCount: hiddenForeign,
    sharedGrantRefs: sharedGrants,
    alternativeRouteRefs: [...new Set(altRoutes)],
    preservedPublicationRecordRefs: matchingPubs.map((p) => p.id),
    unresolvedUnknownPublicationRefs: unknownPubs.map((p) => p.id),
    contactsExternalProvider: false,
    revokesRealExternalToken: false,
    disclosure:
      'Local disconnect stops using this connection inside VAS while preserving all historical publication records and any unresolved unknown-outcome uncertainty. It does NOT revoke external tokens.',
  };
}

export function buildRevocationPreview(input: {
  activeWorkspaceId: string;
  connection: ChannelConnection;
  links: readonly ConnectionDestinationLink[];
  connections: readonly ChannelConnection[];
  grants: readonly AuthorizationGrantRef[];
  bindings: readonly WorkspaceChannelBinding[];
  publications: readonly PublicationRecord[];
}): DisconnectOrRevokePreview {
  const base = buildDisconnectPreview(input);
  return {
    ...base,
    kind: 'simulated-external-revocation',
    disclosure:
      'SIMULATION ONLY: No external provider is contacted and no real OAuth token is revoked. Simulates shared-grant invalidation across dependent destinations while preserving historical publication records.',
  };
}

export function validateAdapterMigration(input: {
  destination: V28ChannelDestination;
  candidateDestinationExternalId: string | null;
  fromConnection: ChannelConnection;
  toConnection: ChannelConnection;
  fromGrant: AuthorizationGrantRef | undefined;
  toGrant: AuthorizationGrantRef | undefined;
  releases: readonly ReleasePackage[];
  publications: readonly PublicationRecord[];
}): AdapterMigrationPreview {
  const idCheck = validateIdentityReplacement({
    existing: input.destination,
    discoveredPlatformRef: input.toConnection.platformRef,
    discoveredNamespace: input.destination.identifierNamespace,
    discoveredExternalId: input.candidateDestinationExternalId,
  });

  const fromScopes = input.fromGrant?.grantedScopeRefs ?? [];
  const toScopes = input.toGrant?.grantedScopeRefs ?? [];
  const expanded = toScopes.filter((s) => !fromScopes.includes(s));

  const dependentReleases = input.releases
    .filter((r) => r.targetChannelRef === input.destination.id && r.status !== 'superseded')
    .map((r) => r.revisionId);

  const unresolvedAttempts = input.publications
    .filter(
      (p) =>
        p.destinationChannelRef === input.destination.id &&
        (p.publicationOutcome === 'outcome-unknown' ||
          p.executionState === 'dispatching' ||
          p.executionState === 'processing'),
    )
    .map((p) => p.id);

  const identityConsistent = idCheck.outcome === 'same-identity-verified';
  const blocked = !identityConsistent;

  return {
    id: `MIG-${input.destination.v28Code}-${input.fromConnection.id}-TO-${input.toConnection.id}`,
    destinationRef: input.destination.id,
    candidateDestinationExternalId: input.candidateDestinationExternalId,
    fromConnectionRef: input.fromConnection.id,
    toConnectionRef: input.toConnection.id,
    fromAdapterRef: input.fromConnection.adapterRevisionRef,
    toAdapterRef: input.toConnection.adapterRevisionRef,
    identityConsistent,
    permissionExpansionScopes: expanded,
    dependentReleaseRefs: dependentReleases,
    unresolvedAttemptRefs: unresolvedAttempts,
    transfersExistingReleaseAuthorizationSilently: false,
    outcome: blocked ? 'migration-blocked' : 'migration-preview-eligible',
    reasonCodes: [
      ...idCheck.reasonCodes,
      ...(expanded.length > 0 ? ['ADAPTER_ROUTE_EXPANDS_SCOPES_REVIEW_REQUIRED'] : []),
      ...(unresolvedAttempts.length > 0
        ? ['UNRESOLVED_ATTEMPTS_REMAIN_PINNED_NOT_AUTO_MIGRATED']
        : []),
    ],
    notes: blocked
      ? idCheck.explanation
      : `Route migration preserves stable destination ${input.destination.v28Code} (${input.destination.id}) without creating a duplicate channel record or silently transferring release authorizations.`,
  };
}

export function runConnectionTestLab(input: {
  workspaceId: string;
  destination: V28ChannelDestination;
  allDestinations: readonly V28ChannelDestination[];
  connection: ChannelConnection | undefined;
  link: ConnectionDestinationLink | undefined;
  grant: AuthorizationGrantRef | undefined;
  adapter: ChannelAdapterInterface | undefined;
  binding: WorkspaceChannelBinding | undefined;
  snapshots: readonly V28CapabilitySnapshot[];
  publishPermission: EffectivePermission;
  deliveryEligibilities: readonly DeliveryEligibility[];
  clockIso: string;
}): readonly ConnectionTestCaseResult[] {
  const destSnaps = input.snapshots.filter((s) => s.destinationRef === input.destination.id);
  const dup = detectDuplicateDestination({
    candidate: {
      label: input.destination.displayName,
      platformRef: input.destination.platformRef,
      identifierNamespace: input.destination.identifierNamespace,
      externalDestinationId: input.destination.externalDestinationId,
      handle: input.destination.handle,
    },
    existingDestinations: input.allDestinations.filter((d) => d.id !== input.destination.id),
  });

  const anyEligibleDelivery = input.deliveryEligibilities.some(
    (d) => d.outcome === 'eligible' || d.outcome === 'conditional',
  );

  return [
    {
      id: 'TEST-01-IDENTITY',
      checkName: '1. Destination Identity Consistency',
      outcome:
        input.destination.identityStatus === 'verified'
          ? 'passed-locally'
          : input.destination.identityStatus === 'mismatch'
            ? 'failed-locally'
            : 'warning',
      summary:
        input.destination.identityStatus === 'verified'
          ? `Stable external ID ${input.destination.identifierNamespace}:${input.destination.externalDestinationId} verified in local fixture.`
          : input.destination.identityStatus === 'mismatch'
            ? 'External destination ID mismatch detected.'
            : 'Manual destination without external ID (unverified identity retained).',
      evidenceRefs: input.destination.identityEvidenceRefs,
    },
    {
      id: 'TEST-02-DUPLICATE',
      checkName: '2. Duplicate Destination Detection',
      outcome:
        dup.classification === 'confirmed-duplicate'
          ? 'failed-locally'
          : dup.classification === 'possible-duplicate'
            ? 'warning'
            : 'passed-locally',
      summary: dup.explanation,
      evidenceRefs: [input.destination.id],
    },
    {
      id: 'TEST-03-CONN-REF',
      checkName: '3. Connection-Destination Link Integrity',
      outcome: !input.connection
        ? 'not-applicable'
        : input.link && input.link.connectionRef === input.connection.id
          ? 'passed-locally'
          : 'failed-locally',
      summary: input.connection
        ? `Connection ${input.connection.id} (${input.connection.lifecycle}) coherently linked.`
        : 'Manual destination registered without OAuth connection.',
      evidenceRefs: input.connection ? [input.connection.id] : [],
    },
    {
      id: 'TEST-04-GRANT-REF',
      checkName: '4. Grant Reference & Route Coherence',
      outcome:
        !input.connection || input.connection.method === 'manual'
          ? 'not-applicable'
          : input.grant && input.publishPermission.routeCoherent
            ? input.grant.status === 'granted'
              ? 'passed-locally'
              : 'warning'
            : 'failed-locally',
      summary: input.grant
        ? `Grant ${input.grant.id} status=${input.grant.status} on coherent route.`
        : 'No OAuth grant projection bound.',
      evidenceRefs: input.grant ? [input.grant.id] : [],
    },
    {
      id: 'TEST-05-ADAPTER',
      checkName: '5. Provider-Neutral Mock Adapter Compatibility',
      outcome: !input.connection
        ? 'not-applicable'
        : input.adapter &&
            input.adapter.supportedPlatformRefs.includes(input.destination.platformRef)
          ? 'passed-locally'
          : 'failed-locally',
      summary: input.adapter
        ? `${input.adapter.adapterId} (${input.adapter.runtimeMode}, liveExternalExecutionEnabled=false).`
        : 'No adapter bound.',
      evidenceRefs: input.adapter ? [input.adapter.adapterId] : [],
    },
    {
      id: 'TEST-06-BINDING',
      checkName: '6. Workspace Channel Binding Validation',
      outcome:
        input.binding?.status === 'active'
          ? 'passed-locally'
          : input.binding
            ? 'warning'
            : 'failed-locally',
      summary: input.binding
        ? `Binding ${input.binding.id}: ${input.binding.sharingPolicy}, ${input.binding.accessLevel}, status=${input.binding.status}.`
        : `Unassigned in workspace ${input.workspaceId}.`,
      evidenceRefs: input.binding ? [input.binding.id] : [],
    },
    {
      id: 'TEST-07-SNAPSHOTS',
      checkName: '7. Capability Snapshot Completeness (8 Operations)',
      outcome:
        destSnaps.length >= 8
          ? 'passed-locally'
          : destSnaps.length > 0
            ? 'warning'
            : 'failed-locally',
      summary: `${destSnaps.length} / 8 canonical operation snapshots recorded.`,
      evidenceRefs: destSnaps.map((s) => s.id),
    },
    {
      id: 'TEST-08-FRESHNESS',
      checkName: '8. Capability Evidence Freshness',
      outcome:
        input.publishPermission.evidenceFreshness === 'current'
          ? 'passed-locally'
          : input.publishPermission.evidenceFreshness === 'stale'
            ? 'warning'
            : 'failed-locally',
      summary: `Clock-derived freshness at ${input.clockIso}: ${input.publishPermission.evidenceFreshness}.`,
      evidenceRefs: [],
    },
    {
      id: 'TEST-09-INTERSECTION',
      checkName: '9. 10-Layer Permission Intersection',
      outcome:
        input.publishPermission.destinationEligibility === 'eligible'
          ? 'passed-locally'
          : input.publishPermission.destinationEligibility === 'conditional'
            ? 'warning'
            : 'failed-locally',
      summary: `Publish destinationEligibility=${input.publishPermission.destinationEligibility} (actionAuthorization=${input.publishPermission.actionAuthorization} kept separate).`,
      evidenceRefs: [],
    },
    {
      id: 'TEST-10-DELIVERY',
      checkName: '10. Delivery Route Eligibility (Direct / Assisted / Manual)',
      outcome: anyEligibleDelivery ? 'passed-locally' : 'failed-locally',
      summary: input.deliveryEligibilities.map((d) => `${d.mode}:${d.outcome}`).join(' · '),
      evidenceRefs: [],
    },
    {
      id: 'TEST-11-LIVE-API',
      checkName: '11. Live Remote Platform Authentication & Reachability',
      outcome: 'not-testable-in-frontend',
      summary:
        'Explicitly not testable in frontend-only phase: live OAuth validity, remote API reachability, and actual external grants require future native runtime verification.',
      evidenceRefs: [],
    },
  ];
}
