// Governed Skills Registry Resolver (17 Studio Candidates + video-editor-handoff-skill)
// and Deterministic Session-Scoped MockCreativeProviderAdapter (Sections 43, 44, 55).

import { registrySnapshot } from '../ai-system/registry.generated.ts';
import type {
  CapabilitySnapshot,
  CommandReceipt,
  CreativeCommand,
  CreativeSession,
  DocumentSnapshot,
  ID,
  MockAdapterScenario,
  MockCreativeProviderAdapter,
  ProviderInstallation,
  StudioSkillPassport,
} from './domain.ts';

export const STUDIO_SKILLS_SNAPSHOT_META = {
  generated: registrySnapshot.generated,
  totalSkills: registrySnapshot.totalSkills, // 306
  lifecycleStages: registrySnapshot.stages.length, // 12
  totalScripts: registrySnapshot.totalScripts, // 1,932
  supportingFilesCount: 6368,
  totalFindings: registrySnapshot.totalFindings, // 274
  reportedAverageQuality: 95.5,
} as const;

export const STUDIO_SKILL_CANDIDATES: readonly {
  requestedId: string;
  requiredCapabilities: readonly ID[];
  compatibleProviderIds: readonly ID[];
}[] = [
  {
    requestedId: 'video-editor-handoff-skill',
    requiredCapabilities: ['cap-editorial-trim', 'cap-delivery-export'],
    compatibleProviderIds: ['filmcraft', 'blender', 'reaper'],
  },
  {
    requestedId: 'nle-project-setup-skill',
    requiredCapabilities: ['cap-editorial-inspect', 'cap-media-import'],
    compatibleProviderIds: ['filmcraft'],
  },
  {
    requestedId: 'visual-style-bible',
    requiredCapabilities: ['cap-color-grade'],
    compatibleProviderIds: ['filmcraft', 'comfyui'],
  },
  {
    requestedId: 'editing-notes',
    requiredCapabilities: ['cap-editorial-inspect'],
    compatibleProviderIds: ['filmcraft'],
  },
  {
    requestedId: 'rough-cut-cleanup-skill',
    requiredCapabilities: ['cap-editorial-trim'],
    compatibleProviderIds: ['filmcraft'],
  },
  {
    requestedId: 'auto-color-grade-suggester-skill',
    requiredCapabilities: ['cap-color-grade'],
    compatibleProviderIds: ['filmcraft'],
  },
  {
    requestedId: 'audio-narration-builder',
    requiredCapabilities: ['cap-audio-cleanup'],
    compatibleProviderIds: ['reaper', 'soundcraft', 'filmcraft'],
  },
  {
    requestedId: 'audio-watch',
    requiredCapabilities: ['cap-audio-cleanup'],
    compatibleProviderIds: ['reaper', 'soundcraft'],
  },
  {
    requestedId: 'auto-b-roll-scraper',
    requiredCapabilities: ['cap-media-import'],
    compatibleProviderIds: ['filmcraft'],
  },
  {
    requestedId: 'story-audio-layer-planner',
    requiredCapabilities: ['cap-audio-cleanup'],
    compatibleProviderIds: ['reaper', 'soundcraft'],
  },
  {
    requestedId: 'story-to-visual-timeline',
    requiredCapabilities: ['cap-editorial-trim'],
    compatibleProviderIds: ['filmcraft'],
  },
  {
    requestedId: 'smooth-zoom-motion',
    requiredCapabilities: ['cap-motion-pushin'],
    compatibleProviderIds: ['filmcraft', 'blender', 'anicraft'],
  },
  {
    requestedId: 'retention-editing-execution',
    requiredCapabilities: ['cap-editorial-trim'],
    compatibleProviderIds: ['filmcraft'],
  },
  {
    requestedId: 'motion-graphics-template-library-skill',
    requiredCapabilities: ['cap-templates-param'],
    compatibleProviderIds: ['filmcraft', 'blender'],
  },
  {
    requestedId: 'export-qc-delivery-skill',
    requiredCapabilities: ['cap-delivery-export'],
    compatibleProviderIds: ['filmcraft'],
  },
  {
    requestedId: 'edit-effort-budgeter-skill',
    requiredCapabilities: ['cap-editorial-inspect'],
    compatibleProviderIds: ['filmcraft'],
  },
  {
    requestedId: 'story-asset-manifest',
    requiredCapabilities: ['cap-media-import'],
    compatibleProviderIds: ['filmcraft', 'comfyui'],
  },
] as const;

export const VIDEO_EDITOR_HANDOFF_SCRIPT_MAP: readonly {
  scriptName: string;
  fixtureOutputRole: string;
}[] = [
  {
    scriptName: 'adapter_capability_checker.py',
    fixtureOutputRole: 'Capability findings against active CapabilitySnapshot',
  },
  {
    scriptName: 'asset_placement_builder.py',
    fixtureOutputRole: 'Rational frame-accurate ExternalMediaBinding placement hints',
  },
  {
    scriptName: 'timeline_builder.py',
    fixtureOutputRole: 'Sequence structure proposal (never directly mutates native files)',
  },
  {
    scriptName: 'editor_task_builder.py',
    fixtureOutputRole: 'Structured ExecutionProposal queue items',
  },
  {
    scriptName: 'audio_plan_builder.py',
    fixtureOutputRole: 'VO & stem routing plan (-16 LUFS target reference)',
  },
  {
    scriptName: 'caption_plan_builder.py',
    fixtureOutputRole: 'Bilingual EN/AR caption style & timing references',
  },
  {
    scriptName: 'rights_state_checker.py',
    fixtureOutputRole: 'Library AssetVersionRef rights status preflight',
  },
  {
    scriptName: 'script_version_guard.py',
    fixtureOutputRole: 'Script block revision drift check before handoff',
  },
  {
    scriptName: 'handoff_version_manager.py',
    fixtureOutputRole: 'Pinned CreativeHandoffManifest revision tracking',
  },
  {
    scriptName: 'QA_checklist_builder.py',
    fixtureOutputRole: 'Evidence-backed QualityCheckResult checklist seed',
  },
  {
    scriptName: 'export_manifest_builder.py',
    fixtureOutputRole: 'Delivery export profile & technical specification manifest',
  },
] as const;

export function resolveStudioSkillPassports(): readonly StudioSkillPassport[] {
  return STUDIO_SKILL_CANDIDATES.map((cand) => {
    const match = registrySnapshot.skills.find(
      (s) =>
        s.id === cand.requestedId ||
        s.name === cand.requestedId ||
        s.id === `${cand.requestedId}-skill`,
    );

    return {
      requestedId: cand.requestedId,
      registryId: match?.id ?? cand.requestedId,
      name: match?.name ?? cand.requestedId,
      revisionLabel: match?.manifest.version ?? 'snapshot-2026-09-07',
      lifecycleStage: match?.lifecycleStage ?? 'Unknown',
      description: match?.description ?? 'Candidate skill descriptor not found in local snapshot.',
      scriptCount: match?.scriptCount ?? 0,
      findingCount: match?.findingCount ?? 0,
      qualityScore: match?.quality ?? 0,
      sampleScripts: (match?.scriptReferences ?? []).slice(0, 6),
      inputSchemaLabel: `schema-in:${match?.id ?? cand.requestedId}@rev-1`,
      outputSchemaLabel: `schema-out:${match?.id ?? cand.requestedId}@rev-1`,
      requiredCapabilities: cand.requiredCapabilities,
      requiredPermissions: ['perm-studio-read-context', 'perm-studio-propose'],
      compatibleProviderIds: cand.compatibleProviderIds,
      registryStatus:
        match?.registryStatus === 'verified'
          ? 'verified'
          : match?.registryStatus === 'prototype'
            ? 'prototype'
            : match
              ? 'needs-repair'
              : 'unknown',
      verificationState: 'not-verified',
    };
  });
}

export class DeterministicMockProviderAdapter implements MockCreativeProviderAdapter {
  readonly providerId: ID;
  readonly simulation = true as const;
  private getScenario: () => MockAdapterScenario;
  private lookupInstallation: (providerId: ID) => ProviderInstallation;
  private lookupSession: (sessionId: ID) => CreativeSession | undefined;
  private lookupSnapshot: (providerId: ID) => CapabilitySnapshot;
  private lookupDocSnapshot: (documentBindingId: ID) => DocumentSnapshot;

  constructor(deps: {
    providerId: ID;
    getScenario: () => MockAdapterScenario;
    lookupInstallation: (providerId: ID) => ProviderInstallation;
    lookupSession: (sessionId: ID) => CreativeSession | undefined;
    lookupSnapshot: (providerId: ID) => CapabilitySnapshot;
    lookupDocSnapshot: (documentBindingId: ID) => DocumentSnapshot;
  }) {
    this.providerId = deps.providerId;
    this.getScenario = deps.getScenario;
    this.lookupInstallation = deps.lookupInstallation;
    this.lookupSession = deps.lookupSession;
    this.lookupSnapshot = deps.lookupSnapshot;
    this.lookupDocSnapshot = deps.lookupDocSnapshot;
  }

  async detectFixture(): Promise<ProviderInstallation> {
    const base = this.lookupInstallation(this.providerId);
    if (this.getScenario() === 'missing-installation') {
      return { ...base, availability: 'unavailable', simulation: true };
    }
    return { ...base, simulation: true };
  }

  async connectFixture(sessionId: ID): Promise<CreativeSession> {
    const existing = this.lookupSession(sessionId);
    const scenario = this.getScenario();
    if (scenario === 'missing-installation') {
      return {
        id: sessionId,
        workspaceId: existing?.workspaceId ?? 'VAS',
        projectId: existing?.projectId ?? 'valley',
        providerId: this.providerId,
        installationId: existing?.installationId ?? `inst-${this.providerId}`,
        permissionScopeIds: [],
        pendingCommandIds: [],
        state: 'error',
        lastObservedAt: '2026-11-28T16:10:00Z',
        simulation: true,
      };
    }

    const capSnap = this.lookupSnapshot(this.providerId);
    return {
      id: sessionId,
      workspaceId: existing?.workspaceId ?? 'VAS',
      projectId: existing?.projectId ?? 'valley',
      providerId: this.providerId,
      installationId: existing?.installationId ?? `inst-${this.providerId}`,
      documentBindingId: existing?.documentBindingId,
      capabilitySnapshotId: capSnap.id,
      observedRevisionId: existing?.observedRevisionId ?? 'v0.27',
      permissionScopeIds:
        scenario === 'invalid-permissions'
          ? ['perm-studio-read']
          : ['perm-studio-read', 'perm-studio-edit', 'perm-studio-import', 'perm-studio-export'],
      pendingCommandIds: [],
      state: 'ready',
      lastObservedAt: '2026-11-28T16:10:00Z',
      simulation: true,
    };
  }

  async getCapabilities(sessionId: ID): Promise<CapabilitySnapshot> {
    const base = this.lookupSnapshot(this.providerId);
    if (this.getScenario() === 'unsupported-capability') {
      return {
        ...base,
        id: `${base.id}-restricted`,
        sessionId,
        capabilities: base.capabilities.map((c) =>
          c.domain === 'vfx' || c.domain === 'motion'
            ? { ...c, support: 'unsupported' as const }
            : c,
        ),
        simulation: true,
      };
    }
    return { ...base, sessionId, simulation: true };
  }

  async inspectDocument(_sessionId: ID, documentBindingId: ID): Promise<DocumentSnapshot> {
    const snap = this.lookupDocSnapshot(documentBindingId);
    if (this.getScenario() === 'stale-revision') {
      return {
        ...snap,
        id: `${snap.id}-ext-bump`,
        revisionId: 'v0.28-external',
        observedAt: '2026-11-28T16:12:00Z',
        source: 'simulated-reconciliation',
        simulation: true,
      };
    }
    return { ...snap, simulation: true };
  }

  async executeFixture(command: CreativeCommand): Promise<CommandReceipt> {
    const scenario = this.getScenario();
    const receiptBase = {
      id: `rcpt-${command.id}`,
      commandId: command.id,
      proposalId: command.proposalId,
      sessionId: command.sessionId,
      startedAt: '2026-11-28T16:15:00Z',
      completedAt: '2026-11-28T16:15:03Z',
      beforeRevisionId: command.expectedRevisionId ?? 'v0.27',
      simulation: true as const,
    };

    if (scenario === 'lost-acknowledgment') {
      return {
        ...receiptBase,
        completedAt: undefined,
        status: 'unknown-outcome',
        stepOutcomes: [
          {
            operationIndex: 0,
            operationKind: command.operation.kind,
            status: 'skipped',
            detail: 'Simulated connection drop before provider receipt arrived.',
          },
        ],
        findings: [
          'Connection dropped after command dispatch; outcome is unknown. Do not auto-retry.',
        ],
        candidateArtifactIds: [],
      };
    }

    if (scenario === 'failed-command') {
      return {
        ...receiptBase,
        status: 'failed',
        stepOutcomes: [
          {
            operationIndex: 0,
            operationKind: command.operation.kind,
            status: 'failed',
            detail: 'Simulated provider command rejection (ERR_MOCK_CODEC_PROFILE).',
          },
        ],
        findings: ['Simulated command failure; native document left at prior revision.'],
        candidateArtifactIds: [],
      };
    }

    if (scenario === 'partial-batch') {
      return {
        ...receiptBase,
        status: 'partial',
        reportedAfterRevisionId: 'v0.28-partial',
        stepOutcomes: [
          {
            operationIndex: 0,
            operationKind: command.operation.kind,
            status: 'succeeded',
            detail: 'Step 1 applied in mock sequence.',
          },
          {
            operationIndex: 1,
            operationKind: 'apply-parameter',
            status: 'succeeded',
            detail: 'Step 2 parameter applied.',
          },
          {
            operationIndex: 2,
            operationKind: 'export-preview',
            status: 'failed',
            detail: 'Step 3 failed: simulated LUT reference missing.',
          },
        ],
        findings: [
          '2 of 3 operations succeeded; Step 3 failed. Automatic continuation blocked; review partial state or prepare compensation.',
        ],
        candidateArtifactIds: [],
      };
    }

    const nextRev =
      command.operation.kind === 'inspect-document'
        ? (command.expectedRevisionId ?? 'v0.27')
        : 'v0.28';
    const createdCandId =
      command.operation.kind === 'export-preview'
        ? scenario === 'offline-media-export'
          ? `cand-offline-${command.id}`
          : `cand-export-${command.id}`
        : undefined;

    return {
      ...receiptBase,
      status: 'succeeded',
      reportedAfterRevisionId: nextRev,
      stepOutcomes: [
        {
          operationIndex: 0,
          operationKind: command.operation.kind,
          status: 'succeeded',
          detail: `Simulated CIB execution of editor.${command.operation.kind} completed cleanly.`,
        },
      ],
      findings:
        scenario === 'offline-media-export'
          ? [
              'Export job completed, but simulated provider reported 1 offline-media placeholder frame.',
            ]
          : ['Simulated execution receipt recorded; verify via snapshot reconciliation.'],
      candidateArtifactIds: createdCandId ? [createdCandId] : [],
    };
  }

  async disconnectFixture(sessionId: ID): Promise<CreativeSession> {
    const existing = this.lookupSession(sessionId);
    return {
      id: sessionId,
      workspaceId: existing?.workspaceId ?? 'VAS',
      projectId: existing?.projectId ?? 'valley',
      providerId: this.providerId,
      installationId: existing?.installationId ?? `inst-${this.providerId}`,
      documentBindingId: existing?.documentBindingId,
      observedRevisionId: existing?.observedRevisionId,
      permissionScopeIds: existing?.permissionScopeIds ?? [],
      pendingCommandIds: existing?.pendingCommandIds ?? [],
      state: 'disconnected',
      lastObservedAt: '2026-11-28T16:18:00Z',
      simulation: true,
    };
  }
}
