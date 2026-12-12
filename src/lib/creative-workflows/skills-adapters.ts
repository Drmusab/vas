// Canonical AI System Skills Map & Delegated Runtime Capability Adapters (Sections 19, 20, 21, 38).
// Reads directly from `src/lib/ai-system/registry.generated.ts` without duplicating the Skills Registry.

import { registrySnapshot } from '../ai-system/registry.generated.ts';
import type {
  CouncilSpecialistDescriptor,
  RuntimeCapabilityDescriptor,
  SkillInvocationDescriptor,
} from './domain.ts';

export const SKILLS_MAP_SNAPSHOT_SUMMARY = {
  generated: registrySnapshot.generated,
  totalSkills: registrySnapshot.totalSkills, // 306
  lifecycleStageCount: registrySnapshot.stages.length, // 12
  totalScripts: registrySnapshot.totalScripts, // 1,932
  supportingFilesCount: 6368, // Supplied Skills Map snapshot metadata
  totalFindings: registrySnapshot.totalFindings, // 274
  discoveryResearchSkills:
    registrySnapshot.stages.find((s) => s.name === 'Discovery Research')?.skills ?? 91,
  discoveryResearchScripts:
    registrySnapshot.stages.find((s) => s.name === 'Discovery Research')?.scripts ?? 658,
  discoveryResearchFindings:
    registrySnapshot.stages.find((s) => s.name === 'Discovery Research')?.findings ?? 103,
  stages: registrySnapshot.stages,
} as const;

export const CANDIDATE_CREATIVE_SKILL_IDS = [
  'image-generation-production-brief-skill',
  'scene-prompt-packager-skill',
  'story-to-animation-prompt-skill',
  'synthetic-voice-production-brief-skill',
  'generated-media-review-skill',
  'story-asset-manifest',
  'motion-graphics-template-library-skill',
  'video-editor-handoff-skill',
] as const;

export function resolveCreativeSkillDescriptors(): readonly SkillInvocationDescriptor[] {
  return CANDIDATE_CREATIVE_SKILL_IDS.map((requestedId) => {
    const match = registrySnapshot.skills.find(
      (s) => s.id === requestedId || s.name === requestedId,
    );
    const registryStatus =
      match?.registryStatus === 'verified'
        ? 'verified'
        : match?.registryStatus === 'prototype'
          ? 'prototype'
          : match
            ? 'needs-repair'
            : 'unknown';

    return {
      skillId: requestedId,
      registryRecordId: match?.id ?? requestedId,
      skillVersionId: match?.manifest.version ?? 'registry-snapshot-2026-09-07',
      label: match?.name ?? requestedId,
      lifecycleStage: match?.lifecycleStage ?? 'Unknown',
      description:
        match?.description ?? 'Candidate skill descriptor not present in local registry snapshot.',
      scriptCount: match?.scriptCount ?? 0,
      findingCount: match?.findingCount ?? 0,
      qualityScore: match?.quality ?? 0,
      inputSchemaRef: {
        entityId: `schema-in-${requestedId}`,
        revisionId: 'rev-1',
        module: 'AI System',
      },
      outputSchemaRef: {
        entityId: `schema-out-${requestedId}`,
        revisionId: 'rev-1',
        module: 'AI System',
      },
      requiredPermissionIds: ['perm-read-context', 'perm-stage-proposal'],
      dependencyRefs: [
        {
          entityId: match?.id ?? requestedId,
          revisionId: 'snapshot-2026-09-07',
          module: 'AI System',
        },
      ],
      verificationStatus: 'not-verified',
      registryStatus,
    };
  });
}

export const RUNTIME_CAPABILITY_DESCRIPTORS: readonly RuntimeCapabilityDescriptor[] = [
  {
    id: 'rt-vas-local',
    revisionId: 'rev-1',
    label: 'VAS Deterministic Control Plane (Local)',
    runtime: 'vas-local',
    versionLabel: 'V12-FE-Sim',
    supportedNodeDefinitionIds: [
      'def-context-scene',
      'def-context-script-block',
      'def-context-shot',
      'def-context-research-claim',
      'def-context-brand-policy',
      'def-context-library-asset',
      'def-data-chart-spec',
      'def-data-text-to-json',
      'def-logic-condition',
      'def-logic-bounded-iterator',
      'def-human-approval-selection',
      'def-artifact-stage',
      'def-artifact-register-proposal',
      'def-temporal-shot-binding',
      'def-integration-studio-handoff',
      'def-agent-architect',
      'def-agent-critic',
      'def-model-selector',
    ],
    supportedMediaTypes: ['image', 'video', 'audio', 'graphics'],
    cancellationMode: 'confirmed',
    verificationStatus: 'fixture-only',
    simulation: true,
    notes: 'Local deterministic frontend simulation. Zero external processes invoked.',
  },
  {
    id: 'rt-skill-adapter',
    revisionId: 'rev-1',
    label: 'AI System Governed Skill Adapter (Mock)',
    runtime: 'skill-adapter',
    versionLabel: 'Snapshot-2026-09-07',
    supportedNodeDefinitionIds: [
      'def-skill-prompt-compiler',
      'def-skill-voice-brief',
      'def-skill-media-review',
      'def-skill-motion-template-pack',
      'def-skill-editor-handoff',
    ],
    supportedMediaTypes: ['image', 'video', 'audio', 'graphics'],
    cancellationMode: 'confirmed',
    verificationStatus: 'not-verified',
    simulation: true,
    notes:
      'References historical 306-skill AI System registry metadata. Python scripts are never executed.',
  },
  {
    id: 'rt-comfyui-subgraph',
    revisionId: 'rev-1',
    label: 'ComfyUI Native Subgraph Adapter (Future Delegated)',
    runtime: 'comfyui',
    versionLabel: 'Native-API-Contract-Mock',
    supportedNodeDefinitionIds: [
      'def-subgraph-comfy-keyframe',
      'def-image-upscale',
      'def-video-animate',
    ],
    supportedMediaTypes: ['image', 'video'],
    cancellationMode: 'best-effort',
    verificationStatus: 'not-verified',
    simulation: true,
    notes:
      'Encapsulates versioned ComfyUI API manifests. Cancellation is best-effort until external worker acknowledgement.',
    licenseNotice:
      'Verify checkpoint, LoRA, and custom-node licenses individually before deployment.',
  },
  {
    id: 'rt-nodetool-worker',
    revisionId: 'rev-1',
    label: 'Embedded NodeTool Worker Boundary (Future Isolated Process)',
    runtime: 'nodetool',
    versionLabel: 'Candidate-V12-Not-Installed',
    supportedNodeDefinitionIds: ['def-audio-voice-synth', 'def-subgraph-nodetool-enhance'],
    supportedMediaTypes: ['image', 'video', 'audio'],
    cancellationMode: 'not-verified',
    verificationStatus: 'not-verified',
    simulation: true,
    notes:
      'Library-level integration with process-level isolation reserved for future feasibility gate.',
    licenseNotice:
      'AGPL-3.0 copyleft obligations on upstream NodeTool packages are unverified; process isolation does not automatically waive license review.',
  },
  {
    id: 'rt-external-cloud-unavailable',
    revisionId: 'rev-1',
    label: 'External Cloud Cinema Provider (Unavailable)',
    runtime: 'external',
    versionLabel: 'Unconfigured',
    supportedNodeDefinitionIds: [],
    supportedMediaTypes: ['video'],
    cancellationMode: 'unsupported',
    verificationStatus: 'unavailable',
    simulation: true,
    notes:
      'Cloud execution is disabled by Personal Private Edition policy and provider runtime is unavailable.',
  },
] as const;

export const COUNCIL_SPECIALISTS: readonly CouncilSpecialistDescriptor[] = [
  {
    id: 'spec-coordinator',
    name: 'Deterministic Council Coordinator',
    role: 'coordinator',
    tier: 'core-deterministic',
    deterministicController: true,
    allowedToolIds: ['tool-context-reader'],
    summary:
      'Deterministic state controller enforcing turn limits, shared budget reservation, stop conditions, and policy precedence.',
  },
  {
    id: 'spec-architect',
    name: 'Creative Architect',
    role: 'architect',
    tier: 'initial-specialist',
    deterministicController: false,
    allowedToolIds: ['tool-context-reader', 'tool-prompt-compiler', 'tool-graph-patch-drafter'],
    summary:
      'Proposes structured GraphPatch modifications, skill selections, and scene-aligned creative alternatives.',
  },
  {
    id: 'spec-critic',
    name: 'Creative Critic',
    role: 'critic',
    tier: 'initial-specialist',
    deterministicController: false,
    allowedToolIds: [
      'tool-context-reader',
      'tool-media-quality-rubric',
      'tool-rights-preflight-read',
    ],
    summary:
      'Challenges factual hallucination risks, continuity drift, redundant nodes, budget waste, and rights gaps.',
  },
  {
    id: 'spec-visual-director',
    name: 'Visual Director',
    role: 'visual-director',
    tier: 'optional-specialist',
    deterministicController: false,
    allowedToolIds: ['tool-context-reader', 'tool-prompt-compiler'],
    summary: 'Optional AI System specialist for framing, palette, and visual tone continuity.',
  },
  {
    id: 'spec-continuity',
    name: 'Continuity Specialist',
    role: 'continuity',
    tier: 'optional-specialist',
    deterministicController: false,
    allowedToolIds: ['tool-context-reader', 'tool-media-quality-rubric'],
    summary: 'Optional AI System specialist checking cross-shot and episode consistency.',
  },
  {
    id: 'spec-rights-safety',
    name: 'Rights & Safety Advisor',
    role: 'rights-safety',
    tier: 'optional-specialist',
    deterministicController: false,
    allowedToolIds: ['tool-context-reader', 'tool-rights-preflight-read'],
    summary: 'Optional AI System specialist surfacing license and brand-lock preflight warnings.',
  },
  {
    id: 'spec-handoff',
    name: 'Studio Handoff Specialist',
    role: 'handoff',
    tier: 'optional-specialist',
    deterministicController: false,
    allowedToolIds: ['tool-context-reader'],
    summary: 'Optional AI System specialist verifying Studio Hub / CIB package preconditions.',
  },
] as const;
