import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_CHANNEL_OPERATIONS } from '../src/lib/channels/domain.ts';
import {
  buildConnectionRecoveryProposal,
  buildDisconnectPreview,
  buildRevocationPreview,
  calculateConnectionImpact,
  calculateSharedGrantBlastRadius,
  compareCapabilitySnapshots,
  compareExternalIdentifiers,
  comparePermissionScopes,
  deriveAccountTopology,
  deriveConnectionHealth,
  deriveDataCollectionAvailability,
  deriveEligibleConnectionRoutes,
  deriveVisibleDestinations,
  detectAlternativeRoutes,
  detectDuplicateDestination,
  detectV28CapabilityDrift,
  evaluateCapabilityRestrictions,
  normalizeCapabilityEvidence,
  previewReauthorization,
  resolveAssistedEligibility,
  resolveDestinationIdentity,
  resolveDirectEligibility,
  resolveEffectivePermission,
  resolveGrantDependencies,
  resolveManualEligibility,
  resolveTechnicalAvailability,
  resolveWorkspaceAccess,
  runConnectionTestLab,
  validateAdapterMigration,
  validateCapabilitySnapshot,
  validateConnectionTransition,
  validateIdentityReplacement,
  validateReconnectedIdentity,
  validateScopeTransition,
  validateWorkspaceBinding,
} from '../src/lib/channels/engine.ts';
import {
  CHANNELS_EVALUATION_CLOCK,
  createChannelsFixtureDataset,
} from '../src/lib/channels/fixtures.ts';

test('V28.1 Unified Channel Registry, Section 35 Reference Dataset & Zero Credential Guarantee', () => {
  const ds = createChannelsFixtureDataset();
  const v28 = ds.v28Connected;

  // Section 35 required reference codes CH-001..CH-006 + multi-channel CH-001B + extended platforms + isolated workspace
  const codes = v28.destinations.map((d) => d.v28Code);
  for (const requiredCode of [
    'CH-001',
    'CH-001B',
    'CH-002',
    'CH-003',
    'CH-004',
    'CH-005',
    'CH-006',
  ]) {
    assert.ok(codes.includes(requiredCode), `Missing reference destination ${requiredCode}`);
  }

  // Canonical ID reconciliation: every bound ws-ai-learning-demo V27 destination has a matching V28 destination ID
  const v27DemoIds = ds.destinations
    .filter((d) => d.workspaceAccessRefs.includes('ws-ai-learning-demo'))
    .map((d) => d.id);
  for (const id of v27DemoIds) {
    assert.ok(
      v28.destinations.some((d) => d.id === id),
      `V27 destination ${id} must map 1:1 into unified V28 destinations`,
    );
  }

  // Zero passwords, client secrets, access tokens, or refresh tokens anywhere in serialized V28 fixtures
  const serialized = JSON.stringify(v28);
  assert.ok(!serialized.includes('accessToken'));
  assert.ok(!serialized.includes('refreshToken'));
  assert.ok(!serialized.includes('clientSecret'));
  assert.ok(!serialized.includes('"password"'));

  // All snapshots are explicitly frozen immutable records
  assert.ok(v28.currentSnapshots.every((s) => s.immutableFrozen === true));
  assert.ok(v28.historicalSnapshots.every((s) => s.immutableFrozen === true));
});

test('V28.2 Identity Engineering, Duplicate Detection & Wrong-Account Replacement Block (Sections 5, 20, 36C, 37)', () => {
  const ds = createChannelsFixtureDataset();
  const v28 = ds.v28Connected;
  const ch001 = v28.destinations.find((d) => d.v28Code === 'CH-001')!;
  const ch004 = v28.destinations.find((d) => d.v28Code === 'CH-004')!;

  assert.equal(resolveDestinationIdentity(ch001).outcome, 'identity-verified-in-fixture');
  assert.equal(resolveDestinationIdentity(ch004).outcome, 'identity-unverified-manual');

  // Changed mutable handle with same namespace + immutable external ID -> same-external-identity
  assert.equal(
    compareExternalIdentifiers({
      a: {
        platformRef: 'youtube',
        identifierNamespace: 'youtube:channel_id',
        externalDestinationId: 'UC9K4vE2m8zQ7aT1pHf6nDg',
        handle: '@OldHandle',
      },
      b: {
        platformRef: 'youtube',
        identifierNamespace: 'youtube:channel_id',
        externalDestinationId: 'UC9K4vE2m8zQ7aT1pHf6nDg',
        handle: '@RenamedHandle',
      },
    }),
    'same-external-identity',
  );

  // Confirmed duplicate detection when same destination is discovered through a new adapter
  const dupSameId = detectDuplicateDestination({
    candidate: {
      label: 'YouTube Master via New Partner Adapter',
      platformRef: 'youtube',
      identifierNamespace: 'youtube:channel_id',
      externalDestinationId: 'UC9K4vE2m8zQ7aT1pHf6nDg',
      handle: '@RenamedHandle',
    },
    existingDestinations: v28.destinations,
  });
  assert.equal(dupSameId.classification, 'confirmed-duplicate');
  assert.equal(dupSameId.matchedDestinationId, ch001.id);
  assert.equal(dupSameId.autoMergePermitted, false);

  // Same handle with different immutable external IDs -> distinct-destination (never merge by handle!)
  const sameHandleDiffId = detectDuplicateDestination({
    candidate: {
      label: 'Same Handle Different Channel',
      platformRef: 'youtube',
      identifierNamespace: 'youtube:channel_id',
      externalDestinationId: 'UC000DISTINCTEXTERNALID99',
      handle: ch001.handle,
    },
    existingDestinations: v28.destinations,
  });
  assert.equal(sameHandleDiffId.classification, 'distinct-destination');

  // Manual handle collision without external ID -> possible-duplicate with autoMergePermitted: false
  const manualCollision = detectDuplicateDestination({
    candidate: {
      label: 'Manual TikTok Duplicate Handle',
      platformRef: 'tiktok',
      identifierNamespace: null,
      externalDestinationId: null,
      handle: ch004.handle,
    },
    existingDestinations: v28.destinations,
  });
  assert.equal(manualCollision.classification, 'possible-duplicate');
  assert.equal(manualCollision.autoMergePermitted, false);

  // Missing external ID with unique handle -> insufficient-identity-evidence
  const manualNew = detectDuplicateDestination({
    candidate: {
      label: 'Brand New Manual Podcast Feed',
      platformRef: 'youtube',
      identifierNamespace: null,
      externalDestinationId: null,
      handle: '@brandnewmanualpodcast',
    },
    existingDestinations: v28.destinations,
  });
  assert.equal(manualNew.classification, 'insufficient-identity-evidence');

  // Scenario C: Reconnecting CH-001 with a DIFFERENT external destination ID is deterministically blocked!
  const wrongAccount = validateReconnectedIdentity({
    existing: ch001,
    discoveredExternalId: 'UC999WRONGACCOUNTID0001',
  });
  assert.equal(wrongAccount.outcome, 'blocked-identity-mismatch');
  assert.ok(wrongAccount.reasonCodes.includes('SILENT_DESTINATION_REPLACEMENT_BLOCKED'));
  assert.ok(wrongAccount.allowedOptions.includes('register-separate-destination'));

  const sameAccount = validateIdentityReplacement({
    existing: ch001,
    discoveredPlatformRef: 'youtube',
    discoveredNamespace: 'youtube:channel_id',
    discoveredExternalId: 'UC9K4vE2m8zQ7aT1pHf6nDg',
  });
  assert.equal(sameAccount.outcome, 'same-identity-verified');
});

test('V28.3 Account Topology Atlas: Platform-Specific Grants Only & Foreign Workspace Redaction (Section 9)', () => {
  const ds = createChannelsFixtureDataset();
  const v28 = ds.v28Connected;

  const atlas = deriveAccountTopology({
    activeWorkspaceId: 'ws-ai-learning-demo',
    mode: 'grant',
    destinations: v28.destinations,
    identities: v28.externalIdentities,
    connections: v28.connections,
    links: v28.connectionLinks,
    grants: v28.grants,
    bindings: v28.workspaceBindings,
    adapters: ds.adapters,
  });

  // Zero universal cross-platform shared grant fallacy: every grant node belongs to a single platform family
  const grantNodes = atlas.nodes.filter((n) => n.kind === 'authorization-grant');
  assert.ok(grantNodes.length >= 2);
  for (const gn of grantNodes) {
    const grantId = gn.id.replace('node-grant-', '');
    const linkedConnIds = atlas.edges
      .filter((e) => e.fromNodeId === gn.id && e.kind === 'connection-references-grant')
      .map((e) => e.toNodeId.replace('node-conn-', ''));
    const platforms = new Set(
      linkedConnIds.map((cid) => v28.connections.find((c) => c.id === cid)?.platformRef),
    );
    // Meta grant connects Meta connections (instagram/facebook under meta_suite or single platformRef), never Google + X + TikTok
    assert.ok(
      !platforms.has('youtube') || (!platforms.has('x') && !platforms.has('instagram')),
      `Grant ${grantId} must never cross unrelated platform ecosystems`,
    );
  }

  // Foreign workspace ws-medical-media destination CHN-MED-YT is never exposed in ws-ai-learning-demo topology
  assert.ok(!atlas.nodes.some((n) => n.id === 'node-dest-CHN-MED-YT'));

  // Unassigned topology mode surfaces unassigned destination CH-009
  const unassignedAtlas = deriveAccountTopology({
    activeWorkspaceId: 'ws-ai-learning-demo',
    mode: 'unassigned',
    destinations: v28.destinations,
    identities: v28.externalIdentities,
    connections: v28.connections,
    links: v28.connectionLinks,
    grants: v28.grants,
    bindings: v28.workspaceBindings,
    adapters: ds.adapters,
  });
  assert.ok(unassignedAtlas.nodes.some((n) => n.label.includes('CH-009')));
});

test('V28.4 Multi-Dimensional Workspace Bindings & Scope Transition Safety (Sections 21 & 37)', () => {
  const ds = createChannelsFixtureDataset();
  const v28 = ds.v28Connected;

  assert.equal(validateWorkspaceBinding(undefined).outcome, 'binding-blocked');

  const activeBinding = v28.workspaceBindings.find(
    (b) => b.workspaceId === 'ws-ai-learning-demo' && b.destinationRef === 'CHN-YT-MAIN',
  )!;
  assert.equal(validateWorkspaceBinding(activeBinding).outcome, 'binding-active');

  const readOnlyBinding = {
    ...activeBinding,
    accessLevel: 'read-only' as const,
  };
  assert.equal(
    validateWorkspaceBinding(readOnlyBinding).outcome,
    'binding-read-only-or-restricted',
  );
  assert.equal(
    resolveWorkspaceAccess({
      workspaceId: 'ws-ai-learning-demo',
      destinationRef: 'CHN-YT-MAIN',
      operation: 'publish',
      bindings: [readOnlyBinding],
    }),
    'denied',
  );
  assert.equal(
    resolveWorkspaceAccess({
      workspaceId: 'ws-ai-learning-demo',
      destinationRef: 'CHN-YT-MAIN',
      operation: 'read-analytics',
      bindings: [readOnlyBinding],
    }),
    'allowed',
  );

  const suspendedBinding = {
    ...activeBinding,
    status: 'suspended' as const,
  };
  assert.equal(validateWorkspaceBinding(suspendedBinding).outcome, 'binding-blocked');

  // Scope transition from ws-ai-learning-demo (CHN-YT-MAIN) to ws-medical-media clears incompatible selection!
  const transition = validateScopeTransition({
    nextWorkspaceId: 'ws-medical-media',
    previousDestinationId: 'CHN-YT-MAIN',
    destinations: v28.destinations,
    bindings: v28.workspaceBindings,
  });
  assert.equal(transition.retainedSelection, false);
  assert.equal(transition.nextDestinationId, 'CHN-MED-YT');

  const emptyTransition = validateScopeTransition({
    nextWorkspaceId: 'ws-empty-channels',
    previousDestinationId: 'CHN-YT-MAIN',
    destinations: v28.destinations,
    bindings: v28.workspaceBindings,
  });
  assert.equal(emptyTransition.retainedSelection, false);
  assert.equal(emptyTransition.nextDestinationId, '');

  const visibleWithUnassigned = deriveVisibleDestinations({
    workspaceId: 'ws-empty-channels',
    destinations: v28.destinations,
    bindings: v28.workspaceBindings,
    includeUnassigned: true,
  });
  assert.ok(visibleWithUnassigned.some((d) => d.v28Code === 'CH-009'));
});

test('V28.5 Conflicting Capability Evidence & 10-Layer Route-Coherent Permission Intersection (Sections 12, 13 & 37)', () => {
  const ds = createChannelsFixtureDataset();
  const v28 = ds.v28Connected;

  // CH-005 (CHN-X-MAIN) has conflicting official-documentation ('supported') vs provider-response ('restricted'/'unsupported')
  const xConflict = normalizeCapabilityEvidence({
    destinationRef: 'CHN-X-MAIN',
    operation: 'publish',
    evidenceRecords: v28.capabilityEvidence,
  });
  assert.ok(xConflict.conflict !== null, 'CH-005 X publish must surface conflicting evidence');
  assert.equal(xConflict.conflict!.resolvedAvailability, 'restricted');

  const xSnap = v28.currentSnapshots.find(
    (s) => s.destinationRef === 'CHN-X-MAIN' && s.operation === 'publish',
  )!;
  assert.equal(
    validateCapabilitySnapshot({ snapshot: xSnap, clockIso: CHANNELS_EVALUATION_CLOCK }).outcome,
    'snapshot-stale',
  );
  const tech = resolveTechnicalAvailability({
    snapshot: xSnap,
    evidenceRecords: v28.capabilityEvidence,
  });
  assert.equal(tech.availability, 'restricted');

  // Format restriction check
  const ch001PubSnap = v28.currentSnapshots.find(
    (s) =>
      s.destinationRef === 'CHN-YT-MAIN' &&
      s.connectionRef === 'CN-001-NATIVE' &&
      s.operation === 'publish',
  )!;
  const unsupportedFormat = evaluateCapabilityRestrictions({
    snapshot: ch001PubSnap,
    requestedFormatRef: 'FMT-SUBSTACK-ARTICLE',
  });
  assert.equal(unsupportedFormat.hardBlocked, true);

  // Coherent route evaluation on CH-001: destinationEligibility='eligible' while Layer 10 actionAuthorization='required' (strictly separated!)
  const ch001 = v28.destinations.find((d) => d.id === 'CHN-YT-MAIN')!;
  const routes = deriveEligibleConnectionRoutes({
    workspaceId: 'ws-ai-learning-demo',
    destination: ch001,
    operation: 'publish',
    connections: v28.connections,
    links: v28.connectionLinks,
    grants: v28.grants,
    credentials: v28.credentialProjections,
    adapters: ds.adapters,
    snapshots: v28.currentSnapshots,
    evidenceRecords: v28.capabilityEvidence,
    bindings: v28.workspaceBindings,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(routes.length, 2, 'CH-001 exposes native and intermediary routes');
  assert.equal(routes[0].permission.routeCoherent, true);
  assert.equal(routes[0].permission.destinationEligibility, 'eligible');
  assert.equal(routes[0].permission.actionAuthorization, 'required');
  assert.equal(routes[0].permission.layerResults.length, 10);

  // Incoherent cross-route grant mixing (Connection A + Grant from Connection B) MUST be blocked!
  const connNative = v28.connections.find((c) => c.id === 'CN-001-NATIVE')!;
  const linkNative = v28.connectionLinks.find(
    (l) => l.connectionRef === 'CN-001-NATIVE' && l.destinationRef === 'CHN-YT-MAIN',
  )!;
  const grantMeta = v28.grants.find((g) => g.id === 'GRT-META-SUITE-01')!;
  const incoherent = resolveEffectivePermission({
    workspaceId: 'ws-ai-learning-demo',
    destination: ch001,
    operation: 'publish',
    connection: connNative,
    link: linkNative,
    grant: grantMeta,
    credential: undefined,
    adapter: ds.adapters[0],
    snapshot: ch001PubSnap,
    evidenceRecords: v28.capabilityEvidence,
    bindings: v28.workspaceBindings,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(incoherent.routeCoherent, false);
  assert.equal(incoherent.destinationEligibility, 'blocked');
  assert.ok(incoherent.reasonCodes.includes('INCOHERENT_CROSS_CONNECTION_ROUTE_MIX_BLOCKED'));
});

test('V28.6 Independent Direct, Assisted & Manual Delivery Eligibility — Scenario D Manual Without OAuth (Sections 18 & 36D)', () => {
  const ds = createChannelsFixtureDataset();
  const v28 = ds.v28Connected;

  // Scenario D: CH-004 TikTok registered as manual-only without OAuth
  const ch004 = v28.destinations.find((d) => d.v28Code === 'CH-004')!;
  const binding004 = v28.workspaceBindings.find(
    (b) => b.workspaceId === 'ws-ai-learning-demo' && b.destinationRef === ch004.id,
  )!;
  const snap004 = v28.currentSnapshots.find(
    (s) => s.destinationRef === ch004.id && s.operation === 'publish',
  )!;
  const perm004 = resolveEffectivePermission({
    workspaceId: 'ws-ai-learning-demo',
    destination: ch004,
    operation: 'publish',
    connection: v28.connections.find((c) => c.id === snap004.connectionRef),
    link: v28.connectionLinks.find((l) => l.destinationRef === ch004.id),
    grant: undefined,
    credential: undefined,
    adapter: ds.adapters.find((a) => a.adapterId === snap004.adapterRevisionRef),
    snapshot: snap004,
    evidenceRecords: v28.capabilityEvidence,
    bindings: v28.workspaceBindings,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });

  const direct = resolveDirectEligibility({
    workspaceId: 'ws-ai-learning-demo',
    destination: ch004,
    publishPermission: perm004,
    snapshot: snap004,
    binding: binding004,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  const assisted = resolveAssistedEligibility({
    workspaceId: 'ws-ai-learning-demo',
    destination: ch004,
    snapshot: snap004,
    binding: binding004,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  const manual = resolveManualEligibility({
    workspaceId: 'ws-ai-learning-demo',
    destination: ch004,
    snapshot: snap004,
    binding: binding004,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });

  assert.equal(direct.outcome, 'blocked');
  assert.equal(
    assisted.outcome,
    'conditional',
    'TikTok supports conditional creator native-app assisted handoff without direct OAuth publishing',
  );
  assert.equal(
    manual.outcome,
    'conditional',
    'Unverified manual destination is conditional for Manual Passport',
  );
  assert.equal(manual.requiresReleaseReview, true);

  // CH-007 Substack has no assisted sharing mechanism -> assisted is blocked while manual remains conditional
  const ch007 = v28.destinations.find((d) => d.v28Code === 'CH-007')!;
  const binding007 = v28.workspaceBindings.find(
    (b) => b.workspaceId === 'ws-ai-learning-demo' && b.destinationRef === ch007.id,
  )!;
  const snap007 = v28.currentSnapshots.find(
    (s) => s.destinationRef === ch007.id && s.operation === 'publish',
  )!;
  assert.equal(
    resolveAssistedEligibility({
      workspaceId: 'ws-ai-learning-demo',
      destination: ch007,
      snapshot: snap007,
      binding: binding007,
      clockIso: CHANNELS_EVALUATION_CLOCK,
    }).outcome,
    'blocked',
  );
});

test('V28.7 Connection Lifecycle Transitions, Health Freshness Clock, Scope Diff & Drift Detection (Sections 15 & 16)', () => {
  const ds = createChannelsFixtureDataset();
  const v28 = ds.v28Connected;

  // Cancelled or denied reauthorization attempt NEVER falsely revokes an established connected route!
  const conn001 = v28.connections.find((c) => c.id === 'CN-001-NATIVE')!;
  const cancelledAttempt = validateConnectionTransition({
    existingConnection: conn001,
    transientAttemptOutcome: 'cancelled',
  });
  assert.equal(cancelledAttempt.nextLifecycle, 'connected');
  assert.equal(cancelledAttempt.preservesEstablishedConnection, true);

  // Scope diff & Permission Minimization Advisor flags unused destructive scope yt.delete.unused.sim on CH-001
  const grant001 = v28.grants.find((g) => g.id === 'GRT-GOOGLE-01')!;
  const binding001 = v28.workspaceBindings.find(
    (b) => b.workspaceId === 'ws-ai-learning-demo' && b.destinationRef === 'CHN-YT-MAIN',
  )!;
  const scopeDiff = comparePermissionScopes({
    connectionRef: conn001.id,
    destinationRef: 'CHN-YT-MAIN',
    grant: grant001,
    snapshots: v28.currentSnapshots,
    binding: binding001,
    activeRequiredOperations: ['publish', 'schedule', 'read-analytics'],
  });
  assert.ok(scopeDiff.minimizationFindings.some((f) => f.scopeRef === 'yt.delete.unused.sim'));

  // Drift detector identifies historical -> current regressions without fabricating root causes
  const drifts = detectV28CapabilityDrift({
    historicalSnapshots: v28.historicalSnapshots,
    currentSnapshots: v28.currentSnapshots,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.ok(drifts.length >= 2);
  const igReplyDrift = drifts.find(
    (d) => d.destinationRef === 'CHN-IG-REELS' && d.operation === 'reply',
  );
  assert.ok(igReplyDrift, 'CH-002 reply grant reduction must be detected in drift ledger');
  assert.equal(igReplyDrift!.change, 'reduced');
  assert.equal(igReplyDrift!.confirmedCauseRef, null);

  // Incomparable snapshots return 'incomparable'
  const incomp = compareCapabilitySnapshots({
    previous: v28.currentSnapshots[0],
    current: v28.currentSnapshots.find((s) => s.destinationRef === 'CHN-IG-REELS')!,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(incomp.change, 'incomparable');

  // Health Passport reports 'Not reported' when credential expiresAt is null (never fabricates countdowns!)
  const ch004 = v28.destinations.find((d) => d.v28Code === 'CH-004')!;
  const permsMap = new Map(
    ALL_CHANNEL_OPERATIONS.map((op) => [
      op,
      resolveEffectivePermission({
        workspaceId: 'ws-ai-learning-demo',
        destination: ch004,
        operation: op,
        connection: undefined,
        link: undefined,
        grant: undefined,
        credential: undefined,
        adapter: undefined,
        snapshot: v28.currentSnapshots.find(
          (s) => s.destinationRef === ch004.id && s.operation === op,
        ),
        evidenceRecords: v28.capabilityEvidence,
        bindings: v28.workspaceBindings,
        clockIso: CHANNELS_EVALUATION_CLOCK,
      }),
    ]),
  );
  const health = deriveConnectionHealth({
    workspaceId: 'ws-ai-learning-demo',
    destination: ch004,
    selectedOperation: 'publish',
    connection: undefined,
    credential: undefined,
    binding: v28.workspaceBindings.find((b) => b.destinationRef === ch004.id),
    permissionsByOperation: permsMap,
    deliveryByMode: new Map(),
    latestSnapshotObservedAt: null,
  });
  assert.equal(health.freshnessClock.knownCredentialExpiration, 'Not reported');
});

test('V28.8 Operation-Level Impact, Scenarios A/B/E, Disconnect/Revoke, Migration & 11-Check Test Lab (Sections 17–26, 36)', () => {
  const ds = createChannelsFixtureDataset();
  const v28 = ds.v28Connected;

  // Scenario B: Granular IG reply permission loss blocks 0 publishing releases!
  const scenarioB = calculateConnectionImpact({
    workspaceId: 'ws-ai-learning-demo',
    triggerKind: 'permission-loss',
    triggerRef: 'GRT-META-SUITE-01-NO-REPLY',
    connectionRef: 'CN-002-META',
    targetDestinationRefs: ['CHN-IG-REELS'],
    lostOperations: ['reply'],
    links: v28.connectionLinks,
    connections: v28.connections,
    bindings: v28.workspaceBindings,
    variants: ds.variantBindings,
    releases: ds.releasePackages,
    calendarEvents: ds.calendarEvents,
    interactions: ds.audienceInteractions,
    publications: ds.publicationRecords,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.ok(scenarioB.unaffectedOperations.includes('publish'));
  assert.ok(scenarioB.unaffectedOperations.includes('read-analytics'));
  const blockedReleasesInB = scenarioB.items.filter(
    (i) => i.ownerModule === 'publishing' && i.impact === 'blocked',
  );
  assert.equal(blockedReleasesInB.length, 0, 'Scenario B must suspend 0 publishing releases');

  // Scenario E: Shared Meta grant GRT-META-SUITE-01 blast radius spans both CH-002 (IG) and CH-003 (FB)
  const grantDeps = resolveGrantDependencies({
    grantId: 'GRT-META-SUITE-01',
    links: v28.connectionLinks,
    snapshots: v28.currentSnapshots,
    grants: v28.grants,
  });
  assert.ok(grantDeps.affectedDestinationRefs.includes('CHN-IG-REELS'));
  assert.ok(grantDeps.affectedDestinationRefs.includes('CHN-FB-VIDEO'));

  const scenarioE = calculateSharedGrantBlastRadius({
    workspaceId: 'ws-ai-learning-demo',
    grantId: 'GRT-META-SUITE-01',
    grants: v28.grants,
    links: v28.connectionLinks,
    connections: v28.connections,
    snapshots: v28.currentSnapshots,
    bindings: v28.workspaceBindings,
    variants: ds.variantBindings,
    releases: ds.releasePackages,
    calendarEvents: ds.calendarEvents,
    interactions: ds.audienceInteractions,
    publications: ds.publicationRecords,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.ok(scenarioE.affectedDestinationRefs.includes('CHN-IG-REELS'));
  assert.ok(scenarioE.affectedDestinationRefs.includes('CHN-FB-VIDEO'));
  // Unresolved Facebook publication PUB-ST022-FB-UNKNOWN is surfaced and preserved
  assert.ok(
    scenarioE.items.some(
      (i) => i.ownerModule === 'operations' && i.affectedEntityRef === 'PUB-ST022-FB-UNKNOWN',
    ),
  );

  // Scenario A: Safe reauthorization proposal verifies identical external ID and never auto-resumes execution
  const ch001 = v28.destinations.find((d) => d.id === 'CHN-YT-MAIN')!;
  const reauthA = previewReauthorization({
    destination: ch001,
    connectionRef: 'CN-001-NATIVE',
    requestedScopeRefs: ['yt.upload.sim', 'yt.new.scope.sim'],
    currentlyGrantedScopeRefs: ['yt.upload.sim'],
    discoveredExternalId: 'UC9K4vE2m8zQ7aT1pHf6nDg',
    impactReportRef: 'IMPACT-A',
  });
  assert.equal(reauthA.identityCheck.outcome, 'same-identity-verified');
  assert.equal(reauthA.resumesBlockedExecutionAutomatically, false);
  assert.equal(reauthA.contactsExternalProvider, false);
  assert.deepEqual(reauthA.newlyExpandedScopeRefs, ['yt.new.scope.sim']);

  // Disconnect & Simulated External Revocation preserve historical & unknown-outcome publications
  const connMeta =
    v28.connections.find((c) => c.id === 'CN-003-META-FB') ??
    v28.connections.find((c) => c.platformRef === 'facebook') ??
    v28.connections.find((c) => c.id === 'CN-002-META')!;
  const disc = buildDisconnectPreview({
    activeWorkspaceId: 'ws-ai-learning-demo',
    connection: connMeta,
    links: v28.connectionLinks,
    connections: v28.connections,
    grants: v28.grants,
    bindings: v28.workspaceBindings,
    publications: ds.publicationRecords,
  });
  const rev = buildRevocationPreview({
    activeWorkspaceId: 'ws-ai-learning-demo',
    connection: connMeta,
    links: v28.connectionLinks,
    connections: v28.connections,
    grants: v28.grants,
    bindings: v28.workspaceBindings,
    publications: ds.publicationRecords,
  });
  assert.equal(disc.kind, 'local-disconnect');
  assert.equal(rev.kind, 'simulated-external-revocation');
  assert.equal(rev.contactsExternalProvider, false);
  assert.equal(rev.revokesRealExternalToken, false);
  assert.ok(rev.unresolvedUnknownPublicationRefs.includes('PUB-ST022-FB-UNKNOWN'));

  // Alternative route detection & Adapter Migration Planner on CH-001 (CN-001-NATIVE -> CN-001B-INTERMEDIARY)
  const altForCh001 = detectAlternativeRoutes({
    destinationRef: 'CHN-YT-MAIN',
    excludingConnectionRef: 'CN-001-NATIVE',
    links: v28.connectionLinks,
    connections: v28.connections,
  });
  assert.ok(altForCh001.includes('CN-001B-INTERMEDIARY'));

  const fromConn = v28.connections.find((c) => c.id === 'CN-001-NATIVE')!;
  const toConn = v28.connections.find((c) => c.id === 'CN-001B-INTERMEDIARY')!;
  const mig = validateAdapterMigration({
    destination: ch001,
    candidateDestinationExternalId: ch001.externalDestinationId,
    fromConnection: fromConn,
    toConnection: toConn,
    fromGrant: v28.grants.find((g) => g.connectionRef === fromConn.id),
    toGrant: v28.grants.find((g) => g.connectionRef === toConn.id),
    releases: ds.releasePackages,
    publications: ds.publicationRecords,
  });
  assert.equal(mig.outcome, 'migration-preview-eligible');
  assert.equal(mig.transfersExistingReleaseAuthorizationSilently, false);

  // Data Collection Availability Map & 11-Check Connection Test Lab
  const ch001Routes = deriveEligibleConnectionRoutes({
    workspaceId: 'ws-ai-learning-demo',
    destination: ch001,
    operation: 'publish',
    connections: v28.connections,
    links: v28.connectionLinks,
    grants: v28.grants,
    credentials: v28.credentialProjections,
    adapters: ds.adapters,
    snapshots: v28.currentSnapshots,
    evidenceRecords: v28.capabilityEvidence,
    bindings: v28.workspaceBindings,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  const ch001PermsMap = new Map(
    ALL_CHANNEL_OPERATIONS.map((op) => [
      op,
      resolveEffectivePermission({
        workspaceId: 'ws-ai-learning-demo',
        destination: ch001,
        operation: op,
        connection: fromConn,
        link: ch001Routes[0].link,
        grant: v28.grants.find((g) => g.connectionRef === fromConn.id),
        credential: v28.credentialProjections.find((cr) => cr.connectionRef === fromConn.id),
        adapter: ds.adapters.find((a) => a.adapterId === fromConn.adapterRevisionRef),
        snapshot: v28.currentSnapshots.find(
          (s) =>
            s.destinationRef === ch001.id && s.connectionRef === fromConn.id && s.operation === op,
        ),
        evidenceRecords: v28.capabilityEvidence,
        bindings: v28.workspaceBindings,
        clockIso: CHANNELS_EVALUATION_CLOCK,
      }),
    ]),
  );
  const dataMap = deriveDataCollectionAvailability({
    destination: ch001,
    connection: fromConn,
    permissionsByOperation: ch001PermsMap,
  });
  assert.equal(dataMap.length, 6);
  assert.ok(dataMap.every((d) => d.historicalSnapshotsPreserved === true));

  const binding001 = v28.workspaceBindings.find(
    (b) => b.workspaceId === 'ws-ai-learning-demo' && b.destinationRef === ch001.id,
  )!;
  const pubSnap001 = v28.currentSnapshots.find(
    (s) =>
      s.destinationRef === ch001.id && s.connectionRef === fromConn.id && s.operation === 'publish',
  )!;
  const lab = runConnectionTestLab({
    workspaceId: 'ws-ai-learning-demo',
    destination: ch001,
    allDestinations: v28.destinations,
    connection: fromConn,
    link: ch001Routes[0].link,
    grant: v28.grants.find((g) => g.connectionRef === fromConn.id),
    adapter: ds.adapters.find((a) => a.adapterId === fromConn.adapterRevisionRef),
    binding: binding001,
    snapshots: v28.currentSnapshots,
    publishPermission: ch001PermsMap.get('publish')!,
    deliveryEligibilities: [
      resolveDirectEligibility({
        workspaceId: 'ws-ai-learning-demo',
        destination: ch001,
        publishPermission: ch001PermsMap.get('publish')!,
        snapshot: pubSnap001,
        binding: binding001,
        clockIso: CHANNELS_EVALUATION_CLOCK,
      }),
    ],
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(lab.length, 11);
  assert.equal(lab[10].id, 'TEST-11-LIVE-API');
  assert.equal(lab[10].outcome, 'not-testable-in-frontend');

  // buildConnectionRecoveryProposal explicit test
  const rec = buildConnectionRecoveryProposal({
    id: 'REC-TEST-01',
    destination: ch001,
    connectionRef: fromConn.id,
    action: 'inspect',
    requestedScopeRefs: ['yt.upload.sim'],
    currentlyGrantedScopeRefs: ['yt.upload.sim'],
    impactReportRef: null,
  });
  assert.equal(rec.resumesBlockedExecutionAutomatically, false);
});
