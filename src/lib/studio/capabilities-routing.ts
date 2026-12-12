// Pure TypeScript Studio Context, Document Scope, Capability Evidence, Routing,
// Temporal Frame Validation, and Editorial Interchange Compatibility Services.

import type {
  CapabilityEntry,
  CapabilityEvidence,
  CapabilityEvidenceLevel,
  CapabilityRouteCandidate,
  CapabilitySnapshot,
  CreativeSession,
  ExternalDocumentBinding,
  ID,
  InterchangeFinding,
  InterchangeFormat,
  ProviderDescriptor,
  ProviderInstallation,
  StudioSceneRecord,
  StudioTemporalReference,
} from './domain.ts';

export interface StudioContextResolution {
  valid: boolean;
  workspaceId: ID;
  projectId: ID;
  scene?: StudioSceneRecord;
  primaryBinding?: ExternalDocumentBinding;
  errors: readonly string[];
}

export interface CapabilityEvidenceEvaluation {
  capabilityId: ID;
  providerId: ID;
  documented: boolean;
  installationAvailable: boolean;
  sessionAvailable: boolean;
  capabilityVerified: boolean;
  highestEvidenceLevel: CapabilityEvidenceLevel;
  support: CapabilityEntry['support'];
  eligibleForSimulation: boolean;
  blockingReasons: readonly string[];
}

export function resolveStudioContext(input: {
  workspaceId: ID;
  projectId: ID;
  sceneId: ID;
  scenes: readonly StudioSceneRecord[];
  bindings: readonly ExternalDocumentBinding[];
}): StudioContextResolution {
  const errors: string[] = [];
  const scene = input.scenes.find(
    (s) =>
      s.id === input.sceneId &&
      s.workspaceId === input.workspaceId &&
      s.projectId === input.projectId,
  );
  if (!scene) {
    errors.push(
      `Scene "${input.sceneId}" does not exist in scope ${input.workspaceId}/${input.projectId}.`,
    );
    return {
      valid: false,
      workspaceId: input.workspaceId,
      projectId: input.projectId,
      errors,
    };
  }

  const primaryBinding = resolveDocumentBinding(
    scene.defaultDocumentBindingId,
    input.bindings,
    input.workspaceId,
    input.projectId,
  );
  if (!primaryBinding.valid) {
    errors.push(...primaryBinding.errors);
  }

  return {
    valid: errors.length === 0,
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    scene,
    primaryBinding: primaryBinding.binding,
    errors,
  };
}

export function validateDocumentScope(
  binding: ExternalDocumentBinding,
  expectedWorkspaceId: ID,
  expectedProjectId: ID,
): { valid: boolean; errors: readonly string[] } {
  const errors: string[] = [];
  if (binding.workspaceId !== expectedWorkspaceId) {
    errors.push(
      `Document binding "${binding.id}" belongs to workspace "${binding.workspaceId}", outside active workspace "${expectedWorkspaceId}".`,
    );
  }
  if (binding.projectId !== expectedProjectId) {
    errors.push(
      `Document binding "${binding.id}" belongs to project "${binding.projectId}", outside active project "${expectedProjectId}".`,
    );
  }
  if (!binding.canonicalDocumentId.trim() || !binding.nativeDocumentRef.trim()) {
    errors.push(
      `Document binding "${binding.id}" is missing canonicalDocumentId or nativeDocumentRef.`,
    );
  }
  if (
    /^([A-Za-z]:\\|\/Users\/|\/home\/|\/etc\/)/.test(binding.nativeDocumentRef) ||
    binding.nativeDocumentRef.includes('..')
  ) {
    errors.push(
      `Document binding "${binding.id}" uses an unsafe host path ("${binding.nativeDocumentRef}"); use opaque fixture refs.`,
    );
  }
  return { valid: errors.length === 0, errors };
}

export function resolveDocumentBinding(
  bindingId: ID,
  bindings: readonly ExternalDocumentBinding[],
  expectedWorkspaceId: ID,
  expectedProjectId: ID,
): { valid: boolean; binding?: ExternalDocumentBinding; errors: readonly string[] } {
  const found = bindings.find((b) => b.id === bindingId);
  if (!found) {
    return {
      valid: false,
      errors: [`Document binding "${bindingId}" was not found.`],
    };
  }
  const scope = validateDocumentScope(found, expectedWorkspaceId, expectedProjectId);
  if (!scope.valid) {
    return { valid: false, errors: scope.errors };
  }
  return { valid: true, binding: found, errors: [] };
}

const EVIDENCE_RANK: Readonly<Record<CapabilityEvidenceLevel, number>> = {
  unknown: 0,
  documented: 1,
  available: 2,
  verified: 3,
};

export function evaluateCapabilityEvidence(input: {
  provider: ProviderDescriptor;
  installation?: ProviderInstallation;
  session?: CreativeSession;
  snapshot?: CapabilitySnapshot;
  evidenceRecords: readonly CapabilityEvidence[];
  requiredCapabilityId: ID;
}): CapabilityEvidenceEvaluation {
  const blockingReasons: string[] = [];
  const capEntry = input.snapshot?.capabilities.find((c) => c.id === input.requiredCapabilityId);

  const matchedEvidence = (capEntry?.evidenceRefs ?? [])
    .map((id) => input.evidenceRecords.find((e) => e.id === id))
    .filter((e): e is CapabilityEvidence => Boolean(e));

  let highestLevel: CapabilityEvidenceLevel = 'unknown';
  for (const ev of matchedEvidence) {
    if (EVIDENCE_RANK[ev.level] > EVIDENCE_RANK[highestLevel]) {
      highestLevel = ev.level;
    }
  }
  if (highestLevel === 'unknown' && input.provider.documentationRefs.length > 0 && capEntry) {
    highestLevel = 'documented';
  }

  const documented = EVIDENCE_RANK[highestLevel] >= EVIDENCE_RANK.documented;
  const installationAvailable = input.installation?.availability === 'simulated-available';
  const sessionAvailable = input.session?.state === 'ready' || input.session?.state === 'active';
  // True non-simulated verification never exists in frontend-only fixtures unless explicitly non-simulated
  const capabilityVerified = matchedEvidence.some((e) => e.level === 'verified' && !e.simulation);

  if (!installationAvailable) {
    blockingReasons.push(
      `Provider "${input.provider.displayName}" installation is "${input.installation?.availability ?? 'missing'}".`,
    );
  }
  if (!sessionAvailable) {
    blockingReasons.push(
      `Provider "${input.provider.displayName}" does not have a ready/active session (current: "${input.session?.state ?? 'none'}").`,
    );
  }
  if (!capEntry || capEntry.support === 'unsupported' || capEntry.support === 'unknown') {
    blockingReasons.push(
      `Capability "${input.requiredCapabilityId}" is "${capEntry?.support ?? 'unlisted'}" on "${input.provider.displayName}".`,
    );
  }

  const support = capEntry?.support ?? 'unknown';
  const eligibleForSimulation =
    installationAvailable &&
    sessionAvailable &&
    (support === 'supported' || support === 'conditional');

  return {
    capabilityId: input.requiredCapabilityId,
    providerId: input.provider.id,
    documented,
    installationAvailable,
    sessionAvailable,
    capabilityVerified,
    highestEvidenceLevel: highestLevel,
    support,
    eligibleForSimulation,
    blockingReasons,
  };
}

export function resolveCapabilityRoutes(input: {
  requiredCapabilityId: ID;
  preferredProviderId?: ID;
  providers: readonly ProviderDescriptor[];
  installations: readonly ProviderInstallation[];
  sessions: readonly CreativeSession[];
  snapshots: readonly CapabilitySnapshot[];
  evidenceRecords: readonly CapabilityEvidence[];
  allowCloudOrExternal?: boolean;
}): readonly CapabilityRouteCandidate[] {
  const candidates: CapabilityRouteCandidate[] = [];

  for (const provider of input.providers) {
    const installation = input.installations.find((i) => i.providerId === provider.id);
    const session = input.sessions.find(
      (s) => s.providerId === provider.id && s.state !== 'closed',
    );
    const snapshot = input.snapshots.find((sn) => sn.providerId === provider.id);
    const capEntry = snapshot?.capabilities.find((c) => c.id === input.requiredCapabilityId);

    const evalRes = evaluateCapabilityEvidence({
      provider,
      installation,
      session,
      snapshot,
      evidenceRecords: input.evidenceRecords,
      requiredCapabilityId: input.requiredCapabilityId,
    });

    if (
      capEntry?.support === 'unsupported' ||
      (!capEntry && provider.id === input.preferredProviderId)
    ) {
      candidates.push({
        providerId: provider.id,
        capabilityId: input.requiredCapabilityId,
        suitability: 'blocked',
        reasons: [
          `${provider.displayName} does not support "${input.requiredCapabilityId}" (${capEntry?.limitations[0] ?? 'capability absent from snapshot'}).`,
        ],
        missingRequirements: evalRes.blockingReasons,
        evidenceRefs: capEntry?.evidenceRefs ?? [],
        manualGuidance: `Export plate/reference and perform "${input.requiredCapabilityId}" manually in a specialized application, or route to a candidate VFX/motion provider.`,
      });
      continue;
    }

    if (!capEntry) continue;

    if (evalRes.eligibleForSimulation && capEntry.support === 'supported') {
      candidates.push({
        providerId: provider.id,
        capabilityId: input.requiredCapabilityId,
        suitability: 'eligible-for-simulation',
        reasons: [
          `${provider.displayName} exposes simulated session & documented "${capEntry.label}" contract (live verification pending CIB gate).`,
        ],
        missingRequirements: [],
        evidenceRefs: capEntry.evidenceRefs,
        manualGuidance: `Manual fallback: perform "${capEntry.label}" directly in ${provider.displayName} and reconcile the saved document revision.`,
      });
    } else if (evalRes.eligibleForSimulation && capEntry.support === 'conditional') {
      candidates.push({
        providerId: provider.id,
        capabilityId: input.requiredCapabilityId,
        suitability: 'conditional',
        reasons: [
          `${provider.displayName} supports "${capEntry.label}" conditionally: ${capEntry.limitations.join('; ') || 'adapter constraints apply'}.`,
        ],
        missingRequirements: [],
        evidenceRefs: capEntry.evidenceRefs,
        manualGuidance: `Verify parameter compatibility or bake intermediate media before interchange.`,
      });
    } else if (
      installation?.availability === 'not-configured' ||
      installation?.availability === 'unavailable'
    ) {
      candidates.push({
        providerId: provider.id,
        capabilityId: input.requiredCapabilityId,
        suitability: 'manual-only',
        reasons: [
          `${provider.displayName} documents "${capEntry.label}", but installation is ${installation.availability}.`,
        ],
        missingRequirements: evalRes.blockingReasons,
        evidenceRefs: capEntry.evidenceRefs,
        manualGuidance: `Configure ${provider.displayName} locally or export stems/plates for manual external processing.`,
      });
    } else {
      candidates.push({
        providerId: provider.id,
        capabilityId: input.requiredCapabilityId,
        suitability: 'not-verified',
        reasons: [
          `${provider.displayName} is a ${provider.integrationPriority} candidate without an active session (${evalRes.blockingReasons[0] ?? 'session inactive'}).`,
        ],
        missingRequirements: evalRes.blockingReasons,
        evidenceRefs: capEntry.evidenceRefs,
        manualGuidance: `Connect simulated ${provider.displayName} session or use manual handoff package.`,
      });
    }
  }

  const rank: Record<CapabilityRouteCandidate['suitability'], number> = {
    'eligible-for-simulation': 0,
    conditional: 1,
    'not-verified': 2,
    'manual-only': 3,
    blocked: 4,
  };

  return candidates.sort((a, b) => {
    const prefA =
      a.providerId === input.preferredProviderId && a.suitability !== 'blocked' ? -1 : 0;
    const prefB =
      b.providerId === input.preferredProviderId && b.suitability !== 'blocked' ? -1 : 0;
    if (prefA !== prefB) return prefA - prefB;
    return rank[a.suitability] - rank[b.suitability];
  });
}

export function validateTemporalReference(ref: StudioTemporalReference): {
  valid: boolean;
  timecodeStart: string;
  timecodeEnd: string;
  errors: readonly string[];
} {
  const errors: string[] = [];
  const { startFrame, durationFrames, rate } = ref.range;

  if (!Number.isSafeInteger(startFrame) || startFrame < 0) {
    errors.push(`startFrame (${startFrame}) must be a non-negative safe integer.`);
  }
  if (!Number.isSafeInteger(durationFrames) || durationFrames <= 0) {
    errors.push(`durationFrames (${durationFrames}) must be a positive safe integer.`);
  }
  if (
    !Number.isSafeInteger(rate.numerator) ||
    rate.numerator <= 0 ||
    !Number.isSafeInteger(rate.denominator) ||
    rate.denominator <= 0
  ) {
    errors.push(
      `Rational frame rate (${rate.numerator}/${rate.denominator}) must have positive integer numerator and denominator.`,
    );
  }
  if (
    rate.dropFrame &&
    !(rate.numerator === 30000 && rate.denominator === 1001) &&
    !(rate.numerator === 60000 && rate.denominator === 1001)
  ) {
    errors.push(
      `Drop-frame timecode is valid only for 29.97 (30000/1001) or 59.94 (60000/1001) rates, not ${rate.numerator}/${rate.denominator}.`,
    );
  }
  if (ref.timeDomain === 'sequence' && !ref.documentRevisionRef) {
    errors.push('Sequence-domain temporal references must pin a documentRevisionRef.');
  }

  const fps =
    rate.denominator > 0 ? Math.max(1, Math.round(rate.numerator / rate.denominator)) : 24;
  const formatTc = (frame: number) => {
    const safeF = Math.max(0, Math.trunc(frame));
    const ff = safeF % fps;
    const totalSec = Math.floor(safeF / fps);
    const ss = totalSec % 60;
    const mm = Math.floor(totalSec / 60) % 60;
    const hh = Math.floor(totalSec / 3600);
    const sep = rate.dropFrame ? ';' : ':';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(hh)}:${pad(mm)}:${pad(ss)}${sep}${pad(ff)}`;
  };

  return {
    valid: errors.length === 0,
    timecodeStart: formatTc(startFrame),
    timecodeEnd: formatTc(startFrame + Math.max(0, durationFrames)),
    errors,
  };
}

export function validateInterchangeCompatibility(input: {
  format: InterchangeFormat;
  usesNestedCompositions: boolean;
  usesProviderSpecificColorGrade: boolean;
  usesBezierMotionCurves: boolean;
  usesDynamicDataCharts: boolean;
  usesStyledRtlCaptions: boolean;
}): readonly InterchangeFinding[] {
  const findings: InterchangeFinding[] = [];

  if (input.format === 'native-project') {
    findings.push({
      featureId: 'feat-native-fidelity',
      featureLabel: 'Native Document Fidelity',
      support: 'preserved',
      message:
        'Native project reference preserves provider-specific parameters within the same provider version.',
      recommendedAlternative:
        'Pin exact provider version and archive rendered reference alongside project.',
      verification: 'fixture-only',
    });
    return findings;
  }

  if (input.format === 'rendered-master') {
    findings.push({
      featureId: 'feat-baked-master',
      featureLabel: 'Baked Visual & Audio Pixels/Samples',
      support: 'requires-bake',
      message:
        'Rendered master preserves visual/audio appearance but flattens editable cuts, keyframes, and live text.',
      recommendedAlternative:
        'Retain native source project alongside registered Library master asset.',
      verification: 'fixture-only',
    });
    return findings;
  }

  // Timeline interchange formats: opentimelineio, aaf, fcpxml, audio-stems
  findings.push({
    featureId: 'feat-cuts-trims',
    featureLabel: 'Primary Clip Cuts & Rational Frame Ranges',
    support: input.format === 'audio-stems' ? 'lost' : 'preserved',
    message:
      input.format === 'audio-stems'
        ? 'Audio stems flatten clip boundaries per bus.'
        : `${input.format.toUpperCase()} transfers basic clip trims and sequence timing (unverified with live FilmCraft exporter).`,
    recommendedAlternative: 'Verify timecode start/end frames after import.',
    verification: 'not-verified',
  });

  if (input.usesProviderSpecificColorGrade) {
    findings.push({
      featureId: 'feat-color-nodes',
      featureLabel: 'Provider-Specific Color Grade Nodes',
      support: 'lost',
      message: `${input.format.toUpperCase()} drops proprietary color wheels/curves beyond basic ASC CDL metadata.`,
      recommendedAlternative:
        'Export a 3D LUT or render graded intermediate plates and reference via Library.',
      verification: 'not-verified',
    });
  }

  if (input.usesBezierMotionCurves) {
    findings.push({
      featureId: 'feat-motion-curves',
      featureLabel: 'Custom Bezier Easing & Push-In Curves',
      support: input.format === 'fcpxml' ? 'transformed' : 'lost',
      message: `${input.format.toUpperCase()} either linearizes or drops custom keyframe tangents.`,
      recommendedAlternative:
        'Bake motion composition or reconstruct easing in target motion provider.',
      verification: 'not-verified',
    });
  }

  if (input.usesDynamicDataCharts || input.usesNestedCompositions) {
    findings.push({
      featureId: 'feat-dynamic-graphics',
      featureLabel: 'Dynamic Data Charts & Parameterized Templates',
      support: 'requires-bake',
      message: `${input.format.toUpperCase()} cannot execute VAS/Studio live data-chart schemas.`,
      recommendedAlternative:
        'Render alpha-channel graphic overlay or keep native composition project.',
      verification: 'not-verified',
    });
  }

  if (input.usesStyledRtlCaptions) {
    findings.push({
      featureId: 'feat-rtl-captions',
      featureLabel: 'Styled Bilingual EN/AR Captions',
      support: input.format === 'aaf' || input.format === 'opentimelineio' ? 'lost' : 'transformed',
      message: `${input.format.toUpperCase()} does not reliably preserve RTL typography shaping and brand-locked caption styling.`,
      recommendedAlternative: 'Deliver sidecar SRT/VTT + Templates V7 caption style manifest.',
      verification: 'not-verified',
    });
  }

  return findings;
}
