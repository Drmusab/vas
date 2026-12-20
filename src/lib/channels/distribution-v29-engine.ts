// Pure TypeScript Services, Calculators & Deterministic Validators for
// VAS — Channels / Distribution V29: Narrative Distribution Engineering Workbench.
// Zero Svelte component coupling, zero live API calls, zero credentials, zero fabricated forecasts.

import {
  ALL_COMMUNICATION_PURPOSES,
  type ApprovedAssetRevisionRef,
  type ApprovedStorySourceRef,
  type AuthorizationGrantRef,
  type BatchAssignmentPreviewItem,
  type CapabilityEvidence,
  type ChannelAdapterInterface,
  type ChannelConnection,
  type ChannelDeliveryMode,
  type ChannelSubstitutionCandidate,
  type CommunicationPurpose,
  type ConnectionDestinationLink,
  type ContentFamilyVariantRef,
  type ContentValidityPassport,
  type CoverageRatioSummary,
  type CoverageState,
  type CredentialStatusProjection,
  type CycleDetectionResult,
  type DestinationBinding,
  type DistributionAtlasEdge,
  type DistributionAtlasNode,
  type DistributionDebtItem,
  type DistributionDependency,
  type DistributionEligibility,
  type DistributionImpactItem,
  type DistributionImpactReport,
  type DistributionIntentEvent,
  type DistributionIntentPayload,
  type DistributionObligation,
  type DistributionPlaybook,
  type DistributionScenario,
  type DistributionValidationFinding,
  type DistributionWave,
  type FormatProfile,
  type JourneyEdge,
  type MarginalContributionReport,
  type MessageIntegrityAssessment,
  type NarrativeCoverageAssessment,
  type PreparationState,
  type PreparationWorkItem,
  type PublicationRecord,
  type ReleasePackage,
  type RightsEvidenceRecordRef,
  type RoutingMatrixDestinationSlot,
  type ScenarioEvaluation,
  type V28CapabilitySnapshot,
  type V28ChannelDestination,
  type V29Decision,
  type V29DistributionPlan,
  type ValidationOutcome,
  type VariantRedundancyFinding,
  type WorkspaceChannelBinding,
} from './domain.ts';
import {
  resolveAssistedEligibility,
  resolveDirectEligibility,
  resolveEffectivePermission,
  resolveManualEligibility,
} from './connected-channels-v28-engine.ts';

// ---------------------------------------------------------------------------
// 1. Source Family, Variant Preparation & Stale Reference Detection (Section 7 & 27)
// ---------------------------------------------------------------------------

export function resolveContentFamily(input: {
  workspaceId: string;
  storyRef: string;
  variants: readonly ContentFamilyVariantRef[];
}): readonly ContentFamilyVariantRef[] {
  return input.variants.filter(
    (v) => v.workspaceId === input.workspaceId && v.storyRef === input.storyRef,
  );
}

export function resolveVariantPreparation(input: {
  variant: ContentFamilyVariantRef | undefined;
  assets: readonly ApprovedAssetRevisionRef[];
}): {
  readonly state: PreparationState;
  readonly isApprovedDeliverable: boolean;
  readonly reasonCodes: readonly string[];
} {
  const { variant, assets } = input;
  if (!variant) {
    return {
      state: 'missing',
      isApprovedDeliverable: false,
      reasonCodes: ['CONTENT_VARIANT_MISSING'],
    };
  }
  if (variant.derivativeClass === 'missing-derivative' || variant.preparationState === 'missing') {
    return {
      state: 'missing',
      isApprovedDeliverable: false,
      reasonCodes: ['DERIVATIVE_NOT_YET_PRODUCED'],
    };
  }
  if (
    variant.derivativeClass === 'superseded-derivative' ||
    variant.preparationState === 'superseded'
  ) {
    return {
      state: 'superseded',
      isApprovedDeliverable: false,
      reasonCodes: ['DERIVATIVE_REVISION_SUPERSEDED'],
    };
  }
  if (variant.derivativeClass === 'withdrawn-or-restricted') {
    return {
      state: 'missing',
      isApprovedDeliverable: false,
      reasonCodes: ['DERIVATIVE_WITHDRAWN_OR_RESTRICTED'],
    };
  }

  const linkedAssets = variant.assetRevisionRefs.map((ref) =>
    assets.find((a) => `${a.id}@${a.revisionId}` === ref || a.revisionId === ref || a.id === ref),
  );
  if (linkedAssets.some((a) => a?.withdrawn)) {
    return {
      state: 'missing',
      isApprovedDeliverable: false,
      reasonCodes: ['REFERENCED_LIBRARY_ASSET_WITHDRAWN'],
    };
  }

  if (
    variant.derivativeClass === 'proposed-derivative' ||
    variant.derivativeClass === 'preparation-required' ||
    variant.preparationState === 'in-preparation'
  ) {
    return {
      state: 'in-preparation',
      isApprovedDeliverable: false,
      reasonCodes: ['PROPOSED_OR_IN_PREPARATION_NOT_APPROVED_ASSET'],
    };
  }

  return {
    state: 'available',
    isApprovedDeliverable: variant.derivativeClass === 'approved-deliverable',
    reasonCodes: ['APPROVED_DELIVERABLE_AVAILABLE'],
  };
}

export function validateSourceRevisionRefs(input: {
  sourceRevisionRefs: readonly string[];
  stories: readonly ApprovedStorySourceRef[];
  workspaceId: string;
}): V29Decision<'source-valid' | 'source-stale' | 'source-missing-or-unapproved'> {
  if (input.sourceRevisionRefs.length === 0) {
    return {
      outcome: 'source-missing-or-unapproved',
      reasonCodes: ['EMPTY_SOURCE_REVISION_REFS'],
      summary: 'No approved source story revision referenced.',
      evidenceRefs: [],
      affectedEntities: [],
      recommendedRemediation: ['Pin an approved Story Intelligence or Script revision.'],
      limitations: ['Missing source lineage blocks distribution validation.'],
    };
  }

  const staleRefs: string[] = [];
  for (const ref of input.sourceRevisionRefs) {
    const [storyId, revId] = ref.split('@');
    const story = input.stories.find(
      (s) => s.workspaceId === input.workspaceId && s.id === storyId,
    );
    if (!story || !story.approvedForDistribution || !revId) {
      return {
        outcome: 'source-missing-or-unapproved',
        reasonCodes: ['SOURCE_STORY_MISSING_OR_UNAPPROVED'],
        summary: `Referenced source ${ref} is missing or not approved for distribution in workspace ${input.workspaceId}.`,
        evidenceRefs: [ref],
        affectedEntities: [ref],
        recommendedRemediation: [
          'Approve the story revision in Story Intelligence / Script first.',
        ],
        limitations: ['Distribution never authors or approves upstream stories.'],
      };
    }
    if (story.latestAvailableRevisionId !== revId) {
      staleRefs.push(`${ref} (latest: ${storyId}@${story.latestAvailableRevisionId})`);
    }
  }

  if (staleRefs.length > 0) {
    return {
      outcome: 'source-stale',
      reasonCodes: ['UPSTREAM_SOURCE_REVISION_NEWER'],
      summary: `Pinned source revision lags upstream update: ${staleRefs.join(', ')}.`,
      evidenceRefs: input.sourceRevisionRefs,
      affectedEntities: staleRefs,
      recommendedRemediation: [
        'Inspect Revision Impact Report and revalidate affected bindings before upgrading source pin.',
      ],
      limitations: ['Existing approved intents remain immutable on their pinned source revision.'],
    };
  }

  return {
    outcome: 'source-valid',
    reasonCodes: ['PINNED_SOURCE_CURRENT_AND_APPROVED'],
    summary: `Source revision(s) [${input.sourceRevisionRefs.join(', ')}] verified current and approved.`,
    evidenceRefs: input.sourceRevisionRefs,
    affectedEntities: [],
    recommendedRemediation: [],
    limitations: ['Synthetic story reference fixture.'],
  };
}

export function detectStaleVariantReferences(input: {
  plan: V29DistributionPlan;
  stories: readonly ApprovedStorySourceRef[];
  variants: readonly ContentFamilyVariantRef[];
  bindings: readonly DestinationBinding[];
}): readonly {
  readonly bindingRevisionRef: string;
  readonly variantRevisionRef: string;
  readonly locale: string;
  readonly variantSourceRevisionRef: string;
  readonly latestStoryRevisionRef: string;
  readonly isLocalizationDrift: boolean;
}[] {
  const results: {
    bindingRevisionRef: string;
    variantRevisionRef: string;
    locale: string;
    variantSourceRevisionRef: string;
    latestStoryRevisionRef: string;
    isLocalizationDrift: boolean;
  }[] = [];

  for (const b of input.bindings) {
    if (b.planId !== input.plan.id || b.assignmentState !== 'assigned') continue;
    const variant = input.variants.find((v) => v.revisionId === b.contentVariantRevisionRef);
    if (!variant) continue;
    const story = input.stories.find(
      (s) => s.workspaceId === input.plan.workspaceId && s.id === variant.storyRef,
    );
    if (!story) continue;
    const latestRef = `${story.id}@${story.latestAvailableRevisionId}`;
    const planSourceMatch = input.plan.sourceRevisionRefs.find((r) => r.startsWith(`${story.id}@`));
    const referenceTarget = planSourceMatch ?? latestRef;

    if (variant.sourceRevisionRef !== latestRef || variant.sourceRevisionRef !== referenceTarget) {
      results.push({
        bindingRevisionRef: b.revisionId,
        variantRevisionRef: variant.revisionId,
        locale: b.locale,
        variantSourceRevisionRef: variant.sourceRevisionRef,
        latestStoryRevisionRef: latestRef,
        isLocalizationDrift: !variant.languageTag.toLowerCase().startsWith('en'),
      });
    }
  }
  return results;
}

// ---------------------------------------------------------------------------
// 2. Message Integrity Gate (Non-Compensatory — Section 13)
// ---------------------------------------------------------------------------

export function validateIntegrityEvidence(input: {
  binding: DestinationBinding;
  variant: ContentFamilyVariantRef | undefined;
  stories: readonly ApprovedStorySourceRef[];
  assessments: readonly MessageIntegrityAssessment[];
}): {
  readonly outcome: ValidationOutcome;
  readonly blockingReasons: readonly string[];
  readonly warningReasons: readonly string[];
  readonly matchingAssessments: readonly MessageIntegrityAssessment[];
} {
  if (!input.variant) {
    return {
      outcome: 'unknown',
      blockingReasons: ['MISSING_VARIANT_FOR_INTEGRITY_CHECK'],
      warningReasons: [],
      matchingAssessments: [],
    };
  }

  const matching = input.assessments.filter(
    (a) =>
      a.variantRevisionRef === input.variant!.revisionId &&
      (a.assessedBindingRevisionRef === null ||
        a.assessedBindingRevisionRef === input.binding.revisionId),
  );

  const blocking: string[] = [];
  const warnings: string[] = [];

  // Structural check 1: Omitted mandatory source caveats
  if (input.variant.omittedMandatoryCaveatRefs.length > 0) {
    blocking.push(
      `OMITTED_MANDATORY_CAVEATS:${input.variant.omittedMandatoryCaveatRefs.join(',')}`,
    );
  }

  // Structural check 2: Non-English localized variant requires explicit localization-fidelity review
  const isLocalized = !input.variant.languageTag.toLowerCase().startsWith('en');
  if (isLocalized) {
    const locReview = matching.find((m) => m.dimension === 'localization-fidelity');
    if (!locReview || locReview.outcome === 'unknown') {
      blocking.push('UNREVIEWED_LOCALIZATION_FIDELITY');
    } else if (locReview.outcome === 'block') {
      blocking.push('LOCALIZATION_FIDELITY_FAILED');
    } else if (locReview.outcome === 'warn') {
      warnings.push('LOCALIZATION_TERMINOLOGY_REVIEW_ADVISED');
    }
  }

  // Structural check 3: Stale integrity assessment against newer story revision
  for (const storyRef of input.binding.sourceRevisionRefs) {
    const [storyId] = storyRef.split('@');
    const story = input.stories.find((s) => s.id === storyId);
    const currentLatest = story ? `${story.id}@${story.latestAvailableRevisionId}` : storyRef;
    for (const m of matching) {
      if (
        !m.sourceRevisionRefs.includes(storyRef) ||
        !m.sourceRevisionRefs.includes(currentLatest)
      ) {
        warnings.push(`STALE_INTEGRITY_EVIDENCE:${m.id}`);
      }
    }
  }

  if (matching.length === 0) {
    blocking.push('NO_MESSAGE_INTEGRITY_EVIDENCE_RECORDED');
  }

  for (const m of matching) {
    if (m.mandatory && (m.outcome === 'block' || m.outcome === 'unknown')) {
      blocking.push(`${m.dimension.toUpperCase().replaceAll('-', '_')}_${m.outcome.toUpperCase()}`);
    } else if (m.outcome === 'warn') {
      warnings.push(`${m.dimension.toUpperCase().replaceAll('-', '_')}_WARN`);
    }
  }

  const outcome: ValidationOutcome =
    blocking.length > 0
      ? blocking.some(
          (b) =>
            b.includes('UNKNOWN') || b.includes('NO_MESSAGE_INTEGRITY') || b.includes('UNREVIEWED'),
        ) &&
        !blocking.some((b) => b.includes('BLOCK') || b.includes('OMITTED') || b.includes('FAILED'))
        ? 'unknown'
        : 'block'
      : warnings.length > 0
        ? 'warn'
        : 'pass';

  return {
    outcome,
    blockingReasons: [...new Set(blocking)],
    warningReasons: [...new Set(warnings)],
    matchingAssessments: matching,
  };
}

export function detectMissingCaveatReviews(input: {
  plan: V29DistributionPlan;
  obligations: readonly DistributionObligation[];
  bindings: readonly DestinationBinding[];
  variants: readonly ContentFamilyVariantRef[];
  assessments: readonly MessageIntegrityAssessment[];
}): readonly {
  readonly obligationId: string;
  readonly bindingRevisionRef: string;
  readonly variantRevisionRef: string;
  readonly reasonCode: string;
}[] {
  const caveatObligations = input.obligations.filter(
    (o) => o.planRevisionRef === input.plan.revisionId && o.kind === 'caveat' && o.mandatory,
  );
  const missing: {
    obligationId: string;
    bindingRevisionRef: string;
    variantRevisionRef: string;
    reasonCode: string;
  }[] = [];

  for (const b of input.bindings) {
    if (b.planId !== input.plan.id || b.assignmentState !== 'assigned') continue;
    const variant = input.variants.find((v) => v.revisionId === b.contentVariantRevisionRef);
    if (!variant) continue;

    for (const ob of caveatObligations) {
      if (ob.purposeScope && ob.purposeScope !== b.primaryPurpose) continue;
      if (ob.localeScope && ob.localeScope !== b.locale) continue;
      if (variant.omittedMandatoryCaveatRefs.includes(ob.requirementRef)) {
        missing.push({
          obligationId: ob.id,
          bindingRevisionRef: b.revisionId,
          variantRevisionRef: variant.revisionId,
          reasonCode: 'MANDATORY_SOURCE_CAVEAT_OMITTED',
        });
        continue;
      }
      const hasCaveatReview = input.assessments.some(
        (a) =>
          a.variantRevisionRef === variant.revisionId &&
          a.dimension === 'caveat-preservation' &&
          a.outcome === 'pass',
      );
      if (!variant.coveredCaveatRefs.includes(ob.requirementRef) && !hasCaveatReview) {
        missing.push({
          obligationId: ob.id,
          bindingRevisionRef: b.revisionId,
          variantRevisionRef: variant.revisionId,
          reasonCode: 'MISSING_CAVEAT_REVIEW_RECORD',
        });
      }
    }
  }
  return missing;
}

// ---------------------------------------------------------------------------
// 3. Capability-Aware Destination Routing & Connected Channels V28 Consumption
// ---------------------------------------------------------------------------

export function resolveBindingEligibility(input: {
  workspaceId: string;
  binding: DestinationBinding;
  variant: ContentFamilyVariantRef | undefined;
  assets: readonly ApprovedAssetRevisionRef[];
  rightsRecords: readonly RightsEvidenceRecordRef[];
  formatProfiles: readonly FormatProfile[];
  stories: readonly ApprovedStorySourceRef[];
  integrityAssessments: readonly MessageIntegrityAssessment[];
  v28Destinations: readonly V28ChannelDestination[];
  v28Connections: readonly ChannelConnection[];
  v28Links: readonly ConnectionDestinationLink[];
  v28Grants: readonly AuthorizationGrantRef[];
  v28Credentials: readonly CredentialStatusProjection[];
  v28Snapshots: readonly V28CapabilitySnapshot[];
  v28Evidence: readonly CapabilityEvidence[];
  v28Bindings: readonly WorkspaceChannelBinding[];
  adapters: readonly ChannelAdapterInterface[];
  clockIso: string;
}): {
  readonly eligibility: DistributionEligibility;
  readonly routingClassification:
    | 'eligible'
    | 'eligible-with-conditions'
    | 'preparation-required'
    | 'manual-route-candidate'
    | 'blocked'
    | 'unknown'
    | 'revalidation-required';
  readonly preparation: PreparationState;
  readonly integrityOutcome: ValidationOutcome;
  readonly resolvedDeliveryOptions: readonly {
    readonly mode: ChannelDeliveryMode;
    readonly outcome: DistributionEligibility;
  }[];
  readonly reasonCodes: readonly string[];
  readonly evidenceRefs: readonly string[];
} {
  const reasons: string[] = [];
  const evidence: string[] = [];

  if (input.binding.workspaceId !== input.workspaceId) {
    return {
      eligibility: 'blocked',
      routingClassification: 'blocked',
      preparation: 'missing',
      integrityOutcome: 'block',
      resolvedDeliveryOptions: [],
      reasonCodes: ['DESTINATION_OUTSIDE_ACTIVE_WORKSPACE_SCOPE'],
      evidenceRefs: [],
    };
  }

  const dest = input.v28Destinations.find((d) => d.id === input.binding.destinationChannelRef);
  const wsBinding = input.v28Bindings.find(
    (wb) =>
      wb.workspaceId === input.workspaceId &&
      wb.destinationRef === input.binding.destinationChannelRef &&
      wb.status === 'active',
  );
  if (!dest || !wsBinding) {
    return {
      eligibility: 'blocked',
      routingClassification: 'blocked',
      preparation: 'missing',
      integrityOutcome: 'unknown',
      reasonCodes: [
        !dest ? 'UNKNOWN_DESTINATION_IDENTITY' : 'WORKSPACE_CHANNEL_BINDING_INACTIVE_OR_MISSING',
      ],
      resolvedDeliveryOptions: [],
      evidenceRefs: [],
    };
  }

  const prep = resolveVariantPreparation({ variant: input.variant, assets: input.assets });
  reasons.push(...prep.reasonCodes);

  const fmt = input.formatProfiles.find((f) => f.id === input.binding.platformFormatRef);
  if (!fmt || fmt.platformRef !== dest.platformRef) {
    return {
      eligibility: 'blocked',
      routingClassification: 'blocked',
      preparation: prep.state,
      integrityOutcome: 'not-applicable',
      resolvedDeliveryOptions: [],
      reasonCodes: ['UNSUPPORTED_OR_MISMATCHED_PLATFORM_FORMAT'],
      evidenceRefs: fmt ? [fmt.id] : [],
    };
  }

  if (input.variant && fmt.category !== input.variant.formatCategory) {
    reasons.push(`FORMAT_CATEGORY_MISMATCH:${input.variant.formatCategory}_TO_${fmt.category}`);
  }

  // Rights verification against Media Library records (asset-specific overrides variant-level core clearance)
  let rightsBlocked = false;
  let rightsUnknown = false;
  const assetRefsToCheck =
    input.binding.assetRevisionRefs.length > 0
      ? input.binding.assetRevisionRefs
      : (input.variant?.assetRevisionRefs ?? []);
  const variantRightsRecords = (input.variant?.rightsEvidenceRefs ?? [])
    .map((id) =>
      input.rightsRecords.find((r) => r.workspaceId === input.workspaceId && r.id === id),
    )
    .filter((r): r is RightsEvidenceRecordRef => r !== undefined);

  if (
    assetRefsToCheck.length === 0 &&
    variantRightsRecords.length === 0 &&
    prep.state === 'available'
  ) {
    rightsUnknown = true;
    reasons.push('MISSING_ASSET_RIGHTS_REFERENCE');
  }

  for (const assetRef of assetRefsToCheck) {
    const assetSpecificRights = input.rightsRecords.find(
      (r) => r.workspaceId === input.workspaceId && r.assetRevisionRef === assetRef,
    );
    const effectiveRights = assetSpecificRights ?? variantRightsRecords[0];
    if (!effectiveRights || effectiveRights.status === 'missing') {
      rightsBlocked = true;
      reasons.push(`RIGHTS_MISSING:${assetRef}`);
    } else if (
      effectiveRights.status === 'expired' ||
      (effectiveRights.expiresAt &&
        Date.parse(effectiveRights.expiresAt) <= Date.parse(input.clockIso))
    ) {
      rightsBlocked = true;
      reasons.push(`RIGHTS_EXPIRED:${effectiveRights.id}`);
    } else if (
      effectiveRights.status === 'restricted-territory' &&
      !effectiveRights.allowedPlatforms.includes(dest.platformRef)
    ) {
      rightsBlocked = true;
      reasons.push(`RIGHTS_PLATFORM_OR_TERRITORY_RESTRICTED:${effectiveRights.id}`);
    } else if (
      effectiveRights.allowedPlatforms.length > 0 &&
      !effectiveRights.allowedPlatforms.includes(dest.platformRef)
    ) {
      rightsBlocked = true;
      reasons.push(`RIGHTS_PLATFORM_NOT_LICENSED:${dest.platformRef}`);
    } else {
      evidence.push(effectiveRights.id);
    }
  }

  // Message Integrity Gate (Non-Compensatory!)
  const integrity = validateIntegrityEvidence({
    binding: input.binding,
    variant: input.variant,
    stories: input.stories,
    assessments: input.integrityAssessments,
  });
  reasons.push(...integrity.blockingReasons, ...integrity.warningReasons);
  evidence.push(...integrity.matchingAssessments.map((m) => m.id));

  // Consume Connected Channels V28 route-coherent permission & delivery resolvers!
  const destLinks = input.v28Links.filter((l) => l.destinationRef === dest.id);
  const selectedLink =
    (input.binding.connectionRouteRef
      ? destLinks.find((l) => l.connectionRef === input.binding.connectionRouteRef)
      : undefined) ??
    destLinks.find((l) => l.isPrimaryRoute) ??
    destLinks[0];
  const connection = selectedLink
    ? input.v28Connections.find((c) => c.id === selectedLink.connectionRef)
    : undefined;
  const grant =
    selectedLink && connection
      ? input.v28Grants.find(
          (g) => g.connectionRef === connection.id && selectedLink.grantRefs.includes(g.id),
        )
      : undefined;
  const credential = connection
    ? input.v28Credentials.find((cr) => cr.connectionRef === connection.id)
    : undefined;
  const adapter = connection
    ? input.adapters.find((a) => a.adapterId === connection.adapterRevisionRef)
    : undefined;
  const pubSnap =
    (input.binding.capabilitySnapshotRef
      ? input.v28Snapshots.find((s) => s.id === input.binding.capabilitySnapshotRef)
      : undefined) ??
    input.v28Snapshots.find(
      (s) =>
        s.destinationRef === dest.id &&
        s.operation === 'publish' &&
        (s.connectionRef === (connection?.id ?? null) || s.connectionRef === null),
    );

  if (pubSnap) evidence.push(pubSnap.id);

  const pubPerm = resolveEffectivePermission({
    workspaceId: input.workspaceId,
    destination: dest,
    operation: 'publish',
    connection,
    link: selectedLink,
    grant,
    credential,
    adapter,
    snapshot: pubSnap,
    evidenceRecords: input.v28Evidence,
    bindings: input.v28Bindings,
    requestedFormatRef: fmt.id,
    clockIso: input.clockIso,
  });

  const directElig = resolveDirectEligibility({
    workspaceId: input.workspaceId,
    destination: dest,
    publishPermission: pubPerm,
    snapshot: pubSnap,
    binding: wsBinding,
    clockIso: input.clockIso,
  });
  const assistedElig = resolveAssistedEligibility({
    workspaceId: input.workspaceId,
    destination: dest,
    snapshot: pubSnap,
    binding: wsBinding,
    clockIso: input.clockIso,
  });
  const manualElig = resolveManualEligibility({
    workspaceId: input.workspaceId,
    destination: dest,
    snapshot: pubSnap,
    binding: wsBinding,
    clockIso: input.clockIso,
  });

  const resolvedDeliveryOptions = [
    { mode: 'direct' as const, outcome: directElig.outcome },
    { mode: 'assisted' as const, outcome: assistedElig.outcome },
    { mode: 'manual' as const, outcome: manualElig.outcome },
  ];

  // Evaluate hard blocks first (rights, integrity, incompatible format category, superseded variant)
  const formatMismatch = Boolean(input.variant && fmt.category !== input.variant.formatCategory);
  if (
    rightsBlocked ||
    integrity.outcome === 'block' ||
    formatMismatch ||
    prep.state === 'superseded'
  ) {
    return {
      eligibility: 'blocked',
      routingClassification: 'blocked',
      preparation: prep.state,
      integrityOutcome: integrity.outcome,
      resolvedDeliveryOptions,
      reasonCodes: [...new Set(reasons)],
      evidenceRefs: [...new Set(evidence)],
    };
  }

  if (!prep.isApprovedDeliverable || prep.state !== 'available') {
    return {
      eligibility: 'conditional',
      routingClassification: 'preparation-required',
      preparation: prep.state,
      integrityOutcome: integrity.outcome,
      resolvedDeliveryOptions,
      reasonCodes: [...new Set(reasons)],
      evidenceRefs: [...new Set(evidence)],
    };
  }

  if (rightsUnknown || integrity.outcome === 'unknown' || !pubSnap) {
    return {
      eligibility: 'unknown',
      routingClassification: 'unknown',
      preparation: prep.state,
      integrityOutcome: integrity.outcome,
      resolvedDeliveryOptions,
      reasonCodes: [...new Set([...reasons, ...(!pubSnap ? ['CAPABILITY_SNAPSHOT_UNKNOWN'] : [])])],
      evidenceRefs: [...new Set(evidence)],
    };
  }

  if (pubPerm.evidenceFreshness === 'stale' || pubPerm.evidenceFreshness === 'expired') {
    reasons.push(`CAPABILITY_EVIDENCE_${pubPerm.evidenceFreshness.toUpperCase()}`);
    if (input.binding.intendedDeliveryMode === 'direct') {
      return {
        eligibility: pubPerm.evidenceFreshness === 'expired' ? 'blocked' : 'conditional',
        routingClassification: 'revalidation-required',
        preparation: prep.state,
        integrityOutcome: integrity.outcome,
        resolvedDeliveryOptions,
        reasonCodes: [...new Set(reasons)],
        evidenceRefs: [...new Set(evidence)],
      };
    }
  }

  if (input.binding.intendedDeliveryMode === 'undecided') {
    return {
      eligibility: 'conditional',
      routingClassification: 'eligible-with-conditions',
      preparation: prep.state,
      integrityOutcome: integrity.outcome,
      resolvedDeliveryOptions,
      reasonCodes: [...new Set([...reasons, 'DELIVERY_MODE_UNDECIDED'])],
      evidenceRefs: [...new Set(evidence)],
    };
  }

  const chosenDelivery = resolvedDeliveryOptions.find(
    (d) => d.mode === input.binding.intendedDeliveryMode,
  )!;

  if (chosenDelivery.outcome === 'blocked') {
    const manualFallbackOk =
      manualElig.outcome === 'eligible' || manualElig.outcome === 'conditional';
    return {
      eligibility: 'blocked',
      routingClassification: manualFallbackOk ? 'manual-route-candidate' : 'blocked',
      preparation: prep.state,
      integrityOutcome: integrity.outcome,
      resolvedDeliveryOptions,
      reasonCodes: [
        ...new Set([
          ...reasons,
          `INTENDED_${input.binding.intendedDeliveryMode.toUpperCase()}_DELIVERY_BLOCKED`,
          ...(manualFallbackOk ? ['MANUAL_PASSPORT_FALLBACK_AVAILABLE_WITH_REVIEW'] : []),
        ]),
      ],
      evidenceRefs: [...new Set(evidence)],
    };
  }

  if (chosenDelivery.outcome === 'unknown') {
    return {
      eligibility: 'unknown',
      routingClassification: 'unknown',
      preparation: prep.state,
      integrityOutcome: integrity.outcome,
      resolvedDeliveryOptions,
      reasonCodes: [...new Set([...reasons, 'DELIVERY_ELIGIBILITY_UNKNOWN'])],
      evidenceRefs: [...new Set(evidence)],
    };
  }

  if (
    chosenDelivery.outcome === 'conditional' ||
    integrity.outcome === 'warn' ||
    input.binding.intendedDeliveryMode === 'manual'
  ) {
    return {
      eligibility: 'conditional',
      routingClassification:
        input.binding.intendedDeliveryMode === 'manual'
          ? 'manual-route-candidate'
          : 'eligible-with-conditions',
      preparation: prep.state,
      integrityOutcome: integrity.outcome,
      resolvedDeliveryOptions,
      reasonCodes: [...new Set(reasons)],
      evidenceRefs: [...new Set(evidence)],
    };
  }

  return {
    eligibility: 'eligible',
    routingClassification: 'eligible',
    preparation: prep.state,
    integrityOutcome: integrity.outcome,
    resolvedDeliveryOptions,
    reasonCodes: ['BINDING_ROUTE_AND_INTEGRITY_ELIGIBLE'],
    evidenceRefs: [...new Set(evidence)],
  };
}

export function validateDestinationBinding(input: {
  binding: DestinationBinding;
  existingBindings: readonly DestinationBinding[];
}): V29Decision<'binding-valid' | 'binding-duplicate-blocked' | 'binding-incomplete'> {
  const dup = detectDuplicateBindings({
    candidate: input.binding,
    existingBindings: input.existingBindings.filter(
      (b) => b.revisionId !== input.binding.revisionId,
    ),
  });
  if (dup.isDuplicate) {
    return {
      outcome: 'binding-duplicate-blocked',
      reasonCodes: ['DUPLICATE_DESTINATION_BINDING_OCCURRENCE'],
      summary: dup.explanation,
      evidenceRefs: dup.conflictingBindingRefs,
      affectedEntities: [input.binding.revisionId, ...dup.conflictingBindingRefs],
      recommendedRemediation: [
        'Use a distinct explicit occurrenceRef and redistribution rationale if intentional repeat distribution is desired.',
      ],
      limitations: ['Repeated clicks never create duplicate bindings for the same occurrence.'],
    };
  }
  if (input.binding.intendedDeliveryMode === 'undecided') {
    return {
      outcome: 'binding-incomplete',
      reasonCodes: ['INTENDED_DELIVERY_MODE_UNDECIDED'],
      summary: `Binding ${input.binding.revisionId} has an undecided delivery preference.`,
      evidenceRefs: [input.binding.revisionId],
      affectedEntities: [input.binding.revisionId],
      recommendedRemediation: ['Select Direct, Assisted, or Manual delivery mode before handoff.'],
      limitations: [],
    };
  }
  return {
    outcome: 'binding-valid',
    reasonCodes: ['DESTINATION_BINDING_STRUCTURALLY_VALID'],
    summary: `Destination binding ${input.binding.revisionId} is structurally unique and defined.`,
    evidenceRefs: [input.binding.revisionId],
    affectedEntities: [],
    recommendedRemediation: [],
    limitations: [],
  };
}

export function detectDuplicateBindings(input: {
  candidate: Pick<
    DestinationBinding,
    | 'planId'
    | 'contentVariantRevisionRef'
    | 'destinationChannelRef'
    | 'platformFormatRef'
    | 'locale'
    | 'occurrenceRef'
  >;
  existingBindings: readonly DestinationBinding[];
}): {
  readonly isDuplicate: boolean;
  readonly conflictingBindingRefs: readonly string[];
  readonly explanation: string;
} {
  const matches = input.existingBindings.filter(
    (b) =>
      b.assignmentState === 'assigned' &&
      b.planId === input.candidate.planId &&
      b.contentVariantRevisionRef === input.candidate.contentVariantRevisionRef &&
      b.destinationChannelRef === input.candidate.destinationChannelRef &&
      b.platformFormatRef === input.candidate.platformFormatRef &&
      b.locale.toLowerCase() === input.candidate.locale.toLowerCase() &&
      b.occurrenceRef === input.candidate.occurrenceRef,
  );
  if (matches.length > 0) {
    return {
      isDuplicate: true,
      conflictingBindingRefs: matches.map((m) => m.revisionId),
      explanation: `Duplicate binding blocked: ${input.candidate.contentVariantRevisionRef} is already assigned to ${input.candidate.destinationChannelRef} (${input.candidate.platformFormatRef}, ${input.candidate.locale}, ${input.candidate.occurrenceRef}).`,
    };
  }
  return {
    isDuplicate: false,
    conflictingBindingRefs: [],
    explanation: 'No duplicate destination binding occurrence detected.',
  };
}

export function previewBatchAssignment(input: {
  planId: string;
  workspaceId: string;
  variantRevisionRefs: readonly string[];
  targetSlots: readonly RoutingMatrixDestinationSlot[];
  locale: string;
  occurrenceRef: string;
  variants: readonly ContentFamilyVariantRef[];
  existingBindings: readonly DestinationBinding[];
  formatProfiles: readonly FormatProfile[];
  v28Destinations: readonly V28ChannelDestination[];
  v28Bindings: readonly WorkspaceChannelBinding[];
}): readonly BatchAssignmentPreviewItem[] {
  const previews: BatchAssignmentPreviewItem[] = [];

  for (const varRev of input.variantRevisionRefs) {
    const variant = input.variants.find((v) => v.revisionId === varRev);
    for (const slot of input.targetSlots) {
      const dup = detectDuplicateBindings({
        candidate: {
          planId: input.planId,
          contentVariantRevisionRef: varRev,
          destinationChannelRef: slot.destinationChannelRef,
          platformFormatRef: slot.formatProfileRef,
          locale: input.locale,
          occurrenceRef: input.occurrenceRef,
        },
        existingBindings: input.existingBindings,
      });
      if (dup.isDuplicate) {
        previews.push({
          variantRevisionRef: varRev,
          destinationChannelRef: slot.destinationChannelRef,
          formatProfileRef: slot.formatProfileRef,
          outcome: 'duplicate-binding-blocked',
          explanation: dup.explanation,
          reasonCodes: ['DUPLICATE_BINDING_OCCURRENCE'],
        });
        continue;
      }

      const dest = input.v28Destinations.find((d) => d.id === slot.destinationChannelRef);
      const wsBind = input.v28Bindings.find(
        (b) =>
          b.workspaceId === input.workspaceId &&
          b.destinationRef === slot.destinationChannelRef &&
          b.status === 'active',
      );
      if (!dest || !wsBind || wsBind.accessLevel === 'read-only') {
        previews.push({
          variantRevisionRef: varRev,
          destinationChannelRef: slot.destinationChannelRef,
          formatProfileRef: slot.formatProfileRef,
          outcome: 'destination-ineligible-blocked',
          explanation: `Destination ${slot.v28Code} is unassigned, suspended, or read-only in workspace ${input.workspaceId}.`,
          reasonCodes: ['WORKSPACE_BINDING_BLOCKS_ASSIGNMENT'],
        });
        continue;
      }

      const fmt = input.formatProfiles.find((f) => f.id === slot.formatProfileRef);
      if (!variant || !fmt || fmt.category !== variant.formatCategory) {
        previews.push({
          variantRevisionRef: varRev,
          destinationChannelRef: slot.destinationChannelRef,
          formatProfileRef: slot.formatProfileRef,
          outcome: 'incompatible-format-blocked',
          explanation: `Variant format (${variant?.formatCategory ?? 'missing'}) is incompatible with ${slot.formatLabel} (${fmt?.category ?? 'unknown'}).`,
          reasonCodes: ['FORMAT_CATEGORY_INCOMPATIBLE'],
        });
        continue;
      }

      if (
        dest.preferredDeliveryMode === 'manual' ||
        variant.derivativeClass !== 'approved-deliverable'
      ) {
        previews.push({
          variantRevisionRef: varRev,
          destinationChannelRef: slot.destinationChannelRef,
          formatProfileRef: slot.formatProfileRef,
          outcome: 'conditional-manual-or-prep',
          explanation: `Valid draft candidate via ${dest.preferredDeliveryMode} route (${variant.derivativeClass}); preparation or manual delivery review required before intent handoff.`,
          reasonCodes: ['CONDITIONAL_DRAFT_STAGEABLE'],
        });
        continue;
      }

      previews.push({
        variantRevisionRef: varRev,
        destinationChannelRef: slot.destinationChannelRef,
        formatProfileRef: slot.formatProfileRef,
        outcome: 'ready-to-stage-draft',
        explanation: `Compatible draft assignment: ${variant.title} -> ${slot.v28Code} (${slot.formatLabel}). Reuses existing asset revision(s) without file duplication.`,
        reasonCodes: ['COMPATIBLE_DRAFT_BINDING'],
      });
    }
  }

  return previews;
}

export function detectVariantRedundancy(input: {
  bindings: readonly DestinationBinding[];
  variants: readonly ContentFamilyVariantRef[];
}): readonly VariantRedundancyFinding[] {
  const assigned = input.bindings.filter((b) => b.assignmentState === 'assigned');
  const findings: VariantRedundancyFinding[] = [];

  for (let i = 0; i < assigned.length; i += 1) {
    for (let j = i + 1; j < assigned.length; j += 1) {
      const a = assigned[i];
      const b = assigned[j];
      const varA = input.variants.find((v) => v.revisionId === a.contentVariantRevisionRef);
      const varB = input.variants.find((v) => v.revisionId === b.contentVariantRevisionRef);
      if (!varA || !varB) continue;

      const sharedConcepts = varA.conceptRefs.filter((c) => varB.conceptRefs.includes(c));
      if (sharedConcepts.length === 0) continue;

      const sameDestination = a.destinationChannelRef === b.destinationChannelRef;
      const samePurpose = a.primaryPurpose === b.primaryPurpose;
      const sameLocale = a.locale.toLowerCase() === b.locale.toLowerCase();

      if (sameDestination && samePurpose && sameLocale) {
        findings.push({
          bindingARef: a.revisionId,
          bindingBRef: b.revisionId,
          sharedConceptRefs: sharedConcepts,
          sameDestination,
          samePurpose,
          sameLocale,
          classification: 'possible-redundant-overlap',
          explanation: `Possible overlap (never auto-deleted): ${a.id} and ${b.id} target the same destination (${a.destinationChannelRef}), purpose (${a.primaryPurpose}), and locale (${a.locale}) across [${sharedConcepts.join(', ')}].`,
        });
      } else if (sharedConcepts.length >= 2 && samePurpose && sameLocale) {
        findings.push({
          bindingARef: a.revisionId,
          bindingBRef: b.revisionId,
          sharedConceptRefs: sharedConcepts,
          sameDestination,
          samePurpose,
          sameLocale,
          classification: 'justified-complementary-difference',
          explanation: `Complementary multi-platform coverage: ${a.id} and ${b.id} share concepts [${sharedConcepts.join(', ')}] for ${a.primaryPurpose} across distinct destinations (${a.destinationChannelRef} vs ${b.destinationChannelRef}).`,
        });
      } else if (!sameLocale) {
        findings.push({
          bindingARef: a.revisionId,
          bindingBRef: b.revisionId,
          sharedConceptRefs: sharedConcepts,
          sameDestination,
          samePurpose,
          sameLocale,
          classification: 'justified-complementary-difference',
          explanation: `Justified locale adaptation (${a.locale} vs ${b.locale}) across shared concepts [${sharedConcepts.join(', ')}].`,
        });
      }
    }
  }
  return findings;
}

export function resolveChannelSubstitutions(input: {
  workspaceId: string;
  unavailableBinding: DestinationBinding;
  variant: ContentFamilyVariantRef | undefined;
  slots: readonly RoutingMatrixDestinationSlot[];
  formatProfiles: readonly FormatProfile[];
  v28Destinations: readonly V28ChannelDestination[];
  v28Bindings: readonly WorkspaceChannelBinding[];
}): readonly ChannelSubstitutionCandidate[] {
  if (!input.variant) return [];
  const candidates: ChannelSubstitutionCandidate[] = [];

  // Option 1: Same destination via Manual Publishing Passport fallback if workspace binding permits manual
  const sameWsBind = input.v28Bindings.find(
    (wb) =>
      wb.workspaceId === input.workspaceId &&
      wb.destinationRef === input.unavailableBinding.destinationChannelRef &&
      wb.status === 'active',
  );
  if (
    input.unavailableBinding.intendedDeliveryMode !== 'manual' &&
    sameWsBind?.allowedDeliveryModes.includes('manual') &&
    sameWsBind.accessLevel !== 'read-only'
  ) {
    candidates.push({
      unavailableBindingRef: input.unavailableBinding.revisionId,
      proposedDestinationChannelRef: input.unavailableBinding.destinationChannelRef,
      proposedFormatProfileRef: input.unavailableBinding.platformFormatRef,
      proposedDeliveryMode: 'manual',
      eligibility: 'conditional',
      additionalEffortHours: 0.5,
      retainedConceptRefs: input.variant.conceptRefs,
      lostConceptRefs: [],
      reasonCodes: ['SAME_DESTINATION_MANUAL_PASSPORT_FALLBACK'],
      requiresPublishingReview: true,
    });
  }

  // Option 2: Compatible format slots on other active workspace destinations
  for (const slot of input.slots) {
    if (slot.destinationChannelRef === input.unavailableBinding.destinationChannelRef) continue;
    const fmt = input.formatProfiles.find((f) => f.id === slot.formatProfileRef);
    if (!fmt || fmt.category !== input.variant.formatCategory) continue;
    const dest = input.v28Destinations.find((d) => d.id === slot.destinationChannelRef);
    const wb = input.v28Bindings.find(
      (b) =>
        b.workspaceId === input.workspaceId &&
        b.destinationRef === slot.destinationChannelRef &&
        b.status === 'active' &&
        b.accessLevel !== 'read-only',
    );
    if (!dest || !wb) continue;

    candidates.push({
      unavailableBindingRef: input.unavailableBinding.revisionId,
      proposedDestinationChannelRef: slot.destinationChannelRef,
      proposedFormatProfileRef: slot.formatProfileRef,
      proposedDeliveryMode: dest.preferredDeliveryMode,
      eligibility: dest.preferredDeliveryMode === 'direct' ? 'eligible' : 'conditional',
      additionalEffortHours: 0.75,
      retainedConceptRefs: input.variant.conceptRefs,
      lostConceptRefs: [],
      reasonCodes: [`COMPATIBLE_FORMAT_SUBSTITUTE:${slot.v28Code}`],
      requiresPublishingReview: true,
    });
  }

  return candidates;
}

// ---------------------------------------------------------------------------
// 4. Distribution Waves & Combined Prerequisite Cycle Detection (Section 11)
// ---------------------------------------------------------------------------

export function validateDependencyEndpoints(dep: DistributionDependency): {
  readonly valid: boolean;
  readonly isSelfDependency: boolean;
  readonly hasNegativeDelay: boolean;
  readonly reasonCodes: readonly string[];
} {
  const codes: string[] = [];
  const isSelf =
    dep.dependent.kind === dep.prerequisite.kind && dep.dependent.ref === dep.prerequisite.ref;
  if (isSelf) codes.push('SELF_DEPENDENCY_PROHIBITED');

  const hasNeg = dep.minimumDelaySeconds !== null && dep.minimumDelaySeconds < 0;
  if (hasNeg) codes.push('NEGATIVE_MINIMUM_DELAY_INVALID');

  if (dep.condition === 'wave-prerequisite' && dep.prerequisite.kind !== 'wave') {
    codes.push('WAVE_PREREQUISITE_CONDITION_REQUIRES_WAVE_TARGET');
  }
  if (
    dep.condition === 'approved-deliverable' &&
    dep.prerequisite.kind !== 'asset-revision' &&
    dep.prerequisite.kind !== 'binding'
  ) {
    codes.push('APPROVED_DELIVERABLE_REQUIRES_ASSET_OR_BINDING_TARGET');
  }

  return {
    valid: codes.length === 0,
    isSelfDependency: isSelf,
    hasNegativeDelay: hasNeg,
    reasonCodes: codes,
  };
}

export function expandWaveDependencies(input: {
  bindings: readonly DestinationBinding[];
  waves: readonly DistributionWave[];
  dependencies: readonly DistributionDependency[];
}): readonly {
  readonly dependentBindingRef: string;
  readonly prerequisiteBindingRef: string;
  readonly sourceDependencyId: string;
  readonly viaWaveExpansion: boolean;
}[] {
  const activeBindings = input.bindings.filter((b) => b.assignmentState === 'assigned');
  const edges: {
    dependentBindingRef: string;
    prerequisiteBindingRef: string;
    sourceDependencyId: string;
    viaWaveExpansion: boolean;
  }[] = [];

  for (const dep of input.dependencies) {
    if (!dep.mandatory) continue;

    if (dep.dependent.kind === 'binding' && dep.prerequisite.kind === 'binding') {
      edges.push({
        dependentBindingRef: dep.dependent.ref,
        prerequisiteBindingRef: dep.prerequisite.ref,
        sourceDependencyId: dep.id,
        viaWaveExpansion: false,
      });
    } else if (dep.dependent.kind === 'wave' && dep.prerequisite.kind === 'wave') {
      const depWaveBindings = activeBindings.filter((b) => b.waveRef === dep.dependent.ref);
      const prereqWaveBindings = activeBindings.filter((b) => b.waveRef === dep.prerequisite.ref);
      for (const db of depWaveBindings) {
        for (const pb of prereqWaveBindings) {
          edges.push({
            dependentBindingRef: db.revisionId,
            prerequisiteBindingRef: pb.revisionId,
            sourceDependencyId: dep.id,
            viaWaveExpansion: true,
          });
        }
      }
    } else if (dep.dependent.kind === 'binding' && dep.prerequisite.kind === 'wave') {
      const prereqWaveBindings = activeBindings.filter((b) => b.waveRef === dep.prerequisite.ref);
      for (const pb of prereqWaveBindings) {
        edges.push({
          dependentBindingRef: dep.dependent.ref,
          prerequisiteBindingRef: pb.revisionId,
          sourceDependencyId: dep.id,
          viaWaveExpansion: true,
        });
      }
    } else if (dep.dependent.kind === 'wave' && dep.prerequisite.kind === 'binding') {
      const depWaveBindings = activeBindings.filter((b) => b.waveRef === dep.dependent.ref);
      for (const db of depWaveBindings) {
        edges.push({
          dependentBindingRef: db.revisionId,
          prerequisiteBindingRef: dep.prerequisite.ref,
          sourceDependencyId: dep.id,
          viaWaveExpansion: true,
        });
      }
    }
  }

  return edges;
}

export function detectDependencyCycles(input: {
  bindings: readonly DestinationBinding[];
  waves: readonly DistributionWave[];
  dependencies: readonly DistributionDependency[];
}): CycleDetectionResult {
  const invalidIds: string[] = [];
  const negativeDelayIds: string[] = [];
  const selfCyclePaths: string[][] = [];

  for (const dep of input.dependencies) {
    const check = validateDependencyEndpoints(dep);
    if (!check.valid) invalidIds.push(dep.id);
    if (check.hasNegativeDelay) negativeDelayIds.push(dep.id);
    if (check.isSelfDependency && dep.mandatory) {
      selfCyclePaths.push([dep.dependent.ref, dep.prerequisite.ref]);
    }
  }

  const expanded = expandWaveDependencies(input);
  const adj = new Map<string, string[]>();
  for (const e of expanded) {
    const list = adj.get(e.dependentBindingRef) ?? [];
    if (!list.includes(e.prerequisiteBindingRef)) list.push(e.prerequisiteBindingRef);
    adj.set(e.dependentBindingRef, list);
  }

  const state = new Map<string, 'visiting' | 'visited'>();
  const stack: string[] = [];
  const foundCycles: string[][] = [...selfCyclePaths];

  const dfs = (node: string) => {
    state.set(node, 'visiting');
    stack.push(node);

    for (const next of adj.get(node) ?? []) {
      const st = state.get(next);
      if (st === 'visiting') {
        const idx = stack.indexOf(next);
        const cycle = [...stack.slice(idx), next];
        const key = cycle.join(' -> ');
        if (!foundCycles.some((c) => c.join(' -> ') === key)) {
          foundCycles.push(cycle);
        }
      } else if (!st) {
        dfs(next);
      }
    }

    stack.pop();
    state.set(node, 'visited');
  };

  for (const node of adj.keys()) {
    if (!state.get(node)) dfs(node);
  }

  const affectedBindings = [...new Set(foundCycles.flat())];
  const affectedWaves = [
    ...new Set(
      input.bindings
        .filter((b) => affectedBindings.includes(b.revisionId) && b.waveRef !== null)
        .map((b) => b.waveRef!),
    ),
  ];

  const hasCycle = foundCycles.length > 0;
  return {
    hasCycle,
    cyclePaths: foundCycles,
    affectedBindingRefs: affectedBindings,
    affectedWaveRefs: affectedWaves,
    invalidEndpointDependencyIds: invalidIds,
    negativeDelayDependencyIds: negativeDelayIds,
    blockingReason: hasCycle
      ? `Mandatory prerequisite cycle detected across expanded wave + binding graph: ${foundCycles[0].join(' -> ')}.`
      : invalidIds.length > 0
        ? `Invalid dependency endpoint or negative delay on [${invalidIds.join(', ')}].`
        : null,
    proposedResolution: hasCycle
      ? 'Review the cyclic dependency edges in Waves & Dependencies and convert one direction into an optional preference or remove the unintended reverse prerequisite (edges are never deleted automatically).'
      : null,
  };
}

export function resolvePrerequisiteState(input: {
  binding: DestinationBinding;
  dependencies: readonly DistributionDependency[];
  publications: readonly PublicationRecord[];
}): {
  readonly allMandatorySatisfiedNow: boolean;
  readonly hasValidFutureConditionalPrerequisites: boolean;
  readonly hasHardBrokenMandatoryPrerequisite: boolean;
  readonly pendingMandatoryDependencyIds: readonly string[];
  readonly unsatisfiedOptionalDependencyIds: readonly string[];
  readonly reasonCodes: readonly string[];
} {
  const relevant = input.dependencies.filter(
    (d) =>
      (d.dependent.kind === 'binding' && d.dependent.ref === input.binding.revisionId) ||
      (d.dependent.kind === 'wave' && d.dependent.ref === input.binding.waveRef),
  );

  const pendingMandatory: string[] = [];
  const brokenMandatory: string[] = [];
  const unsatisfiedOptional: string[] = [];
  const reasons: string[] = [];

  for (const dep of relevant) {
    const endpointCheck = validateDependencyEndpoints(dep);
    if (!endpointCheck.valid) {
      if (dep.mandatory) brokenMandatory.push(dep.id);
      reasons.push(...endpointCheck.reasonCodes);
      continue;
    }

    let satisfied = dep.currentlySatisfiedInFixture;
    if (dep.prerequisite.kind === 'publication') {
      const pub = input.publications.find((p) => p.id === dep.prerequisite.ref);
      if (!pub || pub.publicationOutcome !== 'published') {
        satisfied = false;
      }
    }

    if (satisfied) continue;

    if (!dep.mandatory) {
      unsatisfiedOptional.push(dep.id);
      reasons.push(`OPTIONAL_PREREQUISITE_PENDING:${dep.id}`);
    } else if (dep.futureConditionalAcceptable) {
      pendingMandatory.push(dep.id);
      reasons.push(`FUTURE_ANCHOR_PREREQUISITE_PENDING:${dep.id}`);
    } else {
      brokenMandatory.push(dep.id);
      reasons.push(`UNSATISFIED_IMMEDIATE_MANDATORY_PREREQUISITE:${dep.id}`);
    }
  }

  return {
    allMandatorySatisfiedNow: pendingMandatory.length === 0 && brokenMandatory.length === 0,
    hasValidFutureConditionalPrerequisites:
      pendingMandatory.length > 0 && brokenMandatory.length === 0,
    hasHardBrokenMandatoryPrerequisite: brokenMandatory.length > 0,
    pendingMandatoryDependencyIds: pendingMandatory,
    unsatisfiedOptionalDependencyIds: unsatisfiedOptional,
    reasonCodes: reasons,
  };
}

export function calculateDependencyClosure(input: {
  seedBindingRefs: readonly string[];
  bindings: readonly DestinationBinding[];
  waves: readonly DistributionWave[];
  dependencies: readonly DistributionDependency[];
}): readonly string[] {
  const expanded = expandWaveDependencies(input);
  const visited = new Set<string>(input.seedBindingRefs);
  const queue = [...input.seedBindingRefs];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const edge of expanded) {
      if (edge.dependentBindingRef === cur && !visited.has(edge.prerequisiteBindingRef)) {
        visited.add(edge.prerequisiteBindingRef);
        queue.push(edge.prerequisiteBindingRef);
      }
    }
  }
  return [...visited];
}

// ---------------------------------------------------------------------------
// 5. Narrative Coverage & Distribution Debt Engine (Section 12)
// ---------------------------------------------------------------------------

export function calculateNarrativeCoverage(input: {
  plan: V29DistributionPlan;
  obligations: readonly DistributionObligation[];
  bindings: readonly DestinationBinding[];
  variants: readonly ContentFamilyVariantRef[];
  bindingEligibilities: ReadonlyMap<string, DistributionEligibility>;
  bindingPreparations: ReadonlyMap<string, PreparationState>;
  scope: 'master-story' | 'supporting-variants' | 'entire-plan';
  basis: 'planned' | 'available' | 'reviewed-eligible';
}): {
  readonly assessments: readonly NarrativeCoverageAssessment[];
  readonly summary: CoverageRatioSummary;
} {
  // Deduplicate obligations by (kind + requirementRef + localeScope + purposeScope) per Section 12.3
  const seenKeys = new Set<string>();
  const planObligations = input.obligations.filter((o) => {
    if (o.planRevisionRef !== input.plan.revisionId) return false;
    const key = `${o.kind}::${o.requirementRef}::${o.localeScope ?? '*'}::${o.purposeScope ?? '*'}`;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });

  const assignedBindings = input.bindings.filter(
    (b) => b.planId === input.plan.id && b.assignmentState === 'assigned',
  );

  const assessments: NarrativeCoverageAssessment[] = planObligations.map((ob) => {
    if (
      !ob.mandatory &&
      ob.kind === 'accessibility' &&
      ob.destinationScopeRef === 'NOT_APPLICABLE'
    ) {
      return {
        id: `COV-${ob.id}-${input.scope}-${input.basis}`,
        planRevisionRef: input.plan.revisionId,
        obligationRef: ob.id,
        scope: input.scope,
        state: 'not-required',
        assessmentBasis: input.basis,
        supportingBindingRevisionRefs: [],
        evidenceRefs: [],
        missingRequirementRefs: [],
        recommendedOwnerModule: ob.canonicalOwnerModule,
        blocking: false,
        limitations: ['Excluded not-required obligation from denominator.'],
      };
    }

    // Filter candidate bindings matching scope, locale, purpose, destination, and assessment basis
    const candidateBindings = assignedBindings.filter((b) => {
      const variant = input.variants.find((v) => v.revisionId === b.contentVariantRevisionRef);
      if (!variant) return false;
      if (input.scope === 'master-story' && !variant.isMasterStoryDeliverable) return false;
      if (input.scope === 'supporting-variants' && variant.isMasterStoryDeliverable) return false;
      if (ob.localeScope && b.locale.toLowerCase() !== ob.localeScope.toLowerCase()) return false;
      if (
        ob.purposeScope &&
        b.primaryPurpose !== ob.purposeScope &&
        !b.secondaryPurposes.includes(ob.purposeScope)
      ) {
        return false;
      }
      if (ob.destinationScopeRef && b.destinationChannelRef !== ob.destinationScopeRef) {
        return false;
      }

      const prep = input.bindingPreparations.get(b.revisionId) ?? variant.preparationState;
      const elig = input.bindingEligibilities.get(b.revisionId) ?? 'unknown';

      if (input.basis === 'available') {
        return prep === 'available';
      }
      if (input.basis === 'reviewed-eligible') {
        return (
          prep === 'available' &&
          b.reviewState === 'approved' &&
          (elig === 'eligible' || elig === 'conditional')
        );
      }
      return true; // 'planned' includes in-preparation / draft bindings
    });

    const fullSupporters: DestinationBinding[] = [];
    const partialSupporters: DestinationBinding[] = [];
    let hasUnknownLineage = false;

    for (const b of candidateBindings) {
      const variant = input.variants.find((v) => v.revisionId === b.contentVariantRevisionRef);
      if (!variant) {
        hasUnknownLineage = true;
        continue;
      }

      if (ob.kind === 'concept') {
        if (variant.conceptRefs.includes(ob.requirementRef)) {
          if (variant.omittedMandatoryCaveatRefs.length > 0) {
            partialSupporters.push(b);
          } else {
            fullSupporters.push(b);
          }
        }
      } else if (ob.kind === 'caveat') {
        if (variant.coveredCaveatRefs.includes(ob.requirementRef)) {
          fullSupporters.push(b);
        } else if (
          !variant.omittedMandatoryCaveatRefs.includes(ob.requirementRef) &&
          b.obligationRefs.includes(ob.id)
        ) {
          partialSupporters.push(b);
        }
      } else if (ob.kind === 'objective') {
        if (b.objectiveRefs.includes(ob.requirementRef)) {
          fullSupporters.push(b);
        }
      } else if (ob.kind === 'locale') {
        if (b.locale.toLowerCase() === ob.requirementRef.toLowerCase()) {
          // Check stale localization
          if (
            input.plan.sourceRevisionRefs.every(
              (sr) => variant.sourceRevisionRef === sr || !sr.startsWith(`${variant.storyRef}@`),
            )
          ) {
            fullSupporters.push(b);
          } else {
            partialSupporters.push(b);
          }
        }
      } else if (b.obligationRefs.includes(ob.id)) {
        fullSupporters.push(b);
      }
    }

    let state: CoverageState = 'missing';
    if (fullSupporters.length > 0) {
      state = 'covered';
    } else if (partialSupporters.length > 0) {
      state = 'partial';
    } else if (hasUnknownLineage) {
      state = 'unknown';
    }

    return {
      id: `COV-${ob.id}-${input.scope}-${input.basis}`,
      planRevisionRef: input.plan.revisionId,
      obligationRef: ob.id,
      scope: input.scope,
      state,
      assessmentBasis: input.basis,
      supportingBindingRevisionRefs: [...fullSupporters, ...partialSupporters].map(
        (b) => b.revisionId,
      ),
      evidenceRefs: fullSupporters.flatMap((b) => b.reviewEvidenceRefs),
      missingRequirementRefs: state === 'covered' ? [] : [ob.requirementRef],
      recommendedOwnerModule: ob.canonicalOwnerModule,
      blocking: ob.mandatory && state !== 'covered',
      limitations: [
        state === 'partial'
          ? 'Partial coverage is strictly excluded from full eligible coverage numerator (Section 12.3).'
          : 'Deterministic reference coverage only; does not measure viewer comprehension.',
      ],
    };
  });

  const summary = deriveCoverageRatioSummary({
    assessments,
    scope: input.scope,
    basis: input.basis,
  });

  return { assessments, summary };
}

export function deriveCoverageRatioSummary(input: {
  assessments: readonly NarrativeCoverageAssessment[];
  scope: 'master-story' | 'supporting-variants' | 'entire-plan';
  basis: 'planned' | 'available' | 'reviewed-eligible';
}): CoverageRatioSummary {
  const excludedNotRequiredCount = input.assessments.filter(
    (a) => a.state === 'not-required',
  ).length;
  const active = input.assessments.filter((a) => a.state !== 'not-required');
  const requiredDenominator = active.length;
  const fullyCoveredCount = active.filter((a) => a.state === 'covered').length;
  const partialCount = active.filter((a) => a.state === 'partial').length;
  const missingCount = active.filter((a) => a.state === 'missing').length;
  const unknownCount = active.filter((a) => a.state === 'unknown').length;

  if (requiredDenominator === 0) {
    return {
      scope: input.scope,
      basis: input.basis,
      fullyCoveredCount: 0,
      partialCount: 0,
      missingCount: 0,
      unknownCount: 0,
      excludedNotRequiredCount,
      requiredDenominator: 0,
      percentage: null,
      displayLabel: 'Not applicable (0 required obligations)',
      formulaExplanation: 'Required obligation denominator is 0 -> returns Not applicable.',
    };
  }

  const pct = Math.round((fullyCoveredCount / requiredDenominator) * 1000) / 10;
  return {
    scope: input.scope,
    basis: input.basis,
    fullyCoveredCount,
    partialCount,
    missingCount,
    unknownCount,
    excludedNotRequiredCount,
    requiredDenominator,
    percentage: pct,
    displayLabel: `${fullyCoveredCount} / ${requiredDenominator} (${pct.toFixed(1)}%)`,
    formulaExplanation: `${fullyCoveredCount} unique fully covered ÷ ${requiredDenominator} unique required × 100 (${partialCount} partial & ${unknownCount} unknown excluded from numerator).`,
  };
}

export function deriveCoverageGaps(
  assessments: readonly NarrativeCoverageAssessment[],
): readonly NarrativeCoverageAssessment[] {
  return assessments.filter((a) => a.state !== 'covered' && a.state !== 'not-required');
}

export function deriveDistributionDebt(input: {
  plan: V29DistributionPlan;
  obligations: readonly DistributionObligation[];
  coverageAssessments: readonly NarrativeCoverageAssessment[];
  bindings: readonly DestinationBinding[];
  variants: readonly ContentFamilyVariantRef[];
  staleVariants: ReturnType<typeof detectStaleVariantReferences>;
  missingCaveats: ReturnType<typeof detectMissingCaveatReviews>;
  cycleResult: CycleDetectionResult;
  scenarioEvaluation: ScenarioEvaluation | undefined;
}): readonly DistributionDebtItem[] {
  const items: DistributionDebtItem[] = [];

  for (const v of input.variants) {
    if (
      v.workspaceId === input.plan.workspaceId &&
      input.plan.contentFamilyRefs.includes(v.contentFamilyId) &&
      (v.derivativeClass === 'missing-derivative' || v.preparationState === 'missing')
    ) {
      items.push({
        id: `DEBT-MISS-VAR-${v.id}`,
        planRevisionRef: input.plan.revisionId,
        category: !v.languageTag.toLowerCase().startsWith('en')
          ? 'missing-localized-output'
          : 'missing-derivative',
        mandatory: false,
        affectedRef: v.revisionId,
        summary: `Derivative ${v.id} (${v.title}) is missing upstream preparation.`,
        ownerModuleRef: v.canonicalOwnerModule,
        remediation: `Stage a Preparation Request Proposal to ${v.canonicalOwnerModule} (never generated inside Distribution).`,
      });
    }
  }

  for (const stale of input.staleVariants) {
    items.push({
      id: `DEBT-STALE-${stale.bindingRevisionRef}`,
      planRevisionRef: input.plan.revisionId,
      category: stale.isLocalizationDrift ? 'missing-localized-output' : 'required-review',
      mandatory: true,
      affectedRef: stale.bindingRevisionRef,
      summary: `${stale.isLocalizationDrift ? 'Localization drift' : 'Stale source pin'}: ${stale.variantRevisionRef} (${stale.locale}) references ${stale.variantSourceRevisionRef} while latest is ${stale.latestStoryRevisionRef}.`,
      ownerModuleRef: 'Script',
      remediation:
        'Request updated source-aligned derivative revision from Script / Story Intelligence.',
    });
  }

  for (const mc of input.missingCaveats) {
    items.push({
      id: `DEBT-CAVEAT-${mc.obligationId}-${mc.bindingRevisionRef}`,
      planRevisionRef: input.plan.revisionId,
      category: 'unresolved-caveat',
      mandatory: true,
      affectedRef: mc.bindingRevisionRef,
      summary: `Binding ${mc.bindingRevisionRef} (${mc.variantRevisionRef}) omits or lacks review for mandatory caveat (${mc.reasonCode}).`,
      ownerModuleRef: 'Story Intelligence',
      remediation: 'Route correction request to canonical content owner; handoff remains blocked.',
    });
  }

  for (const gap of deriveCoverageGaps(input.coverageAssessments)) {
    const ob = input.obligations.find((o) => o.id === gap.obligationRef);
    items.push({
      id: `DEBT-COV-${gap.obligationRef}`,
      planRevisionRef: input.plan.revisionId,
      category: 'incomplete-concept-coverage',
      mandatory: Boolean(ob?.mandatory),
      affectedRef: gap.obligationRef,
      summary: `Obligation ${ob?.label ?? gap.obligationRef} is ${gap.state} under reviewed-eligible basis.`,
      ownerModuleRef: gap.recommendedOwnerModule,
      remediation: `Approve or assign a supporting variant covering ${ob?.requirementRef ?? gap.obligationRef}.`,
    });
  }

  for (const b of input.bindings) {
    if (
      b.planId === input.plan.id &&
      b.assignmentState === 'assigned' &&
      b.reviewState !== 'approved'
    ) {
      items.push({
        id: `DEBT-REV-${b.revisionId}`,
        planRevisionRef: input.plan.revisionId,
        category: 'required-review',
        mandatory: true,
        affectedRef: b.revisionId,
        summary: `Binding ${b.revisionId} (${b.destinationChannelRef}) is in "${b.reviewState}" review state.`,
        ownerModuleRef: 'Channels → Distribution',
        remediation: 'Complete human binding review before preparing Distribution Intent.',
      });
    }
  }

  if (input.cycleResult.hasCycle) {
    items.push({
      id: `DEBT-CYCLE-${input.plan.revisionId}`,
      planRevisionRef: input.plan.revisionId,
      category: 'unsatisfied-dependency',
      mandatory: true,
      affectedRef: input.cycleResult.affectedBindingRefs[0] ?? input.plan.revisionId,
      summary: input.cycleResult.blockingReason ?? 'Circular mandatory release dependency.',
      ownerModuleRef: 'Channels → Distribution',
      remediation: input.cycleResult.proposedResolution ?? 'Break mandatory prerequisite cycle.',
    });
  }

  if (
    input.scenarioEvaluation &&
    input.scenarioEvaluation.remainingBudgetHours !== null &&
    input.scenarioEvaluation.remainingBudgetHours < 0
  ) {
    items.push({
      id: `DEBT-BUDGET-${input.scenarioEvaluation.scenarioRef}`,
      planRevisionRef: input.plan.revisionId,
      category: 'resource-shortfall',
      mandatory: true,
      affectedRef: input.scenarioEvaluation.scenarioRef,
      summary: `Preparation effort exceeds available budget by ${Math.abs(input.scenarioEvaluation.remainingBudgetHours).toFixed(1)} h (planning obligation, not financial debt).`,
      ownerModuleRef: 'Strategy',
      remediation:
        'Adopt Lean/Balanced scenario or request expanded capacity from Production Plan / Strategy.',
    });
  }

  return items;
}

// ---------------------------------------------------------------------------
// 6. Audience Journey & CTA Bridge Validator (Section 16)
// ---------------------------------------------------------------------------

export function resolveLinkMechanismEligibility(input: {
  mechanism: JourneyEdge['mechanism'];
  formatProfile: FormatProfile | undefined;
}): {
  readonly outcome: ValidationOutcome;
  readonly reasonCodes: readonly string[];
} {
  if (input.mechanism === 'no-verified-route') {
    return {
      outcome: 'warn',
      reasonCodes: ['NO_VERIFIED_CLICKABLE_CTA_ROUTE'],
    };
  }
  if (!input.formatProfile) {
    return {
      outcome: 'unknown',
      reasonCodes: ['MISSING_FORMAT_PROFILE_FOR_LINK_CHECK'],
    };
  }
  const rule = input.formatProfile.linkPlacementRule.toLowerCase();
  const nonClickableCaptionSurface =
    (input.formatProfile.platformRef === 'instagram' ||
      input.formatProfile.platformRef === 'tiktok') &&
    (input.formatProfile.category === 'short-form-video' ||
      input.formatProfile.category === 'image-or-carousel') &&
    !rule.includes('clickable in post');

  if (input.mechanism === 'clickable-post-link' && nonClickableCaptionSurface) {
    return {
      outcome: 'block',
      reasonCodes: ['CAPTION_URL_NOT_CLICKABLE_ON_SHORT_FORM_SURFACE'],
    };
  }
  return {
    outcome: 'pass',
    reasonCodes: ['LINK_MECHANISM_SUPPORTED_BY_FORMAT_SURFACE'],
  };
}

export function validateJourneyEdge(input: {
  edge: JourneyEdge;
  bindings: readonly DestinationBinding[];
  variants: readonly ContentFamilyVariantRef[];
  formatProfiles: readonly FormatProfile[];
  publications: readonly PublicationRecord[];
}): {
  readonly outcome: ValidationOutcome;
  readonly reasonCodes: readonly string[];
  readonly targetAvailableNow: boolean;
} {
  const srcBinding = input.bindings.find(
    (b) => b.revisionId === input.edge.sourceBindingRef || b.id === input.edge.sourceBindingRef,
  );
  if (!srcBinding || srcBinding.assignmentState !== 'assigned') {
    return {
      outcome: 'block',
      reasonCodes: ['JOURNEY_SOURCE_BINDING_MISSING_OR_UNASSIGNED'],
      targetAvailableNow: false,
    };
  }

  const srcFmt = input.formatProfiles.find((f) => f.id === srcBinding.platformFormatRef);
  const mechCheck = resolveLinkMechanismEligibility({
    mechanism: input.edge.mechanism,
    formatProfile: srcFmt,
  });

  if (input.edge.target.kind === 'binding') {
    const tgtBinding = input.bindings.find(
      (b) => b.revisionId === input.edge.target.ref || b.id === input.edge.target.ref,
    );
    if (!tgtBinding || tgtBinding.assignmentState !== 'assigned') {
      return {
        outcome: 'block',
        reasonCodes: ['JOURNEY_TARGET_BINDING_MISSING_OR_EXCLUDED'],
        targetAvailableNow: false,
      };
    }
    const tgtVar = input.variants.find(
      (v) => v.revisionId === tgtBinding.contentVariantRevisionRef,
    );
    if (
      tgtVar?.derivativeClass === 'withdrawn-or-restricted' ||
      tgtVar?.derivativeClass === 'superseded-derivative'
    ) {
      return {
        outcome: 'block',
        reasonCodes: ['JOURNEY_TARGET_CONTENT_WITHDRAWN_OR_SUPERSEDED'],
        targetAvailableNow: false,
      };
    }
    const localeMismatch =
      srcBinding.locale.split('-')[0].toLowerCase() !==
      tgtBinding.locale.split('-')[0].toLowerCase();
    const pubNow = Boolean(
      tgtBinding.readOnlyPublicationRecordRef &&
      input.publications.some(
        (p) =>
          p.id === tgtBinding.readOnlyPublicationRecordRef && p.publicationOutcome === 'published',
      ),
    );

    if (mechCheck.outcome === 'block') {
      return {
        outcome: 'block',
        reasonCodes: mechCheck.reasonCodes,
        targetAvailableNow: pubNow,
      };
    }

    const warnCodes = [
      ...(localeMismatch ? ['CROSS_LANGUAGE_CTA_TARGET_REQUIRES_DISCLOSURE'] : []),
      ...(!pubNow ? ['TARGET_NOT_YET_PUBLISHED_FUTURE_ANCHOR_DEPENDENCY'] : []),
      ...(mechCheck.outcome === 'warn' ? mechCheck.reasonCodes : []),
    ];

    return {
      outcome: warnCodes.length > 0 ? 'warn' : 'pass',
      reasonCodes: warnCodes.length > 0 ? warnCodes : ['INTENDED_JOURNEY_BRIDGE_VALID'],
      targetAvailableNow: pubNow,
    };
  }

  if (input.edge.target.kind === 'publication') {
    const pub = input.publications.find((p) => p.id === input.edge.target.ref);
    if (!pub || pub.publicationOutcome !== 'published') {
      return {
        outcome: mechCheck.outcome === 'block' ? 'block' : 'warn',
        reasonCodes: ['TARGET_PUBLICATION_UNVERIFIED_OR_PENDING'],
        targetAvailableNow: false,
      };
    }
    return {
      outcome: mechCheck.outcome,
      reasonCodes:
        mechCheck.outcome === 'pass'
          ? ['VERIFIED_PUBLICATION_TARGET_VALID']
          : mechCheck.reasonCodes,
      targetAvailableNow: true,
    };
  }

  return {
    outcome: mechCheck.outcome,
    reasonCodes: ['APPROVED_RESOURCE_REFERENCE_LINKED'],
    targetAvailableNow: true,
  };
}

export function detectUnavailableJourneyTargets(input: {
  edges: readonly JourneyEdge[];
  bindings: readonly DestinationBinding[];
  variants: readonly ContentFamilyVariantRef[];
  formatProfiles: readonly FormatProfile[];
  publications: readonly PublicationRecord[];
}): readonly {
  readonly edgeId: string;
  readonly outcome: ValidationOutcome;
  readonly reasonCodes: readonly string[];
}[] {
  return input.edges
    .map((edge) => {
      const res = validateJourneyEdge({
        edge,
        bindings: input.bindings,
        variants: input.variants,
        formatProfiles: input.formatProfiles,
        publications: input.publications,
      });
      return { edgeId: edge.id, outcome: res.outcome, reasonCodes: res.reasonCodes };
    })
    .filter((r) => r.outcome !== 'pass');
}

// ---------------------------------------------------------------------------
// 7. Operational Scenario Lab & Shared Asset Economics (Section 17)
// ---------------------------------------------------------------------------

export function collectUniquePreparationWork(input: {
  selectedBindingRevisionRefs: readonly string[];
  explicitWorkItemRefs?: readonly string[];
  workItems: readonly PreparationWorkItem[];
}): readonly PreparationWorkItem[] {
  const bindSet = new Set(input.selectedBindingRevisionRefs);
  const explicitSet = new Set(input.explicitWorkItemRefs ?? []);
  const selectedIds = new Set<string>();
  const queue: string[] = [];

  for (const item of input.workItems) {
    if (
      explicitSet.has(item.id) ||
      item.requiredByBindingRevisionRefs.some((ref) => bindSet.has(ref))
    ) {
      selectedIds.add(item.id);
      queue.push(item.id);
    }
  }

  // Expand mandatory prerequisite work items (Section 17.4) without double-counting!
  while (queue.length > 0) {
    const curId = queue.shift()!;
    const cur = input.workItems.find((w) => w.id === curId);
    if (!cur) continue;
    for (const prereqId of cur.prerequisiteWorkItemRefs) {
      if (!selectedIds.has(prereqId) && input.workItems.some((w) => w.id === prereqId)) {
        selectedIds.add(prereqId);
        queue.push(prereqId);
      }
    }
  }

  return input.workItems.filter((w) => selectedIds.has(w.id));
}

export function calculateRemainingEffort(workItems: readonly PreparationWorkItem[]): {
  readonly knownRemainingHours: number;
  readonly completedWorkItemCount: number;
  readonly sharedWorkHoursCountedOnce: number;
  readonly destinationSpecificHours: number;
  readonly reviewHours: number;
  readonly localizationHours: number;
  readonly manualDeliveryHours: number;
  readonly unknownEstimateCount: number;
  readonly invalidEstimateItemIds: readonly string[];
} {
  let knownRemainingHours = 0;
  let completedWorkItemCount = 0;
  let sharedWorkHoursCountedOnce = 0;
  let destinationSpecificHours = 0;
  let reviewHours = 0;
  let localizationHours = 0;
  let manualDeliveryHours = 0;
  let unknownEstimateCount = 0;
  const invalidEstimateItemIds: string[] = [];

  const seenIds = new Set<string>();
  for (const item of workItems) {
    if (seenIds.has(item.id)) continue; // Hard deduplication guarantee!
    seenIds.add(item.id);

    if (item.status === 'completed') {
      completedWorkItemCount += 1;
      continue; // Completed work contributes 0 remaining effort (Section 33F)!
    }

    if (item.estimatedRemainingHours === null) {
      unknownEstimateCount += 1; // Never treated as 0!
      continue;
    }

    if (!Number.isFinite(item.estimatedRemainingHours) || item.estimatedRemainingHours < 0) {
      unknownEstimateCount += 1;
      invalidEstimateItemIds.push(item.id);
      continue;
    }

    const hrs = item.estimatedRemainingHours;
    knownRemainingHours += hrs;
    if (item.kind === 'shared-production') sharedWorkHoursCountedOnce += hrs;
    else if (item.kind === 'destination-adaptation') destinationSpecificHours += hrs;
    else if (item.kind === 'review') reviewHours += hrs;
    else if (item.kind === 'localization') localizationHours += hrs;
    else if (item.kind === 'manual-delivery') manualDeliveryHours += hrs;
  }

  const round2 = (n: number) => Math.round(n * 100) / 100;
  return {
    knownRemainingHours: round2(knownRemainingHours),
    completedWorkItemCount,
    sharedWorkHoursCountedOnce: round2(sharedWorkHoursCountedOnce),
    destinationSpecificHours: round2(destinationSpecificHours),
    reviewHours: round2(reviewHours),
    localizationHours: round2(localizationHours),
    manualDeliveryHours: round2(manualDeliveryHours),
    unknownEstimateCount,
    invalidEstimateItemIds,
  };
}

export function evaluateScenarioFeasibility(input: {
  scenario: DistributionScenario;
  plan: V29DistributionPlan;
  allBindings: readonly DestinationBinding[];
  variants: readonly ContentFamilyVariantRef[];
  obligations: readonly DistributionObligation[];
  waves: readonly DistributionWave[];
  dependencies: readonly DistributionDependency[];
  workItems: readonly PreparationWorkItem[];
  bindingEligibilities: ReadonlyMap<string, DistributionEligibility>;
  bindingIntegrityOutcomes: ReadonlyMap<string, ValidationOutcome>;
  bindingPreparations: ReadonlyMap<string, PreparationState>;
}): ScenarioEvaluation {
  const selectedSet = new Set(input.scenario.selectedBindingRevisionRefs);
  const closureRefs = calculateDependencyClosure({
    seedBindingRefs: input.scenario.selectedBindingRevisionRefs,
    bindings: input.allBindings,
    waves: input.waves,
    dependencies: input.dependencies,
  });
  const missingPrereqBindings = closureRefs.filter((ref) => !selectedSet.has(ref));

  const scenarioBindings = input.allBindings
    .filter((b) => b.planId === input.plan.id)
    .map((b) => ({
      ...b,
      assignmentState: selectedSet.has(b.revisionId)
        ? ('assigned' as const)
        : ('excluded' as const),
    }));

  const activeScenarioBindings = scenarioBindings.filter((b) => b.assignmentState === 'assigned');
  const uniqueDestinations = new Set(activeScenarioBindings.map((b) => b.destinationChannelRef));

  const uniqueWork = collectUniquePreparationWork({
    selectedBindingRevisionRefs: input.scenario.selectedBindingRevisionRefs,
    explicitWorkItemRefs: input.scenario.requiredWorkItemRefs,
    workItems: input.workItems,
  });
  const effort = calculateRemainingEffort(uniqueWork);

  const cycle = detectDependencyCycles({
    bindings: activeScenarioBindings,
    waves: input.waves,
    dependencies: input.dependencies,
  });

  // Coverage under planned vs reviewed-eligible basis for this scenario's selected bindings
  const plannedCov = calculateNarrativeCoverage({
    plan: input.plan,
    obligations: input.obligations,
    bindings: scenarioBindings,
    variants: input.variants,
    bindingEligibilities: input.bindingEligibilities,
    bindingPreparations: input.bindingPreparations,
    scope: 'entire-plan',
    basis: 'planned',
  });
  const reviewedCov = calculateNarrativeCoverage({
    plan: input.plan,
    obligations: input.obligations,
    bindings: scenarioBindings,
    variants: input.variants,
    bindingEligibilities: input.bindingEligibilities,
    bindingPreparations: input.bindingPreparations,
    scope: 'entire-plan',
    basis: 'reviewed-eligible',
  });

  const mandatoryObligations = input.obligations.filter(
    (o) => o.planRevisionRef === input.plan.revisionId && o.mandatory,
  );
  const missingMandatoryObligations = plannedCov.assessments
    .filter((a) => {
      const ob = mandatoryObligations.find((m) => m.id === a.obligationRef);
      return Boolean(ob && a.state !== 'covered' && a.state !== 'not-required');
    })
    .map((a) => a.obligationRef);

  const blockingFindings: string[] = [];
  const reasonCodes: string[] = [];

  if (missingMandatoryObligations.length > 0) {
    blockingFindings.push(...missingMandatoryObligations);
    reasonCodes.push('OMITS_MANDATORY_DELIVERABLE_OR_OBLIGATION');
  }
  if (missingPrereqBindings.length > 0) {
    blockingFindings.push(...missingPrereqBindings);
    reasonCodes.push('OMITS_REQUIRED_PREREQUISITE_BINDING');
  }
  if (cycle.hasCycle) {
    blockingFindings.push(...cycle.affectedBindingRefs);
    reasonCodes.push('CIRCULAR_MANDATORY_DEPENDENCY');
  }

  for (const b of activeScenarioBindings) {
    const elig = input.bindingEligibilities.get(b.revisionId) ?? 'unknown';
    const integ = input.bindingIntegrityOutcomes.get(b.revisionId) ?? 'unknown';
    if (integ === 'block') {
      blockingFindings.push(b.revisionId);
      reasonCodes.push(`MANDATORY_INTEGRITY_FAILURE:${b.id}`);
    }
    if (elig === 'blocked') {
      blockingFindings.push(b.revisionId);
      reasonCodes.push(`INELIGIBLE_DESTINATION_OR_RIGHTS:${b.id}`);
    }
  }

  const remainingBudgetHours =
    input.scenario.preparationBudgetHours === null
      ? null
      : Math.round((input.scenario.preparationBudgetHours - effort.knownRemainingHours) * 100) /
        100;

  if (remainingBudgetHours !== null && remainingBudgetHours < 0) {
    blockingFindings.push('BUDGET_EXCEEDED');
    reasonCodes.push('EXCEEDS_MANDATORY_PREPARATION_BUDGET');
  }
  if (effort.invalidEstimateItemIds.length > 0) {
    reasonCodes.push('INVALID_NEGATIVE_OR_NONFINITE_WORK_ESTIMATE');
  }

  let feasibility: DistributionEligibility = 'eligible';
  if (blockingFindings.length > 0) {
    feasibility = 'blocked';
  } else if (
    effort.unknownEstimateCount > 0 ||
    activeScenarioBindings.some(
      (b) => (input.bindingEligibilities.get(b.revisionId) ?? 'unknown') === 'unknown',
    )
  ) {
    feasibility = 'unknown';
    reasonCodes.push('UNRESOLVED_WORK_ESTIMATE_OR_UNKNOWN_CAPABILITY');
  } else if (
    activeScenarioBindings.some(
      (b) => input.bindingEligibilities.get(b.revisionId) === 'conditional',
    )
  ) {
    feasibility = 'conditional';
    reasonCodes.push('FEASIBLE_WITH_CONDITIONAL_OR_MANUAL_ROUTES');
  } else {
    reasonCodes.push('SCENARIO_FEASIBLE_WITHIN_CONSTRAINTS');
  }

  return {
    scenarioRef: input.scenario.id,
    scenarioName: input.scenario.name,
    uniqueDestinationCount: uniqueDestinations.size,
    bindingCount: activeScenarioBindings.length,
    knownRemainingHours: effort.knownRemainingHours,
    completedWorkItemCount: effort.completedWorkItemCount,
    sharedWorkHoursCountedOnce: effort.sharedWorkHoursCountedOnce,
    destinationSpecificHours: effort.destinationSpecificHours,
    reviewHours: effort.reviewHours,
    localizationHours: effort.localizationHours,
    manualDeliveryHours: effort.manualDeliveryHours,
    unknownEstimateCount: effort.unknownEstimateCount,
    remainingBudgetHours,
    mandatoryObligationCount: mandatoryObligations.length,
    fullyCoveredObligationCount: plannedCov.assessments.filter(
      (a) => mandatoryObligations.some((m) => m.id === a.obligationRef) && a.state === 'covered',
    ).length,
    reviewedCoveragePct: reviewedCov.summary.percentage,
    missingObligationRefs: missingMandatoryObligations,
    dependencyFindingRefs: [...missingPrereqBindings, ...cycle.affectedBindingRefs],
    blockingFindingRefs: [...new Set(blockingFindings)],
    feasibility,
    reasonCodes: [...new Set(reasonCodes)],
    limitations: [
      'Person-hours measure preparation & review workload only (never elapsed calendar duration or viral reach forecasts).',
      'Shared production tasks are counted once across all consuming bindings.',
    ],
  };
}

export function compareDistributionScenarios(
  evaluations: readonly ScenarioEvaluation[],
): readonly ScenarioEvaluation[] {
  const rank: Record<DistributionEligibility, number> = {
    eligible: 0,
    conditional: 1,
    unknown: 2,
    blocked: 3,
  };
  return [...evaluations].sort((a, b) => {
    if (rank[a.feasibility] !== rank[b.feasibility]) {
      return rank[a.feasibility] - rank[b.feasibility];
    }
    return (b.reviewedCoveragePct ?? -1) - (a.reviewedCoveragePct ?? -1);
  });
}

export function calculateMarginalContribution(input: {
  scenario: DistributionScenario;
  targetBindingRevisionRef: string;
  allBindings: readonly DestinationBinding[];
  variants: readonly ContentFamilyVariantRef[];
  workItems: readonly PreparationWorkItem[];
}): MarginalContributionReport {
  const currentlyIncluded = input.scenario.selectedBindingRevisionRefs.includes(
    input.targetBindingRevisionRef,
  );
  const withoutRefs = input.scenario.selectedBindingRevisionRefs.filter(
    (r) => r !== input.targetBindingRevisionRef,
  );
  const withRefs = currentlyIncluded
    ? input.scenario.selectedBindingRevisionRefs
    : [...input.scenario.selectedBindingRevisionRefs, input.targetBindingRevisionRef];

  const effWithout = calculateRemainingEffort(
    collectUniquePreparationWork({
      selectedBindingRevisionRefs: withoutRefs,
      workItems: input.workItems,
    }),
  );
  const effWith = calculateRemainingEffort(
    collectUniquePreparationWork({
      selectedBindingRevisionRefs: withRefs,
      workItems: input.workItems,
    }),
  );

  const conceptsWithout = new Set(
    withoutRefs.flatMap((ref) => {
      const b = input.allBindings.find((x) => x.revisionId === ref);
      const v = input.variants.find((x) => x.revisionId === b?.contentVariantRevisionRef);
      return v?.conceptRefs ?? [];
    }),
  );
  const targetBinding = input.allBindings.find(
    (b) => b.revisionId === input.targetBindingRevisionRef,
  );
  const targetVariant = input.variants.find(
    (v) => v.revisionId === targetBinding?.contentVariantRevisionRef,
  );
  const uniqueConceptsAdded = (targetVariant?.conceptRefs ?? []).filter(
    (c) => !conceptsWithout.has(c),
  );

  return {
    bindingRevisionRef: input.targetBindingRevisionRef,
    action: currentlyIncluded ? 'remove' : 'add',
    additionalUniqueConceptCoverage: uniqueConceptsAdded,
    lostUniqueConceptCoverageIfRemoved: uniqueConceptsAdded,
    deltaKnownEffortHours:
      Math.round((effWith.knownRemainingHours - effWithout.knownRemainingHours) * 100) / 100,
    deltaReviewHours: Math.round((effWith.reviewHours - effWithout.reviewHours) * 100) / 100,
    deltaUnknownEstimates: effWith.unknownEstimateCount - effWithout.unknownEstimateCount,
    qualitativeReachRationale: targetBinding
      ? `Serves "${targetBinding.primaryPurpose}" on ${targetBinding.destinationChannelRef} (${targetBinding.locale}); qualitative audience touchpoint rationale only (no numeric reach forecast).`
      : 'Unresolved binding reference.',
    newlyIntroducedObligations: targetBinding?.obligationRefs ?? [],
  };
}

// ---------------------------------------------------------------------------
// 8. Source Revision Impact, Content Validity & Redistribution (Sections 19 & 20)
// ---------------------------------------------------------------------------

export function calculateDistributionImpact(input: {
  workspaceId: string;
  triggerKind: DistributionImpactReport['triggerKind'];
  storyId: string;
  previousRevisionRef: string;
  currentRevisionRef: string;
  changeRefs: readonly string[];
  variants: readonly ContentFamilyVariantRef[];
  bindings: readonly DestinationBinding[];
  journeyEdges: readonly JourneyEdge[];
  intents: readonly DistributionIntentPayload[];
  releases: readonly ReleasePackage[];
  publications: readonly PublicationRecord[];
  clockIso: string;
}): DistributionImpactReport {
  const items: DistributionImpactItem[] = [];

  for (const v of input.variants) {
    if (v.workspaceId !== input.workspaceId) continue;
    if (!v.sourceRevisionRef) {
      items.push({
        affectedEntityRef: v.revisionId,
        entityKind: 'variant',
        label: `Variant ${v.id} (${v.title})`,
        ownerModuleRef: v.canonicalOwnerModule,
        impact: 'unknown',
        reasonCodes: ['MISSING_SOURCE_LINEAGE_PRECLUDES_SAFE_CLASSIFICATION'],
        evidenceRefs: [],
      });
      continue;
    }
    if (v.storyRef !== input.storyId) {
      items.push({
        affectedEntityRef: v.revisionId,
        entityKind: 'variant',
        label: `Variant ${v.id} (${v.title})`,
        ownerModuleRef: v.canonicalOwnerModule,
        impact: 'unaffected',
        reasonCodes: ['INDEPENDENT_STORY_LINEAGE_VERIFIED'],
        evidenceRefs: [v.sourceRevisionRef],
      });
      continue;
    }
    const isLocalized = !v.languageTag.toLowerCase().startsWith('en');
    items.push({
      affectedEntityRef: v.revisionId,
      entityKind: 'variant',
      label: `Variant ${v.id} (${v.title} · ${v.languageTag})`,
      ownerModuleRef: v.canonicalOwnerModule,
      impact: isLocalized ? 'affected' : 'revalidation-required',
      reasonCodes: [
        isLocalized
          ? 'LOCALIZED_DERIVATIVE_LAGS_UPDATED_SOURCE_CLAIM'
          : 'DERIVATIVE_PINNED_TO_PREVIOUS_SOURCE_REVISION',
      ],
      evidenceRefs: [v.sourceRevisionRef, input.currentRevisionRef],
    });
  }

  for (const b of input.bindings) {
    if (b.workspaceId !== input.workspaceId || b.assignmentState !== 'assigned') continue;
    const pinsTargetStory = b.sourceRevisionRefs.some((r) => r.startsWith(`${input.storyId}@`));
    items.push({
      affectedEntityRef: b.revisionId,
      entityKind: 'destination-binding',
      label: `Binding ${b.id} -> ${b.destinationChannelRef} (${b.locale})`,
      ownerModuleRef: 'Channels → Distribution',
      impact: pinsTargetStory ? 'revalidation-required' : 'unaffected',
      reasonCodes: pinsTargetStory
        ? ['BINDING_COVERAGE_AND_INTEGRITY_EVIDENCE_STALE_AGAINST_NEW_SOURCE']
        : ['BINDING_REFERENCES_INDEPENDENT_SOURCE'],
      evidenceRefs: b.sourceRevisionRefs,
    });
  }

  for (const intent of input.intents) {
    if (intent.workspaceId !== input.workspaceId) continue;
    const pinsOld = intent.sourceRevisionRefs.includes(input.previousRevisionRef);
    items.push({
      affectedEntityRef: intent.id,
      entityKind: 'distribution-intent',
      label: `Immutable Intent ${intent.id} (${intent.destinationChannelRef})`,
      ownerModuleRef: 'Channels → Distribution',
      impact: pinsOld ? 'affected' : 'unaffected',
      reasonCodes: pinsOld
        ? ['FROZEN_INTENT_PAYLOAD_PRESERVED_LIFECYCLE_INVALIDATION_REQUIRED']
        : ['INTENT_UNAFFECTED'],
      evidenceRefs: [intent.id, ...intent.sourceRevisionRefs],
    });
  }

  for (const rel of input.releases) {
    if (rel.workspaceId !== input.workspaceId || rel.status === 'superseded') continue;
    const matchesStory = rel.sourceStoryRef === input.storyId;
    items.push({
      affectedEntityRef: rel.revisionId,
      entityKind: 'release-package',
      label: `Release Package ${rel.revisionId} (${rel.targetChannelRef})`,
      ownerModuleRef: 'Channels → Publishing',
      impact: matchesStory ? 'revalidation-required' : 'unaffected',
      reasonCodes: matchesStory
        ? ['REFERENCED_RELEASE_PACKAGE_REQUIRES_PUBLISHING_REVIEW']
        : ['INDEPENDENT_RELEASE_SOURCE'],
      evidenceRefs: [rel.revisionId],
    });
  }

  for (const pub of input.publications) {
    if (pub.workspaceId !== input.workspaceId) continue;
    items.push({
      affectedEntityRef: pub.id,
      entityKind: 'historical-publication',
      label: `Historical Publication ${pub.id} (${pub.publicationOutcome})`,
      ownerModuleRef: 'Channels → Publishing',
      impact: 'unaffected',
      reasonCodes: ['HISTORICAL_PUBLICATION_RECORD_IMMUTABLE_NEVER_REWRITTEN'],
      evidenceRefs: [pub.id],
    });
  }

  return {
    id: `DIMP-${input.storyId}-${input.currentRevisionRef.replace('@', '-')}`,
    workspaceId: input.workspaceId,
    triggerKind: input.triggerKind,
    previousRevisionRef: input.previousRevisionRef,
    currentRevisionRef: input.currentRevisionRef,
    changeRefs: input.changeRefs,
    items,
    generatedAt: input.clockIso,
  };
}

export function resolveContentValidity(input: {
  passport: ContentValidityPassport | undefined;
  rightsRecords: readonly RightsEvidenceRecordRef[];
  clockIso: string;
}): V29Decision<
  'validity-current' | 'validity-conditional' | 'validity-blocked' | 'validity-unknown'
> {
  const { passport, clockIso } = input;
  if (!passport || passport.classification === 'unknown-validity') {
    return {
      outcome: 'validity-unknown',
      reasonCodes: ['CONTENT_VALIDITY_PASSPORT_MISSING_OR_UNKNOWN'],
      summary: 'Content validity classification is unknown; redistribution blocked pending review.',
      evidenceRefs: [],
      affectedEntities: [],
      recommendedRemediation: ['Complete Content Validity Passport review.'],
      limitations: [],
    };
  }
  if (
    passport.classification === 'retired' ||
    passport.classification === 'superseded' ||
    passport.classification === 'rights-restricted'
  ) {
    return {
      outcome: 'validity-blocked',
      reasonCodes: [`CONTENT_${passport.classification.toUpperCase().replaceAll('-', '_')}`],
      summary: `Content ${passport.sourceRevisionRef} is ${passport.classification}${passport.successorOrCorrectionRef ? ` (see ${passport.successorOrCorrectionRef})` : ''}.`,
      evidenceRefs: passport.reviewEvidenceRefs,
      affectedEntities: [passport.planRevisionRef],
      recommendedRemediation: [
        'Use approved successor revision or clear restricted territory rights.',
      ],
      limitations: [],
    };
  }
  if (passport.expiresAt && Date.parse(passport.expiresAt) <= Date.parse(clockIso)) {
    return {
      outcome: 'validity-blocked',
      reasonCodes: ['CONTENT_VALIDITY_WINDOW_EXPIRED'],
      summary: `Content validity window expired at ${passport.expiresAt}.`,
      evidenceRefs: [passport.id],
      affectedEntities: [passport.planRevisionRef],
      recommendedRemediation: ['Revalidate source claims and issue a refreshed validity passport.'],
      limitations: [],
    };
  }

  const expiredRights = passport.rightsEvidenceRefs.some((ref) => {
    const r = input.rightsRecords.find((x) => x.id === ref);
    return !r || r.status === 'expired' || r.status === 'missing';
  });
  if (expiredRights) {
    return {
      outcome: 'validity-blocked',
      reasonCodes: ['UNDERLYING_RIGHTS_EXPIRED_DESPITE_VALIDITY_CLASS'],
      summary:
        'Evergreen or active classification never overrides missing or expired Media Library rights.',
      evidenceRefs: passport.rightsEvidenceRefs,
      affectedEntities: [passport.planRevisionRef],
      recommendedRemediation: ['Renew rights clearance in Media Library.'],
      limitations: ['Evergreen classification never grants permanent redistribution permission.'],
    };
  }

  return {
    outcome:
      passport.territoryRestrictions.length > 0 ? 'validity-conditional' : 'validity-current',
    reasonCodes: [
      passport.classification === 'evergreen'
        ? 'EVERGREEN_VALIDATED_SUBJECT_TO_REVALIDATION_RULES'
        : 'CONTENT_VALIDITY_WINDOW_ACTIVE',
    ],
    summary: `Validity "${passport.classification}" verified at ${passport.lastReviewedAt}; subject to per-occurrence rights & capability revalidation.`,
    evidenceRefs: [...passport.reviewEvidenceRefs, ...passport.rightsEvidenceRefs],
    affectedEntities: [],
    recommendedRemediation: [],
    limitations: ['Prior publication success never guarantees current redistribution suitability.'],
  };
}

export function validateRedistributionEligibility(input: {
  passport: ContentValidityPassport | undefined;
  rightsRecords: readonly RightsEvidenceRecordRef[];
  proposedOccurrenceRef: string;
  existingOccurrencesForBindingTarget: readonly string[];
  clockIso: string;
}): V29Decision<'redistribution-eligible-for-review' | 'redistribution-blocked'> {
  const val = resolveContentValidity({
    passport: input.passport,
    rightsRecords: input.rightsRecords,
    clockIso: input.clockIso,
  });
  if (val.outcome === 'validity-blocked' || val.outcome === 'validity-unknown') {
    return {
      outcome: 'redistribution-blocked',
      reasonCodes: val.reasonCodes,
      summary: val.summary,
      evidenceRefs: val.evidenceRefs,
      affectedEntities: val.affectedEntities,
      recommendedRemediation: val.recommendedRemediation,
      limitations: val.limitations,
    };
  }
  if (input.existingOccurrencesForBindingTarget.includes(input.proposedOccurrenceRef)) {
    return {
      outcome: 'redistribution-blocked',
      reasonCodes: ['REUSED_OCCURRENCE_REF_PROHIBITED'],
      summary: `Repeat distribution must declare a distinct occurrenceRef (cannot silently reuse ${input.proposedOccurrenceRef}).`,
      evidenceRefs: [],
      affectedEntities: [input.proposedOccurrenceRef],
      recommendedRemediation: [
        'Assign a new occurrenceRef (e.g., OCC-WAVE06-REDISCOVERY-02) and fresh review.',
      ],
      limitations: ['Prior action authorizations are single-occurrence and non-reusable.'],
    };
  }
  return {
    outcome: 'redistribution-eligible-for-review',
    reasonCodes: ['DISTINCT_REDISTRIBUTION_OCCURRENCE_VALIDATED'],
    summary: `Occurrence ${input.proposedOccurrenceRef} is eligible for reviewed Wave 06 redistribution planning.`,
    evidenceRefs: val.evidenceRefs,
    affectedEntities: [],
    recommendedRemediation: [],
    limitations: ['Requires new Distribution Intent and separate Publishing authorization.'],
  };
}

// ---------------------------------------------------------------------------
// 9. Plan Validation, Portfolio Summary, Playbooks & Revision Diff (Sections 6, 22, 27)
// ---------------------------------------------------------------------------

export function derivePortfolioSummary(input: {
  workspaceId: string;
  plans: readonly V29DistributionPlan[];
  bindings: readonly DestinationBinding[];
  variants: readonly ContentFamilyVariantRef[];
  bindingEligibilities: ReadonlyMap<string, DistributionEligibility>;
  integrityOutcomes: ReadonlyMap<string, ValidationOutcome>;
  staleVariants: ReturnType<typeof detectStaleVariantReferences>;
}): {
  readonly activeCampaignCount: number;
  readonly distinctAssetCount: number;
  readonly distinctVariantCount: number;
  readonly distinctDestinationCount: number;
  readonly assignedBindingCount: number;
  readonly approvedBindingCount: number;
  readonly eligibleForIntentCount: number;
  readonly blockedBindingCount: number;
  readonly manualRouteCount: number;
  readonly missingDeliverableCount: number;
  readonly staleSourceRefCount: number;
  readonly unresolvedIntegrityCount: number;
  readonly requiredReviewCount: number;
} {
  const wsPlans = input.plans.filter(
    (p) =>
      p.workspaceId === input.workspaceId && p.status !== 'superseded' && p.status !== 'archived',
  );
  const wsPlanIds = new Set(wsPlans.map((p) => p.id));
  const assigned = input.bindings.filter(
    (b) =>
      b.workspaceId === input.workspaceId &&
      wsPlanIds.has(b.planId) &&
      b.assignmentState === 'assigned',
  );

  // 1 video assigned to 3 destinations = 1 distinct asset and 3 bindings (Section 6.2)!
  const distinctAssets = new Set(assigned.flatMap((b) => b.assetRevisionRefs));
  const distinctVariants = new Set(assigned.map((b) => b.contentVariantRevisionRef));
  const distinctDestinations = new Set(assigned.map((b) => b.destinationChannelRef));

  const wsVariants = input.variants.filter((v) => v.workspaceId === input.workspaceId);

  return {
    activeCampaignCount: wsPlans.length,
    distinctAssetCount: distinctAssets.size,
    distinctVariantCount: distinctVariants.size,
    distinctDestinationCount: distinctDestinations.size,
    assignedBindingCount: assigned.length,
    approvedBindingCount: assigned.filter((b) => b.reviewState === 'approved').length,
    eligibleForIntentCount: assigned.filter((b) => {
      const elig = input.bindingEligibilities.get(b.revisionId);
      const integ = input.integrityOutcomes.get(b.revisionId);
      return (
        b.reviewState === 'approved' &&
        b.intendedDeliveryMode !== 'undecided' &&
        (elig === 'eligible' || elig === 'conditional') &&
        integ === 'pass'
      );
    }).length,
    blockedBindingCount: assigned.filter(
      (b) =>
        input.bindingEligibilities.get(b.revisionId) === 'blocked' ||
        input.integrityOutcomes.get(b.revisionId) === 'block',
    ).length,
    manualRouteCount: assigned.filter((b) => b.intendedDeliveryMode === 'manual').length,
    missingDeliverableCount: wsVariants.filter(
      (v) => v.derivativeClass === 'missing-derivative' || v.preparationState === 'missing',
    ).length,
    staleSourceRefCount: input.staleVariants.length,
    unresolvedIntegrityCount: assigned.filter((b) => {
      const integ = input.integrityOutcomes.get(b.revisionId);
      return integ === 'block' || integ === 'unknown' || integ === 'warn';
    }).length,
    requiredReviewCount: assigned.filter((b) => b.reviewState !== 'approved').length,
  };
}

export function validateV29DistributionPlan(input: {
  plan: V29DistributionPlan;
  stories: readonly ApprovedStorySourceRef[];
  bindings: readonly DestinationBinding[];
  cycleResult: CycleDetectionResult;
  coverageAssessments: readonly NarrativeCoverageAssessment[];
  obligations: readonly DistributionObligation[];
  bindingEligibilities: ReadonlyMap<string, DistributionEligibility>;
  integrityOutcomes: ReadonlyMap<string, ValidationOutcome>;
  validityPassport: ContentValidityPassport | undefined;
  rightsRecords: readonly RightsEvidenceRecordRef[];
  clockIso: string;
}): {
  readonly findings: readonly DistributionValidationFinding[];
  readonly derivedEligibility: DistributionEligibility;
} {
  const findings: DistributionValidationFinding[] = [];
  const srcCheck = validateSourceRevisionRefs({
    sourceRevisionRefs: input.plan.sourceRevisionRefs,
    stories: input.stories,
    workspaceId: input.plan.workspaceId,
  });

  if (srcCheck.outcome !== 'source-valid') {
    findings.push({
      id: `VFIND-SRC-${input.plan.revisionId}`,
      planRevisionRef: input.plan.revisionId,
      bindingRevisionRef: null,
      gate: 'source',
      mandatory: true,
      outcome: srcCheck.outcome === 'source-stale' ? 'warn' : 'block',
      reasonCode: srcCheck.reasonCodes[0],
      explanation: srcCheck.summary,
      evidenceRefs: srcCheck.evidenceRefs,
      affectedRefs: srcCheck.affectedEntities,
      remediationOwnerRef: 'Story Intelligence',
      evaluatedAt: input.clockIso,
    });
  }

  if (input.cycleResult.hasCycle || input.cycleResult.invalidEndpointDependencyIds.length > 0) {
    findings.push({
      id: `VFIND-DEP-${input.plan.revisionId}`,
      planRevisionRef: input.plan.revisionId,
      bindingRevisionRef: input.cycleResult.affectedBindingRefs[0] ?? null,
      gate: 'dependency',
      mandatory: true,
      outcome: 'block',
      reasonCode: input.cycleResult.hasCycle
        ? 'MANDATORY_PREREQUISITE_CYCLE'
        : 'INVALID_DEPENDENCY_ENDPOINT_OR_DELAY',
      explanation: input.cycleResult.blockingReason ?? 'Dependency validation failed.',
      evidenceRefs: [],
      affectedRefs: input.cycleResult.affectedBindingRefs,
      remediationOwnerRef: 'Channels → Distribution',
      evaluatedAt: input.clockIso,
    });
  }

  const validity = resolveContentValidity({
    passport: input.validityPassport,
    rightsRecords: input.rightsRecords,
    clockIso: input.clockIso,
  });
  if (validity.outcome === 'validity-blocked' || validity.outcome === 'validity-unknown') {
    findings.push({
      id: `VFIND-VAL-${input.plan.revisionId}`,
      planRevisionRef: input.plan.revisionId,
      bindingRevisionRef: null,
      gate: 'validity',
      mandatory: true,
      outcome: validity.outcome === 'validity-unknown' ? 'unknown' : 'block',
      reasonCode: validity.reasonCodes[0],
      explanation: validity.summary,
      evidenceRefs: validity.evidenceRefs,
      affectedRefs: [input.plan.revisionId],
      remediationOwnerRef: 'Media Library',
      evaluatedAt: input.clockIso,
    });
  }

  for (const cov of input.coverageAssessments) {
    const ob = input.obligations.find((o) => o.id === cov.obligationRef);
    if (ob?.mandatory && cov.state !== 'covered' && cov.state !== 'not-required') {
      findings.push({
        id: `VFIND-COV-${ob.id}`,
        planRevisionRef: input.plan.revisionId,
        bindingRevisionRef: null,
        gate: 'coverage',
        mandatory: true,
        outcome: cov.state === 'unknown' ? 'unknown' : 'warn',
        reasonCode: `MANDATORY_OBLIGATION_${cov.state.toUpperCase()}`,
        explanation: `Mandatory narrative obligation "${ob.label}" (${ob.requirementRef}) is ${cov.state}.`,
        evidenceRefs: cov.evidenceRefs,
        affectedRefs: [ob.id],
        remediationOwnerRef: ob.canonicalOwnerModule,
        evaluatedAt: input.clockIso,
      });
    }
  }

  const planBindings = input.bindings.filter(
    (b) => b.planId === input.plan.id && b.assignmentState === 'assigned',
  );
  for (const b of planBindings) {
    const integ = input.integrityOutcomes.get(b.revisionId) ?? 'unknown';
    if (integ === 'block' || integ === 'unknown') {
      findings.push({
        id: `VFIND-INT-${b.revisionId}`,
        planRevisionRef: input.plan.revisionId,
        bindingRevisionRef: b.revisionId,
        gate: 'integrity',
        mandatory: true,
        outcome: integ,
        reasonCode: integ === 'block' ? 'MESSAGE_INTEGRITY_FAILED' : 'MESSAGE_INTEGRITY_UNVERIFIED',
        explanation: `Binding ${b.id} (${b.contentVariantRevisionRef}) failed or lacks mandatory message integrity verification.`,
        evidenceRefs: b.integrityResultRefs,
        affectedRefs: [b.revisionId],
        remediationOwnerRef: 'Story Intelligence',
        evaluatedAt: input.clockIso,
      });
    }
    const elig = input.bindingEligibilities.get(b.revisionId) ?? 'unknown';
    if (elig === 'blocked') {
      findings.push({
        id: `VFIND-ELIG-${b.revisionId}`,
        planRevisionRef: input.plan.revisionId,
        bindingRevisionRef: b.revisionId,
        gate: 'capability',
        mandatory: true,
        outcome: 'block',
        reasonCode: 'BINDING_DESTINATION_OR_RIGHTS_BLOCKED',
        explanation: `Binding ${b.id} (${b.destinationChannelRef}) is blocked by destination capability, format, rights, or integrity constraints.`,
        evidenceRefs: [],
        affectedRefs: [b.revisionId],
        remediationOwnerRef: 'Channels → Connected Channels',
        evaluatedAt: input.clockIso,
      });
    }
  }

  const hasHardPlanBlock = findings.some(
    (f) =>
      f.mandatory &&
      f.outcome === 'block' &&
      (f.gate === 'source' || f.gate === 'dependency' || f.gate === 'validity'),
  );
  const hasBindingBlockOrWarn = findings.some(
    (f) => f.outcome === 'block' || f.outcome === 'warn' || f.outcome === 'unknown',
  );

  return {
    findings,
    derivedEligibility: hasHardPlanBlock
      ? 'blocked'
      : hasBindingBlockOrWarn
        ? 'conditional'
        : 'eligible',
  };
}

export function createDistributionPlanDraft(input: {
  basePlan: V29DistributionPlan;
  nextBindingRefs?: readonly string[];
  nextBudgetHours?: number | null;
  titleSuffix?: string;
  clockIso: string;
}): V29DistributionPlan {
  const nextRev = input.basePlan.revision + 1;
  return {
    ...input.basePlan,
    revision: nextRev,
    revisionId: `${input.basePlan.id}@v${nextRev}`,
    title: input.titleSuffix
      ? `${input.basePlan.title} (${input.titleSuffix})`
      : input.basePlan.title,
    destinationBindingRevisionRefs:
      input.nextBindingRefs ?? input.basePlan.destinationBindingRevisionRefs,
    preparationBudgetHours:
      input.nextBudgetHours === undefined
        ? input.basePlan.preparationBudgetHours
        : input.nextBudgetHours,
    status: 'draft',
    // Historical approval timestamp is preserved on historicalApprovedAt without mutating old approved plans!
    supersedesRevisionRef: input.basePlan.revisionId,
    createdAt: input.clockIso,
    isSimulated: true,
  };
}

export function comparePlanRevisions(input: {
  previous: V29DistributionPlan;
  candidate: V29DistributionPlan;
}): {
  readonly addedBindingRefs: readonly string[];
  readonly removedBindingRefs: readonly string[];
  readonly retainedBindingRefs: readonly string[];
  readonly previousBudgetHours: number | null;
  readonly candidateBudgetHours: number | null;
} {
  const prevSet = new Set(input.previous.destinationBindingRevisionRefs);
  const candSet = new Set(input.candidate.destinationBindingRevisionRefs);
  return {
    addedBindingRefs: input.candidate.destinationBindingRevisionRefs.filter((r) => !prevSet.has(r)),
    removedBindingRefs: input.previous.destinationBindingRevisionRefs.filter(
      (r) => !candSet.has(r),
    ),
    retainedBindingRefs: input.candidate.destinationBindingRevisionRefs.filter((r) =>
      prevSet.has(r),
    ),
    previousBudgetHours: input.previous.preparationBudgetHours,
    candidateBudgetHours: input.candidate.preparationBudgetHours,
  };
}

export function applyDistributionPlaybook(input: {
  basePlan: V29DistributionPlan;
  playbook: DistributionPlaybook;
  availableBindings: readonly DestinationBinding[];
  variants: readonly ContentFamilyVariantRef[];
  clockIso: string;
}): V29DistributionPlan {
  const matchingBindings = input.availableBindings
    .filter((b) => {
      if (b.planId !== input.basePlan.id) return false;
      const v = input.variants.find((x) => x.revisionId === b.contentVariantRevisionRef);
      if (!v) return false;
      return (
        input.playbook.requiredPurposes.includes(b.primaryPurpose) ||
        input.playbook.suggestedFormatCategories.includes(v.formatCategory)
      );
    })
    .map((b) => b.revisionId);

  return createDistributionPlanDraft({
    basePlan: input.basePlan,
    nextBindingRefs: matchingBindings,
    nextBudgetHours: input.playbook.assumedPrepBudgetHours,
    titleSuffix: `${input.playbook.name} Draft`,
    clockIso: input.clockIso,
  });
}

// ---------------------------------------------------------------------------
// 10. Immutable Distribution Intent Handoff to Publishing (Section 23)
// ---------------------------------------------------------------------------

export function computeDistributionIntentId(input: {
  planRevisionRef: string;
  bindingRevisionRef: string;
  sourceRevisionRefs: readonly string[];
  variantRevisionRef: string;
  destinationChannelRef: string;
  platformFormatRef: string;
  locale: string;
  deliveryMode: ChannelDeliveryMode;
}): string {
  const raw = `${input.planRevisionRef}|${input.bindingRevisionRef}|${input.sourceRevisionRefs.join(',')}|${input.variantRevisionRef}|${input.destinationChannelRef}|${input.platformFormatRef}|${input.locale}|${input.deliveryMode}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `DINT-${input.bindingRevisionRef.replace('@', '-')}-${hex}`;
}

export function validateDistributionIntent(input: {
  plan: V29DistributionPlan;
  binding: DestinationBinding;
  variant: ContentFamilyVariantRef | undefined;
  bindingResolution: ReturnType<typeof resolveBindingEligibility>;
  prerequisiteState: ReturnType<typeof resolvePrerequisiteState>;
  cycleResult: CycleDetectionResult;
  validityDecision: ReturnType<typeof resolveContentValidity>;
}): V29Decision<'planning-ready' | 'conditional-planning-ready' | 'intent-blocked'> {
  const blockers: string[] = [];

  // 15-Gate Distribution Intent Check (Section 23.1)
  if (input.plan.status !== 'approved' && input.plan.status !== 'under-review') {
    blockers.push('PLAN_REVISION_NOT_REVIEWED_OR_APPROVED');
  }
  if (input.binding.assignmentState !== 'assigned') {
    blockers.push('BINDING_NOT_ASSIGNED');
  }
  if (input.binding.reviewState !== 'approved') {
    blockers.push(`BINDING_REVIEW_STATE_${input.binding.reviewState.toUpperCase()}`);
  }
  if (input.binding.intendedDeliveryMode === 'undecided') {
    blockers.push('DELIVERY_PREFERENCE_UNDECIDED');
  }
  if (!input.variant || input.variant.derivativeClass !== 'approved-deliverable') {
    blockers.push('UNAPPROVED_OR_PROPOSED_DERIVATIVE_CANNOT_BE_HANDED_OFF');
  }
  if (input.bindingResolution.preparation !== 'available') {
    blockers.push(`DELIVERABLE_PREPARATION_${input.bindingResolution.preparation.toUpperCase()}`);
  }
  if (
    input.bindingResolution.integrityOutcome === 'block' ||
    input.bindingResolution.integrityOutcome === 'unknown'
  ) {
    blockers.push(`MANDATORY_INTEGRITY_${input.bindingResolution.integrityOutcome.toUpperCase()}`);
  }
  if (
    input.bindingResolution.eligibility === 'blocked' ||
    input.bindingResolution.eligibility === 'unknown'
  ) {
    blockers.push(`DESTINATION_ELIGIBILITY_${input.bindingResolution.eligibility.toUpperCase()}`);
  }
  if (input.cycleResult.hasCycle) {
    blockers.push('DEPENDENCY_GRAPH_CONTAINS_MANDATORY_CYCLE');
  }
  if (input.prerequisiteState.hasHardBrokenMandatoryPrerequisite) {
    blockers.push('UNSATISFIED_IMMEDIATE_MANDATORY_PREREQUISITE');
  }
  if (
    input.validityDecision.outcome === 'validity-blocked' ||
    input.validityDecision.outcome === 'validity-unknown'
  ) {
    blockers.push(...input.validityDecision.reasonCodes);
  }

  if (blockers.length > 0) {
    return {
      outcome: 'intent-blocked',
      reasonCodes: blockers,
      summary: `Distribution Intent preparation blocked on ${input.binding.revisionId}: ${blockers.join(', ')}.`,
      evidenceRefs: input.bindingResolution.evidenceRefs,
      affectedEntities: [input.binding.revisionId],
      recommendedRemediation: [
        'Resolve mandatory integrity, rights, deliverable approval, review state, or dependency blockers before preparing intent.',
      ],
      limitations: [
        'Distribution never overrides mandatory safety, integrity, or rights failures.',
      ],
    };
  }

  const isConditional =
    input.prerequisiteState.hasValidFutureConditionalPrerequisites ||
    input.bindingResolution.eligibility === 'conditional' ||
    input.plan.status === 'under-review';

  return {
    outcome: isConditional ? 'conditional-planning-ready' : 'planning-ready',
    reasonCodes: isConditional
      ? [
          ...input.prerequisiteState.reasonCodes,
          'CONDITIONAL_PLANNING_HANDOFF_ELIGIBLE_PUBLISHING_MUST_REVERIFY',
        ]
      : ['ALL_15_DISTRIBUTION_GATES_SATISFIED_FOR_PLANNING_HANDOFF'],
    summary: isConditional
      ? `Conditional planning handoff ready for ${input.binding.revisionId} (future prerequisites or manual delivery conditions preserved explicitly for Publishing).`
      : `Planning handoff ready for ${input.binding.revisionId}. Does NOT authorize external dispatch; Publishing owns ReleasePackage preflight and authorization.`,
    evidenceRefs: input.bindingResolution.evidenceRefs,
    affectedEntities: [input.binding.revisionId],
    recommendedRemediation: [],
    limitations: [
      'Planning handoff != Ready for dispatch. Zero OAuth tokens or publishing authority included.',
    ],
  };
}

export function detectDuplicateHandoff(input: {
  candidateIntentId: string;
  existingIntents: readonly DistributionIntentPayload[];
  intentEvents: readonly DistributionIntentEvent[];
}): {
  readonly isDuplicate: boolean;
  readonly existingIntent: DistributionIntentPayload | undefined;
} {
  const existing = input.existingIntents.find((i) => i.id === input.candidateIntentId);
  if (!existing) return { isDuplicate: false, existingIntent: undefined };
  const latestLifecycle = deriveIntentLifecycle({
    intentId: existing.id,
    events: input.intentEvents,
  });
  if (latestLifecycle === 'invalidated' || latestLifecycle === 'superseded') {
    return { isDuplicate: false, existingIntent: existing };
  }
  return { isDuplicate: true, existingIntent: existing };
}

export function buildDistributionIntent(input: {
  plan: V29DistributionPlan;
  binding: DestinationBinding;
  variant: ContentFamilyVariantRef;
  wave: DistributionWave | undefined;
  bindingResolution: ReturnType<typeof resolveBindingEligibility>;
  prerequisiteState: ReturnType<typeof resolvePrerequisiteState>;
  validationDecision: ReturnType<typeof validateDistributionIntent>;
  clockIso: string;
}): DistributionIntentPayload | null {
  if (
    input.validationDecision.outcome === 'intent-blocked' ||
    input.binding.intendedDeliveryMode === 'undecided'
  ) {
    return null;
  }

  const id = computeDistributionIntentId({
    planRevisionRef: input.plan.revisionId,
    bindingRevisionRef: input.binding.revisionId,
    sourceRevisionRefs: input.binding.sourceRevisionRefs,
    variantRevisionRef: input.binding.contentVariantRevisionRef,
    destinationChannelRef: input.binding.destinationChannelRef,
    platformFormatRef: input.binding.platformFormatRef,
    locale: input.binding.locale,
    deliveryMode: input.binding.intendedDeliveryMode,
  });

  return Object.freeze({
    id,
    workspaceId: input.plan.workspaceId,
    distributionPlanRevisionRef: input.plan.revisionId,
    destinationBindingRevisionRef: input.binding.revisionId,
    sourceRevisionRefs: [...input.binding.sourceRevisionRefs],
    contentVariantRevisionRef: input.binding.contentVariantRevisionRef,
    assetRevisionRefs: [...input.binding.assetRevisionRefs],
    metadataRevisionRef: input.binding.metadataRevisionRef,
    destinationChannelRef: input.binding.destinationChannelRef,
    platformFormatRef: input.binding.platformFormatRef,
    locale: input.binding.locale,
    marketRef: input.binding.marketRef,
    objectiveRefs: [...input.binding.objectiveRefs],
    communicationPurpose: input.binding.primaryPurpose,
    waveRef: input.binding.waveRef,
    deliveryModePreference: input.binding.intendedDeliveryMode,
    connectionRouteRef: input.binding.connectionRouteRef,
    capabilitySnapshotRef: input.binding.capabilitySnapshotRef,
    requirementsRevisionRef: input.binding.requirementsRevisionRef,
    dependencyRefs: [...input.binding.dependencyRefs],
    pendingPrerequisiteRefs: [...input.prerequisiteState.pendingMandatoryDependencyIds],
    calendarRequestRef: input.wave?.calendarRequestRef ?? null,
    reviewEvidenceRefs: [...input.binding.reviewEvidenceRefs],
    integrityEvidenceRefs: [...input.binding.integrityResultRefs],
    rightsEvidenceRefs: [...input.variant.rightsEvidenceRefs],
    validationResultRefs: [...input.bindingResolution.evidenceRefs],
    readiness: input.validationDecision.outcome,
    grantsPublishingAuthority: false,
    immutableFrozen: true,
    createdAt: input.clockIso,
    isSimulated: true,
  });
}

export function deriveIntentLifecycle(input: {
  intentId: string;
  events: readonly DistributionIntentEvent[];
}): DistributionIntentEvent['kind'] | 'not-prepared' {
  const matching = input.events.filter((e) => e.intentRef === input.intentId);
  if (matching.length === 0) return 'not-prepared';
  return matching[matching.length - 1].kind;
}

// ---------------------------------------------------------------------------
// 11. 6-Layer Narrative Distribution Atlas Graph Builder (Section 8)
// ---------------------------------------------------------------------------

export function buildNarrativeDistributionAtlas(input: {
  plan: V29DistributionPlan;
  stories: readonly ApprovedStorySourceRef[];
  variants: readonly ContentFamilyVariantRef[];
  bindings: readonly DestinationBinding[];
  v28Destinations: readonly V28ChannelDestination[];
  intents: readonly DistributionIntentPayload[];
  intentEvents: readonly DistributionIntentEvent[];
  bindingEligibilities: ReadonlyMap<string, DistributionEligibility>;
  integrityOutcomes: ReadonlyMap<string, ValidationOutcome>;
  staleBindingRefs: ReadonlySet<string>;
  purposeFilter: CommunicationPurpose | 'all';
  destinationFilter: string;
  localeFilter: string;
  waveFilter: string;
}): {
  readonly nodes: readonly DistributionAtlasNode[];
  readonly edges: readonly DistributionAtlasEdge[];
} {
  const nodes = new Map<string, DistributionAtlasNode>();
  const edges: DistributionAtlasEdge[] = [];

  const filteredBindings = input.bindings.filter((b) => {
    if (b.planId !== input.plan.id || b.assignmentState !== 'assigned') return false;
    if (
      input.purposeFilter !== 'all' &&
      b.primaryPurpose !== input.purposeFilter &&
      !b.secondaryPurposes.includes(input.purposeFilter)
    ) {
      return false;
    }
    if (input.destinationFilter !== 'all' && b.destinationChannelRef !== input.destinationFilter) {
      return false;
    }
    if (input.localeFilter !== 'all' && b.locale !== input.localeFilter) {
      return false;
    }
    if (input.waveFilter !== 'all' && b.waveRef !== input.waveFilter) {
      return false;
    }
    return true;
  });

  // Layer 0: Approved Source Story
  for (const srcRef of input.plan.sourceRevisionRefs) {
    const [storyId, rev] = srcRef.split('@');
    const story = input.stories.find((s) => s.id === storyId);
    const storyNodeId = `atlas-story-${srcRef}`;
    const isStale = Boolean(story && story.latestAvailableRevisionId !== rev);
    nodes.set(storyNodeId, {
      id: storyNodeId,
      layerIndex: 0,
      kind: 'story-source',
      label: story ? `${story.id} · ${story.title}` : srcRef,
      subtitle: `Pinned ${rev ?? 'v?'} · ${story?.canonicalOwnerModule ?? 'Story Intelligence'}`,
      statusBadge: isStale
        ? `Upstream ${story?.latestAvailableRevisionId} avail`
        : 'Approved Source',
      statusTone: isStale ? 'warn' : 'pass',
      linkedBindingId: null,
      linkedVariantId: null,
      linkedDestinationId: null,
      hasMissingObligation: false,
      hasStaleDependency: isStale,
    });
  }

  // Layer 1: Content Family Variants (included in plan or filtered bindings)
  const planVariants = input.variants.filter(
    (v) =>
      v.workspaceId === input.plan.workspaceId &&
      input.plan.contentFamilyRefs.includes(v.contentFamilyId),
  );
  for (const v of planVariants) {
    if (
      (input.purposeFilter !== 'all' ||
        input.destinationFilter !== 'all' ||
        input.localeFilter !== 'all' ||
        input.waveFilter !== 'all') &&
      !filteredBindings.some((b) => b.contentVariantRevisionRef === v.revisionId)
    ) {
      continue;
    }
    const varNodeId = `atlas-var-${v.revisionId}`;
    nodes.set(varNodeId, {
      id: varNodeId,
      layerIndex: 1,
      kind: 'content-variant',
      label: `${v.id} · ${v.title}`,
      subtitle: `${v.durationOrLengthLabel} · ${v.languageTag}`,
      statusBadge: v.derivativeClass === 'approved-deliverable' ? 'Approved' : v.preparationState,
      statusTone:
        v.omittedMandatoryCaveatRefs.length > 0
          ? 'block'
          : v.derivativeClass === 'approved-deliverable'
            ? 'pass'
            : 'warn',
      linkedBindingId:
        filteredBindings.find((b) => b.contentVariantRevisionRef === v.revisionId)?.revisionId ??
        null,
      linkedVariantId: v.revisionId,
      linkedDestinationId: null,
      hasMissingObligation: v.derivativeClass === 'missing-derivative',
      hasStaleDependency: !input.plan.sourceRevisionRefs.includes(v.sourceRevisionRef),
    });

    const storyNodeId = `atlas-story-${v.sourceRevisionRef}`;
    if (nodes.has(storyNodeId)) {
      edges.push({
        id: `edge-derived-${v.revisionId}`,
        fromNodeId: storyNodeId,
        toNodeId: varNodeId,
        relationship: v.languageTag.toLowerCase().startsWith('en') ? 'derived-from' : 'localizes',
        label: v.languageTag.toLowerCase().startsWith('en')
          ? 'derived-from'
          : `localizes (${v.languageTag})`,
        mandatory: true,
        status: 'active',
      });
    }
  }

  // Layer 3: Communication Purposes (6 canonical purposes when referenced)
  for (const purpose of ALL_COMMUNICATION_PURPOSES) {
    if (
      !filteredBindings.some(
        (b) => b.primaryPurpose === purpose || b.secondaryPurposes.includes(purpose),
      )
    ) {
      continue;
    }
    nodes.set(`atlas-purpose-${purpose}`, {
      id: `atlas-purpose-${purpose}`,
      layerIndex: 3,
      kind: 'communication-purpose',
      label: purpose.charAt(0).toUpperCase() + purpose.slice(1),
      subtitle: 'Narrative Function',
      statusBadge: `${filteredBindings.filter((b) => b.primaryPurpose === purpose).length} primary`,
      statusTone: 'info',
      linkedBindingId: null,
      linkedVariantId: null,
      linkedDestinationId: null,
      hasMissingObligation: false,
      hasStaleDependency: false,
    });
  }

  // Layer 2 (Version-Pinned Bindings), Layer 4 (Destinations) & Layer 5 (Distribution Intents)
  for (const b of filteredBindings) {
    const elig = input.bindingEligibilities.get(b.revisionId) ?? 'unknown';
    const integ = input.integrityOutcomes.get(b.revisionId) ?? 'unknown';
    const isStale = input.staleBindingRefs.has(b.revisionId);
    const bindNodeId = `atlas-bind-${b.revisionId}`;
    const dest = input.v28Destinations.find((d) => d.id === b.destinationChannelRef);

    nodes.set(bindNodeId, {
      id: bindNodeId,
      layerIndex: 2,
      kind: 'destination-binding',
      label: `${b.id} (${b.waveRef ?? 'Unwaved'})`,
      subtitle: `${b.intendedDeliveryMode} · rev: ${b.reviewState}`,
      statusBadge: `${elig} · ${b.reviewState}`,
      statusTone:
        elig === 'blocked' || integ === 'block'
          ? 'block'
          : elig === 'eligible' && b.reviewState === 'approved'
            ? 'pass'
            : 'warn',
      linkedBindingId: b.revisionId,
      linkedVariantId: b.contentVariantRevisionRef,
      linkedDestinationId: b.destinationChannelRef,
      hasMissingObligation: integ === 'block',
      hasStaleDependency: isStale,
    });

    const varNodeId = `atlas-var-${b.contentVariantRevisionRef}`;
    if (nodes.has(varNodeId)) {
      edges.push({
        id: `edge-var-bind-${b.revisionId}`,
        fromNodeId: varNodeId,
        toNodeId: bindNodeId,
        relationship: 'assigned-to',
        label: b.locale,
        mandatory: true,
        status: elig === 'blocked' ? 'blocked' : 'active',
      });
    }

    const purpNodeId = `atlas-purpose-${b.primaryPurpose}`;
    if (nodes.has(purpNodeId)) {
      edges.push({
        id: `edge-bind-purp-${b.revisionId}`,
        fromNodeId: bindNodeId,
        toNodeId: purpNodeId,
        relationship: 'serves-purpose',
        label: b.primaryPurpose,
        mandatory: true,
        status: 'active',
      });
    }

    const destNodeId = `atlas-dest-${b.destinationChannelRef}`;
    if (!nodes.has(destNodeId)) {
      nodes.set(destNodeId, {
        id: destNodeId,
        layerIndex: 4,
        kind: 'channel-destination',
        label: dest ? `${dest.v28Code} · ${dest.displayName}` : b.destinationChannelRef,
        subtitle: dest ? `${dest.platformRef} · ${dest.preferredDeliveryMode}` : 'Destination',
        statusBadge: dest?.identityStatus ?? 'unknown',
        statusTone: dest?.identityStatus === 'verified' ? 'pass' : 'warn',
        linkedBindingId: b.revisionId,
        linkedVariantId: null,
        linkedDestinationId: b.destinationChannelRef,
        hasMissingObligation: false,
        hasStaleDependency: false,
      });
    }

    if (nodes.has(purpNodeId)) {
      edges.push({
        id: `edge-purp-dest-${b.revisionId}`,
        fromNodeId: purpNodeId,
        toNodeId: destNodeId,
        relationship: 'assigned-to',
        label: b.platformFormatRef,
        mandatory: true,
        status: elig === 'blocked' ? 'blocked' : elig === 'conditional' ? 'conditional' : 'active',
      });
    }

    const matchingIntents = input.intents.filter(
      (i) => i.destinationBindingRevisionRef === b.revisionId,
    );
    for (const intent of matchingIntents) {
      const lifecycle = deriveIntentLifecycle({
        intentId: intent.id,
        events: input.intentEvents,
      });
      const intentNodeId = `atlas-intent-${intent.id}`;
      nodes.set(intentNodeId, {
        id: intentNodeId,
        layerIndex: 5,
        kind: 'distribution-intent',
        label: intent.id,
        subtitle: `${intent.readiness}`,
        statusBadge: String(lifecycle),
        statusTone:
          lifecycle === 'invalidated' ? 'block' : lifecycle === 'acknowledged' ? 'pass' : 'info',
        linkedBindingId: b.revisionId,
        linkedVariantId: b.contentVariantRevisionRef,
        linkedDestinationId: b.destinationChannelRef,
        hasMissingObligation: false,
        hasStaleDependency: lifecycle === 'invalidated',
      });
      edges.push({
        id: `edge-dest-intent-${intent.id}`,
        fromNodeId: destNodeId,
        toNodeId: intentNodeId,
        relationship: 'directs-to',
        label: String(lifecycle),
        mandatory: true,
        status: lifecycle === 'invalidated' ? 'blocked' : 'active',
      });
    }
  }

  return {
    nodes: [...nodes.values()],
    edges,
  };
}
