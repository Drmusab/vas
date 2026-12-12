import test from 'node:test';
import assert from 'node:assert/strict';
import { FUTURE_LEARNING_DATA_GATE } from '../src/lib/analyze/domain.ts';
import { FIXED_ANALYZE_CLOCK, createAnalyzeFixtures } from '../src/lib/analyze/fixtures.ts';
import {
  LEARNING_V19_ADVISOR_SPECIALISTS,
  LEARNING_V19_CANDIDATE_SKILL_IDS,
  LEARNING_V19_CAPABILITY_GAP_AUDIT,
  LEARNING_V19_SCRIPT_CONTRACT_MAP,
  resolveAnalyzeSkillPassports,
} from '../src/lib/analyze/skills-platforms.ts';
import {
  assessEvidenceIntegrity,
  assessMaintenanceDebt,
  buildAuthorizedKnowledgeGraph,
  buildKnowledgeContextPacket,
  calculateApplicationFunnel,
  calculateOutcomeCoverage,
  canAccessLearning,
  compareLearningRevisions,
  compileConditionalGuidance,
  createKnowledgeReviewReceipt,
  createRevisionDraft,
  detectSupersessionCycles,
  evaluateGrantRevocation,
  evaluateKnowledgeFreshness,
  evaluatePromotionGates,
  evaluateRetrievalEligibility,
  filterAuthorizedKnowledge,
  groupSharedEvidenceOrigins,
  preparePlaybookUpgrade,
  resolveApplicability,
  resolveCompatibleEffectDisplay,
  revalidateContextPacket,
  sanitizeConsumerResult,
  validateApprovalRevisionBinding,
  validateAttributionClaims,
  validateEvidenceReferences,
  validateLearningCandidate,
  validateLearningLifecycleTransition,
  validatePlaybookDependencies,
  validateResolutionProposal,
  validateSharingGrant,
} from '../src/lib/analyze/engines.ts';

test('Learning V19 Governance & Evidence Integrity — verifies Promotion Gates, AI non-proof, Shared-Origin Guard (Fixture K), immutable revisions, and contradictions (Sections 39.1–39.2)', () => {
  const fx = createAnalyzeFixtures().v19Learning;

  // 1. Candidate without empirical source evidence (LC-043) -> Active promotion blocked
  const lc043 = fx.candidates.find((c) => c.id === 'LC-043')!;
  const gate043 = evaluatePromotionGates({
    candidate: lc043,
    evidencePool: fx.evidencePool,
    envelopes: fx.envelopes,
    revisions: fx.revisions,
    identities: fx.identities,
  });
  assert.equal(gate043.activePromotionEligible, false);
  assert.equal(gate043.provisionalPromotionEligible, false);

  // 2. Unsupported causal statement from observational curve (LC-044) -> Active promotion blocked
  const lc044 = fx.candidates.find((c) => c.id === 'LC-044')!;
  const gate044 = evaluatePromotionGates({
    candidate: lc044,
    evidencePool: fx.evidencePool,
    envelopes: fx.envelopes,
    revisions: fx.revisions,
    identities: fx.identities,
  });
  assert.equal(gate044.activePromotionEligible, false);
  assert.equal(gate044.gates.find((g) => g.kind === 'validity')?.outcome, 'blocked');

  // 3. AI recommendation without empirical evidence + repeated rejected belief (LC-046) -> Blocked!
  const lc046 = fx.candidates.find((c) => c.id === 'LC-046')!;
  const val046 = validateLearningCandidate({
    candidate: lc046,
    evidencePool: fx.evidencePool,
    identities: fx.identities,
  });
  assert.equal(val046.valid, false);
  const gate046 = evaluatePromotionGates({
    candidate: lc046,
    evidencePool: fx.evidencePool,
    envelopes: fx.envelopes,
    revisions: fx.revisions,
    identities: fx.identities,
  });
  assert.equal(gate046.activePromotionEligible, false);

  // 4. Human approval with blocked mandatory gate -> Active promotion blocked!
  const blockedReceipt = createKnowledgeReviewReceipt({
    id: 'KRR-TEST-BLOCKED',
    learningRef: { entityId: 'LC-043', revisionId: 'lc-rev-1' },
    gateEvaluations: gate043.gates,
    decision: 'approve-active',
    reviewerId: 'Dr. Musab',
    rationale: 'Attempt override without evidence',
    reviewedAt: FIXED_ANALYZE_CLOCK,
    reviewDueAt: null,
  });
  assert.equal(blockedReceipt.status, 'blocked');
  assert.equal(
    validateLearningLifecycleTransition({
      from: 'candidate',
      to: 'active',
      hasMatchingReviewReceipt: true,
      mandatoryGatesBlocked: true,
    }).allowed,
    false,
  );

  // 5. Fixture K — Shared Evidence Origin Guard on LR-014 (3 refs to ORIG-EXP-VSA-01 + 1 ref to ORIG-EXP-VSA-04 = 2 supporting origins, NOT 4!)
  const lr014Rev = fx.revisions.find((r) => r.id === 'lr-014-v2')!;
  const ev014 = validateEvidenceReferences({
    evidenceIds: lr014Rev.evidenceRefs,
    evidencePool: fx.evidencePool,
  });
  assert.equal(ev014.aiSummaryRefs.length, 1); // LEV-014-AI-SUM separated from empirical!
  const origins014 = groupSharedEvidenceOrigins(ev014.resolved);
  assert.equal(origins014.independentSupportingOriginIds.length, 2);
  assert.ok(origins014.duplicateSummaryIds.includes('LEV-014-RETRO'));
  assert.ok(origins014.duplicateSummaryIds.includes('LEV-014-AI-SUM'));

  // 6. Invalidated source evidence (LR-052 -> EXP-031 SRM) triggers source-invalidated & blocks retrieval
  const lr052Ident = fx.identities.find((i) => i.id === 'LR-052')!;
  const lr052Rev = fx.revisions.find((r) => r.id === 'lr-052-v2')!;
  const ev052 = validateEvidenceReferences({
    evidenceIds: lr052Rev.evidenceRefs,
    evidencePool: fx.evidencePool,
  });
  assert.equal(assessEvidenceIntegrity(ev052.resolved, ev052.missingIds), 'source-invalidated');
  assert.equal(
    evaluateRetrievalEligibility({
      identity: lr052Ident,
      revision: lr052Rev,
      evidencePool: fx.evidencePool,
      contradictions: fx.contradictions,
      allowExploratoryProvisional: true,
      accessAllowed: true,
    }).eligible,
    false,
  );

  // 7. Incompatible effect units (pp vs CTR pp different comparableGroupKey) -> Not comparable, never averaged
  const incomp = resolveCompatibleEffectDisplay([
    fx.evidencePool.find((e) => e.id === 'LEV-014-EXP1')!, // yt-completion-pp
    fx.evidencePool.find((e) => e.id === 'LEV-018-THUMB')!, // yt-ctr-pp
  ]);
  assert.equal(incomp.status, 'not-comparable');

  // 8. Approved revision edited -> new draft revision required; older receipt does NOT authorize new revision!
  const draftV3 = createRevisionDraft({
    baseRevision: lr014Rev,
    newRevisionId: 'lr-014-v3-draft',
    updates: { guidance: 'Updated guidance for v3.' },
    changeReason: 'Test immutability',
    authoredBy: 'Dr. Musab',
    authoredAt: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(lr014Rev.status, 'approved'); // Original untouched!
  assert.equal(draftV3.status, 'draft');
  assert.equal(draftV3.parentRevisionId, 'lr-014-v2');
  const revDiffs = compareLearningRevisions(lr014Rev, draftV3);
  assert.equal(revDiffs.find((d) => d.field === 'guidance')?.changed, true);
  assert.equal(revDiffs.find((d) => d.field === 'statement')?.changed, false);
  const receiptV2 = fx.reviewReceipts.find((r) => r.id === 'KRR-014-V2')!;
  assert.equal(
    validateApprovalRevisionBinding({ receipt: receiptV2, revision: lr014Rev }).valid,
    true,
  );
  assert.equal(
    validateApprovalRevisionBinding({ receipt: receiptV2, revision: draftV3 }).valid,
    false,
  );
  assert.equal(detectSupersessionCycles([...fx.revisions, draftV3]).hasCycle, false);

  // 9. Material Contradiction (Fixture D: CTR-LRN-02) restricts retrieval & blocks 'coexist' resolution
  const lr044Ident = fx.identities.find((i) => i.id === 'LR-044')!;
  const lr044Rev = fx.revisions.find((r) => r.id === 'lr-044-v1')!;
  assert.equal(
    evaluateRetrievalEligibility({
      identity: lr044Ident,
      revision: lr044Rev,
      evidencePool: fx.evidencePool,
      contradictions: fx.contradictions,
      allowExploratoryProvisional: false,
      accessAllowed: true,
    }).state,
    'restricted-contradiction',
  );
  const ctr02 = fx.contradictions.find((c) => c.id === 'CTR-LRN-02')!;
  assert.equal(
    validateResolutionProposal({
      contradiction: ctr02,
      proposedAction: 'coexist',
      rationale: 'Try to coexist identical contexts',
      reviewerId: 'Dr. Musab',
    }).valid,
    false,
  );
  // Context-dependent pair (Fixture C: CTR-LRN-01) DOES permit 'coexist'!
  const ctr01 = fx.contradictions.find((c) => c.id === 'CTR-LRN-01')!;
  assert.equal(
    validateResolutionProposal({
      contradiction: ctr01,
      proposedAction: 'coexist',
      rationale: 'Tutorial vs Documentary contexts are distinct',
      reviewerId: 'Dr. Musab',
    }).valid,
    true,
  );

  // 10. Review date exceeded -> overdue-revalidation (not automatic falsehood)
  const driftIdent = fx.identities.find((i) => i.id === 'lr-universal-short-intro')!;
  assert.equal(evaluateKnowledgeFreshness(driftIdent, FIXED_ANALYZE_CLOCK), 'overdue-revalidation');
});

test('Learning V19 Applicability, Workspace Isolation (Fixture G), Sharing Grants & Revocation (Fixture H), and Playbook Pinning (Fixture F) (Sections 39.3–39.6)', () => {
  const fx = createAnalyzeFixtures().v19Learning;

  const lr014Ident = fx.identities.find((i) => i.id === 'LR-014')!;
  const lr014Rev = fx.revisions.find((r) => r.id === 'lr-014-v2')!;
  const env014 = fx.envelopes.find((e) => e.id === 'LENV-014-V2')!;

  // 1. All required + preferred match in origin workspace -> applicable
  const fullMatch = resolveApplicability({
    identity: lr014Ident,
    revision: lr014Rev,
    envelope: env014,
    context: {
      workspaceId: 'vas-workspace',
      projectId: 'vsa',
      task: 'Draft VSA probability script',
      consumerModule: 'Script',
      contentDomain: 'technical-education',
      contentFormat: 'long-form',
      platform: 'YouTube',
      audienceSegmentRef: null,
      audienceKnowledgeLevel: 'intermediate',
      productionStage: 'script',
      creativeObjective: 'clarity',
    },
    evidencePool: fx.evidencePool,
    contradictions: fx.contradictions,
    grants: fx.sharingGrants,
    approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(fullMatch.outcome, 'applicable');

  // 2. Required audience-knowledge-level missing (null) -> unknown-context (never auto-satisfied!)
  const unknownAudience = resolveApplicability({
    identity: lr014Ident,
    revision: lr014Rev,
    envelope: env014,
    context: {
      workspaceId: 'vas-workspace',
      task: 'Draft script',
      consumerModule: 'Script',
      contentDomain: 'technical-education',
      contentFormat: 'long-form',
      platform: 'YouTube',
      audienceSegmentRef: null,
      audienceKnowledgeLevel: null,
      productionStage: 'script',
      creativeObjective: 'clarity',
    },
    evidencePool: fx.evidencePool,
    contradictions: fx.contradictions,
    grants: fx.sharingGrants,
    approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(unknownAudience.outcome, 'unknown-context');

  // 3. Explicit exclusion matches (expert-graduate or short-video) -> not-applicable
  const excludedExpert = resolveApplicability({
    identity: lr014Ident,
    revision: lr014Rev,
    envelope: env014,
    context: {
      workspaceId: 'vas-workspace',
      task: 'Concrete example in graduate seminar appendix',
      consumerModule: 'Script',
      contentDomain: 'technical-education',
      contentFormat: 'long-form',
      platform: 'YouTube',
      audienceSegmentRef: null,
      audienceKnowledgeLevel: 'expert-graduate',
      productionStage: 'script',
      creativeObjective: 'clarity',
    },
    evidencePool: fx.evidencePool,
    contradictions: fx.contradictions,
    grants: fx.sharingGrants,
    approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(excludedExpert.outcome, 'not-applicable');

  // 4. Fixture G — Workspace Isolation on Restricted LR-068 (vas-workspace project vsa)
  const lr068Ident = fx.identities.find((i) => i.id === 'LR-068')!;
  const lr068Rev = fx.revisions.find((r) => r.id === 'lr-068-v1')!;
  const env068 = fx.envelopes.find((e) => e.id === 'LENV-VSA-PROJ-068')!;

  const authInVas = filterAuthorizedKnowledge({
    viewerWorkspaceId: 'VAS',
    viewerProjectId: 'valley',
    identities: fx.identities,
    revisions: fx.revisions,
    grants: fx.sharingGrants,
    approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(
    authInVas.some((x) => x.identity.id === 'LR-068'),
    false,
  );

  // Graph traversal in VAS must NEVER leak KREL-SECRET-068
  const graphLeakCheck = buildAuthorizedKnowledgeGraph({
    focusLearningId: 'LR-068',
    viewerWorkspaceId: 'VAS',
    relationFilter: 'all',
    relations: fx.relations,
    identities: fx.identities,
    revisions: fx.revisions,
    grants: fx.sharingGrants,
    approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(graphLeakCheck.length, 0);

  // Direct consumer lookup returns sanitized result without disclosing LR-068 ID!
  const rawDenied = resolveApplicability({
    identity: lr068Ident,
    revision: lr068Rev,
    envelope: env068,
    context: {
      workspaceId: 'history-workspace',
      task: 'Rubric check',
      consumerModule: 'Script',
      contentDomain: 'archival-history',
      contentFormat: 'long-form',
      platform: 'YouTube',
      audienceSegmentRef: null,
      audienceKnowledgeLevel: 'intermediate',
      productionStage: 'script',
      creativeObjective: 'clarity',
    },
    evidencePool: fx.evidencePool,
    contradictions: fx.contradictions,
    grants: fx.sharingGrants,
    approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(rawDenied.outcome, 'access-denied');
  const sanitized = sanitizeConsumerResult(false, rawDenied);
  assert.equal(sanitized.accessible, false);
  if (!sanitized.accessible) {
    assert.equal(sanitized.genericExplanation.includes('LR-068'), false);
  }

  // 5. Fixture H — Version-Pinned Grant & Revocation on LR-014@lr-014-v2
  const grant014 = fx.sharingGrants.find((g) => g.id === 'GRANT-LR014-V2')!;
  assert.equal(
    canAccessLearning({
      identity: lr014Ident,
      revision: lr014Rev,
      viewerWorkspaceId: 'VAS',
      grants: [grant014],
      approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
      referenceClockIso: FIXED_ANALYZE_CLOCK,
    }).allowed,
    true,
  );
  // Newer revision v3 does NOT automatically inherit lr-014-v2 grant!
  const hypotheticalV3 = { ...lr014Rev, id: 'lr-014-v3', revisionNumber: 3 };
  assert.equal(
    validateSharingGrant({
      grant: grant014,
      targetRevision: hypotheticalV3,
      destinationWorkspaceId: 'VAS',
      referenceClockIso: FIXED_ANALYZE_CLOCK,
    }).valid,
    false,
  );
  // Revoking grant invalidates destination access immediately!
  const revokedGrant = evaluateGrantRevocation(grant014, FIXED_ANALYZE_CLOCK);
  assert.equal(
    canAccessLearning({
      identity: lr014Ident,
      revision: lr014Rev,
      viewerWorkspaceId: 'VAS',
      grants: [revokedGrant],
      approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
      referenceClockIso: FIXED_ANALYZE_CLOCK,
    }).allowed,
    false,
  );

  // 6. Global scope requires explicit governance receipt AND still checks format exclusions
  const lr037Ident = fx.identities.find((i) => i.id === 'LR-037')!;
  const lr037Rev = fx.revisions.find((r) => r.id === 'lr-037-v2')!;
  const env037 = fx.envelopes.find((e) => e.id === 'LENV-GLOBAL-037')!;
  assert.equal(
    canAccessLearning({
      identity: lr037Ident,
      revision: lr037Rev,
      viewerWorkspaceId: 'history-workspace',
      grants: [],
      approvedGlobalReceiptIds: [], // Missing global receipt -> denied!
      referenceClockIso: FIXED_ANALYZE_CLOCK,
    }).allowed,
    false,
  );
  assert.equal(
    resolveApplicability({
      identity: lr037Ident,
      revision: lr037Rev,
      envelope: env037,
      context: {
        workspaceId: 'history-workspace',
        task: 'Substack email newsletter',
        consumerModule: 'Channels',
        contentDomain: 'archival-history',
        contentFormat: 'newsletter', // Excluded even though Global scope is authorized!
        platform: 'Substack',
        audienceSegmentRef: null,
        audienceKnowledgeLevel: 'general-science',
        productionStage: 'packaging',
        creativeObjective: 'integrity',
      },
      evidencePool: fx.evidencePool,
      contradictions: fx.contradictions,
      grants: fx.sharingGrants,
      approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
      referenceClockIso: FIXED_ANALYZE_CLOCK,
    }).outcome,
    'not-applicable',
  );

  // 7. Playbook Dependencies (PB-003 healthy vs Fixture F PB-007 retracted/quarantined/pinned)
  const pb003 = fx.playbooks.find((p) => p.playbookId === 'PB-003')!;
  const pb007 = fx.playbooks.find((p) => p.playbookId === 'PB-007')!;

  const dep003 = validatePlaybookDependencies({
    playbook: pb003,
    identities: fx.identities,
    revisions: fx.revisions,
    viewerWorkspaceId: 'VAS',
    grants: fx.sharingGrants,
    approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(dep003.compilationEligible, true);

  const dep007 = validatePlaybookDependencies({
    playbook: pb007,
    identities: fx.identities,
    revisions: fx.revisions,
    viewerWorkspaceId: 'VAS',
    grants: fx.sharingGrants,
    approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(dep007.compilationEligible, false);
  assert.equal(dep007.dependencyHealth, 'blocked-stale-dependency');
  assert.equal(
    compileConditionalGuidance({
      playbook: pb007,
      context: {
        workspaceId: 'VAS',
        task: 'Launch prep',
        consumerModule: 'Channels',
        contentDomain: 'science-documentary',
        contentFormat: 'long-form',
        platform: 'YouTube',
        audienceSegmentRef: null,
        audienceKnowledgeLevel: 'general-science',
        productionStage: 'packaging',
        creativeObjective: 'ctr',
      },
      identities: fx.identities,
      revisions: fx.revisions,
      envelopes: fx.envelopes,
      evidencePool: fx.evidencePool,
      contradictions: fx.contradictions,
      grants: fx.sharingGrants,
      approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
      referenceClockIso: FIXED_ANALYZE_CLOCK,
    }).status,
    'restricted-dependencies',
  );

  const upgradedPb007 = preparePlaybookUpgrade({
    playbook: pb007,
    identities: fx.identities,
    newRevisionId: 'pb-007-v2-draft',
    authoredBy: 'Dr. Musab',
    authoredAt: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(upgradedPb007.entries.length, 2); // Removed retracted & quarantined entries, updated LR-079 to v5!
  assert.equal(
    upgradedPb007.entries.find((e) => e.learningRef.entityId === 'LR-079')?.learningRef.revisionId,
    'lr-079-v5',
  );
});

test('Learning V19 Contextual Retrieval, Time Machine (Fixture L), Application Funnel, High-Usage Guard (Fixture J), & Skills Map (Sections 39.7 & 39.9)', () => {
  const fx = createAnalyzeFixtures().v19Learning;

  // 1. Standard Context Packet excludes provisional, retracted, quarantined, and unauthorized LR-068
  const stdPacket = buildKnowledgeContextPacket({
    packetId: 'KCP-TEST-STD',
    request: {
      requestingActor: 'Test Actor',
      requestingModule: 'Script',
      context: {
        workspaceId: 'VAS',
        projectId: 'valley',
        seriesId: 'signal-vs-noise',
        task: 'Concrete example ratio explanation',
        consumerModule: 'Script',
        contentDomain: 'science-documentary',
        contentFormat: 'long-form',
        platform: 'YouTube',
        audienceSegmentRef: null,
        audienceKnowledgeLevel: 'general-science',
        productionStage: 'script',
        creativeObjective: 'clarity',
      },
      queryText: 'concrete example terminology',
      requestedCategories: [],
      budget: { maxLessons: 5, maxPlaybooks: 2, maxExcerptChars: 3000 },
      allowExploratoryProvisional: false,
    },
    identities: fx.identities,
    revisions: fx.revisions,
    envelopes: fx.envelopes,
    evidencePool: fx.evidencePool,
    contradictions: fx.contradictions,
    playbooks: fx.playbooks,
    grants: fx.sharingGrants,
    approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(stdPacket.authority, 'advisory');
  assert.equal(stdPacket.executionAuthorized, false);
  assert.ok(stdPacket.lessons.some((l) => l.learningRef.entityId === 'LR-014'));
  assert.equal(
    stdPacket.lessons.some((l) => l.learningRef.entityId === 'lr-earlier-concrete-example'),
    false, // Provisional excluded in standard mode!
  );
  assert.equal(
    stdPacket.excludedAccessibleLessons.some((e) => e.learningRef.entityId === 'LR-068'),
    false, // Unauthorized LR-068 never disclosed even in excludedAccessibleLessons!
  );

  // Empty workspace returns 0 lessons with "No suitable reviewed knowledge is available for this context."
  const emptyPacket = buildKnowledgeContextPacket({
    packetId: 'KCP-EMPTY',
    request: {
      requestingActor: 'Test Actor',
      requestingModule: 'Script',
      context: {
        workspaceId: 'empty-analyze-ws',
        task: 'Draft launch script',
        consumerModule: 'Script',
        contentDomain: 'science-documentary',
        contentFormat: 'long-form',
        platform: 'YouTube',
        audienceSegmentRef: null,
        audienceKnowledgeLevel: 'general-science',
        productionStage: 'script',
        creativeObjective: 'clarity',
      },
      queryText: 'hook',
      requestedCategories: [],
      budget: { maxLessons: 4, maxPlaybooks: 2, maxExcerptChars: 2000 },
      allowExploratoryProvisional: false,
    },
    identities: fx.identities,
    revisions: fx.revisions,
    envelopes: fx.envelopes,
    evidencePool: fx.evidencePool,
    contradictions: fx.contradictions,
    playbooks: fx.playbooks,
    grants: fx.sharingGrants,
    approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(emptyPacket.lessons.length, 0);
  assert.ok(
    emptyPacket.evidenceLimitations.includes(
      'No suitable reviewed knowledge is available for this context.',
    ),
  );

  // 2. Fixture L — Historical Snapshot KCP-019 (LR-079@lr-079-v2) flagged stale when v5 is current
  const kcp019 = fx.contextPackets.find((p) => p.id === 'KCP-019')!;
  const reval019 = revalidateContextPacket({
    packet: kcp019,
    identities: fx.identities,
    revisions: fx.revisions,
    evidencePool: fx.evidencePool,
    contradictions: fx.contradictions,
    grants: fx.sharingGrants,
    approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(reval019.validForCurrentReuse, false);
  assert.ok(reval019.staleOrBlockedReasons.some((r) => r.includes('lr-079-v5')));

  // 3. Application Funnel, Zero Denominator, Attribution Guard & Fixture J High-Usage Guard
  const vasApps = fx.applications.filter((a) => a.workspaceId === 'VAS');
  const funnel = calculateApplicationFunnel(vasApps);
  assert.ok(funnel.retrievedCount > funnel.appliedCount); // Retrieval != Application!
  assert.ok(funnel.approvedCount > funnel.appliedCount); // Approved != Applied!

  const emptyFunnel = calculateApplicationFunnel([]);
  assert.equal(emptyFunnel.approvalRate.availability, 'unavailable-zero-denominator');
  assert.equal(emptyFunnel.approvalRate.ratePct, null);

  // Fixture J: LR-071 applied 3x with 0 outcomes -> 0% outcome coverage, effectivenessEstablished = false!
  const cov071 = calculateOutcomeCoverage('LR-071', vasApps);
  assert.equal(cov071.appliedCount, 3);
  assert.equal(cov071.withOutcomeCount, 0);
  assert.equal(cov071.coveragePct, 0);
  assert.equal(cov071.effectivenessEstablished, false);

  // Causal attribution rejected when only observational outcome is supplied
  assert.equal(
    validateAttributionClaims({
      requestedAttribution: 'causal-within-assumptions',
      outcomeEvidenceItems: [fx.evidencePool.find((e) => e.id === 'LEV-RET-018')!],
    }).valid,
    false,
  );

  // 4. Maintenance Debt & Verified Skills Map (Section 32)
  const authVas = filterAuthorizedKnowledge({
    viewerWorkspaceId: 'VAS',
    viewerProjectId: 'valley',
    identities: fx.identities,
    revisions: fx.revisions,
    grants: fx.sharingGrants,
    approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  const debt = assessMaintenanceDebt({
    authorizedRecords: authVas,
    envelopes: fx.envelopes,
    evidencePool: fx.evidencePool,
    contradictions: fx.contradictions,
    playbooks: fx.playbooks,
    transferRequests: fx.transferRequests,
    identities: fx.identities,
    revisions: fx.revisions,
    grants: fx.sharingGrants,
    approvedGlobalReceiptIds: fx.approvedGlobalReceiptIds,
    viewerWorkspaceId: 'VAS',
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  assert.ok(debt.overdueReviewsCount >= 1);
  assert.ok(debt.unresolvedContradictionsCount >= 1);
  assert.ok(debt.stalePlaybooksCount >= 1);

  const passports = resolveAnalyzeSkillPassports();
  const learningSkills = passports.filter((p) =>
    LEARNING_V19_CANDIDATE_SKILL_IDS.includes(p.registryId),
  );
  assert.equal(learningSkills.length, 6);
  assert.equal(LEARNING_V19_SCRIPT_CONTRACT_MAP.length, 8);
  assert.ok(LEARNING_V19_SCRIPT_CONTRACT_MAP.every((s) => s.verifiedInRegistry === true));
  assert.equal(LEARNING_V19_CAPABILITY_GAP_AUDIT.length, 8);
  assert.equal(LEARNING_V19_ADVISOR_SPECIALISTS.length, 10);
  assert.equal(LEARNING_V19_ADVISOR_SPECIALISTS.filter((a) => a.mvpDefault).length, 3);
  assert.equal(FUTURE_LEARNING_DATA_GATE.gateId, 'LRN-DATA-00');
});
