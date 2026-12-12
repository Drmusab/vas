// VAS Analyze — Learning V19 Pure TypeScript Engines & Validators (Section 34)
// Strictly deterministic, side-effect-free knowledge governance, workspace isolation,
// applicability evaluation, contextual retrieval, playbook dependency, transfer, and impact engines.

import type {
  ApplicabilityAssessment,
  ApplicabilityCondition,
  ApplicationAttributionKind,
  ContradictionResolutionAction,
  ContradictionResolutionReceipt,
  ContextField,
  ContextPacketLesson,
  ContentFormat,
  CreativePlaybookRevision,
  CreativeTaskContext,
  ExcludedAccessibleLessonNote,
  ID,
  KnowledgeContextPacket,
  KnowledgeGovernanceEvent,
  KnowledgeHealthInspection,
  KnowledgeMaintenanceDebtSummary,
  KnowledgeRelation,
  KnowledgeRetrievalRequest,
  KnowledgeReviewDecision,
  KnowledgeReviewReceipt,
  KnowledgeScope,
  KnowledgeSharingGrant,
  LearningApplicabilityEnvelope,
  LearningApplication,
  LearningCandidate,
  LearningContradiction,
  LearningEvidenceRef,
  LearningIdentityRecord,
  LearningLifecycle,
  LearningRecord,
  LearningRecordStatus,
  LearningRevision,
  LearningTransferRequest,
  PlaybookEntry,
  PromotionGateEvaluation,
  RatioMetricWithDenominator,
  RetrievalEligibilityState,
  RevalidationRequest,
  ReviewFreshnessState,
  RevisionRef,
  SanitizedConsumerApplicabilityResult,
  TransferWorkspaceDescriptor,
} from './domain.ts';

const MS_PER_DAY = 86_400_000;

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(value: string): readonly string[] {
  const stop = new Set([
    'the',
    'and',
    'for',
    'with',
    'that',
    'this',
    'from',
    'when',
    'into',
    'than',
    'over',
    'under',
    'may',
    'can',
    'are',
    'was',
  ]);
  return normalizeText(value)
    .split(' ')
    .filter((tok) => tok.length >= 3 && !stop.has(tok));
}

function jaccardOverlap(a: readonly string[], b: readonly string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let inter = 0;
  for (const tok of setA) {
    if (setB.has(tok)) inter += 1;
  }
  const union = setA.size + setB.size - inter;
  return union > 0 ? Math.round((inter / union) * 1000) / 1000 : 0;
}

// ============================================================================
// 1. CANDIDATE INTAKE & DEDUPLICATION (Sections 10, 20 & 34)
// ============================================================================

export function normalizeCandidate(candidate: LearningCandidate): LearningCandidate {
  return {
    ...candidate,
    title: candidate.title.trim(),
    proposedStatement: candidate.proposedStatement.trim(),
    proposedGuidance: candidate.proposedGuidance.trim(),
    originalObservation: candidate.originalObservation.trim(),
    evidenceRefs: [...new Set(candidate.evidenceRefs)],
    counterEvidenceRefs: [...new Set(candidate.counterEvidenceRefs)],
  };
}

export function validateSourceRevision(candidate: LearningCandidate): {
  status: 'ok' | 'stale-source' | 'withdrawn-source';
  explanation: string;
} {
  if (candidate.sourceWithdrawn) {
    return {
      status: 'withdrawn-source',
      explanation: `Source finding "${candidate.sourceRef.entityId}" was withdrawn in ${candidate.sourceModule} and cannot ground new knowledge.`,
    };
  }
  if (candidate.sourceRef.revisionId !== candidate.currentCanonicalSourceRevisionId) {
    return {
      status: 'stale-source',
      explanation: `Candidate references ${candidate.sourceRef.entityId}@${candidate.sourceRef.revisionId}, whereas canonical revision is ${candidate.currentCanonicalSourceRevisionId}.`,
    };
  }
  return {
    status: 'ok',
    explanation: `Source ${candidate.sourceRef.entityId}@${candidate.sourceRef.revisionId} verified.`,
  };
}

export function validateLearningCandidate(input: {
  candidate: LearningCandidate;
  evidencePool: readonly LearningEvidenceRef[];
  identities: readonly LearningIdentityRecord[];
}): {
  valid: boolean;
  blockingReasons: readonly string[];
  warnings: readonly string[];
} {
  const c = normalizeCandidate(input.candidate);
  const blocking: string[] = [];
  const warnings: string[] = [];

  if (!c.title || !c.proposedStatement || !c.originalObservation) {
    blocking.push(
      'Candidate requires non-empty title, originalObservation, and proposedStatement.',
    );
  }
  if (c.isCompoundStatement) {
    blocking.push(
      'Proposed statement bundles multiple independent interventions; split into atomic Learning Candidates.',
    );
  }

  const empiricalRefs = c.evidenceRefs
    .map((id) => input.evidencePool.find((ev) => ev.id === id))
    .filter((ev): ev is LearningEvidenceRef => ev !== undefined && !ev.isAiGeneratedSummary);

  if (c.extractionOrigin === 'simulated-advisor' && empiricalRefs.length === 0) {
    blocking.push(
      'Simulated AI-extracted candidate lacks independent empirical evidence; AI recommendations never count as proof.',
    );
  } else if (empiricalRefs.length === 0) {
    warnings.push('Candidate currently has 0 traceable empirical evidence references.');
  }

  if (c.retestsRejectedLearningId) {
    const prior = input.identities.find((rec) => rec.id === c.retestsRejectedLearningId);
    if (prior && !c.changedContextJustification?.trim()) {
      blocking.push(
        `Previously rejected/retracted belief (${prior.id}) requires explicit changed-context or new-evidence justification before reconsideration.`,
      );
    }
  }

  return {
    valid: blocking.length === 0,
    blockingReasons: blocking,
    warnings,
  };
}

export interface DuplicateCandidateMatch {
  learningId: ID;
  revisionId: ID;
  title: string;
  matchReason: 'explicit-link' | 'shared-evidence-origin' | 'statement-token-overlap';
  tokenSimilarity: number;
  advisoryNote: string;
}

export function detectDuplicateCandidate(input: {
  candidate: LearningCandidate;
  revisions: readonly LearningRevision[];
  identities: readonly LearningIdentityRecord[];
  evidencePool: readonly LearningEvidenceRef[];
}): readonly DuplicateCandidateMatch[] {
  const matches: DuplicateCandidateMatch[] = [];
  const candTokens = tokenize(`${input.candidate.title} ${input.candidate.proposedStatement}`);

  const candOrigins = new Set<string>();
  for (const evId of input.candidate.evidenceRefs) {
    const ev = input.evidencePool.find((item) => item.id === evId);
    if (ev && !ev.isAiGeneratedSummary) {
      for (const orig of ev.originEvidenceIds) candOrigins.add(orig);
    }
  }

  for (const ident of input.identities) {
    if (ident.originWorkspaceId !== input.candidate.workspaceId) continue;
    if (ident.lifecycle === 'archived' || ident.lifecycle === 'superseded') continue;
    const rev = input.revisions.find((r) => r.id === ident.currentRevisionId);
    if (!rev) continue;

    if (input.candidate.duplicateOfLearningIds.includes(ident.id)) {
      matches.push({
        learningId: ident.id,
        revisionId: rev.id,
        title: rev.title,
        matchReason: 'explicit-link',
        tokenSimilarity: 1,
        advisoryNote: 'Candidate explicitly flagged as potential duplicate for human review.',
      });
      continue;
    }

    const revOrigins = new Set<string>();
    for (const evId of rev.evidenceRefs) {
      const ev = input.evidencePool.find((item) => item.id === evId);
      if (ev && !ev.isAiGeneratedSummary) {
        for (const orig of ev.originEvidenceIds) revOrigins.add(orig);
      }
    }
    let sharedOrigin = false;
    for (const orig of candOrigins) {
      if (revOrigins.has(orig) && rev.category === input.candidate.category) {
        sharedOrigin = true;
        break;
      }
    }

    const revTokens = tokenize(`${rev.title} ${rev.statement}`);
    const sim = jaccardOverlap(candTokens, revTokens);

    if (sharedOrigin || sim >= 0.38) {
      matches.push({
        learningId: ident.id,
        revisionId: rev.id,
        title: rev.title,
        matchReason: sharedOrigin ? 'shared-evidence-origin' : 'statement-token-overlap',
        tokenSimilarity: sim,
        advisoryNote:
          'Deterministic lexical/origin overlap only — human review required to verify semantic equivalence.',
      });
    }
  }

  return matches;
}

// ============================================================================
// 2. EVIDENCE INDEPENDENCE & INTERPRETATION GUARDS (Sections 14 & 34)
// ============================================================================

export function validateEvidenceReferences(input: {
  evidenceIds: readonly string[];
  evidencePool: readonly LearningEvidenceRef[];
}): {
  resolved: readonly LearningEvidenceRef[];
  empiricalSupporting: readonly LearningEvidenceRef[];
  empiricalContradicting: readonly LearningEvidenceRef[];
  empiricalInconclusive: readonly LearningEvidenceRef[];
  aiSummaryRefs: readonly LearningEvidenceRef[];
  missingIds: readonly string[];
} {
  const resolved: LearningEvidenceRef[] = [];
  const missingIds: string[] = [];

  for (const id of input.evidenceIds) {
    const found = input.evidencePool.find((ev) => ev.id === id);
    if (found) {
      resolved.push(found);
    } else {
      missingIds.push(id);
    }
  }

  const aiSummaryRefs = resolved.filter((ev) => Boolean(ev.isAiGeneratedSummary));
  const empirical = resolved.filter((ev) => !ev.isAiGeneratedSummary);

  return {
    resolved,
    empiricalSupporting: empirical.filter((ev) => ev.relation === 'supports'),
    empiricalContradicting: empirical.filter((ev) => ev.relation === 'contradicts'),
    empiricalInconclusive: empirical.filter((ev) => ev.relation === 'inconclusive'),
    aiSummaryRefs,
    missingIds,
  };
}

/**
 * Evidence Independence Guard (Section 14.4 & Fixture K):
 * Collapses multiple downstream summaries/retrospectives referencing the same underlying experiment/observation
 * so one study is never counted as 3 independent studies.
 */
export function groupSharedEvidenceOrigins(evidenceItems: readonly LearningEvidenceRef[]): {
  independentOriginIds: readonly string[];
  independentSupportingOriginIds: readonly string[];
  independentContradictingOriginIds: readonly string[];
  duplicateSummaryIds: readonly string[];
  originGroups: readonly {
    originId: string;
    referenceIds: readonly string[];
    includesAiSummary: boolean;
  }[];
} {
  const map = new Map<string, { refs: string[]; ai: boolean; relations: Set<string> }>();
  const duplicateSummaryIds: string[] = [];

  for (const ev of evidenceItems) {
    if (ev.isAiGeneratedSummary) {
      duplicateSummaryIds.push(ev.id);
    }
    const origins = ev.originEvidenceIds.length > 0 ? ev.originEvidenceIds : [ev.id];
    for (const orig of origins) {
      const entry = map.get(orig) ?? { refs: [], ai: false, relations: new Set<string>() };
      entry.refs.push(ev.id);
      if (ev.isAiGeneratedSummary) entry.ai = true;
      if (!ev.isAiGeneratedSummary && ev.integrity === 'available') {
        entry.relations.add(ev.relation);
      }
      map.set(orig, entry);
    }
  }

  const independentOriginIds: string[] = [];
  const independentSupportingOriginIds: string[] = [];
  const independentContradictingOriginIds: string[] = [];
  const originGroups: {
    originId: string;
    referenceIds: readonly string[];
    includesAiSummary: boolean;
  }[] = [];

  for (const [originId, group] of map.entries()) {
    const empiricalCount = group.refs.filter((refId) => {
      const item = evidenceItems.find((e) => e.id === refId);
      return item && !item.isAiGeneratedSummary;
    }).length;
    if (empiricalCount > 0) {
      independentOriginIds.push(originId);
    }
    if (group.relations.has('supports')) independentSupportingOriginIds.push(originId);
    if (group.relations.has('contradicts')) independentContradictingOriginIds.push(originId);
    if (group.refs.length > 1) {
      for (const dupId of group.refs.slice(1)) {
        if (!duplicateSummaryIds.includes(dupId)) duplicateSummaryIds.push(dupId);
      }
    }
    originGroups.push({
      originId,
      referenceIds: group.refs,
      includesAiSummary: group.ai,
    });
  }

  return {
    independentOriginIds,
    independentSupportingOriginIds,
    independentContradictingOriginIds,
    duplicateSummaryIds,
    originGroups,
  };
}

export function assessEvidenceIntegrity(
  evidenceItems: readonly LearningEvidenceRef[],
  missingIds: readonly string[] = [],
): 'sources-available' | 'stale-reference' | 'source-invalidated' | 'missing-sources' {
  const empirical = evidenceItems.filter((ev) => !ev.isAiGeneratedSummary);
  if (missingIds.length > 0 || empirical.length === 0) {
    return 'missing-sources';
  }
  if (
    empirical.some(
      (ev) =>
        ev.relation === 'supports' &&
        (ev.integrity === 'invalidated' || ev.reviewState === 'withdrawn'),
    )
  ) {
    return 'source-invalidated';
  }
  if (empirical.some((ev) => ev.integrity === 'stale' || ev.integrity === 'missing')) {
    return 'stale-reference';
  }
  return 'sources-available';
}

export function validatePermittedInterpretation(input: {
  claimsCausalEffect: boolean;
  supportingEvidence: readonly LearningEvidenceRef[];
}): {
  status: 'supported' | 'unsupported-causal-claim' | 'invalid-experiment-evidence';
  explanation: string;
} {
  const empirical = input.supportingEvidence.filter((ev) => !ev.isAiGeneratedSummary);
  if (
    empirical.some((ev) => ev.integrity === 'invalidated' || ev.permittedInterpretation === 'none')
  ) {
    return {
      status: 'invalid-experiment-evidence',
      explanation:
        'Supporting experiment/source was invalidated (e.g., SRM or guardrail breach) and cannot ground effectiveness claims.',
    };
  }
  if (input.claimsCausalEffect) {
    const hasReviewedCausal = empirical.some(
      (ev) =>
        ev.permittedInterpretation === 'causal-within-assumptions' &&
        ev.integrity === 'available' &&
        ev.reviewState === 'reviewed',
    );
    if (!hasReviewedCausal) {
      return {
        status: 'unsupported-causal-claim',
        explanation:
          'Statement claims causal effectiveness, but supporting sources permit only observational/qualitative/descriptive interpretation.',
      };
    }
  }
  return {
    status: 'supported',
    explanation: 'Proposed statement respects upstream methodological interpretation bounds.',
  };
}

export function resolveCompatibleEffectDisplay(evidenceItems: readonly LearningEvidenceRef[]): {
  status: 'single-or-compatible' | 'not-established' | 'not-comparable';
  label: string;
  detail: string;
} {
  const withEffects = evidenceItems.filter(
    (ev) =>
      !ev.isAiGeneratedSummary &&
      ev.relation === 'supports' &&
      ev.integrity === 'available' &&
      ev.effectSummary !== null,
  );
  if (withEffects.length === 0) {
    return {
      status: 'not-established',
      label: 'Effect not established',
      detail: 'No reviewed compatible quantitative effect estimate attached.',
    };
  }
  const groupKeys = new Set(withEffects.map((ev) => ev.effectSummary!.comparableGroupKey));
  if (groupKeys.size > 1) {
    return {
      status: 'not-comparable',
      label: 'Not comparable',
      detail:
        'Supporting studies use incompatible metric definitions or units (e.g., percentage points vs relative % or hours); never averaged.',
    };
  }
  const primary = withEffects[0].effectSummary!;
  if (withEffects.length === 1) {
    return {
      status: 'single-or-compatible',
      label: `${primary.formattedEstimate} (${primary.metricLabel})`,
      detail: `${primary.comparisonContext}${primary.uncertaintySummary ? ` · ${primary.uncertaintySummary}` : ''}`,
    };
  }
  return {
    status: 'single-or-compatible',
    label: `${withEffects.map((e) => e.effectSummary!.formattedEstimate).join(' ; ')} (${primary.metricLabel})`,
    detail: `${withEffects.length} compatible studies preserved un-pooled (${primary.comparisonContext}).`,
  };
}

// ============================================================================
// 3. KNOWLEDGE PROMOTION GATE & GOVERNANCE (Sections 11, 17 & 34)
// ============================================================================

export function evaluatePromotionGates(input: {
  candidate: LearningCandidate;
  evidencePool: readonly LearningEvidenceRef[];
  envelopes: readonly LearningApplicabilityEnvelope[];
  revisions: readonly LearningRevision[];
  identities: readonly LearningIdentityRecord[];
}): {
  gates: readonly PromotionGateEvaluation[];
  activePromotionEligible: boolean;
  provisionalPromotionEligible: boolean;
  blockingReasons: readonly string[];
} {
  const c = normalizeCandidate(input.candidate);
  const evCheck = validateEvidenceReferences({
    evidenceIds: [...c.evidenceRefs, ...c.counterEvidenceRefs],
    evidencePool: input.evidencePool,
  });
  const origins = groupSharedEvidenceOrigins(evCheck.resolved);
  const sourceCheck = validateSourceRevision(c);
  const interpCheck = validatePermittedInterpretation({
    claimsCausalEffect: c.claimsCausalEffect,
    supportingEvidence: evCheck.empiricalSupporting,
  });
  const envelope = c.proposedApplicabilityRef
    ? input.envelopes.find((env) => env.id === c.proposedApplicabilityRef?.entityId)
    : undefined;
  const duplicates = detectDuplicateCandidate({
    candidate: c,
    revisions: input.revisions,
    identities: input.identities,
    evidencePool: input.evidencePool,
  });

  const hasAvailableReviewedSupport = evCheck.empiricalSupporting.some(
    (ev) => ev.integrity === 'available' && ev.reviewState === 'reviewed',
  );
  const hasAnyPreliminarySupport = evCheck.empiricalSupporting.some(
    (ev) => ev.integrity === 'available',
  );
  const hasInaccessible = evCheck.resolved.some((ev) => ev.integrity === 'inaccessible');

  const gates: PromotionGateEvaluation[] = [
    {
      id: `${c.id}-gate-atomicity`,
      kind: 'atomicity',
      mandatory: true,
      outcome: !c.proposedStatement || c.isCompoundStatement ? 'blocked' : 'passed',
      evidenceRefs: c.evidenceRefs,
      explanation: c.isCompoundStatement
        ? 'Statement combines multiple distinct lessons; split into atomic candidates.'
        : 'Expresses a single identifiable lesson.',
      remediation: c.isCompoundStatement ? 'Use Split into Atomic Lessons.' : undefined,
    },
    {
      id: `${c.id}-gate-evidence`,
      kind: 'evidence',
      mandatory: true,
      outcome: hasAvailableReviewedSupport
        ? 'passed'
        : hasAnyPreliminarySupport
          ? 'warning'
          : 'blocked',
      evidenceRefs: c.evidenceRefs,
      explanation: hasAvailableReviewedSupport
        ? `${origins.independentSupportingOriginIds.length} independent empirical source origin(s) verified.`
        : hasAnyPreliminarySupport
          ? 'Only preliminary/qualitative observation available; eligible for Provisional status only, not Active.'
          : evCheck.aiSummaryRefs.length > 0
            ? 'AI-generated summaries do not count as empirical evidence; attach upstream source.'
            : 'Missing traceable empirical supporting evidence.',
      remediation: !hasAvailableReviewedSupport
        ? 'Attach reviewed experiment or analytical finding before Active promotion.'
        : undefined,
    },
    {
      id: `${c.id}-gate-provenance`,
      kind: 'provenance',
      mandatory: true,
      outcome:
        sourceCheck.status === 'withdrawn-source'
          ? 'blocked'
          : sourceCheck.status === 'stale-source'
            ? 'warning'
            : 'passed',
      evidenceRefs: [c.sourceRef.entityId],
      explanation: sourceCheck.explanation,
    },
    {
      id: `${c.id}-gate-validity`,
      kind: 'validity',
      mandatory: true,
      outcome: interpCheck.status === 'supported' ? 'passed' : 'blocked',
      evidenceRefs: c.evidenceRefs,
      explanation: interpCheck.explanation,
      remediation:
        interpCheck.status !== 'supported'
          ? 'Reframe statement within associational/advisory bounds or run controlled validation.'
          : undefined,
    },
    {
      id: `${c.id}-gate-applicability`,
      kind: 'applicability',
      mandatory: true,
      outcome:
        envelope &&
        envelope.requiredConditions.length > 0 &&
        envelope.exclusionConditions.length > 0
          ? 'passed'
          : 'blocked',
      evidenceRefs: c.proposedApplicabilityRef ? [c.proposedApplicabilityRef.entityId] : [],
      explanation:
        envelope &&
        envelope.requiredConditions.length > 0 &&
        envelope.exclusionConditions.length > 0
          ? `Explicit required (${envelope.requiredConditions.length}) and exclusion (${envelope.exclusionConditions.length}) rules defined.`
          : 'Missing explicit Applicability Envelope with required conditions and exclusions.',
      remediation: 'Define explicit usage conditions and excluded formats/audiences.',
    },
    {
      id: `${c.id}-gate-contradiction`,
      kind: 'contradiction',
      mandatory: true,
      outcome:
        c.readinessLabel === 'contradictory-evidence'
          ? 'blocked'
          : evCheck.empiricalContradicting.length > 0
            ? 'warning'
            : 'passed',
      evidenceRefs: c.counterEvidenceRefs,
      explanation:
        c.readinessLabel === 'contradictory-evidence'
          ? 'Unresolved material counter-evidence opposes proposed guidance; restrict scope or resolve conflict first.'
          : evCheck.empiricalContradicting.length > 0
            ? `${evCheck.empiricalContradicting.length} counter-evidence item(s) documented inside exclusions.`
            : 'No unresolved opposing evidence detected.',
    },
    {
      id: `${c.id}-gate-duplication`,
      kind: 'duplication',
      mandatory: false,
      outcome: duplicates.length > 0 ? 'warning' : 'passed',
      evidenceRefs: duplicates.map((d) => d.learningId),
      explanation:
        duplicates.length > 0
          ? `Potential overlap with ${duplicates.map((d) => d.learningId).join(', ')}; verify whether to link, refine, or keep separate.`
          : 'No substantially equivalent active Learning Record detected.',
    },
    {
      id: `${c.id}-gate-actionability`,
      kind: 'actionability',
      mandatory: true,
      outcome:
        c.proposedGuidance.length >= 12 &&
        (!c.retestsRejectedLearningId || Boolean(c.changedContextJustification?.trim()))
          ? 'passed'
          : 'blocked',
      evidenceRefs: [],
      explanation:
        c.retestsRejectedLearningId && !c.changedContextJustification?.trim()
          ? `Repeats previously rejected belief (${c.retestsRejectedLearningId}) without changed-context justification.`
          : c.proposedGuidance.length >= 12
            ? 'Provides actionable advisory guidance for downstream creators.'
            : 'Guidance statement is missing or too vague for operational consideration.',
    },
    {
      id: `${c.id}-gate-rights-privacy`,
      kind: 'rights-privacy',
      mandatory: true,
      outcome: hasInaccessible ? 'blocked' : 'passed',
      evidenceRefs: c.evidenceRefs,
      explanation: hasInaccessible
        ? 'Contains restricted/inaccessible evidence not permitted for the proposed scope.'
        : `Evidence permitted for ${c.proposedScope.level} scope.`,
    },
  ];

  const mandatoryBlocked = gates.filter((g) => g.mandatory && g.outcome === 'blocked');
  const activeBlocking = gates.filter(
    (g) =>
      g.mandatory &&
      (g.outcome === 'blocked' || (g.kind === 'evidence' && g.outcome === 'warning')),
  );

  // Provisional allows warning on 'evidence' (preliminary empirical observation) if atomicity, validity, applicability, rights pass!
  const nonEvidenceBlocked = gates.filter(
    (g) => g.mandatory && g.kind !== 'evidence' && g.outcome === 'blocked',
  );

  return {
    gates,
    activePromotionEligible: activeBlocking.length === 0 && hasAvailableReviewedSupport,
    provisionalPromotionEligible: nonEvidenceBlocked.length === 0 && hasAnyPreliminarySupport,
    blockingReasons:
      activeBlocking.length > 0
        ? activeBlocking.map((g) => `${g.kind}: ${g.explanation}`)
        : mandatoryBlocked.map((g) => `${g.kind}: ${g.explanation}`),
  };
}

export function validateLearningRevision(
  revision: LearningRevision,
  envelope: LearningApplicabilityEnvelope | undefined,
): { valid: boolean; errors: readonly string[] } {
  const errors: string[] = [];
  if (!revision.title.trim() || !revision.statement.trim() || !revision.guidance.trim()) {
    errors.push('LearningRevision requires non-empty title, statement, and guidance.');
  }
  if (revision.authority !== 'advisory') {
    errors.push('LearningRevision authority must strictly remain "advisory".');
  }
  if (revision.exclusions.length === 0) {
    errors.push('LearningRevision must declare explicit exclusions.');
  }
  if (!envelope || envelope.requiredConditions.length === 0) {
    errors.push('LearningRevision must bind to an ApplicabilityEnvelope with required conditions.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateLearningLifecycleTransition(input: {
  from: LearningLifecycle | 'candidate';
  to: LearningLifecycle;
  hasMatchingReviewReceipt: boolean;
  mandatoryGatesBlocked: boolean;
}): { allowed: boolean; reason: string } {
  if (!input.hasMatchingReviewReceipt) {
    return {
      allowed: false,
      reason:
        'Lifecycle transition requires an explicit revision-bound human KnowledgeReviewReceipt.',
    };
  }
  if (input.to === 'active' && input.mandatoryGatesBlocked) {
    return {
      allowed: false,
      reason:
        'Human approval cannot override blocked mandatory Promotion Gates (missing evidence, invalid causal claim, or unresolved conflict).',
    };
  }
  if (input.from === 'retracted' && input.to === 'active') {
    return {
      allowed: false,
      reason:
        'Retracted knowledge cannot be silently reactivated; submit a new LearningRevision with fresh reviewed evidence.',
    };
  }
  return { allowed: true, reason: `Transition ${input.from} -> ${input.to} permitted.` };
}

export function validateApprovalRevisionBinding(input: {
  receipt: KnowledgeReviewReceipt | undefined;
  revision: LearningRevision;
  expectedPolicyRevisionId?: string;
}): { valid: boolean; reason: string } {
  if (!input.receipt) {
    return { valid: false, reason: 'No human KnowledgeReviewReceipt found.' };
  }
  if (
    input.receipt.learningRef.entityId !== input.revision.learningId ||
    input.receipt.learningRef.revisionId !== input.revision.id
  ) {
    return {
      valid: false,
      reason: `Review receipt (${input.receipt.learningRef.revisionId}) binds to an older revision and does not authorize ${input.revision.id}.`,
    };
  }
  if (
    input.expectedPolicyRevisionId &&
    input.receipt.policyRevisionRef.revisionId !== input.expectedPolicyRevisionId
  ) {
    return {
      valid: false,
      reason: `Review receipt evaluated under policy ${input.receipt.policyRevisionRef.revisionId} rather than ${input.expectedPolicyRevisionId}.`,
    };
  }
  return {
    valid: true,
    reason: `Receipt ${input.receipt.id} verified for ${input.revision.learningId}@${input.revision.id}.`,
  };
}

export function createKnowledgeReviewReceipt(input: {
  id: ID;
  learningRef: RevisionRef;
  candidateRef?: RevisionRef;
  gateEvaluations: readonly PromotionGateEvaluation[];
  decision: KnowledgeReviewDecision;
  reviewerId: string;
  rationale: string;
  reviewedAt: string;
  reviewDueAt: string | null;
  policyRevisionRef?: RevisionRef;
}): {
  status: 'ok' | 'blocked';
  reason?: string;
  receipt?: KnowledgeReviewReceipt;
  governanceEvent?: KnowledgeGovernanceEvent;
} {
  if (!input.reviewerId.trim() || !input.rationale.trim()) {
    return {
      status: 'blocked',
      reason: 'Human reviewer identity and rationale are mandatory for KnowledgeReviewReceipt.',
    };
  }
  const hasBlockedMandatory = input.gateEvaluations.some(
    (g) =>
      g.mandatory &&
      (g.outcome === 'blocked' || (g.kind === 'evidence' && g.outcome === 'warning')),
  );
  if (input.decision === 'approve-active' && hasBlockedMandatory) {
    return {
      status: 'blocked',
      reason:
        'Active promotion blocked: human approval cannot override unresolved mandatory Promotion Gates.',
    };
  }

  const receipt: KnowledgeReviewReceipt = {
    id: input.id,
    learningRef: input.learningRef,
    candidateRef: input.candidateRef,
    gateEvaluations: input.gateEvaluations,
    decision: input.decision,
    reviewerId: input.reviewerId.trim(),
    rationale: input.rationale.trim(),
    reviewedAt: input.reviewedAt,
    reviewDueAt: input.reviewDueAt,
    policyRevisionRef: input.policyRevisionRef ?? {
      entityId: 'LRN-GOV-POL',
      revisionId: 'v19.1',
    },
  };

  const eventTypeMap: Record<KnowledgeReviewDecision, KnowledgeGovernanceEvent['eventType']> = {
    'approve-active': 'promoted',
    'approve-provisional': 'promoted',
    'request-revision': 'revalidated',
    'request-validation': 'revalidated',
    reject: 'archived',
    reaffirm: 'revalidated',
    quarantine: 'quarantined',
    retract: 'retracted',
    archive: 'archived',
  };

  const governanceEvent: KnowledgeGovernanceEvent = {
    id: `gev-${input.id}`,
    learningRef: input.learningRef,
    eventType: eventTypeMap[input.decision],
    receiptRef: receipt.id,
    actorId: receipt.reviewerId,
    rationale: receipt.rationale,
    recordedAt: input.reviewedAt,
    effectiveAt: input.reviewedAt,
  };

  return { status: 'ok', receipt, governanceEvent };
}

// ============================================================================
// 4. SCOPE, WORKSPACE ISOLATION & SHARING GRANTS (Sections 16, 25 & 34)
// ============================================================================

export function validateSharingGrant(input: {
  grant: KnowledgeSharingGrant;
  targetRevision: LearningRevision;
  destinationWorkspaceId: string;
  consumerModule?: string;
  referenceClockIso: string;
}): { valid: boolean; reason: string } {
  const { grant, targetRevision } = input;
  if (grant.revokedAt) {
    return {
      valid: false,
      reason: `Sharing grant ${grant.id} was revoked at ${grant.revokedAt}.`,
    };
  }
  if (grant.expiresAt && Date.parse(grant.expiresAt) <= Date.parse(input.referenceClockIso)) {
    return {
      valid: false,
      reason: `Sharing grant ${grant.id} expired at ${grant.expiresAt}.`,
    };
  }
  if (
    grant.sourceLearningRef.entityId !== targetRevision.learningId ||
    grant.sourceLearningRef.revisionId !== targetRevision.id
  ) {
    return {
      valid: false,
      reason: `Grant ${grant.id} authorizes ${grant.sourceLearningRef.entityId}@${grant.sourceLearningRef.revisionId} only and does not automatically inherit ${targetRevision.id}.`,
    };
  }
  if (!grant.destinationWorkspaceIds.includes(input.destinationWorkspaceId)) {
    return {
      valid: false,
      reason: `Grant ${grant.id} does not authorize workspace "${input.destinationWorkspaceId}".`,
    };
  }
  if (
    input.consumerModule &&
    grant.allowedConsumerModules.length > 0 &&
    !grant.allowedConsumerModules.includes(input.consumerModule) &&
    !grant.allowedConsumerModules.includes('*')
  ) {
    return {
      valid: false,
      reason: `Grant ${grant.id} does not authorize consumer module "${input.consumerModule}".`,
    };
  }
  return { valid: true, reason: `Active version-pinned grant ${grant.id} verified.` };
}

export function canAccessLearning(input: {
  identity: LearningIdentityRecord;
  revision: LearningRevision;
  viewerWorkspaceId: string;
  viewerProjectId?: string;
  viewerSeriesId?: string;
  consumerModule?: string;
  grants: readonly KnowledgeSharingGrant[];
  approvedGlobalReceiptIds: readonly string[];
  referenceClockIso: string;
}): { allowed: boolean; viaGrantId?: string; reason: string } {
  const { scope } = input.revision;

  if (scope.level === 'project') {
    const ok =
      scope.workspaceId === input.viewerWorkspaceId &&
      (!input.viewerProjectId || scope.projectId === input.viewerProjectId);
    return {
      allowed: ok,
      reason: ok ? 'Authorized project scope.' : 'Access denied: restricted project scope.',
    };
  }

  if (scope.level === 'series') {
    const ok =
      scope.workspaceId === input.viewerWorkspaceId &&
      (!input.viewerSeriesId || scope.seriesId === input.viewerSeriesId);
    return {
      allowed: ok,
      reason: ok ? 'Authorized series scope.' : 'Access denied: restricted series scope.',
    };
  }

  if (scope.level === 'workspace') {
    if (scope.workspaceId === input.viewerWorkspaceId) {
      return { allowed: true, reason: 'Authorized originating workspace.' };
    }
    const matchingGrant = input.grants.find(
      (g) =>
        validateSharingGrant({
          grant: g,
          targetRevision: input.revision,
          destinationWorkspaceId: input.viewerWorkspaceId,
          consumerModule: input.consumerModule,
          referenceClockIso: input.referenceClockIso,
        }).valid,
    );
    if (matchingGrant) {
      return {
        allowed: true,
        viaGrantId: matchingGrant.id,
        reason: `Authorized via version-pinned sharing grant ${matchingGrant.id}.`,
      };
    }
    return {
      allowed: false,
      reason: 'Access denied: outside originating workspace without grant.',
    };
  }

  if (scope.level === 'shared') {
    if (scope.originWorkspaceId === input.viewerWorkspaceId) {
      return { allowed: true, reason: 'Authorized origin workspace of shared record.' };
    }
    const matchingGrant = input.grants.find(
      (g) =>
        scope.grantIds.includes(g.id) &&
        validateSharingGrant({
          grant: g,
          targetRevision: input.revision,
          destinationWorkspaceId: input.viewerWorkspaceId,
          consumerModule: input.consumerModule,
          referenceClockIso: input.referenceClockIso,
        }).valid,
    );
    if (matchingGrant) {
      return {
        allowed: true,
        viaGrantId: matchingGrant.id,
        reason: `Authorized via shared grant ${matchingGrant.id}.`,
      };
    }
    return {
      allowed: false,
      reason: 'Access denied: no valid active sharing grant for workspace.',
    };
  }

  // scope.level === 'global'
  if (input.viewerWorkspaceId === 'empty-analyze-ws') {
    return {
      allowed: false,
      reason: 'Access denied: unlaunched empty workspace has not opted into global knowledge.',
    };
  }
  if (scope.originWorkspaceId === input.viewerWorkspaceId) {
    return { allowed: true, reason: 'Authorized origin workspace.' };
  }
  if (input.approvedGlobalReceiptIds.includes(scope.approvalReceiptId)) {
    return {
      allowed: true,
      reason: `Authorized via governed global receipt ${scope.approvalReceiptId}.`,
    };
  }
  return {
    allowed: false,
    reason: 'Access denied: global scope lacks explicit governance receipt.',
  };
}

export function canAccessEvidence(input: {
  evidence: LearningEvidenceRef;
  viewerWorkspaceId: string;
  hasActiveSharingGrantForParentLearning?: boolean;
}): boolean {
  if (input.evidence.integrity === 'inaccessible') return false;
  if (input.evidence.workspaceId === input.viewerWorkspaceId) return true;
  if (
    input.hasActiveSharingGrantForParentLearning &&
    input.evidence.accessRestriction === 'sanitized-portable'
  ) {
    return true;
  }
  return false;
}

export function filterAuthorizedKnowledge(input: {
  viewerWorkspaceId: string;
  viewerProjectId?: string;
  viewerSeriesId?: string;
  identities: readonly LearningIdentityRecord[];
  revisions: readonly LearningRevision[];
  grants: readonly KnowledgeSharingGrant[];
  approvedGlobalReceiptIds: readonly string[];
  referenceClockIso: string;
}): readonly {
  identity: LearningIdentityRecord;
  currentRevision: LearningRevision;
  viaGrantId?: string;
}[] {
  const results: {
    identity: LearningIdentityRecord;
    currentRevision: LearningRevision;
    viaGrantId?: string;
  }[] = [];

  for (const identity of input.identities) {
    const rev = input.revisions.find((r) => r.id === identity.currentRevisionId);
    if (!rev) continue;
    const access = canAccessLearning({
      identity,
      revision: rev,
      viewerWorkspaceId: input.viewerWorkspaceId,
      viewerProjectId: input.viewerProjectId,
      viewerSeriesId: input.viewerSeriesId,
      grants: input.grants,
      approvedGlobalReceiptIds: input.approvedGlobalReceiptIds,
      referenceClockIso: input.referenceClockIso,
    });
    if (access.allowed) {
      results.push({ identity, currentRevision: rev, viaGrantId: access.viaGrantId });
    }
  }
  return results;
}

export function sanitizeConsumerResult(
  accessAllowed: boolean,
  assessment: ApplicabilityAssessment,
): SanitizedConsumerApplicabilityResult {
  if (!accessAllowed || assessment.outcome === 'access-denied') {
    return {
      accessible: false,
      outcome: 'access-denied',
      genericExplanation:
        'Requested knowledge reference is unavailable or outside authorized workspace scope.',
    };
  }
  return {
    accessible: true,
    assessment,
  };
}

// ============================================================================
// 5. DETERMINISTIC APPLICABILITY ENGINE (Sections 15 & 34)
// ============================================================================

function getContextFieldValue(context: CreativeTaskContext, field: ContextField): string | null {
  switch (field) {
    case 'content-domain':
      return context.contentDomain;
    case 'content-format':
      return context.contentFormat;
    case 'platform':
      return context.platform;
    case 'audience-segment':
      return context.audienceSegmentRef?.entityId ?? null;
    case 'audience-knowledge-level':
      return context.audienceKnowledgeLevel;
    case 'production-stage':
      return context.productionStage;
    case 'creative-objective':
      return context.creativeObjective;
    case 'project':
      return context.projectId ?? null;
    case 'series':
      return context.seriesId ?? null;
  }
}

function evaluateSingleCondition(
  cond: ApplicabilityCondition,
  context: CreativeTaskContext,
): 'matched' | 'failed' | 'unknown' {
  const rawVal = getContextFieldValue(context, cond.field);
  if (rawVal === null || rawVal.trim() === '') {
    return 'unknown';
  }
  const normalizedVal = rawVal.toLowerCase().trim();
  const targetValues = cond.values.map((v) => v.toLowerCase().trim());

  if (cond.operator === 'equals') {
    return targetValues[0] === normalizedVal ? 'matched' : 'failed';
  }
  if (cond.operator === 'in') {
    return targetValues.includes(normalizedVal) ? 'matched' : 'failed';
  }
  // operator === 'not-in'
  return !targetValues.includes(normalizedVal) ? 'matched' : 'failed';
}

export function detectMissingContext(
  envelope: LearningApplicabilityEnvelope,
  context: CreativeTaskContext,
): readonly ApplicabilityCondition[] {
  return envelope.requiredConditions.filter(
    (cond) => evaluateSingleCondition(cond, context) === 'unknown',
  );
}

export function evaluateExclusionConditions(
  envelope: LearningApplicabilityEnvelope,
  context: CreativeTaskContext,
): {
  excluded: boolean;
  triggeredIds: readonly string[];
  reasons: readonly string[];
} {
  const triggeredIds: string[] = [];
  const reasons: string[] = [];

  for (const cond of envelope.exclusionConditions) {
    const rawVal = getContextFieldValue(context, cond.field);
    if (rawVal === null || rawVal.trim() === '') continue;
    const normVal = rawVal.toLowerCase().trim();
    const targets = cond.values.map((v) => v.toLowerCase().trim());
    const matchesExclusion =
      cond.operator === 'equals'
        ? targets[0] === normVal
        : cond.operator === 'in'
          ? targets.includes(normVal)
          : !targets.includes(normVal);

    if (matchesExclusion) {
      triggeredIds.push(cond.id);
      reasons.push(`Excluded (${cond.field} = "${rawVal}"): ${cond.rationale}`);
    }
  }

  return { excluded: triggeredIds.length > 0, triggeredIds, reasons };
}

export function evaluateRequiredConditions(
  envelope: LearningApplicabilityEnvelope,
  context: CreativeTaskContext,
): {
  matchedIds: readonly string[];
  failedIds: readonly string[];
  unknownIds: readonly string[];
  failureReasons: readonly string[];
} {
  const matchedIds: string[] = [];
  const failedIds: string[] = [];
  const unknownIds: string[] = [];
  const failureReasons: string[] = [];

  for (const cond of envelope.requiredConditions) {
    const res = evaluateSingleCondition(cond, context);
    if (res === 'matched') {
      matchedIds.push(cond.id);
    } else if (res === 'unknown') {
      unknownIds.push(cond.id);
    } else {
      failedIds.push(cond.id);
      failureReasons.push(
        `Required ${cond.field} (${cond.operator} [${cond.values.join(', ')}]) not satisfied: ${cond.rationale}`,
      );
    }
  }

  return { matchedIds, failedIds, unknownIds, failureReasons };
}

export function evaluateKnowledgeFreshness(
  identity: LearningIdentityRecord,
  referenceClockIso: string,
): ReviewFreshnessState {
  if (
    identity.lifecycle === 'quarantined' ||
    identity.lifecycle === 'retracted' ||
    identity.lifecycle === 'archived'
  ) {
    return 'suspended';
  }
  if (!identity.reviewDueAt) {
    return 'not-scheduled';
  }
  const diffDays = (Date.parse(identity.reviewDueAt) - Date.parse(referenceClockIso)) / MS_PER_DAY;
  if (diffDays < 0) {
    return 'overdue-revalidation';
  }
  if (diffDays <= 21) {
    return 'review-due-soon';
  }
  return 'fresh';
}

/**
 * Deterministic Applicability Resolution following Section 15.3 strict order:
 * 1. Access -> 2. Scope -> 3. Lifecycle -> 4. Revision -> 5. Evidence integrity ->
 * 6. Freshness/contradiction -> 7. Exclusions -> 8. Required conditions -> 9. Preferred/conditional.
 */
export function resolveApplicability(input: {
  identity: LearningIdentityRecord;
  revision: LearningRevision;
  envelope: LearningApplicabilityEnvelope | undefined;
  context: CreativeTaskContext;
  evidencePool: readonly LearningEvidenceRef[];
  contradictions: readonly LearningContradiction[];
  grants: readonly KnowledgeSharingGrant[];
  approvedGlobalReceiptIds: readonly string[];
  referenceClockIso: string;
}): ApplicabilityAssessment {
  const learningRef: RevisionRef = {
    entityId: input.identity.id,
    revisionId: input.revision.id,
  };

  // 1 & 2. Access & Scope check
  const access = canAccessLearning({
    identity: input.identity,
    revision: input.revision,
    viewerWorkspaceId: input.context.workspaceId,
    viewerProjectId: input.context.projectId,
    viewerSeriesId: input.context.seriesId,
    consumerModule: input.context.consumerModule,
    grants: input.grants,
    approvedGlobalReceiptIds: input.approvedGlobalReceiptIds,
    referenceClockIso: input.referenceClockIso,
  });

  if (!access.allowed) {
    return {
      learningRef,
      outcome: 'access-denied',
      matchedConditionIds: [],
      failedConditionIds: [],
      unknownConditionIds: [],
      preferredMatchedIds: [],
      preferredMissingIds: [],
      limitations: [],
      explanation: access.reason,
    };
  }

  // 3. Lifecycle eligibility
  if (
    input.identity.lifecycle === 'quarantined' ||
    input.identity.lifecycle === 'retracted' ||
    input.identity.lifecycle === 'superseded' ||
    input.identity.lifecycle === 'archived'
  ) {
    return {
      learningRef,
      outcome: 'not-applicable',
      matchedConditionIds: [],
      failedConditionIds: [],
      unknownConditionIds: [],
      preferredMatchedIds: [],
      preferredMissingIds: [],
      limitations: input.revision.limitations,
      explanation: `Record lifecycle is "${input.identity.lifecycle}" and blocked from active reuse.`,
    };
  }

  // 4. Exact revision availability
  if (input.revision.status !== 'approved' && input.identity.lifecycle !== 'provisional') {
    return {
      learningRef,
      outcome: 'review-required',
      matchedConditionIds: [],
      failedConditionIds: [],
      unknownConditionIds: [],
      preferredMatchedIds: [],
      preferredMissingIds: [],
      limitations: input.revision.limitations,
      explanation: `Revision ${input.revision.id} is "${input.revision.status}" and requires human approval before use.`,
    };
  }

  if (!input.envelope) {
    return {
      learningRef,
      outcome: 'review-required',
      matchedConditionIds: [],
      failedConditionIds: [],
      unknownConditionIds: [],
      preferredMatchedIds: [],
      preferredMissingIds: [],
      limitations: input.revision.limitations,
      explanation: 'Missing structured ApplicabilityEnvelope.',
    };
  }

  // 5. Explicit Exclusions (evaluated before freshness/unknowns so incompatible formats are clearly rejected!)
  const excl = evaluateExclusionConditions(input.envelope, input.context);
  if (excl.excluded) {
    return {
      learningRef,
      outcome: 'not-applicable',
      matchedConditionIds: [],
      failedConditionIds: excl.triggeredIds,
      unknownConditionIds: [],
      preferredMatchedIds: [],
      preferredMissingIds: [],
      limitations: input.envelope.limitations,
      explanation: excl.reasons.join(' · '),
    };
  }

  // 6. Required Conditions
  const req = evaluateRequiredConditions(input.envelope, input.context);
  if (req.failedIds.length > 0) {
    return {
      learningRef,
      outcome: 'not-applicable',
      matchedConditionIds: req.matchedIds,
      failedConditionIds: req.failedIds,
      unknownConditionIds: req.unknownIds,
      preferredMatchedIds: [],
      preferredMissingIds: [],
      limitations: input.envelope.limitations,
      explanation: req.failureReasons.join(' · '),
    };
  }

  // 7. Evidence integrity & unresolved material contradiction & freshness
  const evCheck = validateEvidenceReferences({
    evidenceIds: input.revision.evidenceRefs,
    evidencePool: input.evidencePool,
  });
  const integrity = assessEvidenceIntegrity(evCheck.resolved, evCheck.missingIds);
  if (integrity === 'source-invalidated' || integrity === 'missing-sources') {
    return {
      learningRef,
      outcome: 'review-required',
      matchedConditionIds: req.matchedIds,
      failedConditionIds: [],
      unknownConditionIds: req.unknownIds,
      preferredMatchedIds: [],
      preferredMissingIds: [],
      limitations: input.envelope.limitations,
      explanation: `Supporting source evidence integrity is "${integrity}"; revalidation required.`,
    };
  }

  const hasMaterialConflict = input.contradictions.some(
    (ctr) =>
      ctr.status !== 'resolved' &&
      ctr.materiality === 'material' &&
      (ctr.leftLearningRef.entityId === input.identity.id ||
        ctr.rightLearningRef.entityId === input.identity.id),
  );
  const freshness = evaluateKnowledgeFreshness(input.identity, input.referenceClockIso);

  if (
    input.identity.lifecycle === 'needs-revalidation' ||
    hasMaterialConflict ||
    freshness === 'overdue-revalidation'
  ) {
    return {
      learningRef,
      outcome: 'review-required',
      matchedConditionIds: req.matchedIds,
      failedConditionIds: [],
      unknownConditionIds: req.unknownIds,
      preferredMatchedIds: [],
      preferredMissingIds: [],
      limitations: input.envelope.limitations,
      explanation: hasMaterialConflict
        ? 'Unresolved material contradiction restricts active recommendation until reviewed.'
        : freshness === 'overdue-revalidation'
          ? 'Review due date exceeded — requires human revalidation (not automatic falsehood).'
          : 'Record is marked needs-revalidation.',
    };
  }

  // 8. Unknown required context -> never auto-satisfied!
  if (req.unknownIds.length > 0) {
    return {
      learningRef,
      outcome: 'unknown-context',
      matchedConditionIds: req.matchedIds,
      failedConditionIds: [],
      unknownConditionIds: req.unknownIds,
      preferredMatchedIds: [],
      preferredMissingIds: [],
      limitations: input.envelope.limitations,
      explanation: `Missing task context for ${req.unknownIds.length} required condition(s); unknown attributes never auto-satisfy applicability.`,
    };
  }

  // 9. Preferred conditions & cross-workspace grant / provisional caveats
  const preferredMatchedIds: string[] = [];
  const preferredMissingIds: string[] = [];
  for (const pref of input.envelope.preferredConditions) {
    if (evaluateSingleCondition(pref, input.context) === 'matched') {
      preferredMatchedIds.push(pref.id);
    } else {
      preferredMissingIds.push(pref.id);
    }
  }

  const isCrossWorkspaceShared = Boolean(access.viaGrantId);
  if (
    preferredMissingIds.length > 0 ||
    input.envelope.replicationRequired ||
    input.identity.lifecycle === 'provisional' ||
    isCrossWorkspaceShared
  ) {
    const caveats = [
      ...input.envelope.limitations,
      ...(isCrossWorkspaceShared
        ? ['Shared across workspaces via grant; verify destination domain transfer suitability.']
        : []),
      ...(input.identity.lifecycle === 'provisional'
        ? ['Provisional knowledge: exploratory use only, not established guidance.']
        : []),
    ];
    return {
      learningRef,
      outcome: 'conditionally-applicable',
      matchedConditionIds: req.matchedIds,
      failedConditionIds: [],
      unknownConditionIds: [],
      preferredMatchedIds,
      preferredMissingIds,
      limitations: caveats,
      explanation:
        'All required conditions met, with conditional caveats (preferred context, replication, or cross-workspace transfer).',
    };
  }

  return {
    learningRef,
    outcome: 'applicable',
    matchedConditionIds: req.matchedIds,
    failedConditionIds: [],
    unknownConditionIds: [],
    preferredMatchedIds,
    preferredMissingIds,
    limitations: input.envelope.limitations,
    explanation: 'All required and preferred applicability conditions satisfied within scope.',
  };
}

// ============================================================================
// 6. CONTEXTUAL RETRIEVAL & KNOWLEDGE CONTEXT PACKETS (Sections 23, 24 & 34)
// ============================================================================

export function evaluateRetrievalEligibility(input: {
  identity: LearningIdentityRecord;
  revision: LearningRevision;
  evidencePool: readonly LearningEvidenceRef[];
  contradictions: readonly LearningContradiction[];
  allowExploratoryProvisional: boolean;
  accessAllowed: boolean;
}): { eligible: boolean; state: RetrievalEligibilityState; reason: string } {
  if (!input.accessAllowed) {
    return {
      eligible: false,
      state: 'blocked-unauthorized',
      reason: 'Outside authorized workspace/scope.',
    };
  }
  if (input.identity.lifecycle === 'retracted') {
    return {
      eligible: false,
      state: 'blocked-retracted',
      reason: 'Retracted lessons are permanently excluded from retrieval.',
    };
  }
  if (input.identity.lifecycle === 'quarantined') {
    return {
      eligible: false,
      state: 'blocked-quarantined',
      reason: 'Quarantined lessons are suspended from retrieval pending investigation.',
    };
  }
  if (input.identity.lifecycle === 'superseded' || input.revision.status === 'superseded') {
    return {
      eligible: false,
      state: 'blocked-superseded',
      reason: 'Historical superseded revisions cannot enter current Context Packets.',
    };
  }
  if (input.identity.lifecycle === 'archived') {
    return {
      eligible: false,
      state: 'blocked-archived',
      reason: 'Archived records are excluded from active retrieval.',
    };
  }

  const evCheck = validateEvidenceReferences({
    evidenceIds: input.revision.evidenceRefs,
    evidencePool: input.evidencePool,
  });
  const integrity = assessEvidenceIntegrity(evCheck.resolved, evCheck.missingIds);
  if (integrity === 'source-invalidated' || integrity === 'missing-sources') {
    return {
      eligible: false,
      state: 'blocked-evidence-invalid',
      reason: `Supporting evidence integrity is "${integrity}".`,
    };
  }

  const hasMaterialConflict = input.contradictions.some(
    (ctr) =>
      ctr.status !== 'resolved' &&
      ctr.materiality === 'material' &&
      (ctr.leftLearningRef.entityId === input.identity.id ||
        ctr.rightLearningRef.entityId === input.identity.id),
  );
  if (hasMaterialConflict) {
    return {
      eligible: false,
      state: 'restricted-contradiction',
      reason: 'Unresolved material contradiction restricts ordinary retrieval.',
    };
  }

  if (input.identity.lifecycle === 'provisional') {
    return {
      eligible: input.allowExploratoryProvisional,
      state: 'exploratory-only',
      reason: input.allowExploratoryProvisional
        ? 'Included strictly under explicit Exploratory mode.'
        : 'Provisional lessons are excluded from standard active Context Packets.',
    };
  }

  if (input.identity.lifecycle === 'needs-revalidation') {
    return {
      eligible: input.allowExploratoryProvisional,
      state: 'exploratory-only',
      reason: 'Lesson requires revalidation before standard active retrieval.',
    };
  }

  return {
    eligible: true,
    state: 'eligible-standard',
    reason: 'Approved active revision eligible for governed contextual retrieval.',
  };
}

export interface RankedKnowledgeCandidate {
  identity: LearningIdentityRecord;
  revision: LearningRevision;
  applicability: ApplicabilityAssessment;
  relevanceScorePoints: number;
  rankingFactors: readonly string[];
}

export function rankRelevantKnowledge(input: {
  candidates: readonly {
    identity: LearningIdentityRecord;
    revision: LearningRevision;
    applicability: ApplicabilityAssessment;
  }[];
  request: KnowledgeRetrievalRequest;
  referenceClockIso: string;
}): readonly RankedKnowledgeCandidate[] {
  const queryTokens = tokenize(`${input.request.queryText} ${input.request.context.task}`);

  return input.candidates
    .map((item) => {
      let pts = 0;
      const factors: string[] = [];

      if (item.applicability.outcome === 'applicable') {
        pts += 40;
        factors.push('Exact applicability match (+40)');
      } else if (item.applicability.outcome === 'conditionally-applicable') {
        pts += 25;
        factors.push('Conditional applicability (+25)');
      }

      if (
        input.request.requestedCategories.length === 0 ||
        input.request.requestedCategories.includes(item.revision.category)
      ) {
        pts += 20;
        factors.push(`Category match: ${item.revision.category} (+20)`);
      }

      const docTokens = tokenize(
        `${item.revision.title} ${item.revision.statement} ${item.revision.guidance}`,
      );
      const overlap = jaccardOverlap(queryTokens, docTokens);
      if (overlap > 0) {
        const kwPts = Math.round(overlap * 30);
        pts += kwPts;
        factors.push(`Task/keyword overlap (+${kwPts})`);
      }

      if (item.revision.evidenceAssessment === 'supported') {
        pts += 10;
        factors.push('Reviewed supported evidence (+10)');
      } else if (item.revision.evidenceAssessment === 'mixed') {
        pts += 6;
        factors.push('Reviewed mixed evidence with caveats (+6)');
      }

      if (evaluateKnowledgeFreshness(item.identity, input.referenceClockIso) === 'fresh') {
        pts += 5;
        factors.push('Fresh review window (+5)');
      }

      return {
        identity: item.identity,
        revision: item.revision,
        applicability: item.applicability,
        relevanceScorePoints: pts,
        rankingFactors: factors,
      };
    })
    .sort((a, b) => b.relevanceScorePoints - a.relevanceScorePoints);
}

export function deduplicateRetrievedGuidance(
  ranked: readonly RankedKnowledgeCandidate[],
): readonly RankedKnowledgeCandidate[] {
  const kept: RankedKnowledgeCandidate[] = [];
  for (const item of ranked) {
    const itemTokens = tokenize(item.revision.statement);
    const isRedundant = kept.some((existing) => {
      if (
        existing.identity.familyId &&
        existing.identity.familyId === item.identity.familyId &&
        jaccardOverlap(tokenize(existing.revision.statement), itemTokens) >= 0.55
      ) {
        return true;
      }
      return jaccardOverlap(tokenize(existing.revision.statement), itemTokens) >= 0.7;
    });
    if (!isRedundant) {
      kept.push(item);
    }
  }
  return kept;
}

export function validateContextBudget(input: {
  lessons: readonly ContextPacketLesson[];
  budget: KnowledgeRetrievalRequest['budget'];
}): {
  fittingLessons: readonly ContextPacketLesson[];
  partialContextWarning: string | null;
} {
  const limitedCount = input.lessons.slice(0, Math.max(0, input.budget.maxLessons));
  const fittingLessons: ContextPacketLesson[] = [];
  let usedChars = 0;
  let droppedForEssentialLimitations = 0;

  for (const lesson of limitedCount) {
    // Section 23.4: Never strip counter-evidence or limitations to fit budget!
    const requiredTextLength =
      lesson.statement.length +
      lesson.guidance.length +
      (lesson.counterEvidenceSummary?.length ?? 0) +
      lesson.limitations.join(' ').length;

    if (usedChars + requiredTextLength <= input.budget.maxExcerptChars) {
      fittingLessons.push(lesson);
      usedChars += requiredTextLength;
    } else {
      droppedForEssentialLimitations += 1;
    }
  }

  const partialContextWarning =
    droppedForEssentialLimitations > 0 || input.lessons.length > limitedCount.length
      ? `Context budget omitted ${droppedForEssentialLimitations + Math.max(0, input.lessons.length - limitedCount.length)} eligible lesson(s) rather than stripping mandatory counter-evidence or limitations.`
      : null;

  return { fittingLessons, partialContextWarning };
}

export function buildKnowledgeContextPacket(input: {
  packetId: ID;
  request: KnowledgeRetrievalRequest;
  identities: readonly LearningIdentityRecord[];
  revisions: readonly LearningRevision[];
  envelopes: readonly LearningApplicabilityEnvelope[];
  evidencePool: readonly LearningEvidenceRef[];
  contradictions: readonly LearningContradiction[];
  playbooks: readonly CreativePlaybookRevision[];
  grants: readonly KnowledgeSharingGrant[];
  approvedGlobalReceiptIds: readonly string[];
  referenceClockIso: string;
}): KnowledgeContextPacket {
  // Step 1: Query strictly authorized records first (unauthorized records NEVER appear even in excludedAccessibleLessons!)
  const authorized = filterAuthorizedKnowledge({
    viewerWorkspaceId: input.request.context.workspaceId,
    viewerProjectId: input.request.context.projectId,
    viewerSeriesId: input.request.context.seriesId,
    identities: input.identities,
    revisions: input.revisions,
    grants: input.grants,
    approvedGlobalReceiptIds: input.approvedGlobalReceiptIds,
    referenceClockIso: input.referenceClockIso,
  });

  const eligibleForRanking: {
    identity: LearningIdentityRecord;
    revision: LearningRevision;
    applicability: ApplicabilityAssessment;
  }[] = [];
  const excludedAccessibleLessons: ExcludedAccessibleLessonNote[] = [];
  const revalidationNotes: string[] = [];

  for (const authItem of authorized) {
    if (
      input.request.requestedCategories.length > 0 &&
      !input.request.requestedCategories.includes(authItem.currentRevision.category)
    ) {
      excludedAccessibleLessons.push({
        learningRef: {
          entityId: authItem.identity.id,
          revisionId: authItem.currentRevision.id,
        },
        reason: `Category "${authItem.currentRevision.category}" outside requested categories.`,
      });
      continue;
    }

    const retrElig = evaluateRetrievalEligibility({
      identity: authItem.identity,
      revision: authItem.currentRevision,
      evidencePool: input.evidencePool,
      contradictions: input.contradictions,
      allowExploratoryProvisional: input.request.allowExploratoryProvisional,
      accessAllowed: true,
    });

    if (!retrElig.eligible) {
      excludedAccessibleLessons.push({
        learningRef: {
          entityId: authItem.identity.id,
          revisionId: authItem.currentRevision.id,
        },
        reason: retrElig.reason,
      });
      if (
        retrElig.state === 'restricted-contradiction' ||
        authItem.identity.lifecycle === 'needs-revalidation'
      ) {
        revalidationNotes.push(`${authItem.identity.id}: ${retrElig.reason}`);
      }
      continue;
    }

    const env = input.envelopes.find(
      (e) => e.id === authItem.currentRevision.applicabilityRef.entityId,
    );
    const app = resolveApplicability({
      identity: authItem.identity,
      revision: authItem.currentRevision,
      envelope: env,
      context: input.request.context,
      evidencePool: input.evidencePool,
      contradictions: input.contradictions,
      grants: input.grants,
      approvedGlobalReceiptIds: input.approvedGlobalReceiptIds,
      referenceClockIso: input.referenceClockIso,
    });

    if (app.outcome === 'applicable' || app.outcome === 'conditionally-applicable') {
      eligibleForRanking.push({
        identity: authItem.identity,
        revision: authItem.currentRevision,
        applicability: app,
      });
    } else {
      excludedAccessibleLessons.push({
        learningRef: {
          entityId: authItem.identity.id,
          revisionId: authItem.currentRevision.id,
        },
        reason: app.explanation,
      });
      if (app.outcome === 'review-required') {
        revalidationNotes.push(`${authItem.identity.id}: ${app.explanation}`);
      }
    }
  }

  const ranked = deduplicateRetrievedGuidance(
    rankRelevantKnowledge({
      candidates: eligibleForRanking,
      request: input.request,
      referenceClockIso: input.referenceClockIso,
    }),
  );

  const candidateLessons: ContextPacketLesson[] = ranked.map((r) => {
    const authEvidence = r.revision.evidenceRefs
      .map((evId) => input.evidencePool.find((ev) => ev.id === evId))
      .filter(
        (ev): ev is LearningEvidenceRef =>
          ev !== undefined &&
          canAccessEvidence({
            evidence: ev,
            viewerWorkspaceId: input.request.context.workspaceId,
            hasActiveSharingGrantForParentLearning:
              r.identity.originWorkspaceId !== input.request.context.workspaceId,
          }),
      );
    const opposing = authEvidence.filter((ev) => ev.relation === 'contradicts');

    return {
      learningRef: { entityId: r.identity.id, revisionId: r.revision.id },
      title: r.revision.title,
      statement: r.revision.statement,
      guidance: r.revision.guidance,
      applicability: r.applicability.outcome === 'applicable' ? 'applicable' : 'conditional',
      isProvisionalExploratory: r.identity.lifecycle === 'provisional',
      retrievalReasons: r.rankingFactors,
      evidenceRefs: authEvidence.map((ev) => ev.id),
      counterEvidenceSummary:
        opposing.length > 0
          ? `${opposing.length} counter-evidence source(s): ${opposing.map((o) => o.title).join('; ')}`
          : null,
      limitations: [...new Set([...r.revision.limitations, ...r.applicability.limitations])],
    };
  });

  const budgeted = validateContextBudget({
    lessons: candidateLessons,
    budget: input.request.budget,
  });

  const includedIds = new Set(budgeted.fittingLessons.map((l) => l.learningRef.entityId));
  const matchingPlaybooks: RevisionRef[] = [];
  for (const pb of input.playbooks) {
    if (matchingPlaybooks.length >= input.request.budget.maxPlaybooks) break;
    if (pb.status !== 'approved') continue;
    const depCheck = validatePlaybookDependencies({
      playbook: pb,
      identities: input.identities,
      revisions: input.revisions,
      viewerWorkspaceId: input.request.context.workspaceId,
      grants: input.grants,
      approvedGlobalReceiptIds: input.approvedGlobalReceiptIds,
      referenceClockIso: input.referenceClockIso,
    });
    if (
      depCheck.compilationEligible &&
      pb.entries.some((e) => includedIds.has(e.learningRef.entityId))
    ) {
      matchingPlaybooks.push({ entityId: pb.playbookId, revisionId: pb.id });
    }
  }

  return {
    id: input.packetId,
    workspaceId: input.request.context.workspaceId,
    consumerModule: input.request.requestingModule,
    context: input.request.context,
    lessons: budgeted.fittingLessons,
    playbookRefs: matchingPlaybooks,
    excludedAccessibleLessons,
    evidenceLimitations:
      budgeted.fittingLessons.length === 0
        ? ['No suitable reviewed knowledge is available for this context.']
        : [...new Set(budgeted.fittingLessons.flatMap((l) => l.limitations))],
    partialContextWarning: budgeted.partialContextWarning,
    revalidationNotes,
    policyRevisionRef: { entityId: 'LRN-GOV-POL', revisionId: 'v19.1' },
    authority: 'advisory',
    executionAuthorized: false,
    mode: input.request.allowExploratoryProvisional ? 'exploratory' : 'standard',
    createdAt: input.referenceClockIso,
  };
}

export function revalidateContextPacket(input: {
  packet: KnowledgeContextPacket;
  identities: readonly LearningIdentityRecord[];
  revisions: readonly LearningRevision[];
  evidencePool: readonly LearningEvidenceRef[];
  contradictions: readonly LearningContradiction[];
  grants: readonly KnowledgeSharingGrant[];
  approvedGlobalReceiptIds: readonly string[];
  referenceClockIso: string;
}): {
  validForCurrentReuse: boolean;
  staleOrBlockedReasons: readonly string[];
} {
  const reasons: string[] = [];

  for (const lesson of input.packet.lessons) {
    const ident = input.identities.find((i) => i.id === lesson.learningRef.entityId);
    const rev = input.revisions.find((r) => r.id === lesson.learningRef.revisionId);
    if (!ident || !rev) {
      reasons.push(`Referenced lesson ${lesson.learningRef.entityId} is missing.`);
      continue;
    }

    const access = canAccessLearning({
      identity: ident,
      revision: rev,
      viewerWorkspaceId: input.packet.workspaceId,
      viewerProjectId: input.packet.context.projectId,
      viewerSeriesId: input.packet.context.seriesId,
      consumerModule: input.packet.consumerModule,
      grants: input.grants,
      approvedGlobalReceiptIds: input.approvedGlobalReceiptIds,
      referenceClockIso: input.referenceClockIso,
    });
    if (!access.allowed) {
      reasons.push(
        `Access to ${lesson.learningRef.entityId}@${lesson.learningRef.revisionId} was revoked or expired.`,
      );
      continue;
    }

    if (ident.currentRevisionId !== lesson.learningRef.revisionId) {
      reasons.push(
        `Historical packet uses ${lesson.learningRef.entityId}@${lesson.learningRef.revisionId}, whereas current approved revision is ${ident.currentRevisionId}.`,
      );
    }

    const elig = evaluateRetrievalEligibility({
      identity: ident,
      revision: rev,
      evidencePool: input.evidencePool,
      contradictions: input.contradictions,
      allowExploratoryProvisional: input.packet.mode === 'exploratory',
      accessAllowed: true,
    });
    if (!elig.eligible) {
      reasons.push(`${lesson.learningRef.entityId}: ${elig.reason}`);
    }
  }

  return {
    validForCurrentReuse: reasons.length === 0,
    staleOrBlockedReasons: reasons,
  };
}

// ============================================================================
// 7. EVOLUTION, REVISION DIFF, CONTRADICTIONS & PLAYBOOKS (Sections 17–22, 29 & 34)
// ============================================================================

export interface RevisionFieldDiff {
  field:
    | 'title'
    | 'statement'
    | 'guidance'
    | 'evidenceAssessment'
    | 'scope'
    | 'evidenceRefs'
    | 'exclusions'
    | 'limitations';
  before: string;
  after: string;
  changed: boolean;
}

export function compareLearningRevisions(
  older: LearningRevision,
  newer: LearningRevision,
): readonly RevisionFieldDiff[] {
  const fmtScope = (s: KnowledgeScope) =>
    s.level === 'project'
      ? `project:${s.workspaceId}/${s.projectId}`
      : s.level === 'series'
        ? `series:${s.workspaceId}/${s.seriesId}`
        : s.level === 'workspace'
          ? `workspace:${s.workspaceId}`
          : s.level === 'shared'
            ? `shared:${s.originWorkspaceId}[${s.grantIds.join(',')}]`
            : `global:${s.originWorkspaceId}(${s.approvalReceiptId})`;

  const pairs: [RevisionFieldDiff['field'], string, string][] = [
    ['title', older.title, newer.title],
    ['statement', older.statement, newer.statement],
    ['guidance', older.guidance, newer.guidance],
    ['evidenceAssessment', older.evidenceAssessment, newer.evidenceAssessment],
    ['scope', fmtScope(older.scope), fmtScope(newer.scope)],
    ['evidenceRefs', older.evidenceRefs.join(', '), newer.evidenceRefs.join(', ')],
    ['exclusions', older.exclusions.join('; '), newer.exclusions.join('; ')],
    ['limitations', older.limitations.join('; '), newer.limitations.join('; ')],
  ];

  return pairs.map(([field, before, after]) => ({
    field,
    before,
    after,
    changed: before !== after,
  }));
}

export function createRevisionDraft(input: {
  baseRevision: LearningRevision;
  newRevisionId: ID;
  updates: Partial<
    Pick<
      LearningRevision,
      | 'title'
      | 'statement'
      | 'guidance'
      | 'evidenceRefs'
      | 'evidenceAssessment'
      | 'applicabilityRef'
      | 'scope'
      | 'limitations'
      | 'exclusions'
    >
  >;
  changeReason: string;
  authoredBy: string;
  authoredAt: string;
}): LearningRevision {
  // Approved revisions are never mutated in place — always creates a new draft revision!
  return {
    ...input.baseRevision,
    ...input.updates,
    id: input.newRevisionId,
    parentRevisionId: input.baseRevision.id,
    revisionNumber: input.baseRevision.revisionNumber + 1,
    status: 'draft',
    dataOrigin: 'local-human-draft',
    changeReason: input.changeReason.trim() || 'Material refinement draft',
    authoredBy: input.authoredBy.trim() || 'Human Knowledge Reviewer',
    authoredAt: input.authoredAt,
  };
}

export function detectSupersessionCycles(revisions: readonly LearningRevision[]): {
  hasCycle: boolean;
  cycleIds: readonly string[];
} {
  const byId = new Map(revisions.map((r) => [r.id, r]));
  for (const rev of revisions) {
    const visited = new Set<string>([rev.id]);
    let cur = rev.parentRevisionId;
    while (cur) {
      if (visited.has(cur)) {
        return { hasCycle: true, cycleIds: [...visited, cur] };
      }
      visited.add(cur);
      cur = byId.get(cur)?.parentRevisionId ?? null;
    }
  }
  return { hasCycle: false, cycleIds: [] };
}

export function detectRevalidationTriggers(input: {
  identity: LearningIdentityRecord;
  revision: LearningRevision;
  evidencePool: readonly LearningEvidenceRef[];
  contradictions: readonly LearningContradiction[];
  referenceClockIso: string;
}): readonly {
  trigger: RevalidationRequest['trigger'];
  explanation: string;
}[] {
  const triggers: { trigger: RevalidationRequest['trigger']; explanation: string }[] = [];
  if (input.identity.lifecycle === 'retracted' || input.identity.lifecycle === 'archived') {
    return triggers;
  }

  const evCheck = validateEvidenceReferences({
    evidenceIds: input.revision.evidenceRefs,
    evidencePool: input.evidencePool,
  });
  const integrity = assessEvidenceIntegrity(evCheck.resolved, evCheck.missingIds);
  if (integrity === 'source-invalidated') {
    triggers.push({
      trigger: 'source-invalidated',
      explanation: 'One or more supporting upstream sources were invalidated.',
    });
  }

  const openConflict = input.contradictions.find(
    (c) =>
      c.status !== 'resolved' &&
      (c.leftLearningRef.entityId === input.identity.id ||
        c.rightLearningRef.entityId === input.identity.id),
  );
  if (openConflict) {
    triggers.push({
      trigger: 'contradiction',
      explanation: `Open ${openConflict.materiality} contradiction (${openConflict.id}): ${openConflict.title}`,
    });
  }

  if (
    evaluateKnowledgeFreshness(input.identity, input.referenceClockIso) === 'overdue-revalidation'
  ) {
    triggers.push({
      trigger: 'review-due',
      explanation: `Scheduled review date (${input.identity.reviewDueAt}) passed; review required (not automatic falsehood).`,
    });
  }

  return triggers;
}

export function compareApplicabilityScopes(
  left: LearningApplicabilityEnvelope,
  right: LearningApplicabilityEnvelope,
): 'overlapping-comparable' | 'distinct-contexts' | 'partial-overlap' {
  const leftFormats = left.requiredConditions
    .filter((c) => c.field === 'content-format' || c.field === 'content-domain')
    .flatMap((c) => c.values);
  const rightFormats = right.requiredConditions
    .filter((c) => c.field === 'content-format' || c.field === 'content-domain')
    .flatMap((c) => c.values);

  if (leftFormats.length > 0 && rightFormats.length > 0) {
    const overlap = leftFormats.filter((v) => rightFormats.includes(v));
    if (overlap.length === 0) return 'distinct-contexts';
    if (overlap.length === leftFormats.length && overlap.length === rightFormats.length) {
      return 'overlapping-comparable';
    }
    return 'partial-overlap';
  }
  return 'partial-overlap';
}

export function detectPotentialContradictions(
  contradictions: readonly LearningContradiction[],
  workspaceId: string,
): readonly LearningContradiction[] {
  return contradictions.filter((c) => c.workspaceId === workspaceId);
}

export function validateResolutionProposal(input: {
  contradiction: LearningContradiction;
  proposedAction: ContradictionResolutionAction;
  rationale: string;
  reviewerId: string;
}): { valid: boolean; reason: string } {
  if (!input.reviewerId.trim() || !input.rationale.trim()) {
    return {
      valid: false,
      reason: 'Contradiction resolution requires human reviewer identity and explicit rationale.',
    };
  }
  if (
    input.contradiction.comparability === 'comparable' &&
    input.contradiction.materiality === 'material' &&
    input.proposedAction === 'coexist'
  ) {
    return {
      valid: false,
      reason:
        'Material opposing effects in identical contexts cannot simply "coexist" without restricting scope, refining statements, or requesting replication.',
    };
  }
  return { valid: true, reason: 'Resolution proposal valid.' };
}

export function createContradictionReceipt(input: {
  id: ID;
  contradiction: LearningContradiction;
  selectedResolution: ContradictionResolutionAction;
  rationale: string;
  reviewerId: string;
  effectiveAt: string;
  impactedDependencyIds: readonly string[];
}): ContradictionResolutionReceipt {
  return {
    id: input.id,
    contradictionId: input.contradiction.id,
    leftLearningRef: input.contradiction.leftLearningRef,
    rightLearningRef: input.contradiction.rightLearningRef,
    evidenceRefs: input.contradiction.evidenceRefs,
    comparability: input.contradiction.comparability,
    selectedResolution: input.selectedResolution,
    alternativeResolutions: ['restrict', 'refine', 'request-replication'],
    rationale: input.rationale.trim(),
    reviewerId: input.reviewerId.trim(),
    effectiveAt: input.effectiveAt,
    impactedDependencyIds: input.impactedDependencyIds,
  };
}

export interface PlaybookDependencyFinding {
  entryId: ID;
  pinnedRef: RevisionRef;
  latestRevisionId: ID | null;
  status:
    | 'healthy-pinned'
    | 'newer-revision-available'
    | 'quarantined-blocked'
    | 'retracted-blocked'
    | 'inaccessible-blocked';
  explanation: string;
}

export function validatePlaybookDependencies(input: {
  playbook: CreativePlaybookRevision;
  identities: readonly LearningIdentityRecord[];
  revisions: readonly LearningRevision[];
  viewerWorkspaceId: string;
  grants: readonly KnowledgeSharingGrant[];
  approvedGlobalReceiptIds: readonly string[];
  referenceClockIso: string;
}): {
  dependencyHealth: 'healthy' | 'upgrade-available' | 'blocked-stale-dependency';
  compilationEligible: boolean;
  findings: readonly PlaybookDependencyFinding[];
} {
  const findings: PlaybookDependencyFinding[] = [];
  let hasBlocked = false;
  let hasUpgrade = false;

  for (const entry of input.playbook.entries) {
    const ident = input.identities.find((i) => i.id === entry.learningRef.entityId);
    const pinnedRev = input.revisions.find((r) => r.id === entry.learningRef.revisionId);

    if (!ident || !pinnedRev) {
      hasBlocked = true;
      findings.push({
        entryId: entry.id,
        pinnedRef: entry.learningRef,
        latestRevisionId: null,
        status: 'inaccessible-blocked',
        explanation: 'Pinned lesson reference could not be resolved.',
      });
      continue;
    }

    const access = canAccessLearning({
      identity: ident,
      revision: pinnedRev,
      viewerWorkspaceId: input.viewerWorkspaceId,
      grants: input.grants,
      approvedGlobalReceiptIds: input.approvedGlobalReceiptIds,
      referenceClockIso: input.referenceClockIso,
    });

    if (!access.allowed) {
      hasBlocked = true;
      findings.push({
        entryId: entry.id,
        pinnedRef: entry.learningRef,
        latestRevisionId: null,
        status: 'inaccessible-blocked',
        explanation:
          'Pinned lesson is outside authorized workspace scope and cannot be exposed through Playbook.',
      });
      continue;
    }

    if (ident.lifecycle === 'retracted') {
      hasBlocked = true;
      findings.push({
        entryId: entry.id,
        pinnedRef: entry.learningRef,
        latestRevisionId: ident.currentRevisionId,
        status: 'retracted-blocked',
        explanation: `Pinned lesson ${ident.id} was retracted; current Playbook compilation blocked until entry is removed or revised.`,
      });
      continue;
    }

    if (ident.lifecycle === 'quarantined') {
      hasBlocked = true;
      findings.push({
        entryId: entry.id,
        pinnedRef: entry.learningRef,
        latestRevisionId: ident.currentRevisionId,
        status: 'quarantined-blocked',
        explanation: `Pinned lesson ${ident.id} is quarantined due to source concerns; Playbook restricted.`,
      });
      continue;
    }

    if (ident.currentRevisionId !== pinnedRev.id) {
      hasUpgrade = true;
      findings.push({
        entryId: entry.id,
        pinnedRef: entry.learningRef,
        latestRevisionId: ident.currentRevisionId,
        status: 'newer-revision-available',
        explanation: `Playbook remains pinned to ${pinnedRev.id} while ${ident.currentRevisionId} is available (never auto-upgraded without review).`,
      });
    } else {
      findings.push({
        entryId: entry.id,
        pinnedRef: entry.learningRef,
        latestRevisionId: ident.currentRevisionId,
        status: 'healthy-pinned',
        explanation: `Pinned to current approved revision ${pinnedRev.id}.`,
      });
    }
  }

  return {
    dependencyHealth: hasBlocked
      ? 'blocked-stale-dependency'
      : hasUpgrade
        ? 'upgrade-available'
        : 'healthy',
    compilationEligible: !hasBlocked,
    findings,
  };
}

export function compileConditionalGuidance(input: {
  playbook: CreativePlaybookRevision;
  context: CreativeTaskContext;
  identities: readonly LearningIdentityRecord[];
  revisions: readonly LearningRevision[];
  envelopes: readonly LearningApplicabilityEnvelope[];
  evidencePool: readonly LearningEvidenceRef[];
  contradictions: readonly LearningContradiction[];
  grants: readonly KnowledgeSharingGrant[];
  approvedGlobalReceiptIds: readonly string[];
  referenceClockIso: string;
}): {
  status: 'compiled-advisory' | 'restricted-dependencies';
  includedEntries: readonly {
    entry: PlaybookEntry;
    statement: string;
    outcome: 'applicable' | 'conditionally-applicable';
    limitations: readonly string[];
  }[];
  excludedEntries: readonly { entryId: ID; reason: string }[];
  unresolvedDependencies: readonly PlaybookDependencyFinding[];
} {
  const dep = validatePlaybookDependencies({
    playbook: input.playbook,
    identities: input.identities,
    revisions: input.revisions,
    viewerWorkspaceId: input.context.workspaceId,
    grants: input.grants,
    approvedGlobalReceiptIds: input.approvedGlobalReceiptIds,
    referenceClockIso: input.referenceClockIso,
  });

  if (!dep.compilationEligible) {
    return {
      status: 'restricted-dependencies',
      includedEntries: [],
      excludedEntries: [],
      unresolvedDependencies: dep.findings.filter((f) => f.status.endsWith('-blocked')),
    };
  }

  const includedEntries: {
    entry: PlaybookEntry;
    statement: string;
    outcome: 'applicable' | 'conditionally-applicable';
    limitations: readonly string[];
  }[] = [];
  const excludedEntries: { entryId: ID; reason: string }[] = [];

  for (const entry of input.playbook.entries) {
    const ident = input.identities.find((i) => i.id === entry.learningRef.entityId)!;
    const rev = input.revisions.find((r) => r.id === entry.learningRef.revisionId)!;
    const envId = entry.applicabilityRef?.entityId ?? rev.applicabilityRef.entityId;
    const env = input.envelopes.find((e) => e.id === envId);

    const app = resolveApplicability({
      identity: ident,
      revision: rev,
      envelope: env,
      context: input.context,
      evidencePool: input.evidencePool,
      contradictions: input.contradictions,
      grants: input.grants,
      approvedGlobalReceiptIds: input.approvedGlobalReceiptIds,
      referenceClockIso: input.referenceClockIso,
    });

    if (app.outcome === 'applicable' || app.outcome === 'conditionally-applicable') {
      includedEntries.push({
        entry,
        statement: rev.statement,
        outcome: app.outcome,
        limitations: app.limitations,
      });
    } else {
      excludedEntries.push({ entryId: entry.id, reason: app.explanation });
    }
  }

  return {
    status: 'compiled-advisory',
    includedEntries,
    excludedEntries,
    unresolvedDependencies: dep.findings.filter((f) => f.status !== 'healthy-pinned'),
  };
}

export function preparePlaybookUpgrade(input: {
  playbook: CreativePlaybookRevision;
  identities: readonly LearningIdentityRecord[];
  newRevisionId: ID;
  authoredBy: string;
  authoredAt: string;
}): CreativePlaybookRevision {
  const updatedEntries = input.playbook.entries
    .filter((entry) => {
      const ident = input.identities.find((i) => i.id === entry.learningRef.entityId);
      return ident && ident.lifecycle !== 'retracted' && ident.lifecycle !== 'quarantined';
    })
    .map((entry, idx) => {
      const ident = input.identities.find((i) => i.id === entry.learningRef.entityId)!;
      return {
        ...entry,
        order: idx + 1,
        learningRef: {
          entityId: ident.id,
          revisionId: ident.currentRevisionId,
        },
      };
    });

  return {
    ...input.playbook,
    id: input.newRevisionId,
    revisionNumber: input.playbook.revisionNumber + 1,
    entries: updatedEntries,
    status: 'draft',
    approvalReceiptId: null,
    authoredBy: input.authoredBy,
    authoredAt: input.authoredAt,
  };
}

// ============================================================================
// 8. TRANSFER SANDBOX, DEPENDENCY IMPACT, TIME MACHINE & FUNNEL METRICS (Sections 25–29 & 34)
// ============================================================================

export function compareTransferContexts(input: {
  envelope: LearningApplicabilityEnvelope;
  sourceWorkspace: TransferWorkspaceDescriptor;
  destinationWorkspace: TransferWorkspaceDescriptor;
  destinationContext: CreativeTaskContext;
}): {
  compatibleConditions: readonly string[];
  incompatibleConditions: readonly string[];
  unknownConditions: readonly string[];
  requiredValidationNote: string;
} {
  const excl = evaluateExclusionConditions(input.envelope, input.destinationContext);
  const req = evaluateRequiredConditions(input.envelope, input.destinationContext);

  const compatibleConditions = input.envelope.requiredConditions
    .filter((c) => req.matchedIds.includes(c.id))
    .map((c) => `${c.field} matches (${c.values.join(', ')})`);

  const incompatibleConditions = [
    ...excl.reasons,
    ...req.failureReasons,
    ...(input.sourceWorkspace.privacyTier === 'clinical-restricted'
      ? ['Clinical/restricted source evidence requires strict redaction before transfer.']
      : []),
  ];

  const unknownConditions = input.envelope.requiredConditions
    .filter((c) => req.unknownIds.includes(c.id))
    .map((c) => `${c.field} is unknown in destination context`);

  return {
    compatibleConditions,
    incompatibleConditions,
    unknownConditions,
    requiredValidationNote:
      incompatibleConditions.length > 0
        ? 'Direct transfer is not suitable; create a destination-specific hypothesis in Experiments before reuse.'
        : 'Transfer approval grants version-specific access only and does not prove effectiveness in destination domain.',
  };
}

export function assessTransferEligibility(input: {
  identity: LearningIdentityRecord;
  revision: LearningRevision;
  viewerWorkspaceId: string;
  privacyRightsStatus: LearningTransferRequest['privacyRightsStatus'];
}): { eligible: boolean; blockingReasons: readonly string[] } {
  const blocking: string[] = [];
  if (input.identity.originWorkspaceId !== input.viewerWorkspaceId) {
    blocking.push(
      'Only authorized origin-workspace stewards may initiate outbound sharing grants.',
    );
  }
  if (input.identity.lifecycle !== 'active') {
    blocking.push(
      `Only "active" reviewed lessons may be shared across workspaces (current: "${input.identity.lifecycle}").`,
    );
  }
  if (input.revision.scope.level === 'project') {
    blocking.push(
      'Project-restricted lesson requires scope elevation review before cross-workspace transfer.',
    );
  }
  if (input.privacyRightsStatus === 'restricted-blocked') {
    blocking.push('Evidence rights/privacy restrictions prohibit outbound transfer.');
  }
  return { eligible: blocking.length === 0, blockingReasons: blocking };
}

export function validateTransferApproval(input: {
  request: LearningTransferRequest;
  reviewerId: string;
}): { valid: boolean; reason: string } {
  if (!input.reviewerId.trim()) {
    return { valid: false, reason: 'Human transfer reviewer identity is required.' };
  }
  if (input.request.privacyRightsStatus === 'restricted-blocked') {
    return { valid: false, reason: 'Restricted source rights block transfer approval.' };
  }
  if (
    input.request.privacyRightsStatus === 'requires-redaction' &&
    input.request.requiredRedactions.length === 0
  ) {
    return { valid: false, reason: 'Redaction list is required before transfer approval.' };
  }
  return { valid: true, reason: 'Transfer request eligible for version-scoped grant.' };
}

export function evaluateGrantRevocation(
  grant: KnowledgeSharingGrant,
  revokedAtIso: string,
): KnowledgeSharingGrant {
  return {
    ...grant,
    revokedAt: revokedAtIso,
  };
}

export function evaluateDependencyImpact(input: {
  learningId: ID;
  currentRevisionId: ID;
  lifecycle: LearningLifecycle;
  playbooks: readonly CreativePlaybookRevision[];
  packets: readonly KnowledgeContextPacket[];
  grants: readonly KnowledgeSharingGrant[];
  applications: readonly LearningApplication[];
}): readonly {
  entityKind: 'playbook' | 'context-packet' | 'sharing-grant' | 'application';
  entityId: ID;
  pinnedRevisionId: ID;
  classification:
    | 'historical-reference-only'
    | 'playbook-update-required'
    | 'retrieval-blocked'
    | 'transfer-review-required'
    | 'current-dependency-requiring-review';
  summary: string;
}[] {
  const items: {
    entityKind: 'playbook' | 'context-packet' | 'sharing-grant' | 'application';
    entityId: ID;
    pinnedRevisionId: ID;
    classification:
      | 'historical-reference-only'
      | 'playbook-update-required'
      | 'retrieval-blocked'
      | 'transfer-review-required'
      | 'current-dependency-requiring-review';
    summary: string;
  }[] = [];

  const isSuspended = input.lifecycle === 'retracted' || input.lifecycle === 'quarantined';

  for (const pb of input.playbooks) {
    for (const entry of pb.entries) {
      if (entry.learningRef.entityId === input.learningId) {
        items.push({
          entityKind: 'playbook',
          entityId: pb.playbookId,
          pinnedRevisionId: entry.learningRef.revisionId,
          classification: isSuspended
            ? 'retrieval-blocked'
            : entry.learningRef.revisionId !== input.currentRevisionId
              ? 'playbook-update-required'
              : 'current-dependency-requiring-review',
          summary: `${pb.title} (pinned ${entry.learningRef.revisionId})`,
        });
      }
    }
  }

  for (const pkt of input.packets) {
    for (const l of pkt.lessons) {
      if (l.learningRef.entityId === input.learningId) {
        items.push({
          entityKind: 'context-packet',
          entityId: pkt.id,
          pinnedRevisionId: l.learningRef.revisionId,
          classification:
            isSuspended || l.learningRef.revisionId !== input.currentRevisionId
              ? 'historical-reference-only'
              : 'current-dependency-requiring-review',
          summary: `Packet ${pkt.id} -> ${pkt.consumerModule} (${l.learningRef.revisionId})`,
        });
      }
    }
  }

  for (const g of input.grants) {
    if (g.sourceLearningRef.entityId === input.learningId && !g.revokedAt) {
      items.push({
        entityKind: 'sharing-grant',
        entityId: g.id,
        pinnedRevisionId: g.sourceLearningRef.revisionId,
        classification: 'transfer-review-required',
        summary: `Grant ${g.id} -> [${g.destinationWorkspaceIds.join(', ')}] (${g.sourceLearningRef.revisionId})`,
      });
    }
  }

  for (const app of input.applications) {
    if (app.learningRef.entityId === input.learningId) {
      items.push({
        entityKind: 'application',
        entityId: app.id,
        pinnedRevisionId: app.learningRef.revisionId,
        classification: 'historical-reference-only',
        summary: `Application ${app.id} in ${app.destinationLabel} (${app.lifecycle})`,
      });
    }
  }

  return items;
}

function makeRatioMetric(input: {
  metricId: string;
  label: string;
  numerator: number;
  denominator: number;
  reportingPeriod: string;
  countingUnit: string;
  applicablePopulation: string;
  missingnessLimitations: string;
}): RatioMetricWithDenominator {
  if (input.denominator <= 0) {
    return {
      ...input,
      ratePct: null,
      availability: 'unavailable-zero-denominator',
    };
  }
  return {
    ...input,
    ratePct: Math.round((input.numerator / input.denominator) * 1000) / 10,
    availability: 'available',
  };
}

/**
 * Utilization Funnel & Impact Metrics (Section 27):
 * Strictly uses one consistent cohort unit (LearningApplication lifecycle cohorts) and never
 * equates high usage frequency with causal effectiveness!
 */
export function calculateApplicationFunnel(
  applications: readonly LearningApplication[],
  reportingPeriod = 'Last 90d synthetic cohort',
): {
  cohortTotal: number;
  retrievedCount: number;
  proposedCount: number;
  approvedCount: number;
  appliedCount: number;
  outcomeObservedCount: number;
  proposalInclusionRate: RatioMetricWithDenominator;
  approvalRate: RatioMetricWithDenominator;
  applicationRate: RatioMetricWithDenominator;
  outcomeCoverageRate: RatioMetricWithDenominator;
  repeatedErrorRate: RatioMetricWithDenominator;
} {
  const stageRank: Record<LearningApplication['lifecycle'], number> = {
    retrieved: 1,
    proposed: 2,
    reviewed: 3,
    declined: 3,
    approved: 4,
    applied: 5,
    'outcome-observed': 6,
  };

  const retrievedCount = applications.filter((a) => stageRank[a.lifecycle] >= 1).length;
  const proposedCount = applications.filter((a) => stageRank[a.lifecycle] >= 2).length;
  const reviewedCount = applications.filter((a) => stageRank[a.lifecycle] >= 3).length;
  const approvedCount = applications.filter((a) => stageRank[a.lifecycle] >= 4).length;
  const appliedCount = applications.filter((a) => stageRank[a.lifecycle] >= 5).length;
  const outcomeObservedCount = applications.filter(
    (a) => a.lifecycle === 'outcome-observed' || a.outcomeRefs.length > 0,
  ).length;
  const repeatedErrors = applications.filter((a) => Boolean(a.documentedErrorDetected)).length;

  const unit = 'unique LearningApplication cohort records';
  const pop = 'Authorized workspace knowledge application records';
  const lim = 'Utilization tracks workflow adoption only and never proves causal creative lift.';

  return {
    cohortTotal: applications.length,
    retrievedCount,
    proposedCount,
    approvedCount,
    appliedCount,
    outcomeObservedCount,
    proposalInclusionRate: makeRatioMetric({
      metricId: 'proposal-inclusion-rate',
      label: 'Proposal Inclusion Rate',
      numerator: proposedCount,
      denominator: retrievedCount,
      reportingPeriod,
      countingUnit: unit,
      applicablePopulation: pop,
      missingnessLimitations: lim,
    }),
    approvalRate: makeRatioMetric({
      metricId: 'approval-rate',
      label: 'Human Approval Rate',
      numerator: approvedCount,
      denominator: reviewedCount,
      reportingPeriod,
      countingUnit: unit,
      applicablePopulation: pop,
      missingnessLimitations: lim,
    }),
    applicationRate: makeRatioMetric({
      metricId: 'application-rate',
      label: 'Confirmed Application Rate',
      numerator: appliedCount,
      denominator: approvedCount,
      reportingPeriod,
      countingUnit: unit,
      applicablePopulation: pop,
      missingnessLimitations: lim,
    }),
    outcomeCoverageRate: makeRatioMetric({
      metricId: 'outcome-coverage',
      label: 'Outcome Evidence Coverage',
      numerator: outcomeObservedCount,
      denominator: appliedCount,
      reportingPeriod,
      countingUnit: unit,
      applicablePopulation: pop,
      missingnessLimitations:
        'Missing outcomes remain unassessed — never counted as negative or positive.',
    }),
    repeatedErrorRate: makeRatioMetric({
      metricId: 'repeated-error-rate',
      label: 'Documented Issue / Error Rate',
      numerator: repeatedErrors,
      denominator: reviewedCount,
      reportingPeriod,
      countingUnit: unit,
      applicablePopulation: pop,
      missingnessLimitations: lim,
    }),
  };
}

export function calculateOutcomeCoverage(
  learningId: ID,
  applications: readonly LearningApplication[],
): {
  appliedCount: number;
  withOutcomeCount: number;
  coveragePct: number | null;
  effectivenessEstablished: boolean;
  note: string;
} {
  const forLesson = applications.filter(
    (a) =>
      a.learningRef.entityId === learningId &&
      (a.lifecycle === 'applied' || a.lifecycle === 'outcome-observed'),
  );
  const withOutcome = forLesson.filter(
    (a) => a.lifecycle === 'outcome-observed' && a.outcomeRefs.length > 0,
  );
  const hasCausal = withOutcome.some((a) => a.attribution === 'causal-within-assumptions');
  return {
    appliedCount: forLesson.length,
    withOutcomeCount: withOutcome.length,
    coveragePct:
      forLesson.length > 0 ? Math.round((withOutcome.length / forLesson.length) * 1000) / 10 : null,
    effectivenessEstablished: hasCausal,
    note:
      forLesson.length > 0 && withOutcome.length === 0
        ? `Applied ${forLesson.length} time(s) with 0 outcome records — high usage never upgrades evidence strength.`
        : 'Application count tracked separately from empirical outcome attribution.',
  };
}

export function validateAttributionClaims(input: {
  requestedAttribution: ApplicationAttributionKind;
  outcomeEvidenceItems: readonly LearningEvidenceRef[];
}): { valid: boolean; reason: string } {
  if (input.requestedAttribution === 'causal-within-assumptions') {
    const hasReviewedCausal = input.outcomeEvidenceItems.some(
      (ev) =>
        !ev.isAiGeneratedSummary &&
        ev.permittedInterpretation === 'causal-within-assumptions' &&
        ev.integrity === 'available' &&
        ev.reviewState === 'reviewed',
    );
    if (!hasReviewedCausal) {
      return {
        valid: false,
        reason:
          'Causal attribution requires a compatible reviewed upstream experimental result; observational outcomes permit at most positive/negative association.',
      };
    }
  }
  return { valid: true, reason: 'Attribution level matches upstream evidence bounds.' };
}

export function inspectKnowledgeHealthDimensions(input: {
  identity: LearningIdentityRecord;
  revision: LearningRevision;
  envelope: LearningApplicabilityEnvelope | undefined;
  evidencePool: readonly LearningEvidenceRef[];
  playbooks: readonly CreativePlaybookRevision[];
  packets: readonly KnowledgeContextPacket[];
  grants: readonly KnowledgeSharingGrant[];
  approvedGlobalReceiptIds: readonly string[];
  referenceClockIso: string;
}): KnowledgeHealthInspection {
  const evCheck = validateEvidenceReferences({
    evidenceIds: input.revision.evidenceRefs,
    evidencePool: input.evidencePool,
  });
  const origins = groupSharedEvidenceOrigins(evCheck.resolved);
  const integrity = assessEvidenceIntegrity(evCheck.resolved, evCheck.missingIds);
  const freshness = evaluateKnowledgeFreshness(input.identity, input.referenceClockIso);

  const deps = evaluateDependencyImpact({
    learningId: input.identity.id,
    currentRevisionId: input.revision.id,
    lifecycle: input.identity.lifecycle,
    playbooks: input.playbooks,
    packets: input.packets,
    grants: input.grants,
    applications: [],
  });

  const hasBlockedDep = deps.some((d) => d.classification === 'retrieval-blocked');
  const hasStalePlaybook = deps.some((d) => d.classification === 'playbook-update-required');
  const hasPacketDrift = deps.some((d) => d.classification === 'historical-reference-only');

  const activeGrants = input.grants.filter(
    (g) =>
      g.sourceLearningRef.entityId === input.identity.id &&
      !g.revokedAt &&
      (!g.expiresAt || Date.parse(g.expiresAt) > Date.parse(input.referenceClockIso)),
  );

  let transferEligibility: KnowledgeHealthInspection['transferEligibility'] = 'workspace-only';
  if (input.identity.lifecycle === 'quarantined' || input.identity.lifecycle === 'retracted') {
    transferEligibility = 'revoked-or-blocked';
  } else if (input.revision.scope.level === 'project' || input.revision.scope.level === 'series') {
    transferEligibility = 'project-or-series-restricted';
  } else if (
    input.revision.scope.level === 'global' &&
    input.approvedGlobalReceiptIds.includes(input.revision.scope.approvalReceiptId)
  ) {
    transferEligibility = 'global-governed';
  } else if (activeGrants.length > 0) {
    transferEligibility = 'active-sharing-grant';
  }

  return {
    learningRef: { entityId: input.identity.id, revisionId: input.revision.id },
    evidenceIntegrity: integrity,
    evidenceStrength: input.revision.evidenceAssessment,
    independentOriginCount: origins.independentOriginIds.length,
    totalReferenceCount: evCheck.resolved.length,
    evidenceConsistency:
      evCheck.empiricalContradicting.length > 0 && evCheck.empiricalSupporting.length > 0
        ? 'mixed'
        : evCheck.empiricalContradicting.length > 0
          ? 'contradicted'
          : origins.independentSupportingOriginIds.length > 1
            ? 'consistent'
            : 'single-source',
    reviewStatus:
      input.identity.lifecycle === 'retracted'
        ? 'retracted'
        : input.identity.lifecycle === 'provisional'
          ? 'provisional-review'
          : input.revision.status === 'approved'
            ? 'human-reviewed'
            : 'unreviewed-draft',
    contextFreshness: freshness,
    applicabilityClarity:
      input.envelope &&
      input.envelope.requiredConditions.length > 0 &&
      input.envelope.exclusionConditions.length > 0
        ? 'explicit'
        : input.envelope
          ? 'partial'
          : 'missing-exclusions',
    dependencyIntegrity: hasBlockedDep
      ? 'blocked-dependency'
      : hasStalePlaybook
        ? 'stale-playbook-reference'
        : hasPacketDrift
          ? 'packet-drift'
          : 'healthy',
    transferEligibility,
    generalizability: input.envelope?.replicationRequired
      ? 'requires-replication'
      : 'scoped-only-not-universal',
  };
}

export function assessMaintenanceDebt(input: {
  authorizedRecords: readonly {
    identity: LearningIdentityRecord;
    currentRevision: LearningRevision;
  }[];
  envelopes: readonly LearningApplicabilityEnvelope[];
  evidencePool: readonly LearningEvidenceRef[];
  contradictions: readonly LearningContradiction[];
  playbooks: readonly CreativePlaybookRevision[];
  transferRequests: readonly LearningTransferRequest[];
  identities: readonly LearningIdentityRecord[];
  revisions: readonly LearningRevision[];
  grants: readonly KnowledgeSharingGrant[];
  approvedGlobalReceiptIds: readonly string[];
  viewerWorkspaceId: string;
  referenceClockIso: string;
}): KnowledgeMaintenanceDebtSummary {
  let overdueReviewsCount = 0;
  let invalidatedSourceRefsCount = 0;
  let quarantinedRecordsCount = 0;
  let missingApplicabilityCount = 0;

  for (const { identity, currentRevision } of input.authorizedRecords) {
    if (
      evaluateKnowledgeFreshness(identity, input.referenceClockIso) === 'overdue-revalidation' ||
      identity.lifecycle === 'needs-revalidation'
    ) {
      overdueReviewsCount += 1;
    }
    if (identity.lifecycle === 'quarantined') {
      quarantinedRecordsCount += 1;
    }
    const ev = validateEvidenceReferences({
      evidenceIds: currentRevision.evidenceRefs,
      evidencePool: input.evidencePool,
    });
    if (assessEvidenceIntegrity(ev.resolved, ev.missingIds) === 'source-invalidated') {
      invalidatedSourceRefsCount += 1;
    }
    const env = input.envelopes.find((e) => e.id === currentRevision.applicabilityRef.entityId);
    if (!env || env.requiredConditions.length === 0 || env.exclusionConditions.length === 0) {
      missingApplicabilityCount += 1;
    }
  }

  const unresolvedContradictionsCount = input.contradictions.filter(
    (c) => c.workspaceId === input.viewerWorkspaceId && c.status !== 'resolved',
  ).length;

  const stalePlaybooksCount = input.playbooks.filter((pb) => {
    const scopeWs =
      pb.scope.level === 'shared' || pb.scope.level === 'global'
        ? pb.scope.originWorkspaceId
        : pb.scope.workspaceId;
    if (scopeWs !== input.viewerWorkspaceId) return false;
    const dep = validatePlaybookDependencies({
      playbook: pb,
      identities: input.identities,
      revisions: input.revisions,
      viewerWorkspaceId: input.viewerWorkspaceId,
      grants: input.grants,
      approvedGlobalReceiptIds: input.approvedGlobalReceiptIds,
      referenceClockIso: input.referenceClockIso,
    });
    return dep.dependencyHealth !== 'healthy';
  }).length;

  const unreviewedTransfersCount = input.transferRequests.filter(
    (tr) =>
      (tr.sourceWorkspaceId === input.viewerWorkspaceId ||
        tr.destinationWorkspaceId === input.viewerWorkspaceId) &&
      (tr.status === 'draft' || tr.status === 'under-review'),
  ).length;

  return {
    overdueReviewsCount,
    unresolvedContradictionsCount,
    invalidatedSourceRefsCount,
    quarantinedRecordsCount,
    missingApplicabilityCount,
    stalePlaybooksCount,
    unreviewedTransfersCount,
  };
}

export function buildAuthorizedKnowledgeGraph(input: {
  focusLearningId: ID;
  viewerWorkspaceId: string;
  viewerProjectId?: string;
  viewerSeriesId?: string;
  relationFilter: 'all' | KnowledgeRelation['kind'];
  relations: readonly KnowledgeRelation[];
  identities: readonly LearningIdentityRecord[];
  revisions: readonly LearningRevision[];
  grants: readonly KnowledgeSharingGrant[];
  approvedGlobalReceiptIds: readonly string[];
  referenceClockIso: string;
}): readonly KnowledgeRelation[] {
  const authorizedIds = new Set(
    filterAuthorizedKnowledge({
      viewerWorkspaceId: input.viewerWorkspaceId,
      viewerProjectId: input.viewerProjectId,
      viewerSeriesId: input.viewerSeriesId,
      identities: input.identities,
      revisions: input.revisions,
      grants: input.grants,
      approvedGlobalReceiptIds: input.approvedGlobalReceiptIds,
      referenceClockIso: input.referenceClockIso,
    }).map((x) => x.identity.id),
  );

  if (!authorizedIds.has(input.focusLearningId)) {
    return [];
  }

  return input.relations.filter((rel) => {
    if (input.relationFilter !== 'all' && rel.kind !== input.relationFilter) return false;
    // Prevent cross-workspace relationship leakage
    if (
      rel.workspaceId !== input.viewerWorkspaceId &&
      !(rel.from.kind === 'learning' && authorizedIds.has(rel.from.ref.entityId)) &&
      !(rel.to.kind === 'learning' && authorizedIds.has(rel.to.ref.entityId))
    ) {
      return false;
    }
    if (rel.from.kind === 'learning' && !authorizedIds.has(rel.from.ref.entityId)) return false;
    if (rel.to.kind === 'learning' && !authorizedIds.has(rel.to.ref.entityId)) return false;

    const touchesFocus =
      rel.from.ref.entityId === input.focusLearningId ||
      rel.to.ref.entityId === input.focusLearningId;
    return touchesFocus;
  });
}

// ============================================================================
// 9. LEGACY V14 LEARNING RECORD COMPATIBILITY ADAPTER (Section 33.1)
// ============================================================================

export function mapV19LifecycleToLegacyStatus(
  lifecycle: LearningLifecycle,
  override?: LearningRecordStatus,
): LearningRecordStatus {
  if (override) return override;
  switch (lifecycle) {
    case 'active':
      return 'validated';
    case 'provisional':
      return 'pending-replication';
    case 'needs-revalidation':
    case 'quarantined':
      return 'review-required';
    case 'superseded':
      return 'superseded';
    case 'retracted':
      return 'retracted';
    case 'archived':
      return 'under-review';
  }
}

export function projectLegacyLearningRecordsFromV19(input: {
  identities: readonly LearningIdentityRecord[];
  revisions: readonly LearningRevision[];
  envelopes: readonly LearningApplicabilityEnvelope[];
}): LearningRecord[] {
  const projected: LearningRecord[] = [];

  for (const ident of input.identities) {
    if (!ident.legacyCompatibility?.includeInV14LegacyList) continue;
    const rev = input.revisions.find((r) => r.id === ident.currentRevisionId);
    if (!rev) continue;
    const env = input.envelopes.find((e) => e.id === rev.applicabilityRef.entityId);

    const platforms = env?.requiredConditions
      .filter((c) => c.field === 'platform')
      .flatMap((c) => c.values) ?? ['YouTube'];
    const formats = (env?.requiredConditions
      .filter((c) => c.field === 'content-format')
      .flatMap((c) => c.values) ?? ['long-form']) as ContentFormat[];

    projected.push({
      id: ident.id,
      revisionId: rev.id,
      previousRevisionId: rev.parentRevisionId ?? undefined,
      workspaceId: ident.originWorkspaceId,
      title: rev.title,
      findingSummary: rev.statement,
      conditionalGuidance: rev.guidance,
      scope: {
        platforms,
        contentFormats: formats,
        topicTags: ident.legacyCompatibility.topicTags,
        appliesTo: [env?.summaryLabel ?? rev.title],
        excludes: rev.exclusions,
        prerequisites: env?.requiredCapabilities ?? [],
      },
      supportingEvidenceIds: ident.legacyCompatibility.legacyEvidenceIds,
      supportingExperimentRefs: ident.legacyCompatibility.supportingExperimentRefs,
      supportingMetricVersion: ident.legacyCompatibility.supportingMetricVersion,
      contradictoryEvidenceIds: ident.legacyCompatibility.legacyContradictoryIds,
      limitations: rev.limitations,
      reassessmentRequirements: ident.legacyCompatibility.reassessmentRequirements,
      evidenceKind:
        rev.evidenceAssessment === 'supported' &&
        ident.legacyCompatibility.supportingExperimentRefs.length > 0
          ? ident.originWorkspaceId === 'vas-workspace'
            ? 'replicated-experimental'
            : 'experimental'
          : 'observational',
      destinationModules: ident.legacyCompatibility.destinationModules,
      status: mapV19LifecycleToLegacyStatus(
        ident.lifecycle,
        ident.legacyCompatibility.legacyStatusOverride,
      ),
      reviewedByUserId: rev.authoredBy,
      reviewedAt: rev.authoredAt,
      reviewDueAt: ident.reviewDueAt ?? undefined,
      retractionReason: ident.retractionInfo?.reason,
    });
  }

  return projected;
}
