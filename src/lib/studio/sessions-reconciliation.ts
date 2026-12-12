// Pure TypeScript Creative Session State Machine, Job Event Reducer, Command Receipt Validation,
// Document Snapshot Reconciliation, Unknown-Outcome / Retry Safety, and Creative Dependency Radar Services.

import type {
  CommandReceipt,
  CreativeCommand,
  CreativeSession,
  CreativeSessionState,
  DocumentSnapshot,
  ExecutionProposal,
  ID,
  ReconciliationRecord,
  RevisionRef,
  StudioArtifactCandidate,
  StudioAuthorization,
  StudioEventEnvelope,
  StudioExecutionJob,
  StudioReviewFinding,
} from './domain.ts';

const VALID_SESSION_TRANSITIONS: Readonly<
  Record<CreativeSessionState, readonly CreativeSessionState[]>
> = {
  detected: ['launching', 'connecting', 'closed', 'error'],
  launching: ['connecting', 'ready', 'error', 'closed'],
  connecting: ['ready', 'active', 'disconnected', 'error', 'closed'],
  ready: ['active', 'disconnected', 'closed', 'error'],
  active: ['ready', 'disconnected', 'recovering', 'closed', 'error'],
  disconnected: ['recovering', 'connecting', 'closed', 'error'],
  recovering: ['ready', 'active', 'disconnected', 'error', 'closed'],
  closed: ['launching', 'connecting'],
  error: ['recovering', 'connecting', 'closed'],
};

export interface SessionEventReduction {
  session: CreativeSession;
  processedEventIds: readonly ID[];
  lastSequence: number;
  rejectedReasons: readonly string[];
}

export function reduceSessionEvent(
  current: SessionEventReduction,
  envelope: StudioEventEnvelope,
  nextSessionState?: CreativeSessionState,
  maxHistory = 200,
): SessionEventReduction {
  if (current.processedEventIds.includes(envelope.id)) {
    return current; // Idempotent duplicate ignore
  }
  if (envelope.sequence <= current.lastSequence) {
    return {
      ...current,
      rejectedReasons: [
        ...current.rejectedReasons,
        `Out-of-order event sequence ${envelope.sequence} (last: ${current.lastSequence}).`,
      ],
    };
  }

  let updatedSession = { ...current.session, lastObservedAt: envelope.observedAt };
  const rejected = [...current.rejectedReasons];

  if (envelope.kind === 'session-state-changed' && nextSessionState) {
    const allowed = VALID_SESSION_TRANSITIONS[current.session.state] ?? [];
    if (current.session.state !== nextSessionState && !allowed.includes(nextSessionState)) {
      rejected.push(`Invalid session transition: ${current.session.state} → ${nextSessionState}.`);
    } else {
      updatedSession = {
        ...updatedSession,
        state: nextSessionState,
        // Reconnection requires renewed capability & document inspection
        ...(nextSessionState === 'disconnected' ? { capabilitySnapshotId: undefined } : {}),
      };
    }
  } else if (envelope.kind === 'connection-lost') {
    updatedSession = {
      ...updatedSession,
      state: 'disconnected',
      capabilitySnapshotId: undefined,
    };
  } else if (envelope.kind === 'command-dispatched' && envelope.commandId) {
    updatedSession = {
      ...updatedSession,
      pendingCommandIds: [...new Set([...updatedSession.pendingCommandIds, envelope.commandId])],
    };
  } else if (envelope.kind === 'receipt-received' && envelope.commandId) {
    updatedSession = {
      ...updatedSession,
      pendingCommandIds: updatedSession.pendingCommandIds.filter((id) => id !== envelope.commandId),
    };
  } else if (envelope.kind === 'document-observed' && envelope.relatedRecordId) {
    updatedSession = {
      ...updatedSession,
      observedRevisionId: envelope.relatedRecordId,
    };
  }

  return {
    session: updatedSession,
    processedEventIds: [...current.processedEventIds, envelope.id].slice(-maxHistory),
    lastSequence: envelope.sequence,
    rejectedReasons: rejected,
  };
}

export function reduceJobEvent(
  job: StudioExecutionJob,
  envelope: StudioEventEnvelope,
  transition?: {
    nextState?: StudioExecutionJob['state'];
    nextExternalState?: StudioExecutionJob['externalState'];
    progressPct?: number;
    candidateId?: ID;
  },
): StudioExecutionJob {
  let next = { ...job };
  if (transition?.nextExternalState) {
    next = { ...next, externalState: transition.nextExternalState };
  }
  if (transition?.nextState) {
    // Never mark a job 'cancelled' if external job is still 'processing' unless local state is 'cancel-requested' / 'cancelling'
    if (transition.nextState === 'cancelled' && next.externalState === 'processing') {
      next = { ...next, state: 'cancel-requested' };
    } else {
      next = { ...next, state: transition.nextState };
    }
  }
  if (transition?.progressPct !== undefined) {
    next = {
      ...next,
      simulatedProgressPct: Math.max(0, Math.min(100, transition.progressPct)),
    };
  }
  if (envelope.kind === 'artifact-staged' && transition?.candidateId) {
    next = {
      ...next,
      candidateOutputIds: [...new Set([...next.candidateOutputIds, transition.candidateId])],
    };
  }
  return next;
}

export function validateCommandReceipt(
  receipt: CommandReceipt,
  command: CreativeCommand,
): { valid: boolean; errors: readonly string[] } {
  const errors: string[] = [];
  if (receipt.commandId !== command.id) {
    errors.push(`Receipt commandId "${receipt.commandId}" does not match command "${command.id}".`);
  }
  if (receipt.sessionId !== command.sessionId) {
    errors.push(
      `Receipt sessionId "${receipt.sessionId}" does not match command session "${command.sessionId}".`,
    );
  }
  if (receipt.status === 'partial' && !receipt.stepOutcomes.some((s) => s.status === 'succeeded')) {
    errors.push('Partial receipt must contain at least one succeeded operation step.');
  }
  if (receipt.status === 'succeeded' && receipt.stepOutcomes.some((s) => s.status === 'failed')) {
    errors.push('Receipt cannot report "succeeded" when an operation step failed.');
  }
  return { valid: errors.length === 0, errors };
}

export function reconcileDocumentSnapshot(input: {
  command: CreativeCommand;
  receipt?: CommandReceipt;
  previousSnapshot?: DocumentSnapshot;
  observedSnapshot?: DocumentSnapshot;
  externalWriterConflictDetected?: boolean;
}): ReconciliationRecord {
  const recId = `recon-${input.command.id}`;

  if (!input.observedSnapshot) {
    return {
      id: recId,
      commandId: input.command.id,
      receiptId: input.receipt?.id,
      previousSnapshotId: input.previousSnapshot?.id,
      result: 'unresolved',
      findings: [
        'No post-command DocumentSnapshot has been observed yet; external document state remains unresolved.',
      ],
      recommendedAction: 'inspect-again',
      simulation: true,
    };
  }

  if (input.externalWriterConflictDetected) {
    return {
      id: recId,
      commandId: input.command.id,
      receiptId: input.receipt?.id,
      previousSnapshotId: input.previousSnapshot?.id,
      observedSnapshotId: input.observedSnapshot.id,
      result: 'conflict',
      findings: [
        `Concurrent external modification detected on snapshot "${input.observedSnapshot.revisionId}".`,
      ],
      recommendedAction: 'stop',
      simulation: true,
    };
  }

  if (!input.receipt || input.receipt.status === 'unknown-outcome') {
    const revAdvanced =
      input.previousSnapshot &&
      input.observedSnapshot.revisionId !== input.previousSnapshot.revisionId;
    return {
      id: recId,
      commandId: input.command.id,
      receiptId: input.receipt?.id,
      previousSnapshotId: input.previousSnapshot?.id,
      observedSnapshotId: input.observedSnapshot.id,
      result: revAdvanced ? 'mismatch' : 'unresolved',
      findings: revAdvanced
        ? [
            `Receipt acknowledgment was lost, and observed document advanced from "${input.previousSnapshot?.revisionId}" to "${input.observedSnapshot.revisionId}". Inspect changes before deciding.`,
          ]
        : [
            `Receipt acknowledgment was lost; observed revision remains "${input.observedSnapshot.revisionId}", requiring human verification before retry.`,
          ],
      recommendedAction: 'review',
      simulation: true,
    };
  }

  if (input.receipt.status === 'partial') {
    return {
      id: recId,
      commandId: input.command.id,
      receiptId: input.receipt.id,
      previousSnapshotId: input.previousSnapshot?.id,
      observedSnapshotId: input.observedSnapshot.id,
      result: 'partial',
      findings: [
        'Multi-operation batch partially succeeded; automatic continuation is blocked.',
        ...input.receipt.findings,
      ],
      recommendedAction: 'prepare-compensation',
      simulation: true,
    };
  }

  if (
    input.receipt.reportedAfterRevisionId &&
    input.receipt.reportedAfterRevisionId !== input.observedSnapshot.revisionId
  ) {
    return {
      id: recId,
      commandId: input.command.id,
      receiptId: input.receipt.id,
      previousSnapshotId: input.previousSnapshot?.id,
      observedSnapshotId: input.observedSnapshot.id,
      result: 'mismatch',
      findings: [
        `Receipt reported revision "${input.receipt.reportedAfterRevisionId}", but snapshot inspection observed "${input.observedSnapshot.revisionId}".`,
      ],
      recommendedAction: 'review',
      simulation: true,
    };
  }

  return {
    id: recId,
    commandId: input.command.id,
    receiptId: input.receipt.id,
    previousSnapshotId: input.previousSnapshot?.id,
    observedSnapshotId: input.observedSnapshot.id,
    result: 'confirmed',
    findings: [
      `Observed snapshot "${input.observedSnapshot.revisionId}" matches command receipt "${input.receipt.id}".`,
    ],
    recommendedAction: 'continue',
    simulation: true,
  };
}

export function evaluateUnknownOutcome(
  command: CreativeCommand,
  receipt?: CommandReceipt,
  observedSnapshot?: DocumentSnapshot,
): {
  isUnknownOutcome: boolean;
  preserveCommandId: ID;
  autoResendPermitted: false;
  explanation: string;
} {
  const isUnknown = !receipt || receipt.status === 'unknown-outcome';
  return {
    isUnknownOutcome: isUnknown,
    preserveCommandId: command.id,
    autoResendPermitted: false,
    explanation: isUnknown
      ? `Command "${command.id}" (${command.operation.kind}) lost acknowledgment prior to receipt. Automatic resend is prohibited; inspect snapshot "${observedSnapshot?.revisionId ?? 'unobserved'}" and reconcile explicitly.`
      : `Command "${command.id}" has known receipt status "${receipt.status}".`,
  };
}

export function evaluateRetryEligibility(input: {
  command: CreativeCommand;
  receipt?: CommandReceipt;
  reconciliation?: ReconciliationRecord;
  currentObservedRevisionId?: ID;
}): {
  autoRetryPermitted: false;
  manualRetryReviewEligible: boolean;
  blockingReasons: readonly string[];
} {
  const blocking: string[] = [];
  const kind = input.command.operation.kind;

  if (!input.receipt || input.receipt.status === 'unknown-outcome') {
    blocking.push(
      `Command "${input.command.id}" has an unknown outcome; complete document reconciliation before retrying.`,
    );
  }

  if (
    input.reconciliation?.result === 'conflict' ||
    input.reconciliation?.result === 'unresolved'
  ) {
    blocking.push(
      `Reconciliation state is "${input.reconciliation.result}"; resolve document state before retrying.`,
    );
  }

  if (
    input.command.expectedRevisionId &&
    input.currentObservedRevisionId &&
    input.command.expectedRevisionId !== input.currentObservedRevisionId
  ) {
    blocking.push(
      `Observed document revision advanced to "${input.currentObservedRevisionId}" (command expected "${input.command.expectedRevisionId}"). Prepare a rebased proposal instead.`,
    );
  }

  if (kind === 'import-media' || kind === 'export-preview' || kind === 'save-revision') {
    if (!input.reconciliation || input.reconciliation.result !== 'confirmed') {
      blocking.push(
        `Side-effecting operation "${kind}" requires confirmed snapshot reconciliation before manual retry.`,
      );
    }
  }

  return {
    autoRetryPermitted: false,
    manualRetryReviewEligible: blocking.length === 0,
    blockingReasons: blocking,
  };
}

export interface StudioDependencyImpact {
  changedRef: RevisionRef;
  affectedSceneIds: readonly ID[];
  unaffectedSceneIds: readonly ID[];
  staleProposalIds: readonly ID[];
  staleAuthorizationIds: readonly ID[];
  staleCandidateIds: readonly ID[];
  staleFindingIds: readonly ID[];
}

export function calculateDependencyImpact(input: {
  changedRef: RevisionRef;
  scenes: readonly {
    id: ID;
    scriptBlockRef: RevisionRef;
    storyboardRef: RevisionRef;
    shotRefs: readonly RevisionRef[];
    workflowRef?: RevisionRef;
    brandPolicyRef: RevisionRef;
  }[];
  proposals: readonly ExecutionProposal[];
  authorizations: readonly StudioAuthorization[];
  candidates: readonly StudioArtifactCandidate[];
  findings: readonly StudioReviewFinding[];
}): StudioDependencyImpact {
  const affectedSceneIds: ID[] = [];
  const unaffectedSceneIds: ID[] = [];

  for (const sc of input.scenes) {
    const refs = [
      sc.scriptBlockRef,
      sc.storyboardRef,
      sc.brandPolicyRef,
      ...sc.shotRefs,
      ...(sc.workflowRef ? [sc.workflowRef] : []),
    ];
    if (refs.some((r) => r.entityId === input.changedRef.entityId)) {
      affectedSceneIds.push(sc.id);
    } else {
      unaffectedSceneIds.push(sc.id);
    }
  }

  const affectedSceneSet = new Set(affectedSceneIds);
  const staleProposalIds = input.proposals
    .filter(
      (p) =>
        (p.sceneRef && affectedSceneSet.has(p.sceneRef.entityId)) ||
        p.baseDocumentRevisionId === input.changedRef.entityId ||
        p.operations.some(
          (op) =>
            op.kind === 'import-media' &&
            op.assetRefs.some((a) => a.assetId === input.changedRef.entityId),
        ),
    )
    .map((p) => p.id);

  const staleProposalSet = new Set(staleProposalIds);
  const staleAuthorizationIds = input.authorizations
    .filter(
      (a) =>
        (a.state === 'approved' || a.state === 'pending') &&
        [...staleProposalSet].some((pid) => a.proposalRevisionId.startsWith(pid)),
    )
    .map((a) => a.id);

  const staleCandidateIds = input.candidates
    .filter(
      (c) =>
        affectedSceneSet.has(c.sceneRef.entityId) ||
        c.sourceAssetRefs.some((a) => a.assetId === input.changedRef.entityId),
    )
    .map((c) => c.id);

  const staleCandSet = new Set(staleCandidateIds);
  const staleFindingIds = input.findings
    .filter((f) => staleCandSet.has(f.artifactRevisionRef.entityId))
    .map((f) => f.id);

  return {
    changedRef: input.changedRef,
    affectedSceneIds,
    unaffectedSceneIds,
    staleProposalIds,
    staleAuthorizationIds,
    staleCandidateIds,
    staleFindingIds,
  };
}

export function propagateStaleAssociations(input: {
  changedRef: RevisionRef;
  scenes: readonly {
    id: ID;
    scriptBlockRef: RevisionRef;
    storyboardRef: RevisionRef;
    shotRefs: readonly RevisionRef[];
    workflowRef?: RevisionRef;
    brandPolicyRef: RevisionRef;
  }[];
  proposals: readonly ExecutionProposal[];
  authorizations: readonly StudioAuthorization[];
  candidates: readonly StudioArtifactCandidate[];
  findings: readonly StudioReviewFinding[];
}) {
  const impact = calculateDependencyImpact(input);
  const propSet = new Set(impact.staleProposalIds);
  const authSet = new Set(impact.staleAuthorizationIds);
  const candSet = new Set(impact.staleCandidateIds);

  return {
    impact,
    proposals: input.proposals.map((p) =>
      propSet.has(p.id) && p.status !== 'rejected' ? { ...p, status: 'stale' as const } : p,
    ),
    authorizations: input.authorizations.map((a) =>
      authSet.has(a.id) ? { ...a, state: 'stale' as const } : a,
    ),
    candidates: input.candidates.map((c) =>
      candSet.has(c.id) ? { ...c, reviewState: 'stale' as const } : c,
    ),
  };
}
