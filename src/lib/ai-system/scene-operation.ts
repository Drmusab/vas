import type {
  AgentRun,
  OperationContract,
  OperationSnapshot,
  PermissionPolicy,
  RevisionRef,
  StagedArtifactRecord,
} from './domain.ts';
import {
  computeOperationFingerprint,
  evaluatePermissionPolicy,
  validateOperationSnapshot,
} from './engines.ts';

export function sceneOperation(
  run: AgentRun,
  contract: OperationContract,
  policy: PermissionPolicy,
  cost: number,
  artifact?: StagedArtifactRecord,
): OperationSnapshot {
  const id = run.id + (artifact ? '-register' : '-generate');
  const sceneId = run.sourceTaskRef.entityId;
  const base: Omit<OperationSnapshot, 'operationFingerprint'> = {
    id,
    runId: run.id,
    workspaceId: run.workspaceId,
    projectId: run.projectId,
    requestingAgentRef: run.agentRevisionRefs[artifact ? 1 : 0],
    operationContractRef: { entityId: contract.id, revisionId: contract.revisionId },
    targetOwner: contract.targetOwner,
    targetResourceRef: artifact ? { entityId: artifact.id, revisionId: 'r1' } : run.sourceTaskRef,
    validatedParameters: artifact
      ? { artifactId: artifact.id, sceneId, reviewReportId: 'review-' + run.id }
      : {
          sceneId,
          aspectRatio: '16:9',
          promptBriefId: 'brief-' + run.id,
          context: run.contextSnapshotRef.entityId,
          skills: run.selectedCapabilityRefs.map((r) => r.revisionId),
        },
    providerRouteId: run.selectedRouteId,
    externalDestinationRefs: artifact ? [] : ['prv-comfy-media-engine'],
    maxEstimatedCostMicrosUsd: cost,
    policyRef: { entityId: policy.id, revisionId: policy.revisionId },
    idempotencyKey: 'once-' + id,
  };
  return { ...base, operationFingerprint: computeOperationFingerprint(base) };
}

export function permitsSceneOperation(input: {
  run: AgentRun;
  snapshot: OperationSnapshot;
  contract: OperationContract;
  policy: PermissionPolicy;
  scene: RevisionRef;
  artifact?: StagedArtifactRecord;
  providerId: string;
  workspaceIds: readonly string[];
  now: string;
}) {
  const { run, snapshot, contract, policy, scene, artifact } = input;
  const registration = contract.id === 'op-request-asset-registration';
  if (
    snapshot.runId !== run.id ||
    snapshot.workspaceId !== run.workspaceId ||
    snapshot.projectId !== run.projectId ||
    scene.entityId !== run.sourceTaskRef.entityId ||
    scene.revisionId !== run.sourceTaskRef.revisionId ||
    scene.workspaceId !== run.workspaceId ||
    scene.projectId !== run.projectId ||
    snapshot.operationContractRef.revisionId !== contract.revisionId ||
    snapshot.policyRef.entityId !== policy.id
  )
    return false;
  if (registration) {
    if (
      !artifact ||
      artifact.id !== snapshot.targetResourceRef.entityId ||
      artifact.originRunId !== run.id ||
      artifact.workspaceId !== run.workspaceId ||
      artifact.projectId !== run.projectId ||
      artifact.lifecycleStatus !== 'approved-for-registration' ||
      run.outputValidity !== 'valid'
    )
      return false;
  } else if (
    contract.id !== 'op-stage-generated-media' ||
    snapshot.targetResourceRef.entityId !== scene.entityId
  )
    return false;
  if (
    !validateOperationSnapshot(
      snapshot,
      contract,
      registration ? 'r1' : scene.revisionId,
      policy.revisionId,
    ).valid
  )
    return false;
  // Resolve the explicit reviewed-output rule only after checking this run's artifact.
  const rules = policy.rules.map((rule) =>
    registration && rule.allowReviewedRunOutput
      ? {
          ...rule,
          allowedResourceIds: [...rule.allowedResourceIds, snapshot.targetResourceRef.entityId],
        }
      : rule,
  );
  return (
    evaluatePermissionPolicy(
      {
        actorRef: { kind: 'agent', id: snapshot.requestingAgentRef.entityId },
        agentRevisionRef: snapshot.requestingAgentRef,
        workspaceId: run.workspaceId,
        targetWorkspaceId: snapshot.workspaceId,
        projectId: run.projectId,
        operationContractId: contract.id,
        resourceKind: contract.resourceKind,
        resourceId: snapshot.targetResourceRef.entityId,
        expectedResourceRevisionId: snapshot.targetResourceRef.revisionId,
        actualResourceRevisionId: snapshot.targetResourceRef.revisionId,
        targetOwner: contract.targetOwner,
        providerId: input.providerId,
        dataClassification: 'workspace-internal',
        requestedAuthorityMode: contract.requiredAuthorityMode,
        evaluatedAt: input.now,
      },
      { ...policy, rules },
      input.workspaceIds,
    ).effect === 'require-approval'
  );
}
