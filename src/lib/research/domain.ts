import type {
  ClaimChallenge,
  ClaimStatus,
  ProductionDestination,
  ProductionHandoff,
  ResearchState,
  RevisionImpact,
} from './models';
import {
  isResearchEvent,
  isResearchRequest,
  researchRequestReferenceIssues,
  replayRunJournal,
  researchPhases,
} from './events.ts';

export function sourceForEvidence(state: ResearchState, evidenceId: string) {
  const item = state.evidence.find((evidence) => evidence.id === evidenceId);
  const span = state.spans.find((value) => value.id === item?.sourceSpanId);
  const snapshot = state.snapshots.find((value) => value.id === span?.snapshotId);
  return state.sources.find((value) => value.id === snapshot?.sourceId);
}
export function evidenceLineage(state: ResearchState, claimId: string) {
  return state.links
    .filter((link) => link.claimId === claimId)
    .map((link) => {
      const evidence = state.evidence.find((item) => item.id === link.evidenceId)!;
      const span = state.spans.find((item) => item.id === evidence?.sourceSpanId);
      const snapshot = state.snapshots.find((item) => item.id === span?.snapshotId);
      const source = state.sources.find((item) => item.id === snapshot?.sourceId);
      return { link, evidence, span, snapshot, source };
    });
}
export function independentGroups(state: ResearchState, claimId: string) {
  return [
    ...new Set(
      evidenceLineage(state, claimId)
        .filter((item) => item.link.relation === 'supports')
        .map((item) => item.source?.independenceGroup)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
}
export function reviewResearchClaim(
  state: ResearchState,
  claimId: string,
  status: ClaimStatus,
  rationale: string,
): ResearchState {
  const claim = state.claims.find((item) => item.id === claimId);
  if (!claim) throw new Error('Claim not found.');
  if (rationale.trim().length < 12)
    throw new Error('Record a review rationale of at least 12 characters.');
  const lineage = evidenceLineage(state, claimId);
  if (
    status === 'supported' &&
    !lineage.some(
      (item) =>
        item.link.relation === 'supports' &&
        item.evidence &&
        item.source &&
        item.span &&
        item.snapshot,
    )
  )
    throw new Error(
      'A supported claim requires traceable supporting evidence. Source quality alone is insufficient.',
    );
  const at = new Date().toISOString();
  return {
    ...state,
    claims: state.claims.map((item) =>
      item.id === claimId ? { ...item, status, revision: item.revision + 1 } : item,
    ),
    links: state.links.map((link) =>
      link.claimId === claimId
        ? { ...link, reviewStatus: 'approved', reviewerId: 'local-editor', reviewedAt: at }
        : link,
    ),
    decisions: [
      ...state.decisions,
      {
        id: crypto.randomUUID(),
        claimId,
        claimRevision: claim.revision + 1,
        decision: status,
        rationale: rationale.trim(),
        reviewerId: 'local-editor',
        reviewedAt: at,
        evidenceLinkIds: lineage.map((item) => item.link.id),
        illustrative: true,
      },
    ],
    reviews: state.reviews.map((item) =>
      item.kind === 'claim' && item.entityId === claimId
        ? { ...item, status: 'approved', rationale: rationale.trim() }
        : item,
    ),
  };
}
export function createClaimChallenge(state: ResearchState, claimId: string): ClaimChallenge {
  const claim = state.claims.find((item) => item.id === claimId);
  if (!claim) throw new Error('Claim not found.');
  const lineage = evidenceLineage(state, claimId),
    support = lineage.filter((item) => item.link.relation === 'supports'),
    conflict = lineage.filter((item) => item.link.relation === 'contradicts');
  return {
    id: crypto.randomUUID(),
    projectId: claim.projectId,
    claimId,
    claimRevision: claim.revision,
    supportingIds: support.map((item) => item.evidence.id),
    conflictingIds: conflict.map((item) => item.evidence.id),
    weaknesses: [
      ...(independentGroups(state, claimId).length < 2
        ? ['Independent corroboration is limited; repeated reporting is not a new observation.']
        : []),
      ...(/always|every|all |guarantee|fixed /i.test(claim.text)
        ? ['The claim uses broad or absolute wording; review whether the source scope permits it.']
        : []),
      ...(conflict.length
        ? ['Conflicting evidence must remain visible in any finding or handoff.']
        : []),
    ],
    missingInformation: [
      ...(support.length ? [] : ['No traceable supporting evidence is linked.']),
      'Verify publication provenance, scope, exact wording, and rights.',
    ],
    recommendations: [
      'Review the source spans and distinguish support, contradiction, and context.',
      'Keep this challenge as an editorial proposal; it does not rewrite the claim or production content.',
    ],
    simulated: true,
  };
}
export function prepareProductionHandoff(
  state: ResearchState,
  projectId: string,
  destination: ProductionDestination,
  findingIds: string[],
): ProductionHandoff {
  if (!state.projects.some((project) => project.id === projectId))
    throw new Error('Research project not found.');
  if (!findingIds.length) throw new Error('Select at least one finding for the handoff.');
  const findings = [...new Set(findingIds)].map((id) =>
    state.findings.find((finding) => finding.id === id && finding.projectId === projectId),
  );
  if (findings.some((finding) => !finding))
    throw new Error('Handoff findings must belong to the selected project.');
  const records = findings.filter((finding): finding is NonNullable<typeof finding> =>
    Boolean(finding),
  );
  const claimIds = [...new Set(records.flatMap((finding) => finding.claimIds))];
  const claims = state.claims.filter((claim) => claimIds.includes(claim.id));
  if (claims.length !== claimIds.length || claims.some((claim) => claim.projectId !== projectId))
    throw new Error('Handoff claim references must belong to the selected project.');
  const links = state.links.filter((link) => claimIds.includes(link.claimId));
  const evidenceIds = [
    ...new Set([
      ...records.flatMap((finding) => finding.evidenceIds),
      ...links.map((link) => link.evidenceId),
    ]),
  ];
  const evidence = evidenceIds.map((id) => state.evidence.find((item) => item.id === id));
  if (
    evidence.some(
      (item) => !item || item.projectId !== projectId || !sourceForEvidence(state, item.id),
    )
  )
    throw new Error('Handoff evidence requires complete source provenance in this project.');
  const evidenceRecords = evidence.filter((item): item is NonNullable<typeof item> =>
    Boolean(item),
  );
  const spans = evidenceRecords.map((item) =>
    state.spans.find((span) => span.id === item.sourceSpanId),
  );
  const snapshotIds = [
    ...new Set(spans.map((span) => span?.snapshotId).filter((id): id is string => Boolean(id))),
  ];
  const sourceIds = [
    ...new Set(
      state.snapshots
        .filter((snapshot) => snapshotIds.includes(snapshot.id))
        .map((snapshot) => snapshot.sourceId),
    ),
  ];
  const affected = state.impacts.filter(
    (impact) =>
      impact.projectId === projectId &&
      !impact.acknowledged &&
      impact.findingIds.some((id) => findingIds.includes(id)),
  );
  return {
    id: crypto.randomUUID(),
    projectId,
    destination,
    proposedOperation: `Propose an evidence-linked ${destination} contribution; no downstream artifact will be changed.`,
    schemaVersion: 1,
    workspaceId: state.workspace.id,
    findingIds: [...new Set(findingIds)],
    claimIds,
    sourceIds,
    snapshotIds,
    evidenceLinks: structuredClone(links),
    validation: claims.map((claim) => ({
      claimId: claim.id,
      status: claim.status,
      revision: claim.revision,
    })),
    findingRevisions: records.map((finding) => ({
      findingId: finding.id,
      revision: finding.revision,
      reviewStatus: finding.reviewStatus,
    })),
    evidenceReview: evidenceRecords.map((item) => ({
      evidenceId: item.id,
      sourceSpanId: item.sourceSpanId,
      summary: item.summary,
      quality: item.quality,
      reviewStatus: item.reviewStatus,
    })),
    limitations: [
      ...new Set([
        ...records.flatMap((finding) => finding.limitations),
        ...records
          .filter((finding) => finding.reviewStatus !== 'approved')
          .map((finding) => `${finding.id}: finding review is ${finding.reviewStatus}.`),
        ...claims
          .filter((claim) => claim.status !== 'supported')
          .map((claim) => `${claim.id}: ${claim.status}; requires explicit editorial resolution.`),
        ...(evidenceRecords.some((item) => item.reviewStatus !== 'approved')
          ? [
              'Some included evidence is pending or rejected; rely only on the reviewed supporting basis and retain these flags.',
            ]
          : []),
        ...(affected.length ? ['A dependent source revision has not been acknowledged.'] : []),
        'Gate A local preview; source claims and asset rights are illustrative and unverified.',
      ]),
    ],
    approvalState: 'pending',
    createdAt: new Date().toISOString(),
    simulated: true,
    applied: false,
  };
}
export function handoffApprovalIssues(state: ResearchState, handoff: ProductionHandoff): string[] {
  if (
    (handoff.schemaVersion !== undefined && handoff.schemaVersion !== 1) ||
    (handoff.workspaceId ?? 'vas-workspace') !== state.workspace.id
  )
    return ['Research handoff schema or workspace does not match.'];
  const issues: string[] = [];
  const sameIds = (left: string[], right: string[]) =>
    left.length === new Set(left).size &&
    left.length === right.length &&
    left.every((id) => right.includes(id));
  const findingIds = [...new Set(handoff.findingIds)];
  if (
    !findingIds.length ||
    !sameIds(
      handoff.findingIds,
      handoff.findingRevisions.map((item) => item.findingId),
    )
  )
    issues.push('Finding review metadata is incomplete.');
  const findings = state.findings.filter((finding) => findingIds.includes(finding.id));
  for (const id of findingIds) {
    const current = findings.find((finding) => finding.id === id),
      captured = handoff.findingRevisions.find((item) => item.findingId === id);
    if (
      !current ||
      current.projectId !== handoff.projectId ||
      !captured ||
      current.revision !== captured.revision ||
      current.reviewStatus !== captured.reviewStatus
    )
      issues.push(`${id}: finding changed after this preview was prepared.`);
    if (current?.reviewStatus !== 'approved')
      issues.push(`${id}: finding requires editorial approval.`);
  }
  const expectedClaims = [...new Set(findings.flatMap((finding) => finding.claimIds))];
  if (
    !expectedClaims.length ||
    !sameIds(handoff.claimIds, expectedClaims) ||
    !sameIds(
      handoff.claimIds,
      handoff.validation.map((item) => item.claimId),
    )
  )
    issues.push('Claim validation metadata is incomplete.');
  for (const item of handoff.validation) {
    const current = state.claims.find((claim) => claim.id === item.claimId);
    if (
      !current ||
      current.projectId !== handoff.projectId ||
      current.revision !== item.revision ||
      current.status !== item.status
    )
      issues.push(`${item.claimId}: claim changed after this preview was prepared.`);
    else if (current.status !== 'supported') issues.push(`${item.claimId}: ${current.status}.`);
    if (
      !evidenceLineage(state, item.claimId).some(
        (value) =>
          value.link.relation === 'supports' &&
          value.link.reviewStatus === 'approved' &&
          value.evidence?.reviewStatus === 'approved' &&
          value.source &&
          value.span &&
          value.snapshot,
      )
    )
      issues.push(`${item.claimId}: reviewed supporting provenance is missing.`);
  }
  const links = state.links.filter((link) => handoff.claimIds.includes(link.claimId));
  const linkSignature = (link: ResearchState['links'][number]) =>
    JSON.stringify([
      link.id,
      link.claimId,
      link.evidenceId,
      link.relation,
      link.rationale,
      link.reviewStatus,
      link.reviewerId ?? null,
      link.reviewedAt ?? null,
    ]);
  if (
    !sameIds(
      links.map((link) => link.id),
      handoff.evidenceLinks.map((link) => link.id),
    ) ||
    handoff.evidenceLinks.some(
      (link) => !links.some((current) => linkSignature(current) === linkSignature(link)),
    )
  )
    issues.push('Evidence relationships or their reviews changed after this preview was prepared.');
  const expectedEvidence = [
    ...new Set([
      ...findings.flatMap((finding) => finding.evidenceIds),
      ...links.map((link) => link.evidenceId),
    ]),
  ];
  if (
    !sameIds(
      handoff.evidenceReview.map((item) => item.evidenceId),
      expectedEvidence,
    )
  )
    issues.push('Evidence review metadata is incomplete.');
  const actualSnapshots: string[] = [],
    actualSources: string[] = [];
  for (const captured of handoff.evidenceReview) {
    const current = state.evidence.find((item) => item.id === captured.evidenceId),
      span = state.spans.find((item) => item.id === current?.sourceSpanId),
      snapshot = state.snapshots.find((item) => item.id === span?.snapshotId),
      source = state.sources.find((item) => item.id === snapshot?.sourceId);
    if (
      !current ||
      current.projectId !== handoff.projectId ||
      current.sourceSpanId !== captured.sourceSpanId ||
      current.summary !== captured.summary ||
      current.quality !== captured.quality ||
      current.reviewStatus !== captured.reviewStatus
    )
      issues.push(`${captured.evidenceId}: evidence changed after this preview was prepared.`);
    if (
      !span ||
      !snapshot ||
      snapshot.immutable !== true ||
      !source ||
      source.projectId !== handoff.projectId
    )
      issues.push(`${captured.evidenceId}: source provenance is missing.`);
    else {
      actualSnapshots.push(snapshot.id);
      actualSources.push(source.id);
    }
  }
  if (
    !sameIds(handoff.snapshotIds, [...new Set(actualSnapshots)]) ||
    !sameIds(handoff.sourceIds, [...new Set(actualSources)])
  )
    issues.push('Source snapshot metadata is incomplete.');
  if (
    state.impacts.some(
      (impact) =>
        impact.projectId === handoff.projectId &&
        !impact.acknowledged &&
        impact.findingIds.some((id) => handoff.findingIds.includes(id)),
    )
  )
    issues.push('Review and acknowledge the dependent source revision first.');
  return [...new Set(issues)];
}
export function reviseResearchSource(
  state: ResearchState,
  sourceId: string,
): { state: ResearchState; impact: RevisionImpact } {
  const source = state.sources.find((item) => item.id === sourceId),
    previous = state.snapshots.find((snapshot) => snapshot.id === source?.currentSnapshotId);
  if (!source || !previous) throw new Error('A source snapshot is required for a revision.');
  const version =
      Math.max(
        ...state.snapshots.filter((item) => item.sourceId === sourceId).map((item) => item.version),
      ) + 1,
    id = `${sourceId}-v${version}`;
  const snapshot = {
    id,
    sourceId,
    version,
    capturedAt: new Date().toISOString(),
    content: `${previous.content}\n\nLocal revision ${version}: a new limitation requires editorial review.`,
    contentHash: `demo-${sourceId}-v${version}`,
    immutable: true as const,
  };
  const evidenceIds = state.evidence
    .filter((item) => sourceForEvidence(state, item.id)?.id === sourceId)
    .map((item) => item.id);
  const claimIds = [
    ...new Set(
      state.links
        .filter((link) => evidenceIds.includes(link.evidenceId))
        .map((link) => link.claimId),
    ),
  ];
  const findingIds = state.findings
    .filter(
      (finding) =>
        finding.evidenceIds.some((evidenceId) => evidenceIds.includes(evidenceId)) ||
        finding.claimIds.some((claimId) => claimIds.includes(claimId)),
    )
    .map((finding) => finding.id);
  const artifactIds = state.artifacts
    .filter(
      (artifact) =>
        artifact.findingIds.some((findingId) => findingIds.includes(findingId)) ||
        artifact.claimIds.some((claimId) => claimIds.includes(claimId)),
    )
    .map((artifact) => artifact.id);
  const dossierIds = state.dossiers
    .filter((dossier) => dossier.findingIds.some((findingId) => findingIds.includes(findingId)))
    .map((dossier) => dossier.id);
  const impact: RevisionImpact = {
    id: crypto.randomUUID(),
    projectId: source.projectId,
    sourceId,
    previousSnapshotId: previous.id,
    nextSnapshotId: id,
    evidenceIds,
    claimIds,
    findingIds,
    artifactIds,
    dossierIds,
    acknowledged: false,
  };
  return {
    impact,
    state: {
      ...state,
      sources: state.sources.map((item) =>
        item.id === sourceId ? { ...item, currentSnapshotId: id } : item,
      ),
      snapshots: [...state.snapshots, snapshot],
      spans: [
        ...state.spans,
        {
          id: `${id}-span1`,
          snapshotId: id,
          text: snapshot.content,
          locator: `Revision ${version}, paragraph 1 (local demo)`,
          kind: 'paragraph',
        },
      ],
      impacts: [...state.impacts, impact],
      artifacts: state.artifacts.map((artifact) =>
        artifactIds.includes(artifact.id) ? { ...artifact, needsReview: true } : artifact,
      ),
      reviews: [
        ...state.reviews,
        {
          id: `${impact.id}-review`,
          projectId: source.projectId,
          title: `Source revision affects ${artifactIds.length} production references`,
          kind: 'revision',
          entityId: impact.id,
          status: 'pending',
          rationale:
            'Historical evidence spans and production text are preserved. Inspect dependency impact before acknowledging.',
        },
      ],
    },
  };
}
/** Check every canonical foreign key, including project boundaries and source snapshot lineage. */
export function researchIntegrityErrors(
  state: ResearchState,
  knownSkillIds?: readonly string[],
): string[] {
  const errors: string[] = [],
    project = (id: string) => state.projects.some((item) => item.id === id);
  const sameProject = (
    left: { projectId: string },
    right: { projectId: string } | undefined,
    label: string,
  ) => {
    if (!right || left.projectId !== right.projectId) errors.push(label);
  };
  const references = <T extends { id: string; projectId: string }>(
    owner: { id: string; projectId: string },
    ids: string[],
    records: T[],
    label: string,
  ) => {
    for (const id of ids)
      sameProject(
        owner,
        records.find((item) => item.id === id),
        `${owner.id}: ${label} ${id}`,
      );
  };
  const snapshotProject = (id: string) => {
    const snapshot = state.snapshots.find((item) => item.id === id);
    return state.sources.find((item) => item.id === snapshot?.sourceId);
  };
  const knownSkills = knownSkillIds ? new Set(knownSkillIds) : null;
  const skill = (id: string) => {
    if (knownSkills && !knownSkills.has(id)) errors.push(`Unknown registry skill: ${id}`);
  };
  for (const [key, collection] of Object.entries(state)) {
    if (
      Array.isArray(collection) &&
      collection.length &&
      collection.every((item) => item && typeof item === 'object' && 'id' in item)
    ) {
      const ids = collection.map((item) => (item as { id: string }).id);
      if (new Set(ids).size !== ids.length) errors.push(`${key}: duplicate canonical IDs.`);
    }
  }
  if (new Set(state.events.map((event) => event.eventId)).size !== state.events.length)
    errors.push('Duplicate research event identities.');
  if (new Set(state.selectedSkillIds).size !== state.selectedSkillIds.length)
    errors.push('Duplicate selected skill IDs.');
  const owned = [
    ...state.questions,
    ...state.queries,
    ...state.sources,
    ...state.evidence,
    ...state.claims,
    ...state.findings,
    ...state.insights,
    ...state.runs,
    ...state.gaps,
    ...state.reviews,
    ...state.notes,
    ...state.visuals,
    ...state.dossiers,
    ...state.collections,
    ...state.researchSnapshots,
    ...state.artifacts,
    ...state.handoffs,
    ...state.challenges,
    ...state.impacts,
  ];
  for (const item of owned) if (!project(item.projectId)) errors.push(`${item.id}: project`);
  for (const item of state.projects)
    if (item.workspaceId !== state.workspace.id) errors.push(`${item.id}: workspace`);
  for (const q of state.questions)
    if (
      q.origin &&
      (!q.reviewer?.trim() ||
        q.origin.workspaceId !== state.workspace.id ||
        q.origin.projectId !== q.projectId)
    )
      errors.push(q.id + ' · incoming brief scope or reviewer');
  for (const source of state.sources) {
    const snapshot = state.snapshots.find((item) => item.id === source.currentSnapshotId);
    if (!snapshot || snapshot.sourceId !== source.id) errors.push(`${source.id}: snapshot`);
    references(source, source.questionIds, state.questions, 'question');
    if (source.derivedFromSourceId)
      sameProject(
        source,
        state.sources.find((item) => item.id === source.derivedFromSourceId),
        `${source.id}: parent`,
      );
    const seen = new Set([source.id]);
    let parent = source.derivedFromSourceId;
    while (parent) {
      if (seen.has(parent)) {
        errors.push(`${source.id}: cyclic source lineage`);
        break;
      }
      seen.add(parent);
      parent = state.sources.find((item) => item.id === parent)?.derivedFromSourceId;
    }
  }
  const versions = new Set<string>();
  for (const snapshot of state.snapshots) {
    if (
      !state.sources.some((source) => source.id === snapshot.sourceId) ||
      snapshot.immutable !== true
    )
      errors.push(`${snapshot.id}: source`);
    const key = `${snapshot.sourceId}:${snapshot.version}`;
    if (versions.has(key)) errors.push(`${snapshot.id}: duplicate source version`);
    versions.add(key);
  }
  for (const span of state.spans)
    if (!state.snapshots.some((snapshot) => snapshot.id === span.snapshotId))
      errors.push(`${span.id}: snapshot`);
  for (const evidence of state.evidence)
    sameProject(
      evidence,
      sourceForEvidence(state, evidence.id),
      `${evidence.id}: source provenance`,
    );
  for (const link of state.links) {
    const claim = state.claims.find((item) => item.id === link.claimId),
      evidence = state.evidence.find((item) => item.id === link.evidenceId);
    if (!claim || !evidence || claim.projectId !== evidence.projectId)
      errors.push(`${link.id}: claim/evidence`);
  }
  for (const decision of state.decisions) {
    const claim = state.claims.find((item) => item.id === decision.claimId);
    if (!claim || decision.claimRevision > claim.revision)
      errors.push(`${decision.id}: claim revision`);
    for (const id of decision.evidenceLinkIds)
      if (!state.links.some((link) => link.id === id && link.claimId === decision.claimId))
        errors.push(`${decision.id}: evidence link`);
  }
  for (const finding of state.findings) {
    references(finding, finding.claimIds, state.claims, 'claim');
    references(finding, finding.evidenceIds, state.evidence, 'evidence');
  }
  for (const insight of state.insights)
    references(insight, insight.findingIds, state.findings, 'finding');
  for (const note of state.notes) references(note, note.sourceIds, state.sources, 'source');
  for (const visual of state.visuals)
    sameProject(
      visual,
      state.sources.find((source) => source.id === visual.sourceId),
      `${visual.id}: source`,
    );
  for (const dossier of state.dossiers) {
    references(dossier, dossier.findingIds, state.findings, 'finding');
    references(dossier, dossier.claimIds, state.claims, 'claim');
    for (const id of dossier.snapshotIds)
      sameProject(dossier, snapshotProject(id), `${dossier.id}: source snapshot`);
  }
  for (const collection of state.collections) {
    references(collection, collection.sourceIds, state.sources, 'source');
    references(collection, collection.findingIds, state.findings, 'finding');
    references(collection, collection.dossierIds, state.dossiers, 'dossier');
    references(collection, collection.noteIds, state.notes, 'note');
  }
  for (const snapshot of state.researchSnapshots) {
    for (const id of snapshot.sourceSnapshotIds)
      sameProject(snapshot, snapshotProject(id), `${snapshot.id}: source snapshot`);
    for (const item of snapshot.claimRevisions) {
      const claim = state.claims.find((claim) => claim.id === item.claimId);
      sameProject(snapshot, claim, `${snapshot.id}: claim`);
      if (claim && item.revision > claim.revision)
        errors.push(`${snapshot.id}: future claim revision`);
    }
    for (const item of snapshot.findingRevisions) {
      const finding = state.findings.find((finding) => finding.id === item.findingId);
      sameProject(snapshot, finding, `${snapshot.id}: finding`);
      if (finding && item.revision > finding.revision)
        errors.push(`${snapshot.id}: future finding revision`);
    }
  }
  for (const artifact of state.artifacts) {
    references(artifact, artifact.findingIds, state.findings, 'finding');
    references(artifact, artifact.claimIds, state.claims, 'claim');
  }
  for (const handoff of state.handoffs) {
    references(handoff, handoff.findingIds, state.findings, 'finding');
    references(handoff, handoff.claimIds, state.claims, 'claim');
    references(handoff, handoff.sourceIds, state.sources, 'source');
    for (const id of handoff.snapshotIds)
      sameProject(handoff, snapshotProject(id), `${handoff.id}: source snapshot`);
    for (const item of handoff.findingRevisions) {
      const finding = state.findings.find((finding) => finding.id === item.findingId);
      sameProject(handoff, finding, `${handoff.id}: finding revision`);
      if (finding && item.revision > finding.revision)
        errors.push(`${handoff.id}: future finding revision`);
    }
    for (const item of handoff.validation) {
      const claim = state.claims.find((claim) => claim.id === item.claimId);
      sameProject(handoff, claim, `${handoff.id}: claim validation`);
      if (claim && item.revision > claim.revision)
        errors.push(`${handoff.id}: future claim revision`);
    }
    for (const item of handoff.evidenceReview)
      sameProject(
        handoff,
        state.evidence.find((evidence) => evidence.id === item.evidenceId),
        `${handoff.id}: evidence review`,
      );
    for (const link of handoff.evidenceLinks) {
      sameProject(
        handoff,
        state.claims.find((claim) => claim.id === link.claimId),
        `${handoff.id}: embedded claim`,
      );
      sameProject(
        handoff,
        state.evidence.find((evidence) => evidence.id === link.evidenceId),
        `${handoff.id}: embedded evidence`,
      );
    }
  }
  for (const gap of state.gaps)
    if (gap.claimId)
      sameProject(
        gap,
        state.claims.find((claim) => claim.id === gap.claimId),
        `${gap.id}: claim`,
      );
  for (const review of state.reviews) {
    const target =
      review.kind === 'claim'
        ? state.claims.find((item) => item.id === review.entityId)
        : review.kind === 'run'
          ? state.runs.find((item) => item.id === review.entityId)
          : review.kind === 'handoff'
            ? state.handoffs.find((item) => item.id === review.entityId)
            : state.impacts.find((item) => item.id === review.entityId);
    sameProject(review, target, `${review.id}: review target`);
  }
  for (const challenge of state.challenges) {
    const claim = state.claims.find((item) => item.id === challenge.claimId);
    sameProject(challenge, claim, `${challenge.id}: claim`);
    if (claim && challenge.claimRevision > claim.revision)
      errors.push(`${challenge.id}: claim revision`);
    references(
      challenge,
      [...challenge.supportingIds, ...challenge.conflictingIds],
      state.evidence,
      'evidence',
    );
  }
  for (const impact of state.impacts) {
    sameProject(
      impact,
      state.sources.find((source) => source.id === impact.sourceId),
      `${impact.id}: source`,
    );
    for (const id of [impact.previousSnapshotId, impact.nextSnapshotId])
      if (
        !state.snapshots.some(
          (snapshot) => snapshot.id === id && snapshot.sourceId === impact.sourceId,
        )
      )
        errors.push(`${impact.id}: source revision`);
    references(impact, impact.evidenceIds, state.evidence, 'evidence');
    references(impact, impact.claimIds, state.claims, 'claim');
    references(impact, impact.findingIds, state.findings, 'finding');
    references(impact, impact.artifactIds, state.artifacts, 'artifact');
    references(impact, impact.dossierIds, state.dossiers, 'dossier');
  }
  for (const id of state.selectedSkillIds) skill(id);
  for (const agent of state.agents) for (const id of agent.skillIds) skill(id);
  for (const configuration of state.skillConfigurations) skill(configuration.skillId);
  for (const execution of state.executions) {
    skill(execution.skillId);
    const run = state.runs.find((item) => item.id === execution.runId);
    if (!run || !run.request.skillIds.includes(execution.skillId))
      errors.push(`${execution.id}: run/skill`);
  }
  for (const event of state.events)
    if (!state.runs.some((run) => run.id === event.runId) || !isResearchEvent(event))
      errors.push(`${event.eventId}: run/event`);
  for (const run of state.runs) {
    errors.push(...researchRequestReferenceIssues(state, run.request, knownSkillIds));
    if (run.projectId !== run.request.projectId) errors.push(`${run.id}: request project`);
    references(run, run.outputIds, state.findings, 'output');
    const journal = state.events
      .filter((event) => event.runId === run.id)
      .toSorted((a, b) => a.sequence - b.sequence);
    if (
      journal.length !== run.lastSequence ||
      journal.some((event, index) => event.sequence !== index + 1) ||
      journal[0]?.type !== 'run.created'
    )
      errors.push(`${run.id}: incomplete event journal`);
    else
      try {
        const rebuilt = replayRunJournal(state, run.id, knownSkillIds).runs.find(
          (item) => item.id === run.id,
        );
        if (JSON.stringify(rebuilt) !== JSON.stringify(run))
          errors.push(`${run.id}: projection differs from event journal`);
      } catch {
        errors.push(`${run.id}: invalid event journal`);
      }
  }
  return [...new Set(errors)];
}

type ValueGuard = (value: unknown) => boolean;
const storedRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const storedText: ValueGuard = (value) => typeof value === 'string';
const storedId: ValueGuard = (value) => typeof value === 'string' && Boolean(value.trim());
const storedBoolean: ValueGuard = (value) => typeof value === 'boolean';
const storedRevision: ValueGuard = (value) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
const storedInteger: ValueGuard = (value) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const storedDate: ValueGuard = (value) =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));
const choice =
  (...values: unknown[]): ValueGuard =>
  (value) =>
    values.includes(value);
const optional =
  (guard: ValueGuard): ValueGuard =>
  (value) =>
    value === undefined || guard(value);
const list =
  (guard: ValueGuard): ValueGuard =>
  (value) =>
    Array.isArray(value) && value.every(guard);
const strings = list(storedText);
const ids: ValueGuard = (value) =>
  Array.isArray(value) && value.every(storedId) && new Set(value).size === value.length;
const shape =
  (fields: Record<string, ValueGuard>): ValueGuard =>
  (value) =>
    storedRecord(value) && Object.entries(fields).every(([key, guard]) => guard(value[key]));
const review = choice('pending', 'approved', 'rejected');
const claimStatus = choice('unreviewed', 'supported', 'challenged', 'insufficient');
const evidenceQuality = choice('strong', 'moderate', 'weak');
const lens = choice(
  'Scientific',
  'Technical',
  'Historical',
  'Human-Centric',
  'Comparative',
  'Clinical',
  'Market',
  'Workflow',
  'Content',
);
const phase = choice(...researchPhases);
const owned = { id: storedId, projectId: storedId };
const claimRevision = shape({ claimId: storedId, revision: storedRevision });
const findingRevision = shape({ findingId: storedId, revision: storedRevision });
const evidenceReview = shape({
  evidenceId: storedId,
  sourceSpanId: storedId,
  summary: storedText,
  quality: evidenceQuality,
  reviewStatus: review,
});
const evidenceLink = shape({
  id: storedId,
  claimId: storedId,
  evidenceId: storedId,
  relation: choice('supports', 'contradicts', 'contextualizes'),
  rationale: storedText,
  reviewStatus: review,
  reviewerId: optional(storedId),
  reviewedAt: optional(storedDate),
});
const storedTables: Record<string, ValueGuard> = {
  projects: shape({
    id: storedId,
    workspaceId: storedId,
    title: storedId,
    subtitle: storedText,
    objective: storedText,
    audience: storedText,
    domain: choice('technology', 'medical', 'history'),
    tags: strings,
    lens,
    image: (value) =>
      typeof value === 'number' && Number.isInteger(value) && value >= -1 && value < 18,
    status: choice('in-progress', 'review'),
    scope: storedText,
    revision: storedRevision,
    productionStages: list(
      shape({
        name: storedId,
        status: choice('Not Started', 'Planned', 'In Progress', 'Blocked', 'Complete'),
      }),
    ),
  }),
  questions: shape({
    ...owned,
    text: storedText,
    status: choice('open', 'addressed'),
    reviewer: optional(storedId),
    origin: optional(
      shape({
        workspaceId: storedId,
        projectId: storedId,
        module: choice('Ideas Lab'),
        entityType: choice('idea'),
        entityId: storedId,
        revisionId: storedId,
      }),
    ),
  }),
  queries: shape({
    ...owned,
    text: storedText,
    lens,
    mode: choice('Web', 'Academic', 'Local'),
    createdAt: storedDate,
    saved: storedBoolean,
  }),
  sources: shape({
    ...owned,
    title: storedText,
    authors: strings,
    publisher: storedText,
    year: storedInteger,
    type: choice('Paper', 'Report', 'Article', 'Video', 'Archive', 'Dataset', 'Document'),
    credibility: choice('high', 'medium', 'unassessed'),
    relevance: choice('high', 'medium'),
    questionIds: ids,
    bookmarked: storedBoolean,
    collected: storedBoolean,
    tags: strings,
    currentSnapshotId: storedId,
    image: (value) =>
      typeof value === 'number' && Number.isInteger(value) && value >= -1 && value < 18,
    lineage: choice('original', 'secondary', 'reproduced', 'independent', 'uncertain'),
    derivedFromSourceId: optional(storedId),
    independenceGroup: storedId,
    citation: storedText,
    url: optional(storedText),
    illustrative: choice(true),
  }),
  snapshots: shape({
    id: storedId,
    sourceId: storedId,
    version: storedRevision,
    capturedAt: storedDate,
    content: storedText,
    contentHash: storedId,
    immutable: choice(true),
  }),
  spans: shape({
    id: storedId,
    snapshotId: storedId,
    text: storedText,
    locator: storedId,
    kind: choice('paragraph', 'page', 'timestamp'),
  }),
  evidence: shape({
    ...owned,
    sourceSpanId: storedId,
    summary: storedText,
    quality: evidenceQuality,
    extractedBy: choice('fixture', 'local-demo'),
    reviewStatus: review,
  }),
  claims: shape({
    ...owned,
    text: storedText,
    status: claimStatus,
    revision: storedRevision,
    productionRelevance: storedText,
  }),
  links: evidenceLink,
  decisions: shape({
    id: storedId,
    claimId: storedId,
    claimRevision: storedRevision,
    decision: claimStatus,
    rationale: storedText,
    reviewerId: storedId,
    reviewedAt: storedDate,
    evidenceLinkIds: ids,
    illustrative: choice(true),
  }),
  findings: shape({
    ...owned,
    title: storedText,
    summary: storedText,
    claimIds: ids,
    evidenceIds: ids,
    reviewStatus: review,
    limitations: strings,
    revision: storedRevision,
  }),
  insights: shape({
    ...owned,
    title: storedText,
    description: storedText,
    findingIds: ids,
    kind: choice('evidence', 'creative-hypothesis'),
    reviewStatus: review,
  }),
  agents: shape({
    id: storedId,
    name: storedText,
    responsibility: storedText,
    skillIds: ids,
    configured: storedBoolean,
    connected: choice(false),
  }),
  tools: shape({
    id: storedId,
    name: storedText,
    kind: choice('search', 'retrieval', 'export'),
    connected: choice(false),
    description: storedText,
  }),
  runs: shape({
    ...owned,
    objective: storedText,
    request: isResearchRequest,
    status: choice('running', 'needs-review', 'blocked', 'cancelled', 'completed', 'failed'),
    phase,
    stages: shape(
      Object.fromEntries(
        researchPhases.map((name) => [name, choice('pending', 'running', 'complete', 'blocked')]),
      ),
    ),
    lastSequence: storedRevision,
    warnings: strings,
    outputIds: ids,
    createdAt: storedDate,
    gateResolved: storedBoolean,
    simulated: choice(true),
  }),
  events: isResearchEvent,
  executions: shape({
    id: storedId,
    runId: storedId,
    skillId: storedId,
    status: choice('planned', 'simulated', 'blocked'),
    warnings: strings,
    simulated: choice(true),
  }),
  gaps: shape({
    ...owned,
    title: storedText,
    kind: choice('primary-source', 'independence', 'contradiction', 'citation', 'contract'),
    claimId: optional(storedId),
    status: choice('open', 'reviewed'),
  }),
  reviews: shape({
    ...owned,
    title: storedText,
    kind: choice('claim', 'run', 'handoff', 'revision'),
    entityId: storedId,
    status: review,
    rationale: storedText,
  }),
  notes: shape({
    ...owned,
    title: storedText,
    text: storedText,
    sourceIds: ids,
    updatedAt: storedDate,
  }),
  visuals: shape({
    ...owned,
    title: storedText,
    sourceId: storedId,
    image: (value) =>
      typeof value === 'number' && Number.isInteger(value) && value >= -1 && value < 18,
    rights: choice('unverified'),
    proposedUse: storedText,
  }),
  dossiers: shape({
    ...owned,
    title: storedText,
    findingIds: ids,
    claimIds: ids,
    snapshotIds: ids,
    reviewStatus: review,
  }),
  collections: shape({
    ...owned,
    name: storedText,
    description: storedText,
    sourceIds: ids,
    findingIds: ids,
    dossierIds: ids,
    noteIds: ids,
    archived: storedBoolean,
  }),
  researchSnapshots: shape({
    ...owned,
    title: storedText,
    createdAt: storedDate,
    sourceSnapshotIds: ids,
    claimRevisions: list(claimRevision),
    findingRevisions: list(findingRevision),
  }),
  artifacts: shape({
    ...owned,
    title: storedText,
    kind: choice('idea', 'script', 'scene', 'episode', 'plan'),
    findingIds: ids,
    claimIds: ids,
    status: choice('draft', 'approved'),
    needsReview: storedBoolean,
  }),
  handoffs: shape({
    ...owned,
    schemaVersion: optional(choice(1)),
    workspaceId: optional(storedId),
    destination: choice(
      'Ideas Lab',
      'Series Studio',
      'Script',
      'Storyboard',
      'Shot List',
      'Production Plan',
      'Media Intelligence',
    ),
    proposedOperation: storedText,
    findingIds: ids,
    claimIds: ids,
    sourceIds: ids,
    snapshotIds: ids,
    evidenceLinks: list(evidenceLink),
    validation: list(shape({ claimId: storedId, status: claimStatus, revision: storedRevision })),
    findingRevisions: list(
      shape({ findingId: storedId, revision: storedRevision, reviewStatus: review }),
    ),
    evidenceReview: list(evidenceReview),
    limitations: strings,
    approvalState: review,
    createdAt: storedDate,
    simulated: choice(true),
    applied: choice(false),
  }),
  challenges: shape({
    ...owned,
    claimId: storedId,
    claimRevision: storedRevision,
    supportingIds: ids,
    conflictingIds: ids,
    weaknesses: strings,
    missingInformation: strings,
    recommendations: strings,
    simulated: choice(true),
  }),
  impacts: shape({
    ...owned,
    sourceId: storedId,
    previousSnapshotId: storedId,
    nextSnapshotId: storedId,
    evidenceIds: ids,
    claimIds: ids,
    findingIds: ids,
    artifactIds: ids,
    dossierIds: ids,
    acknowledged: storedBoolean,
  }),
  skillConfigurations: shape({
    skillId: storedId,
    input: storedText,
    timeoutMs: storedRevision,
    capabilities: ids,
    reviewed: storedBoolean,
  }),
};

/** Validate stored unknown data before reactive components or domain helpers consume it. */
export function isStoredResearchState(
  value: unknown,
  knownSkillIds?: readonly string[],
): value is ResearchState {
  if (
    !storedRecord(value) ||
    value.schemaVersion !== 1 ||
    !shape({ id: storedId, name: storedId })(value.workspace) ||
    !ids(value.selectedSkillIds)
  )
    return false;
  for (const [table, guard] of Object.entries(storedTables))
    if (!Array.isArray(value[table]) || !(value[table] as unknown[]).every(guard)) return false;
  const state = value as unknown as ResearchState;
  if (!state.projects.length) return false;
  try {
    return researchIntegrityErrors(state, knownSkillIds).length === 0;
  } catch {
    return false;
  }
}
