import type {
  AssetProvenance,
  AssetUsageContext,
  LicenseRecord,
  RightsEvaluation,
  RightsStatus,
} from './models.ts';

function normalizeToken(value: string | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

function isDateExpired(expiresAt: string | undefined, evaluationDate: string): boolean {
  if (!expiresAt) return false;
  return expiresAt.slice(0, 10) < evaluationDate.slice(0, 10);
}

function isBeforeValidFrom(validFrom: string | undefined, evaluationDate: string): boolean {
  if (!validFrom) return false;
  return evaluationDate.slice(0, 10) < validFrom.slice(0, 10);
}

/**
 * Evaluates contextual rights strictly for the supplied AssetUsageContext.
 * Library records rights and contextual eligibility; Readiness remains responsible for publication authorization.
 */
export function evaluateRightsContext(
  context: AssetUsageContext,
  licenses: readonly LicenseRecord[],
  provenance?: AssetProvenance,
): RightsEvaluation {
  const applicable = licenses.filter(
    (l) =>
      l.assetId === context.assetId &&
      (!l.assetVersionId || l.assetVersionId === context.assetVersionId),
  );

  if (applicable.length === 0) {
    const reasons = [
      'No license or clearance record is attached for this asset/version in Library.',
    ];
    if (provenance && provenance.originKind !== 'human-created') {
      reasons.push(
        `Provenance is "${provenance.originKind}"; generated or synthetic origin does not automatically grant usage rights.`,
      );
    }
    return {
      context,
      status: 'UNKNOWN',
      applicableRightsRecordIds: [],
      reasons,
      restrictions: ['Rights clearance missing — treat as UNKNOWN until documented.'],
      requiresReview: true,
    };
  }

  const ids = applicable.map((l) => l.id);
  const allRestrictions = [...new Set(applicable.flatMap((l) => l.restrictions))];
  const intended = normalizeToken(context.intendedUse);
  const platform = normalizeToken(context.platform);
  const territory = normalizeToken(context.territory);

  // Check if all applicable records are expired
  const nonExpired = applicable.filter((l) => !isDateExpired(l.expiresAt, context.evaluationDate));
  if (nonExpired.length === 0) {
    return {
      context,
      status: 'EXPIRED',
      applicableRightsRecordIds: ids,
      reasons: [
        `Applicable license expired (${applicable.map((l) => l.expiresAt).join(', ')}) relative to evaluation date ${context.evaluationDate}.`,
      ],
      restrictions: allRestrictions,
      requiresReview: true,
    };
  }

  // Evaluate each active record against context
  const restrictionReasons: string[] = [];
  const documentedReasons: string[] = [];
  const clearedRecords: LicenseRecord[] = [];

  for (const record of nonExpired) {
    if (isBeforeValidFrom(record.validFrom, context.evaluationDate)) {
      restrictionReasons.push(
        `License "${record.licenseType}" is not yet effective until ${record.validFrom}.`,
      );
      continue;
    }

    if (context.commercialUse && record.commercialAllowed === false) {
      restrictionReasons.push(
        `Commercial use is prohibited under "${record.licenseType}" (${record.restrictions[0] ?? 'non-commercial scope'}).`,
      );
      continue;
    }

    const scopes = record.allowedScopes.map(normalizeToken);
    const platforms = (record.allowedPlatforms ?? []).map(normalizeToken);
    const territories = (record.allowedTerritories ?? []).map(normalizeToken);

    const scopeMatches =
      scopes.includes('all') ||
      scopes.includes('global') ||
      (intended.length > 0 && scopes.some((s) => intended.includes(s) || s.includes(intended)));

    const platformMatches =
      platforms.length === 0 ||
      platforms.includes('all') ||
      !platform ||
      platforms.some((p) => platform.includes(p) || p.includes(platform));

    const territoryMatches =
      territories.length === 0 ||
      territories.includes('global') ||
      territories.includes('worldwide') ||
      !territory ||
      territories.some((t) => territory.includes(t) || t.includes(territory));

    if (record.documentationOnly) {
      documentedReasons.push(
        `License "${record.licenseType}" is documented on file, but contextual usage for "${context.intendedUse}" still requires clearance review.`,
      );
      continue;
    }

    if (!scopeMatches || !platformMatches || !territoryMatches) {
      const mismatchParts: string[] = [];
      if (!scopeMatches) mismatchParts.push(`intended use "${context.intendedUse}"`);
      if (!platformMatches) mismatchParts.push(`platform "${context.platform}"`);
      if (!territoryMatches) mismatchParts.push(`territory "${context.territory}"`);
      restrictionReasons.push(
        `"${record.licenseType}" does not cover ${mismatchParts.join(', ')} (allowed scopes: ${record.allowedScopes.join(', ') || 'none'}).`,
      );
      continue;
    }

    if (
      provenance &&
      (provenance.originKind === 'ai-generated' ||
        provenance.originKind === 'synthetic-reconstruction') &&
      context.commercialUse &&
      !record.proofRef
    ) {
      documentedReasons.push(
        `Generated/synthetic provenance ("${provenance.originKind}") requires documented commercial proof reference before commercial clearance.`,
      );
      continue;
    }

    clearedRecords.push(record);
  }

  let status: RightsStatus;
  let reasons: string[];
  let requiresReview: boolean;

  if (clearedRecords.length > 0) {
    status = 'CLEARED_FOR_USE';
    reasons = [
      `Cleared for "${context.intendedUse}"${context.platform ? ` on ${context.platform}` : ''}${context.territory ? ` (${context.territory})` : ''} under ${clearedRecords.map((r) => r.licenseType).join(', ')}.`,
      'Note: Library tracks asset-level contextual rights only; Readiness owns project publication authorization.',
    ];
    requiresReview = allRestrictions.length > 0;
  } else if (restrictionReasons.length > 0) {
    status = 'RESTRICTED';
    reasons = restrictionReasons;
    requiresReview = true;
  } else {
    status = 'DOCUMENTED';
    reasons =
      documentedReasons.length > 0
        ? documentedReasons
        : ['License documentation exists, but this usage context remains unresolved.'];
    requiresReview = true;
  }

  return {
    context,
    status,
    applicableRightsRecordIds: ids,
    reasons,
    restrictions: allRestrictions,
    requiresReview,
  };
}

export function getDefaultRightsContext(
  workspaceId: string,
  projectId: string,
  assetId: string,
  assetVersionId: string,
  overrides?: Partial<AssetUsageContext>,
): AssetUsageContext {
  return {
    workspaceId,
    projectId,
    assetId,
    assetVersionId,
    intendedUse: overrides?.intendedUse ?? 'editorial-documentary',
    platform: overrides?.platform ?? 'YouTube / Streaming',
    territory: overrides?.territory ?? 'Global',
    commercialUse: overrides?.commercialUse ?? true,
    evaluationDate: overrides?.evaluationDate ?? '2026-11-24',
  };
}
