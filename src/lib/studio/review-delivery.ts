// Pure TypeScript Document & Artifact Version Comparison, Evidence-Backed Quality Control,
// Delivery Eligibility, Universal Creative Handoff Manifest, Library Registration & Security Import Services.

import type {
  AssetVersionRef,
  CreativeHandoffManifest,
  DocumentSnapshot,
  ID,
  LibraryRegistrationRequest,
  QualityCheckResult,
  RevisionRef,
  StudioArtifactCandidate,
  StudioAuthorization,
  StudioReviewFinding,
} from './domain.ts';

export function compareDocumentRevisions(
  before: DocumentSnapshot,
  after: DocumentSnapshot,
): {
  beforeRevisionId: ID;
  afterRevisionId: ID;
  durationDeltaFrames: number;
  changedParameterKeys: readonly {
    key: string;
    before: string | number | boolean | undefined;
    after: string | number | boolean | undefined;
  }[];
  addedAssetIds: readonly ID[];
  removedAssetIds: readonly ID[];
  offlineMediaChanged: boolean;
} {
  const allParamKeys = new Set([
    ...Object.keys(before.appliedParameters),
    ...Object.keys(after.appliedParameters),
  ]);
  const changedParameterKeys: {
    key: string;
    before: string | number | boolean | undefined;
    after: string | number | boolean | undefined;
  }[] = [];

  for (const key of allParamKeys) {
    if (before.appliedParameters[key] !== after.appliedParameters[key]) {
      changedParameterKeys.push({
        key,
        before: before.appliedParameters[key],
        after: after.appliedParameters[key],
      });
    }
  }

  const beforeAssets = new Set(before.boundAssetIds);
  const afterAssets = new Set(after.boundAssetIds);

  return {
    beforeRevisionId: before.revisionId,
    afterRevisionId: after.revisionId,
    durationDeltaFrames: after.durationFrames - before.durationFrames,
    changedParameterKeys,
    addedAssetIds: after.boundAssetIds.filter((id) => !beforeAssets.has(id)),
    removedAssetIds: before.boundAssetIds.filter((id) => !afterAssets.has(id)),
    offlineMediaChanged: before.offlineMediaState !== after.offlineMediaState,
  };
}

export function compareArtifactVersions(
  older: StudioArtifactCandidate,
  newer: StudioArtifactCandidate,
): {
  olderId: ID;
  newerId: ID;
  inheritsPreviousApproval: false;
  durationDeltaFrames: number;
  resolutionChanged: boolean;
  offlineMediaResolved: boolean;
  captionsChanged: boolean;
  summaryNotes: readonly string[];
} {
  const notes: string[] = [
    `Compared ${older.versionLabel} (${older.sourceDocumentRevisionRef.revisionId}) → ${newer.versionLabel} (${newer.sourceDocumentRevisionRef.revisionId}).`,
    'Newer candidate versions never inherit prior creative approvals automatically (Scenario H).',
  ];
  if (older.technicalMeta.hasOfflineMedia && !newer.technicalMeta.hasOfflineMedia) {
    notes.push('Offline media placeholder present in older version is resolved in newer version.');
  }
  return {
    olderId: older.id,
    newerId: newer.id,
    inheritsPreviousApproval: false,
    durationDeltaFrames: newer.technicalMeta.durationFrames - older.technicalMeta.durationFrames,
    resolutionChanged: older.technicalMeta.resolution !== newer.technicalMeta.resolution,
    offlineMediaResolved:
      older.technicalMeta.hasOfflineMedia && !newer.technicalMeta.hasOfflineMedia,
    captionsChanged: older.technicalMeta.hasCaptionsTrack !== newer.technicalMeta.hasCaptionsTrack,
    summaryNotes: notes,
  };
}

export function evaluateQualityChecks(
  candidate: StudioArtifactCandidate,
  checks: readonly QualityCheckResult[],
): {
  allRequiredPassed: boolean;
  failedCheckIds: readonly ID[];
  untestedCheckIds: readonly ID[];
  missingEvidenceCheckIds: readonly ID[];
  blockingFindings: readonly string[];
} {
  const relevant = checks.filter(
    (c) =>
      c.artifactRevisionRef.entityId === candidate.id &&
      c.artifactRevisionRef.revisionId === candidate.versionLabel,
  );

  const failedCheckIds: ID[] = [];
  const untestedCheckIds: ID[] = [];
  const missingEvidenceCheckIds: ID[] = [];
  const blockingFindings: string[] = [];

  if (candidate.technicalMeta.hasOfflineMedia) {
    blockingFindings.push(
      `Candidate "${candidate.versionLabel}" contains unresolved offline media.`,
    );
  }
  if (candidate.technicalMeta.hasPlaceholders) {
    blockingFindings.push(
      `Candidate "${candidate.versionLabel}" contains unpermitted placeholder media.`,
    );
  }
  if (!candidate.technicalMeta.hasCaptionsTrack) {
    blockingFindings.push(
      `Candidate "${candidate.versionLabel}" is missing required accessibility captions track.`,
    );
  }

  if (relevant.length === 0) {
    blockingFindings.push(
      `Zero QualityCheckResult records exist for exact candidate revision ${candidate.id}@${candidate.versionLabel}.`,
    );
  }

  for (const qc of relevant) {
    if (qc.outcome === 'not-applicable') continue;
    if (qc.outcome === 'fail') {
      failedCheckIds.push(qc.id);
      blockingFindings.push(`[${qc.label}] Failed: ${qc.findings.join('; ') || 'QC failure'}.`);
    } else if (qc.outcome === 'not-tested' || qc.outcome === 'unknown') {
      untestedCheckIds.push(qc.id);
      blockingFindings.push(`[${qc.label}] Outcome is "${qc.outcome}".`);
    } else if (qc.outcome === 'pass' && qc.evidenceRefs.length === 0) {
      missingEvidenceCheckIds.push(qc.id);
      blockingFindings.push(`[${qc.label}] Reported "pass" without supporting evidenceRefs.`);
    }
  }

  const allRequiredPassed =
    relevant.length > 0 &&
    failedCheckIds.length === 0 &&
    untestedCheckIds.length === 0 &&
    missingEvidenceCheckIds.length === 0 &&
    blockingFindings.length === 0;

  return {
    allRequiredPassed,
    failedCheckIds,
    untestedCheckIds,
    missingEvidenceCheckIds,
    blockingFindings,
  };
}

export function evaluateDeliveryEligibility(input: {
  candidate: StudioArtifactCandidate;
  qualityChecks: readonly QualityCheckResult[];
  reviewFindings: readonly StudioReviewFinding[];
  authorizations: readonly StudioAuthorization[];
  readinessGateApproved: boolean;
}): {
  eligible: boolean;
  exportSucceeded: true;
  technicalQcPassed: boolean;
  creativeReviewApproved: boolean;
  rightsCleared: boolean;
  registeredAssetExists: boolean;
  readinessSatisfied: boolean;
  blockingReasons: readonly string[];
} {
  const blocking: string[] = [];
  const cand = input.candidate;

  const qcEval = evaluateQualityChecks(cand, input.qualityChecks);
  if (!qcEval.allRequiredPassed) {
    blocking.push(...qcEval.blockingFindings);
  }

  const candFindings = input.reviewFindings.filter(
    (f) =>
      f.artifactRevisionRef.entityId === cand.id &&
      f.artifactRevisionRef.revisionId === cand.versionLabel,
  );

  for (const f of candFindings) {
    if (f.resolutionState === 'resolved') continue;
    if (f.resolutionState === 'accepted-exception') {
      if (!f.waivableByPolicy || f.layer === 'rights' || f.severity === 'blocking') {
        blocking.push(
          `Non-waivable ${f.layer} finding ("${f.message}") cannot be bypassed via accepted-exception.`,
        );
      }
      continue;
    }
    if (f.severity === 'blocking') {
      blocking.push(`Open blocking ${f.layer} finding: ${f.message}`);
    }
  }

  const creativeApprovalAuth = input.authorizations.find(
    (a) =>
      a.stage === 'artifact-creative-approval' &&
      a.proposalRevisionId === `${cand.id}@${cand.versionLabel}` &&
      a.state === 'approved',
  );
  const creativeReviewApproved = cand.reviewState === 'approved' && Boolean(creativeApprovalAuth);
  if (!creativeReviewApproved) {
    blocking.push(
      `Candidate ${cand.id}@${cand.versionLabel} lacks current human Artifact Creative Approval (reviewState: "${cand.reviewState}").`,
    );
  }

  const rightsCleared =
    cand.sourceAssetRefs.every((a) => !a.rightsStatus || a.rightsStatus === 'CLEARED_FOR_USE') &&
    !candFindings.some((f) => f.layer === 'rights' && f.resolutionState !== 'resolved');
  if (!rightsCleared) {
    blocking.push('Asset or template rights remain unresolved or restricted.');
  }

  const registeredAssetExists =
    cand.registrationState === 'simulated-registered' && Boolean(cand.registeredAssetRef);
  if (!registeredAssetExists) {
    blocking.push(
      'Candidate must have a Library-confirmed registered asset reference before delivery handoff to Channels.',
    );
  }

  if (!input.readinessGateApproved) {
    blocking.push('Applicable Pre-Production Readiness gate authorization is missing or stale.');
  }

  return {
    eligible: blocking.length === 0,
    exportSucceeded: true,
    technicalQcPassed: qcEval.allRequiredPassed,
    creativeReviewApproved,
    rightsCleared,
    registeredAssetExists,
    readinessSatisfied: input.readinessGateApproved,
    blockingReasons: blocking,
  };
}

export function buildRegistrationProposal(input: {
  candidate: StudioArtifactCandidate;
  authorizations: readonly StudioAuthorization[];
  simulateLibraryConfirmation?: boolean;
}): LibraryRegistrationRequest {
  const blocking: string[] = [];

  if (input.candidate.reviewState !== 'approved') {
    blocking.push(
      `Candidate "${input.candidate.versionLabel}" must pass Artifact Creative Approval before Library registration (current: "${input.candidate.reviewState}").`,
    );
  }
  if (
    input.candidate.technicalMeta.hasOfflineMedia ||
    input.candidate.technicalMeta.hasPlaceholders
  ) {
    blocking.push(
      'Candidates containing offline media or placeholders cannot be registered as master assets.',
    );
  }

  const regAuth = input.authorizations.find(
    (a) =>
      a.stage === 'registration-authorization' &&
      a.proposalRevisionId === `${input.candidate.id}@${input.candidate.versionLabel}` &&
      a.state === 'approved',
  );
  if (!regAuth) {
    blocking.push(
      `Explicit Registration Authorization is required for ${input.candidate.id}@${input.candidate.versionLabel}.`,
    );
  }

  const ok = blocking.length === 0 && Boolean(regAuth);
  const registeredAssetRef: AssetVersionRef | undefined =
    ok && input.simulateLibraryConfirmation
      ? {
          assetId: `LIB-STUDIO-${input.candidate.id.toUpperCase()}`,
          assetVersionId: `${input.candidate.versionLabel}-reg`,
          workspaceId: input.candidate.workspaceId,
          projectId: input.candidate.projectId,
          mediaType: input.candidate.mediaType === 'document' ? 'video' : input.candidate.mediaType,
          rightsStatus: 'CLEARED_FOR_USE',
        }
      : undefined;

  return {
    id: `lib-reg-${input.candidate.id}`,
    workspaceId: input.candidate.workspaceId,
    projectId: input.candidate.projectId,
    candidateArtifactId: input.candidate.id,
    authorizationId: regAuth?.id ?? 'unapproved',
    proposedAssetName: `${input.candidate.title} (${input.candidate.versionLabel})`,
    mediaType: input.candidate.mediaType,
    sourceDocumentRevisionRef: input.candidate.sourceDocumentRevisionRef,
    status: !ok
      ? 'blocked'
      : input.simulateLibraryConfirmation
        ? 'simulated-registered'
        : 'requested',
    ...(registeredAssetRef ? { registeredAssetRef } : {}),
    blockingReasons: blocking,
    simulation: true,
  };
}

export function buildHandoffManifest(input: {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  workPackageRef?: RevisionRef;
  deliverableRef?: RevisionRef;
  scriptRefs: readonly RevisionRef[];
  sceneRefs: readonly RevisionRef[];
  shotRefs: readonly RevisionRef[];
  assetRefs: readonly AssetVersionRef[];
  workflowRefs: readonly RevisionRef[];
  temporalBindingIds: readonly ID[];
  requiredCapabilityIds: readonly ID[];
  targetProviderId?: ID;
  targetDocumentBindingId?: ID;
  reviewReceiptRefs: readonly ID[];
  authorizationRefs: readonly ID[];
  limitations: readonly string[];
}): CreativeHandoffManifest {
  const blocking: string[] = [];

  for (const a of input.assetRefs) {
    if (a.workspaceId && a.workspaceId !== input.workspaceId) {
      blocking.push(
        `Asset "${a.assetId}" belongs to workspace "${a.workspaceId}", outside "${input.workspaceId}".`,
      );
    }
    if (a.rightsStatus === 'RESTRICTED' || a.rightsStatus === 'EXPIRED') {
      blocking.push(`Asset "${a.assetId}@${a.assetVersionId}" has ${a.rightsStatus} rights.`);
    }
  }
  for (const sc of input.sceneRefs) {
    if (sc.workspaceId && sc.workspaceId !== input.workspaceId) {
      blocking.push(`Scene "${sc.entityId}" violates workspace isolation.`);
    }
  }
  if (input.authorizationRefs.length === 0) {
    blocking.push('At least one active authorization reference is required for Studio handoff.');
  }

  return {
    id: input.id,
    revisionId: 'manifest-rev-1',
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    workPackageRef: input.workPackageRef,
    deliverableRef: input.deliverableRef,
    scriptRefs: input.scriptRefs,
    sceneRefs: input.sceneRefs,
    shotRefs: input.shotRefs,
    assetRefs: input.assetRefs,
    workflowRefs: input.workflowRefs,
    temporalBindingIds: input.temporalBindingIds,
    requiredCapabilityIds: input.requiredCapabilityIds,
    targetProviderId: input.targetProviderId,
    targetDocumentBindingId: input.targetDocumentBindingId,
    reviewReceiptRefs: input.reviewReceiptRefs,
    authorizationRefs: input.authorizationRefs,
    limitations: [
      ...input.limitations,
      'Frontend Simulation Only: no external project file was modified and real provider acceptance is not verified.',
    ],
    blockingReasons: blocking,
    simulation: true,
  };
}

const MAX_STUDIO_MANIFEST_BYTES = 196_608;
const MAX_STUDIO_MANIFEST_DEPTH = 12;

function checkDepth(val: unknown, depth = 0): number {
  if (depth > MAX_STUDIO_MANIFEST_DEPTH + 1 || val === null || typeof val !== 'object') {
    return depth;
  }
  const values = Array.isArray(val) ? val : Object.values(val as Record<string, unknown>);
  let max = depth + 1;
  for (const item of values) {
    max = Math.max(max, checkDepth(item, depth + 1));
    if (max > MAX_STUDIO_MANIFEST_DEPTH) return max;
  }
  return max;
}

export function validateDeclarativeStudioImport(
  rawJson: string,
  expectedWorkspaceId: ID,
  expectedProjectId: ID,
): { valid: boolean; errors: readonly string[]; manifest?: Record<string, unknown> } {
  const bytes = new TextEncoder().encode(rawJson).byteLength;
  if (bytes > MAX_STUDIO_MANIFEST_BYTES) {
    return {
      valid: false,
      errors: [`Manifest size (${bytes} bytes) exceeds ${MAX_STUDIO_MANIFEST_BYTES} bytes.`],
    };
  }
  if (
    /<script\b|\beval\s*\(|\bnew\s+Function\s*\(|powershell\s+-enc|cmd\.exe|\/bin\/sh|mcp[_-]?secret|sk-[A-Za-z0-9]{18,}|data:(?:video|audio|image)\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]{200,}|(?:^|[\\/])\.\.(?:[\\/]|$)/i.test(
      rawJson,
    )
  ) {
    return {
      valid: false,
      errors: [
        'Rejected untrusted manifest: contains executable expressions, shell commands, embedded credentials/MCP secrets, inline binary blobs, or path traversal.',
      ],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson) as unknown;
  } catch {
    return { valid: false, errors: ['Malformed JSON syntax.'] };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, errors: ['Manifest root must be a JSON object.'] };
  }
  if (checkDepth(parsed) > MAX_STUDIO_MANIFEST_DEPTH) {
    return { valid: false, errors: ['Manifest exceeds maximum permitted nesting depth.'] };
  }

  const obj = parsed as Record<string, unknown>;
  if (Array.isArray(obj.unauthorizedTools) && obj.unauthorizedTools.length > 0) {
    return { valid: false, errors: ['Unauthorized tool definitions are prohibited.'] };
  }
  if (obj.workspaceId !== expectedWorkspaceId || obj.projectId !== expectedProjectId) {
    return {
      valid: false,
      errors: [
        `Scope mismatch: manifest targets ${String(obj.workspaceId)}/${String(obj.projectId)}, expected ${expectedWorkspaceId}/${expectedProjectId}.`,
      ],
    };
  }

  return { valid: true, errors: [], manifest: obj };
}
