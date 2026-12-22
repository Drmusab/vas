// Pure TypeScript Operation Parameter, Asset Bridge, Single-Writer Ownership, Revision Guard,
// Execution Proposal, Studio Authorization, and CIB CreativeCommand Gateway Services.

import type {
  AssetVersionRef,
  CapabilitySnapshot,
  CommandActor,
  CommandRiskClass,
  CreativeCommand,
  CreativeIntentLock,
  CreativeOperation,
  CreativeSession,
  DocumentOwnershipObservation,
  DocumentSnapshot,
  ExecutionProposal,
  ExternalDocumentBinding,
  ID,
  StudioApprovalStageKind,
  StudioAuthorization,
} from './domain.ts';
import { validateDocumentScope, validateTemporalReference } from './capabilities-routing.ts';

export function classifyOperationRisk(op: CreativeOperation): CommandRiskClass {
  if (op.kind === 'inspect-document') return 'read';
  if (op.kind === 'prepare-trim' || op.kind === 'apply-parameter') return 'edit';
  if (op.kind === 'import-media') return 'structural';
  return 'file-operation'; // export-preview, save-revision
}

export function isMutatingOperation(op: CreativeOperation): boolean {
  return op.kind !== 'inspect-document';
}

export function validateOperationParameters(
  op: CreativeOperation,
  intentLock?: CreativeIntentLock,
): { valid: boolean; errors: readonly string[] } {
  const errors: string[] = [];
  if (!op.documentBindingId.trim()) {
    errors.push(`Operation "${op.kind}" requires a non-empty documentBindingId.`);
  }

  if (op.kind === 'import-media') {
    if (op.assetRefs.length === 0) {
      errors.push('import-media requires at least one AssetVersionRef.');
    }
  } else if (op.kind === 'prepare-trim') {
    if (!op.targetClipRef.trim()) {
      errors.push('prepare-trim requires a targetClipRef.');
    }
    const tr = validateTemporalReference({
      id: 'tmp-trim-check',
      label: 'Trim check',
      contextRef: { entityId: op.targetClipRef, revisionId: 'rev-1' },
      timeDomain: 'content',
      range: op.proposedRange,
    });
    if (!tr.valid) errors.push(...tr.errors);
    if (intentLock && op.proposedRange.durationFrames > intentLock.maxDurationFrames) {
      errors.push(
        `Proposed trim duration (${op.proposedRange.durationFrames} frames) violates Creative Intent Lock maxDurationFrames (${intentLock.maxDurationFrames}).`,
      );
    }
  } else if (op.kind === 'apply-parameter') {
    if (!op.targetRef.trim() || !op.parameterKey.trim()) {
      errors.push('apply-parameter requires non-empty targetRef and parameterKey.');
    }
    if (typeof op.value === 'number' && !Number.isFinite(op.value)) {
      errors.push(`Numeric parameter "${op.parameterKey}" must be finite.`);
    }
    if (typeof op.value === 'string' && /<script\b|\beval\s*\(/i.test(op.value)) {
      errors.push(`Unsafe executable content rejected in parameter "${op.parameterKey}".`);
    }
  } else if (op.kind === 'export-preview') {
    if (!op.exportProfileRef.entityId.trim() || !op.exportProfileRef.revisionId.trim()) {
      errors.push('export-preview requires a versioned exportProfileRef.');
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validateAssetReferences(
  assetRefs: readonly AssetVersionRef[],
  expectedWorkspaceId: ID,
  expectedProjectId: ID,
  knownAssets: readonly AssetVersionRef[],
): { valid: boolean; errors: readonly string[] } {
  const errors: string[] = [];

  for (const ref of assetRefs) {
    if (!ref.assetId.trim() || !ref.assetVersionId.trim()) {
      errors.push('AssetVersionRef must include non-empty assetId and assetVersionId.');
      continue;
    }
    if (ref.workspaceId && ref.workspaceId !== expectedWorkspaceId) {
      errors.push(
        `Cross-Workspace asset reference "${ref.assetId}" (workspace "${ref.workspaceId}") is rejected in workspace "${expectedWorkspaceId}".`,
      );
      continue;
    }
    if (ref.projectId && ref.projectId !== expectedProjectId) {
      errors.push(
        `Cross-Project asset reference "${ref.assetId}" (project "${ref.projectId}") is rejected in project "${expectedProjectId}".`,
      );
      continue;
    }

    const canonical = knownAssets.find(
      (a) => a.assetId === ref.assetId && a.assetVersionId === ref.assetVersionId,
    );
    if (!canonical) {
      errors.push(
        `Referenced Library asset "${ref.assetId}@${ref.assetVersionId}" was not found in canonical Library registry.`,
      );
      continue;
    }
    if (canonical.workspaceId && canonical.workspaceId !== expectedWorkspaceId) {
      errors.push(
        `Asset "${ref.assetId}" belongs to workspace "${canonical.workspaceId}", violating workspace isolation.`,
      );
    }
    if (
      canonical.rightsStatus === 'RESTRICTED' ||
      canonical.rightsStatus === 'EXPIRED' ||
      canonical.rightsStatus === 'UNKNOWN'
    ) {
      errors.push(
        `Asset "${ref.assetId}@${ref.assetVersionId}" has rights status "${canonical.rightsStatus}" and is blocked for Studio execution.`,
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

export function evaluateDocumentOwnership(input: {
  binding: ExternalDocumentBinding;
  session?: CreativeSession;
  observations: readonly DocumentOwnershipObservation[];
  requireWriteAuthority: boolean;
}): {
  eligible: boolean;
  mode: DocumentOwnershipObservation['mode'];
  reason: string;
} {
  const obs = input.observations.find(
    (o) => o.canonicalDocumentId === input.binding.canonicalDocumentId,
  );

  if (!obs) {
    return {
      eligible: !input.requireWriteAuthority,
      mode: 'unknown',
      reason: `No ownership observation exists for canonical document "${input.binding.canonicalDocumentId}".`,
    };
  }

  if (!input.requireWriteAuthority) {
    return {
      eligible: true,
      mode: obs.mode,
      reason: `Read-only inspection allowed on "${input.binding.title}" (observed mode: ${obs.mode}).`,
    };
  }

  if (obs.mode === 'conflict') {
    return {
      eligible: false,
      mode: 'conflict',
      reason: `Single-writer conflict on "${input.binding.canonicalDocumentId}": session "${obs.ownerSessionId ?? 'interactive'}" contends with "${obs.contendingSessionId ?? 'second-writer'}". Reconcile or fork an experimental copy.`,
    };
  }

  if (obs.mode === 'unknown' || obs.mode === 'read-only') {
    return {
      eligible: false,
      mode: obs.mode,
      reason: `Write authority unavailable on "${input.binding.canonicalDocumentId}" (current ownership mode: ${obs.mode}).`,
    };
  }

  if (!input.session || obs.ownerSessionId !== input.session.id) {
    return {
      eligible: false,
      mode: 'conflict',
      reason: `Canonical document "${input.binding.canonicalDocumentId}" is exclusively owned by session "${obs.ownerSessionId}", so session "${input.session?.id ?? 'none'}" cannot write to it.`,
    };
  }

  if (input.session.state !== 'ready' && input.session.state !== 'active') {
    return {
      eligible: false,
      mode: 'unknown',
      reason: `Owning session "${input.session.id}" is "${input.session.state}"; renew inspection before mutating.`,
    };
  }

  return {
    eligible: true,
    mode: 'exclusive-writer-observed',
    reason: `Session "${input.session.id}" holds observed exclusive-writer authority on "${input.binding.canonicalDocumentId}" (simulated observation; not an OS file lock).`,
  };
}

export function validateRevisionGuard(input: {
  expectedRevisionId?: ID;
  binding: ExternalDocumentBinding;
  latestSnapshot?: DocumentSnapshot;
  requireExactMatch: boolean;
}): {
  valid: boolean;
  syncState: 'in-sync' | 'local-reference-stale' | 'unsaved-external-changes' | 'unknown';
  reason: string;
} {
  if (!input.latestSnapshot) {
    return {
      valid: !input.requireExactMatch,
      syncState: 'unknown',
      reason: `No observed DocumentSnapshot available for "${input.binding.title}".`,
    };
  }

  if (input.latestSnapshot.dirtyState === 'unsaved' && input.requireExactMatch) {
    return {
      valid: false,
      syncState: 'unsaved-external-changes',
      reason: `External document "${input.binding.title}" has unsaved native edits at ${input.latestSnapshot.revisionId}; reconcile before dispatching commands.`,
    };
  }

  if (!input.expectedRevisionId) {
    if (input.requireExactMatch) {
      return {
        valid: false,
        syncState: 'unknown',
        reason: 'Mutating operations require an explicit expectedRevisionId.',
      };
    }
    return {
      valid: true,
      syncState: 'in-sync',
      reason: `Observed snapshot revision is ${input.latestSnapshot.revisionId}.`,
    };
  }

  if (input.expectedRevisionId !== input.latestSnapshot.revisionId) {
    return {
      valid: false,
      syncState: 'local-reference-stale',
      reason: `Revision mismatch: expected "${input.expectedRevisionId}", but external document is at "${input.latestSnapshot.revisionId}".`,
    };
  }

  return {
    valid: true,
    syncState: 'in-sync',
    reason: `Expected revision "${input.expectedRevisionId}" matches observed snapshot (TOCTOU race caveat remains on real providers without native CAS).`,
  };
}

export function validateExecutionProposal(input: {
  proposal: ExecutionProposal;
  binding?: ExternalDocumentBinding;
  latestSnapshot?: DocumentSnapshot;
  capabilitySnapshot?: CapabilitySnapshot;
  knownAssets: readonly AssetVersionRef[];
  intentLock?: CreativeIntentLock;
}): {
  valid: boolean;
  stale: boolean;
  blocked: boolean;
  errors: readonly string[];
} {
  const errors: string[] = [];
  let stale = false;
  let blocked = false;
  const p = input.proposal;

  if (!input.binding) {
    errors.push(`Target document binding "${p.documentBindingId}" does not exist.`);
    blocked = true;
  } else {
    const scopeCheck = validateDocumentScope(input.binding, p.workspaceId, p.projectId);
    if (!scopeCheck.valid) {
      errors.push(...scopeCheck.errors);
      blocked = true;
    }
  }

  if (input.latestSnapshot && p.baseDocumentRevisionId !== input.latestSnapshot.revisionId) {
    stale = true;
    errors.push(
      `Proposal "${p.title}" pins base revision "${p.baseDocumentRevisionId}", superseded by observed revision "${input.latestSnapshot.revisionId}".`,
    );
  }

  if (!input.capabilitySnapshot || input.capabilitySnapshot.id !== p.capabilitySnapshotId) {
    stale = true;
    errors.push(
      `Capability snapshot "${p.capabilitySnapshotId}" is missing or superseded by "${input.capabilitySnapshot?.id ?? 'none'}".`,
    );
  } else {
    for (const reqCap of p.requiredCapabilityIds) {
      const entry = input.capabilitySnapshot.capabilities.find((c) => c.id === reqCap);
      if (!entry || entry.support === 'unsupported' || entry.support === 'unknown') {
        blocked = true;
        errors.push(
          `Required capability "${reqCap}" is "${entry?.support ?? 'unlisted'}" in snapshot "${input.capabilitySnapshot.id}".`,
        );
      }
    }
  }

  if (p.operations.length === 0) {
    blocked = true;
    errors.push('ExecutionProposal must contain at least one structured CreativeOperation.');
  }

  for (const op of p.operations) {
    const paramCheck = validateOperationParameters(op, input.intentLock);
    if (!paramCheck.valid) {
      blocked = true;
      errors.push(...paramCheck.errors);
    }
    if (op.kind === 'import-media') {
      const assetCheck = validateAssetReferences(
        op.assetRefs,
        p.workspaceId,
        p.projectId,
        input.knownAssets,
      );
      if (!assetCheck.valid) {
        blocked = true;
        errors.push(...assetCheck.errors);
      }
    }
  }

  return {
    valid: errors.length === 0 && !stale && !blocked,
    stale,
    blocked,
    errors,
  };
}

export function previewProposalImpact(
  proposal: ExecutionProposal,
  snapshot?: DocumentSnapshot,
): {
  label: 'Proposed / Illustrative Preview';
  documentRevisionBefore: ID;
  operationSummaries: readonly string[];
  estimatedDurationDeltaFrames: number;
  affectedAssetIds: readonly ID[];
  predictedLimitations: readonly string[];
} {
  let deltaFrames = 0;
  const affectedAssets = new Set<ID>();
  const summaries: string[] = [];

  for (const op of proposal.operations) {
    if (op.kind === 'prepare-trim') {
      const currentDur = snapshot?.durationFrames ?? 720;
      deltaFrames += op.proposedRange.durationFrames - currentDur;
      summaries.push(
        `Prepare trim on "${op.targetClipRef}" to [${op.proposedRange.startFrame}..${op.proposedRange.startFrame + op.proposedRange.durationFrames}] @ ${op.proposedRange.rate.numerator}/${op.proposedRange.rate.denominator} fps`,
      );
    } else if (op.kind === 'apply-parameter') {
      summaries.push(
        `Set "${op.parameterKey}" = ${JSON.stringify(op.value)} on "${op.targetRef}" (${op.parameterSchemaRef.entityId})`,
      );
    } else if (op.kind === 'import-media') {
      for (const a of op.assetRefs) affectedAssets.add(`${a.assetId}@${a.assetVersionId}`);
      summaries.push(`Import ${op.assetRefs.length} version-pinned Library asset reference(s)`);
    } else if (op.kind === 'export-preview') {
      summaries.push(
        `Export candidate preview via profile ${op.exportProfileRef.entityId}@${op.exportProfileRef.revisionId}`,
      );
    } else if (op.kind === 'save-revision') {
      summaries.push(`Save new native document revision on ${op.documentBindingId}`);
    } else {
      summaries.push(`Read-only document inspection on ${op.documentBindingId}`);
    }
  }

  return {
    label: 'Proposed / Illustrative Preview',
    documentRevisionBefore: snapshot?.revisionId ?? proposal.baseDocumentRevisionId,
    operationSummaries: summaries,
    estimatedDurationDeltaFrames: deltaFrames,
    affectedAssetIds: [...affectedAssets],
    predictedLimitations: proposal.predictedLimitations,
  };
}

export function evaluateAuthorizationScope(
  authorizations: readonly StudioAuthorization[],
  requiredStage: StudioApprovalStageKind,
  expected: {
    workspaceId: ID;
    projectId: ID;
    proposalRevisionId: ID;
    documentBindingId: ID;
    expectedDocumentRevisionId: ID;
    capabilitySnapshotId: ID;
    requiredOperationKind?: CreativeOperation['kind'];
  },
): { authorized: boolean; matching?: StudioAuthorization; reason?: string } {
  const matches = authorizations.filter(
    (a) =>
      a.stage === requiredStage &&
      a.workspaceId === expected.workspaceId &&
      a.projectId === expected.projectId &&
      a.proposalRevisionId === expected.proposalRevisionId &&
      a.documentBindingId === expected.documentBindingId,
  );

  if (matches.length === 0) {
    return {
      authorized: false,
      reason: `Missing "${requiredStage}" authorization for proposal revision "${expected.proposalRevisionId}".`,
    };
  }

  const latest = matches.at(-1)!;
  if (latest.state !== 'approved') {
    return {
      authorized: false,
      reason: `Authorization "${latest.id}" (${requiredStage}) is "${latest.state}", not approved.`,
    };
  }
  if (latest.expectedDocumentRevisionId !== expected.expectedDocumentRevisionId) {
    return {
      authorized: false,
      reason: `Authorization "${latest.id}" pins document revision "${latest.expectedDocumentRevisionId}", not "${expected.expectedDocumentRevisionId}".`,
    };
  }
  if (latest.capabilitySnapshotId !== expected.capabilitySnapshotId) {
    return {
      authorized: false,
      reason: `Authorization "${latest.id}" pins capability snapshot "${latest.capabilitySnapshotId}", not "${expected.capabilitySnapshotId}".`,
    };
  }
  if (
    expected.requiredOperationKind &&
    !latest.allowedOperationIds.includes(expected.requiredOperationKind)
  ) {
    return {
      authorized: false,
      reason: `Authorization "${latest.id}" does not permit operation "${expected.requiredOperationKind}".`,
    };
  }

  return { authorized: true, matching: latest };
}

export function invalidateStaleAuthorization(
  authorizations: readonly StudioAuthorization[],
  documentBindingId: ID,
  newObservedDocumentRevisionId: ID,
  newCapabilitySnapshotId?: ID,
): readonly StudioAuthorization[] {
  return authorizations.map((auth) => {
    if (auth.documentBindingId !== documentBindingId) return auth;
    if (auth.state !== 'approved' && auth.state !== 'pending') return auth;
    const revChanged = auth.expectedDocumentRevisionId !== newObservedDocumentRevisionId;
    const capChanged =
      newCapabilitySnapshotId !== undefined &&
      auth.capabilitySnapshotId !== newCapabilitySnapshotId;
    if (
      (auth.stage === 'proposal-acceptance' || auth.stage === 'execution-authorization') &&
      (revChanged || capChanged)
    ) {
      return { ...auth, state: 'stale' };
    }
    return auth;
  });
}

export function prepareCreativeCommand(input: {
  commandId: ID;
  proposal: ExecutionProposal;
  operationIndex: number;
  sessionId: ID;
  actor: CommandActor;
  authorizationId?: ID;
}): CreativeCommand {
  const op = input.proposal.operations[input.operationIndex] ?? input.proposal.operations[0];
  return {
    id: input.commandId,
    contractVersion: 'cib-v13.1',
    workspaceId: input.proposal.workspaceId,
    projectId: input.proposal.projectId,
    sessionId: input.sessionId,
    proposalId: input.proposal.id,
    operation: op,
    riskClass: classifyOperationRisk(op),
    actor: input.actor,
    expectedRevisionId: input.proposal.baseDocumentRevisionId,
    capabilitySnapshotId: input.proposal.capabilitySnapshotId,
    authorizationId: input.authorizationId,
    idempotencyKey: `idem-${input.proposal.id}-${input.proposal.revisionId}-op${input.operationIndex}`,
    simulation: true,
  };
}

export function validateCreativeCommand(input: {
  command: CreativeCommand;
  binding?: ExternalDocumentBinding;
  session?: CreativeSession;
  latestSnapshot?: DocumentSnapshot;
  capabilitySnapshot?: CapabilitySnapshot;
  observations: readonly DocumentOwnershipObservation[];
  authorizations: readonly StudioAuthorization[];
  knownAssets: readonly AssetVersionRef[];
  proposalRevisionId?: ID;
  requiredCapabilityIds?: readonly ID[];
  intentLock?: CreativeIntentLock;
}): { valid: boolean; blockingReasons: readonly string[] } {
  const blocking: string[] = [];
  const cmd = input.command;
  const mutating = isMutatingOperation(cmd.operation);

  if (cmd.contractVersion !== 'cib-v13.1') {
    blocking.push(`Unsupported CIB contractVersion "${cmd.contractVersion}".`);
  }
  if (cmd.riskClass === 'external-action') {
    blocking.push(
      'External publishing/upload actions are outside Studio frontend execution scope.',
    );
  }

  const paramRes = validateOperationParameters(cmd.operation, input.intentLock);
  if (!paramRes.valid) blocking.push(...paramRes.errors);

  if (!input.binding) {
    blocking.push(`Target document binding "${cmd.operation.documentBindingId}" is missing.`);
    return { valid: false, blockingReasons: blocking };
  }

  const docScope = validateDocumentScope(input.binding, cmd.workspaceId, cmd.projectId);
  if (!docScope.valid) blocking.push(...docScope.errors);

  if (!input.session || input.session.id !== cmd.sessionId) {
    blocking.push(`Session "${cmd.sessionId}" was not found.`);
  } else if (input.session.state !== 'ready' && input.session.state !== 'active') {
    blocking.push(`Session "${input.session.id}" is "${input.session.state}", not ready/active.`);
  }

  if (cmd.operation.kind === 'import-media') {
    const assetRes = validateAssetReferences(
      cmd.operation.assetRefs,
      cmd.workspaceId,
      cmd.projectId,
      input.knownAssets,
    );
    if (!assetRes.valid) blocking.push(...assetRes.errors);
  }

  const ownRes = evaluateDocumentOwnership({
    binding: input.binding,
    session: input.session,
    observations: input.observations,
    requireWriteAuthority: mutating,
  });
  if (!ownRes.eligible) blocking.push(ownRes.reason);

  const revRes = validateRevisionGuard({
    expectedRevisionId: cmd.expectedRevisionId,
    binding: input.binding,
    latestSnapshot: input.latestSnapshot,
    requireExactMatch: mutating,
  });
  if (!revRes.valid) blocking.push(revRes.reason);

  if (!input.capabilitySnapshot || input.capabilitySnapshot.id !== cmd.capabilitySnapshotId) {
    blocking.push(`Capability snapshot "${cmd.capabilitySnapshotId}" is stale or missing.`);
  } else if (input.session) {
    if (input.requiredCapabilityIds && input.requiredCapabilityIds.length > 0) {
      for (const reqCapId of input.requiredCapabilityIds) {
        const cap = input.capabilitySnapshot.capabilities.find((c) => c.id === reqCapId);
        if (!cap || cap.support === 'unsupported' || cap.support === 'unknown') {
          blocking.push(
            `Capability "${reqCapId}" is ${cap?.support ?? 'unlisted'} on target provider.`,
          );
        } else {
          for (const perm of cap.requiredPermissionIds) {
            if (!input.session.permissionScopeIds.includes(perm)) {
              blocking.push(`Session "${input.session.id}" lacks required permission "${perm}".`);
            }
          }
        }
      }
    } else {
      const contractCaps = input.capabilitySnapshot.capabilities.filter(
        (c) => c.operationContractRef.entityId === `editor.${cmd.operation.kind}`,
      );
      const supportedCaps = contractCaps.filter(
        (c) => c.support === 'supported' || c.support === 'conditional',
      );
      if (contractCaps.length > 0 && supportedCaps.length === 0) {
        blocking.push(
          `Operation "editor.${cmd.operation.kind}" has no supported capability on target provider.`,
        );
      }
      for (const cap of supportedCaps) {
        for (const perm of cap.requiredPermissionIds) {
          if (!input.session.permissionScopeIds.includes(perm)) {
            blocking.push(`Session "${input.session.id}" lacks required permission "${perm}".`);
          }
        }
      }
    }
  }

  if (mutating) {
    if (!cmd.authorizationId || !input.proposalRevisionId) {
      blocking.push('Mutating commands require an explicit Studio Execution Authorization.');
    } else {
      const authRes = evaluateAuthorizationScope(input.authorizations, 'execution-authorization', {
        workspaceId: cmd.workspaceId,
        projectId: cmd.projectId,
        proposalRevisionId: input.proposalRevisionId,
        documentBindingId: input.binding.id,
        expectedDocumentRevisionId: cmd.expectedRevisionId ?? '',
        capabilitySnapshotId: cmd.capabilitySnapshotId,
        requiredOperationKind: cmd.operation.kind,
      });
      if (!authRes.authorized) blocking.push(authRes.reason ?? 'Authorization invalid.');
    }
  }

  return { valid: blocking.length === 0, blockingReasons: blocking };
}
