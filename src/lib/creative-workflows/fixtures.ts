// Deterministic Multi-Workspace Fixtures & Stress-Test Graph Generators (Section 45).
// Uses local static preview references (`/images/reference-*.png`) and zero external network URLs.

import {
  DEFAULT_MVP_AGENT_POLICY,
  type AgentRunPolicy,
  type ApprovalRecord,
  type BudgetLedger,
  type CandidateArtifactRecord,
  type ComfySubgraphManifest,
  type CouncilProposal,
  type CouncilSession,
  type CreativeBranchRecord,
  type ExecutionPlan,
  type GraphEdge,
  type GraphLayoutRevision,
  type GraphNode,
  type ID,
  type LibraryRegistrationProposal,
  type NodeAttemptRecord,
  type NodeDefinition,
  type NodeLayout,
  type ParameterSchema,
  type ProductionEntityRecord,
  type RunEventEnvelope,
  type StudioHandoffPreview,
  type SubgraphManifest,
  type TemporalBinding,
  type WorkflowRecipe,
  type WorkflowRecord,
  type WorkflowRevision,
  type WorkflowRun,
} from './domain.ts';

export interface CreativeWorkspaceInfo {
  id: ID;
  name: string;
  projectId: ID;
  projectName: string;
  seriesLabel: string;
  episodeLabel: string;
}

export const CREATIVE_WORKSPACES: readonly CreativeWorkspaceInfo[] = [
  {
    id: 'VAS',
    name: 'Climate & Science Documentary',
    projectId: 'valley',
    projectName: 'Signal vs Noise — Correlation & Causation',
    seriesLabel: 'Scientific Inquiry Series · S01',
    episodeLabel: 'EP-04 · Scene 04: Signal vs Noise',
  },
  {
    id: 'vas-workspace',
    name: 'VAS Technical Education',
    projectId: 'vsa',
    projectName: 'VSA — Intelligent Delegation Systems',
    seriesLabel: 'VSA Systems · Season 1',
    episodeLabel: 'vsa-s1-e02 · Productivity Evidence (EN/AR)',
  },
] as const;

export const PARAMETER_SCHEMAS: readonly ParameterSchema[] = [
  {
    id: 'schema-context-ref',
    revisionId: 'rev-1',
    fields: [
      {
        key: 'entityRef',
        label: 'Production Entity Reference',
        kind: 'reference',
        required: true,
        description: 'Version-pinned reference to canonical VAS production entity.',
      },
      {
        key: 'notes',
        label: 'Editorial Note (EN / العربية)',
        kind: 'text',
        required: false,
      },
    ],
  },
  {
    id: 'schema-prompt-compiler',
    revisionId: 'rev-1',
    fields: [
      {
        key: 'visualIntent',
        label: 'Creative Direction & Visual Brief',
        kind: 'text',
        required: true,
      },
      {
        key: 'stylePreset',
        label: 'Visual Approach',
        kind: 'enum',
        required: true,
        enumValues: [
          'documentary-realism',
          'scientific-illustration',
          'minimalist-motion-graphics',
          'cinematic-reconstruction',
        ],
      },
      {
        key: 'excludeTextLabelsInRaster',
        label: 'Exclude Factual Chart Text from Raster Gen',
        kind: 'boolean',
        required: false,
      },
    ],
  },
  {
    id: 'schema-comfy-keyframe',
    revisionId: 'rev-1',
    fields: [
      {
        key: 'aspectRatio',
        label: 'Aspect Ratio',
        kind: 'enum',
        required: true,
        enumValues: ['16:9', '9:16', '1:1'],
      },
      {
        key: 'steps',
        label: 'Sampling Steps',
        kind: 'number',
        required: true,
        min: 8,
        max: 60,
      },
      {
        key: 'seed',
        label: 'Deterministic Request Seed (Engine-Relative)',
        kind: 'number',
        required: true,
        min: 0,
        max: 2147483647,
      },
    ],
  },
  {
    id: 'schema-data-chart',
    revisionId: 'rev-1',
    fields: [
      {
        key: 'chartTemplateId',
        label: 'Deterministic Chart Template ID',
        kind: 'text',
        required: true,
      },
      {
        key: 'axisVerifiedFromResearch',
        label: 'Axis Verified Against Research Claim',
        kind: 'boolean',
        required: true,
      },
    ],
  },
  {
    id: 'schema-quality-review',
    revisionId: 'rev-1',
    fields: [
      {
        key: 'rubricProfile',
        label: 'Evaluation Rubric Profile',
        kind: 'enum',
        required: true,
        enumValues: ['scientific-accuracy-v2', 'brand-continuity-v1', 'audio-clarity-v1'],
      },
    ],
  },
  {
    id: 'schema-human-gate',
    revisionId: 'rev-1',
    fields: [
      {
        key: 'reviewerRole',
        label: 'Required Human Reviewer Role',
        kind: 'enum',
        required: true,
        enumValues: ['Creative Director', 'Science Producer', 'Series Showrunner'],
      },
    ],
  },
  {
    id: 'schema-artifact-stage',
    revisionId: 'rev-1',
    fields: [
      {
        key: 'stagingNamespace',
        label: 'Opaque Staging Namespace',
        kind: 'text',
        required: true,
      },
    ],
  },
  {
    id: 'schema-register-proposal',
    revisionId: 'rev-1',
    fields: [
      {
        key: 'targetCollection',
        label: 'Library Target Collection',
        kind: 'text',
        required: true,
      },
    ],
  },
  {
    id: 'schema-temporal-binding',
    revisionId: 'rev-1',
    fields: [
      {
        key: 'targetRef',
        label: 'Bound Scene / Shot Reference',
        kind: 'reference',
        required: true,
      },
    ],
  },
  {
    id: 'schema-studio-handoff',
    revisionId: 'rev-1',
    fields: [
      {
        key: 'targetProviderId',
        label: 'Target Creative Editor (CIB)',
        kind: 'enum',
        required: true,
        enumValues: ['filmcraft-pro', 'studio-03l', 'davinci-bridge'],
      },
      {
        key: 'operation',
        label: 'Handoff Operation',
        kind: 'enum',
        required: true,
        enumValues: ['import-media', 'prepare-editor-package', 'open-external-editor'],
      },
    ],
  },
  {
    id: 'schema-voice-brief',
    revisionId: 'rev-1',
    fields: [
      {
        key: 'languageTag',
        label: 'Narration Locale',
        kind: 'enum',
        required: true,
        enumValues: ['en-US', 'ar-SA', 'bilingual-en-ar'],
      },
      {
        key: 'voiceDirection',
        label: 'Voice Direction & Pacing',
        kind: 'text',
        required: true,
      },
    ],
  },
  {
    id: 'schema-simple-toggle',
    revisionId: 'rev-1',
    fields: [
      {
        key: 'note',
        label: 'Configuration Note',
        kind: 'text',
        required: false,
      },
    ],
  },
] as const;

const SCHEMA_REF = (id: string) => ({ entityId: id, revisionId: 'rev-1' });

export const NODE_DEFINITIONS: readonly NodeDefinition[] = [
  {
    id: 'def-context-scene',
    versionId: 'v1.2',
    label: 'Scene Context Reference',
    description: 'Pins a canonical Story Intelligence scene goal, setting, and visual direction.',
    category: 'context',
    tier: 'curated',
    runtime: 'vas-local',
    inputPorts: [],
    outputPorts: [
      {
        id: 'out-context',
        name: 'Scene Context',
        direction: 'output',
        type: 'context-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-context-ref'),
    capabilityIds: ['cap-context-read'],
    requiredPermissionIds: ['perm-read-context'],
    sideEffect: 'read',
    verificationStatus: 'fixture-only',
    truthState: 'fixture-derived',
    resourceClass: 'cpu-light',
    deterministicCacheable: true,
  },
  {
    id: 'def-context-script-block',
    versionId: 'v1.2',
    label: 'Script Block Reference',
    description:
      'Pins an immutable Script narration/dialogue block revision without copying Script ownership.',
    category: 'context',
    tier: 'curated',
    runtime: 'vas-local',
    inputPorts: [],
    outputPorts: [
      {
        id: 'out-script-ctx',
        name: 'Script Context',
        direction: 'output',
        type: 'context-ref',
        required: false,
        cardinality: 'multiple',
      },
      {
        id: 'out-narration-text',
        name: 'Narration Passage',
        direction: 'output',
        type: 'text',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-context-ref'),
    capabilityIds: ['cap-context-read'],
    requiredPermissionIds: ['perm-read-context'],
    sideEffect: 'read',
    verificationStatus: 'fixture-only',
    truthState: 'fixture-derived',
    resourceClass: 'cpu-light',
    deterministicCacheable: true,
  },
  {
    id: 'def-context-shot',
    versionId: 'v1.1',
    label: 'Shot Specification Reference',
    description: 'Pins a canonical Shot List specification (framing, lens, duration) by revision.',
    category: 'context',
    tier: 'curated',
    runtime: 'vas-local',
    inputPorts: [],
    outputPorts: [
      {
        id: 'out-shot-ctx',
        name: 'Shot Context',
        direction: 'output',
        type: 'context-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-context-ref'),
    capabilityIds: ['cap-context-read'],
    requiredPermissionIds: ['perm-read-context'],
    sideEffect: 'read',
    verificationStatus: 'fixture-only',
    truthState: 'fixture-derived',
    resourceClass: 'cpu-light',
    deterministicCacheable: true,
  },
  {
    id: 'def-context-research-claim',
    versionId: 'v1.1',
    label: 'Research Evidence Reference',
    description: 'Reads an approved Research Lab claim & source snapshot for factual grounding.',
    category: 'context',
    tier: 'curated',
    runtime: 'vas-local',
    inputPorts: [],
    outputPorts: [
      {
        id: 'out-claim-ctx',
        name: 'Verified Claim Ref',
        direction: 'output',
        type: 'context-ref',
        required: false,
        cardinality: 'multiple',
      },
      {
        id: 'out-claim-json',
        name: 'Structured Claim Data',
        direction: 'output',
        type: 'json',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-context-ref'),
    capabilityIds: ['cap-research-read'],
    requiredPermissionIds: ['perm-read-context'],
    sideEffect: 'read',
    verificationStatus: 'fixture-only',
    truthState: 'fixture-derived',
    resourceClass: 'cpu-light',
    deterministicCacheable: true,
  },
  {
    id: 'def-context-library-asset',
    versionId: 'v1.0',
    label: 'Library Asset Reference',
    description:
      'References an existing registered Library asset version without duplicating binary media.',
    category: 'context',
    tier: 'curated',
    runtime: 'vas-local',
    inputPorts: [],
    outputPorts: [
      {
        id: 'out-asset-ref',
        name: 'Registered Asset Ref',
        direction: 'output',
        type: 'asset-ref',
        required: false,
        cardinality: 'multiple',
      },
      {
        id: 'out-video-ref',
        name: 'Video Stream Ref',
        direction: 'output',
        type: 'video-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-context-ref'),
    capabilityIds: ['cap-library-read'],
    requiredPermissionIds: ['perm-read-library'],
    sideEffect: 'read',
    verificationStatus: 'fixture-only',
    truthState: 'fixture-derived',
    resourceClass: 'cpu-light',
    deterministicCacheable: true,
  },
  {
    id: 'def-skill-prompt-compiler',
    versionId: 'v1.3',
    label: 'Scene Prompt Packager Skill',
    description: 'Compiles production context and narration into structured visual prompt briefs.',
    category: 'skill',
    tier: 'curated',
    sourcePackage: 'ai-system/scene-prompt-packager-skill',
    runtime: 'skill-adapter',
    skillRef: {
      entityId: 'scene-prompt-packager-skill',
      revisionId: 'snapshot-2026-09-07',
      module: 'AI System',
    },
    inputPorts: [
      {
        id: 'in-scene-ctx',
        name: 'Scene Context',
        direction: 'input',
        type: 'context-ref',
        required: true,
        cardinality: 'multiple',
      },
      {
        id: 'in-narration',
        name: 'Narration Text',
        direction: 'input',
        type: 'text',
        required: false,
        cardinality: 'single',
      },
    ],
    outputPorts: [
      {
        id: 'out-prompt-text',
        name: 'Compiled Prompt Brief',
        direction: 'output',
        type: 'text',
        required: false,
        cardinality: 'multiple',
      },
      {
        id: 'out-prompt-json',
        name: 'Prompt Manifest JSON',
        direction: 'output',
        type: 'json',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-prompt-compiler'),
    capabilityIds: ['cap-skill-invoke'],
    requiredPermissionIds: ['perm-read-context', 'perm-stage-proposal'],
    sideEffect: 'none',
    verificationStatus: 'not-verified',
    truthState: 'simulated-execution',
    resourceClass: 'llm-bounded',
    deterministicCacheable: false,
  },
  {
    id: 'def-data-chart-spec',
    producesMedia: 'graphics',
    versionId: 'v1.0',
    label: 'Deterministic Scientific Chart Spec',
    description:
      'Builds exact data-driven chart parameters from verified Research claims (zero AI text hallucination).',
    category: 'data',
    tier: 'curated',
    runtime: 'vas-local',
    inputPorts: [
      {
        id: 'in-claim-data',
        name: 'Verified Claim JSON',
        direction: 'input',
        type: 'json',
        required: true,
        cardinality: 'single',
      },
    ],
    outputPorts: [
      {
        id: 'out-chart-artifact',
        name: 'Chart Overlay Spec',
        direction: 'output',
        type: 'artifact-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-data-chart'),
    capabilityIds: ['cap-local-chart-spec'],
    requiredPermissionIds: ['perm-read-context'],
    sideEffect: 'candidate-write',
    verificationStatus: 'fixture-only',
    truthState: 'local-calculation',
    resourceClass: 'cpu-light',
    deterministicCacheable: true,
  },
  {
    id: 'def-subgraph-comfy-keyframe',
    producesMedia: 'image',
    versionId: 'v2.1',
    label: 'ComfyUI Native Keyframe Subgraph',
    description: 'Encapsulated versioned ComfyUI workflow for atmospheric scene imagery.',
    category: 'subgraph',
    tier: 'curated',
    sourcePackage: 'comfyui/sdxl-cinematic-plate-v2',
    runtime: 'comfyui',
    providerId: 'comfyui-local-bridge',
    subgraphRef: { entityId: 'sg-comfy-scene-plate', revisionId: 'rev-2' },
    inputPorts: [
      {
        id: 'in-prompt',
        name: 'Prompt Brief',
        direction: 'input',
        type: 'text',
        required: true,
        cardinality: 'single',
      },
    ],
    outputPorts: [
      {
        id: 'out-image',
        name: 'Generated Image Ref',
        direction: 'output',
        type: 'image-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-comfy-keyframe'),
    capabilityIds: ['cap-comfy-subgraph'],
    requiredPermissionIds: ['perm-candidate-stage', 'perm-gpu-local'],
    sideEffect: 'candidate-write',
    verificationStatus: 'not-verified',
    truthState: 'simulated-execution',
    resourceClass: 'gpu-media',
    deterministicCacheable: false,
    license: {
      spdxIdentifier: 'GPL-3.0-only (ComfyUI Host) / OpenRAIL++ (Model Ref)',
      copyleftRisk: 'weak',
      redistributionAllowed: false,
      commercialOutputNotes: 'Verify checkpoint commercial terms per project before distribution.',
      verifiedGate: false,
    },
  },
  {
    id: 'def-image-upscale',
    producesMedia: 'image',
    versionId: 'v1.0',
    label: 'Image 4K Detail Upscale',
    description: 'Upscales a staged image reference for 4K documentary mastering.',
    category: 'image',
    tier: 'advanced',
    sourcePackage: 'comfyui/upscale-pack',
    runtime: 'comfyui',
    inputPorts: [
      {
        id: 'in-image',
        name: 'Source Image Ref',
        direction: 'input',
        type: 'image-ref',
        required: true,
        cardinality: 'single',
      },
    ],
    outputPorts: [
      {
        id: 'out-image',
        name: 'Upscaled Image Ref',
        direction: 'output',
        type: 'image-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-simple-toggle'),
    capabilityIds: ['cap-comfy-upscale'],
    requiredPermissionIds: ['perm-candidate-stage'],
    sideEffect: 'candidate-write',
    verificationStatus: 'not-verified',
    truthState: 'simulated-execution',
    resourceClass: 'gpu-media',
    deterministicCacheable: false,
  },
  {
    id: 'def-video-animate',
    producesMedia: 'video',
    versionId: 'v1.0',
    label: 'Image-to-Video Camera Drift',
    description: 'Generates subtle parallax motion from a keyframe image reference.',
    category: 'video',
    tier: 'advanced',
    runtime: 'comfyui',
    inputPorts: [
      {
        id: 'in-keyframe',
        name: 'Keyframe Image Ref',
        direction: 'input',
        type: 'image-ref',
        required: true,
        cardinality: 'single',
      },
    ],
    outputPorts: [
      {
        id: 'out-video',
        name: 'Candidate Video Ref',
        direction: 'output',
        type: 'video-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-simple-toggle'),
    capabilityIds: ['cap-comfy-video'],
    requiredPermissionIds: ['perm-candidate-stage', 'perm-gpu-local'],
    sideEffect: 'candidate-write',
    verificationStatus: 'not-verified',
    truthState: 'simulated-execution',
    resourceClass: 'gpu-media',
    deterministicCacheable: false,
  },
  {
    id: 'def-audio-voice-synth',
    producesMedia: 'audio',
    versionId: 'v1.0',
    label: 'NodeTool Voice Synthesis Worker',
    description: 'Future isolated NodeTool worker descriptor for scratch narration synthesis.',
    category: 'audio',
    tier: 'provider-native',
    sourcePackage: '@nodetool-ai/core-nodes (candidate)',
    runtime: 'nodetool',
    inputPorts: [
      {
        id: 'in-voice-script',
        name: 'Voice Brief Text',
        direction: 'input',
        type: 'text',
        required: true,
        cardinality: 'single',
      },
      {
        id: 'in-ref-audio',
        name: 'Reference Audio Only',
        direction: 'input',
        type: 'audio-ref',
        required: false,
        cardinality: 'single',
      },
    ],
    outputPorts: [
      {
        id: 'out-audio',
        name: 'Scratch Audio Ref',
        direction: 'output',
        type: 'audio-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-voice-brief'),
    capabilityIds: ['cap-nodetool-audio'],
    requiredPermissionIds: ['perm-candidate-stage'],
    sideEffect: 'candidate-write',
    verificationStatus: 'not-verified',
    truthState: 'future-integration',
    resourceClass: 'gpu-media',
    deterministicCacheable: false,
    license: {
      spdxIdentifier: 'AGPL-3.0-or-later (Upstream Review Pending)',
      copyleftRisk: 'strong-agpl-review',
      redistributionAllowed: false,
      commercialOutputNotes: 'Verify NodeTool package licenses before shipping worker integration.',
      verifiedGate: false,
    },
  },
  {
    id: 'def-skill-voice-brief',
    versionId: 'v1.0',
    label: 'Synthetic Voice Production Brief',
    description:
      'Prepares pronunciation, RTL/LTR pacing, and tone cues via AI System skill contract.',
    category: 'skill',
    tier: 'curated',
    sourcePackage: 'ai-system/synthetic-voice-production-brief-skill',
    runtime: 'skill-adapter',
    skillRef: {
      entityId: 'synthetic-voice-production-brief-skill',
      revisionId: 'snapshot-2026-09-07',
      module: 'AI System',
    },
    inputPorts: [
      {
        id: 'in-script-text',
        name: 'Script Passage',
        direction: 'input',
        type: 'text',
        required: true,
        cardinality: 'single',
      },
    ],
    outputPorts: [
      {
        id: 'out-voice-brief',
        name: 'Voice Brief Text',
        direction: 'output',
        type: 'text',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-voice-brief'),
    capabilityIds: ['cap-skill-invoke'],
    requiredPermissionIds: ['perm-read-context'],
    sideEffect: 'none',
    verificationStatus: 'not-verified',
    truthState: 'simulated-execution',
    resourceClass: 'llm-bounded',
    deterministicCacheable: false,
  },
  {
    id: 'def-artifact-stage',
    versionId: 'v1.2',
    label: 'Stage Candidate Artifact',
    description: 'Stages generated media references into opaque Control-Plane candidate records.',
    category: 'artifact',
    tier: 'curated',
    runtime: 'vas-local',
    convertsFromTo: { from: 'image-ref', to: 'artifact-ref' },
    inputPorts: [
      {
        id: 'in-media',
        name: 'Generated Media Ref',
        direction: 'input',
        type: 'artifact-ref',
        required: true,
        cardinality: 'multiple',
      },
    ],
    outputPorts: [
      {
        id: 'out-candidate',
        name: 'Staged Candidate Ref',
        direction: 'output',
        type: 'artifact-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-artifact-stage'),
    capabilityIds: ['cap-candidate-stage'],
    requiredPermissionIds: ['perm-candidate-stage'],
    sideEffect: 'candidate-write',
    verificationStatus: 'fixture-only',
    truthState: 'local-calculation',
    resourceClass: 'cpu-light',
    deterministicCacheable: true,
  },
  {
    id: 'def-skill-media-review',
    versionId: 'v1.2',
    label: 'Visual Quality & Consistency Review',
    description:
      'Evaluates staged candidates against scene continuity, brand palette, and factual safety.',
    category: 'evaluation',
    tier: 'curated',
    sourcePackage: 'ai-system/generated-media-review-skill',
    runtime: 'skill-adapter',
    skillRef: {
      entityId: 'generated-media-review-skill',
      revisionId: 'snapshot-2026-09-07',
      module: 'AI System',
    },
    inputPorts: [
      {
        id: 'in-candidate',
        name: 'Candidate Artifact',
        direction: 'input',
        type: 'artifact-ref',
        required: true,
        cardinality: 'multiple',
      },
    ],
    outputPorts: [
      {
        id: 'out-reviewed-candidate',
        name: 'Evaluated Candidate',
        direction: 'output',
        type: 'artifact-ref',
        required: false,
        cardinality: 'multiple',
      },
      {
        id: 'out-findings',
        name: 'Quality Findings',
        direction: 'output',
        type: 'proposal-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-quality-review'),
    capabilityIds: ['cap-media-evaluate'],
    requiredPermissionIds: ['perm-read-context'],
    sideEffect: 'read',
    verificationStatus: 'not-verified',
    truthState: 'simulated-execution',
    resourceClass: 'llm-bounded',
    deterministicCacheable: false,
  },
  {
    id: 'def-human-approval-selection',
    versionId: 'v1.2',
    label: 'Human Candidate Selection & Review',
    description:
      'Decoupled human review checkpoint (never suspends external GPU jobs indefinitely).',
    category: 'human',
    tier: 'curated',
    runtime: 'vas-local',
    inputPorts: [
      {
        id: 'in-candidates',
        name: 'Candidate Pool',
        direction: 'input',
        type: 'artifact-ref',
        required: true,
        cardinality: 'multiple',
      },
      {
        id: 'in-findings',
        name: 'Review Findings',
        direction: 'input',
        type: 'proposal-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    outputPorts: [
      {
        id: 'out-selected-candidate',
        name: 'Selected Candidate Ref',
        direction: 'output',
        type: 'artifact-ref',
        required: false,
        cardinality: 'multiple',
      },
      {
        id: 'out-approval',
        name: 'Gate 3 Approval Ref',
        direction: 'output',
        type: 'approval-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-human-gate'),
    capabilityIds: ['cap-human-review'],
    requiredPermissionIds: ['perm-human-review'],
    sideEffect: 'none',
    verificationStatus: 'fixture-only',
    truthState: 'local-calculation',
    resourceClass: 'cpu-light',
    deterministicCacheable: false,
  },
  {
    id: 'def-artifact-register-proposal',
    versionId: 'v1.2',
    label: 'Library Registration Proposal',
    description:
      'Prepares a Gate 3 owner-reviewed proposal to register a candidate into canonical Library.',
    category: 'artifact',
    tier: 'curated',
    runtime: 'vas-local',
    convertsFromTo: { from: 'artifact-ref', to: 'asset-ref' },
    inputPorts: [
      {
        id: 'in-selected-candidate',
        name: 'Reviewed Candidate',
        direction: 'input',
        type: 'artifact-ref',
        required: true,
        cardinality: 'single',
      },
      {
        id: 'in-approval',
        name: 'Gate 3 Approval',
        direction: 'input',
        type: 'approval-ref',
        required: true,
        cardinality: 'single',
      },
    ],
    outputPorts: [
      {
        id: 'out-registered-asset',
        name: 'Registered Asset Ref',
        direction: 'output',
        type: 'asset-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-register-proposal'),
    capabilityIds: ['cap-library-proposal'],
    requiredPermissionIds: ['perm-propose-library-write'],
    sideEffect: 'owner-write-request',
    verificationStatus: 'fixture-only',
    truthState: 'simulated-execution',
    resourceClass: 'cpu-light',
    deterministicCacheable: false,
  },
  {
    id: 'def-temporal-shot-binding',
    versionId: 'v1.1',
    label: 'Temporal Content-Time Binding',
    description:
      'Associates approved asset or candidate references with Scene/Shot content-time targets.',
    category: 'temporal',
    tier: 'curated',
    runtime: 'vas-local',
    inputPorts: [
      {
        id: 'in-asset',
        name: 'Approved Asset Ref',
        direction: 'input',
        type: 'asset-ref',
        required: true,
        cardinality: 'single',
      },
    ],
    outputPorts: [
      {
        id: 'out-temporal',
        name: 'Temporal Binding Ref',
        direction: 'output',
        type: 'temporal-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-temporal-binding'),
    capabilityIds: ['cap-temporal-bind'],
    requiredPermissionIds: ['perm-bind-temporal'],
    sideEffect: 'none',
    verificationStatus: 'fixture-only',
    truthState: 'local-calculation',
    resourceClass: 'cpu-light',
    deterministicCacheable: true,
  },
  {
    id: 'def-integration-studio-handoff',
    versionId: 'v1.2',
    label: 'Studio Hub / CIB Handoff Proposal',
    description:
      'Prepares a provider-agnostic FilmCraft / Studio Hub package from registered Library assets.',
    category: 'integration',
    tier: 'curated',
    sourcePackage: 'ai-system/video-editor-handoff-skill',
    runtime: 'vas-local',
    skillRef: {
      entityId: 'video-editor-handoff-skill',
      revisionId: 'snapshot-2026-09-07',
      module: 'AI System',
    },
    inputPorts: [
      {
        id: 'in-approved-asset',
        name: 'Approved Registered Asset',
        direction: 'input',
        type: 'asset-ref',
        required: true,
        cardinality: 'multiple',
        requiresApprovedAsset: true,
      },
      {
        id: 'in-temporal-binding',
        name: 'Temporal Binding',
        direction: 'input',
        type: 'temporal-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    outputPorts: [
      {
        id: 'out-handoff-proposal',
        name: 'CIB Handoff Preview',
        direction: 'output',
        type: 'proposal-ref',
        required: false,
        cardinality: 'single',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-studio-handoff'),
    capabilityIds: ['cap-studio-handoff'],
    requiredPermissionIds: ['perm-propose-studio-handoff'],
    sideEffect: 'owner-write-request',
    verificationStatus: 'fixture-only',
    truthState: 'simulated-execution',
    resourceClass: 'external-bridge',
    deterministicCacheable: false,
  },
  {
    id: 'def-data-text-to-json',
    versionId: 'v1.0',
    label: 'Structured JSON Converter',
    description:
      'Explicit deterministic converter parsing structured text blocks into validated JSON.',
    category: 'data',
    tier: 'advanced',
    runtime: 'vas-local',
    convertsFromTo: { from: 'text', to: 'json' },
    inputPorts: [
      {
        id: 'in-text',
        name: 'Structured Text',
        direction: 'input',
        type: 'text',
        required: true,
        cardinality: 'single',
      },
    ],
    outputPorts: [
      {
        id: 'out-json',
        name: 'Validated JSON',
        direction: 'output',
        type: 'json',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-simple-toggle'),
    capabilityIds: ['cap-local-convert'],
    requiredPermissionIds: [],
    sideEffect: 'none',
    verificationStatus: 'fixture-only',
    truthState: 'local-calculation',
    resourceClass: 'cpu-light',
    deterministicCacheable: true,
  },
  {
    id: 'def-logic-bounded-iterator',
    versionId: 'v1.0',
    label: 'Bounded Shot Iterator (Max 8)',
    description:
      'Explicit bounded iteration contract over a shot list without creating graph cycles.',
    category: 'logic',
    tier: 'advanced',
    runtime: 'vas-local',
    inputPorts: [
      {
        id: 'in-context',
        name: 'Scene Context',
        direction: 'input',
        type: 'context-ref',
        required: true,
        cardinality: 'single',
      },
    ],
    outputPorts: [
      {
        id: 'out-item-ctx',
        name: 'Bounded Shot Item',
        direction: 'output',
        type: 'context-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-simple-toggle'),
    capabilityIds: ['cap-bounded-iteration'],
    requiredPermissionIds: [],
    sideEffect: 'none',
    verificationStatus: 'fixture-only',
    truthState: 'local-calculation',
    resourceClass: 'cpu-light',
    deterministicCacheable: true,
  },
  {
    id: 'def-model-selector',
    versionId: 'v1.0',
    label: 'AI System Model Capability Ref',
    description:
      'Read-only reference to an AI System model profile (never installs or downloads weights).',
    category: 'model',
    tier: 'advanced',
    runtime: 'vas-local',
    inputPorts: [],
    outputPorts: [
      {
        id: 'out-model-ctx',
        name: 'Model Capability Ref',
        direction: 'output',
        type: 'context-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-simple-toggle'),
    capabilityIds: ['cap-model-ref'],
    requiredPermissionIds: ['perm-read-context'],
    sideEffect: 'read',
    verificationStatus: 'fixture-only',
    truthState: 'fixture-derived',
    resourceClass: 'cpu-light',
    deterministicCacheable: true,
  },
  {
    id: 'def-external-cloud-render',
    producesMedia: 'video',
    versionId: 'v0.9',
    label: 'Cloud Cinema Video Generator (Unavailable)',
    description: 'External cloud video provider disabled by Personal Private Edition policy.',
    category: 'video',
    tier: 'provider-native',
    sourcePackage: 'external/cloud-cinema-api',
    runtime: 'external',
    providerId: 'cloud-cinema-v1',
    inputPorts: [
      {
        id: 'in-prompt',
        name: 'Scene Prompt',
        direction: 'input',
        type: 'text',
        required: true,
        cardinality: 'single',
      },
    ],
    outputPorts: [
      {
        id: 'out-video',
        name: 'Cloud Video Ref',
        direction: 'output',
        type: 'video-ref',
        required: false,
        cardinality: 'single',
      },
    ],
    parameterSchemaRef: SCHEMA_REF('schema-simple-toggle'),
    capabilityIds: ['cap-cloud-video'],
    requiredPermissionIds: ['perm-cloud-spend'],
    sideEffect: 'candidate-write',
    verificationStatus: 'unavailable',
    truthState: 'unavailable',
    resourceClass: 'external-bridge',
    deterministicCacheable: false,
  },
] as const;

export const SUBGRAPH_MANIFESTS: readonly SubgraphManifest[] = [
  {
    id: 'sg-comfy-scene-plate',
    revisionId: 'rev-2',
    label: 'ComfyUI SDXL Documentary Plate Subgraph',
    kind: 'comfyui-native',
    nativeGraphRef: { entityId: 'comfy-api-doc-plate', revisionId: 'v2.1' },
    exposedInputs: [
      {
        id: 'in-prompt',
        name: 'Prompt Brief',
        direction: 'input',
        type: 'text',
        required: true,
        cardinality: 'single',
      },
    ],
    exposedOutputs: [
      {
        id: 'out-image',
        name: 'Generated Image Ref',
        direction: 'output',
        type: 'image-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    dependencyRefs: [
      { entityId: 'MDL-SDXL-BASE-1.0', revisionId: 'fp16-v1', module: 'AI System' },
      { entityId: 'CNODE-CONTROLNET-DEPTH', revisionId: 'v1.4.2', module: 'AI System' },
    ],
    requiredCapabilityIds: ['cap-comfy-subgraph', 'cap-local-vram-12gb'],
    verificationStatus: 'not-verified',
    license: {
      spdxIdentifier: 'GPL-3.0-only / CreativeML-OpenRAIL++',
      copyleftRisk: 'weak',
      redistributionAllowed: false,
      commercialOutputNotes: 'Model weights and custom nodes require per-asset license audit.',
      verifiedGate: false,
    },
  },
  {
    id: 'sg-nodetool-enhance',
    revisionId: 'rev-1',
    label: 'NodeTool Audio Mastering Subgraph (Candidate)',
    kind: 'nodetool-native',
    nativeGraphRef: { entityId: 'nt-audio-clean-v1', revisionId: 'rev-1' },
    exposedInputs: [
      {
        id: 'in-audio',
        name: 'Raw Audio Ref',
        direction: 'input',
        type: 'audio-ref',
        required: true,
        cardinality: 'single',
      },
    ],
    exposedOutputs: [
      {
        id: 'out-audio',
        name: 'Mastered Audio Ref',
        direction: 'output',
        type: 'audio-ref',
        required: false,
        cardinality: 'multiple',
      },
    ],
    dependencyRefs: [{ entityId: '@nodetool-ai/core-nodes', revisionId: 'candidate' }],
    requiredCapabilityIds: ['cap-nodetool-audio'],
    verificationStatus: 'not-verified',
    license: {
      spdxIdentifier: 'AGPL-3.0-or-later',
      copyleftRisk: 'strong-agpl-review',
      redistributionAllowed: false,
      commercialOutputNotes: 'AGPL-3.0 copyleft isolation review required before runtime adoption.',
      verifiedGate: false,
    },
  },
] as const;

export const COMFY_SUBGRAPH_MANIFESTS: readonly ComfySubgraphManifest[] = [
  {
    id: 'sg-comfy-scene-plate',
    revisionId: 'rev-2',
    label: 'ComfyUI SDXL Documentary Plate Subgraph',
    nativeApiGraphRef: { entityId: 'comfy-api-doc-plate', revisionId: 'v2.1' },
    exposedInputMappings: [
      {
        vasPortId: 'in-prompt',
        nativeNodeId: '6',
        nativeInputName: 'CLIPTextEncode.text',
      },
    ],
    exposedOutputMappings: [
      {
        vasPortId: 'out-image',
        nativeNodeId: '19',
        nativeOutputKey: 'SaveImageStaging.images[0]',
      },
    ],
    modelRefs: [
      {
        entityId: 'MDL-SDXL-DOC-PLATE',
        revisionId: 'v1.0-fp16',
        module: 'AI System',
        label: 'SDXL Documentary Plate Base (12 GB VRAM)',
      },
      {
        entityId: 'MDL-CONTROLNET-DEPTH',
        revisionId: 'v1.1',
        module: 'AI System',
        label: 'ControlNet Depth Structural Guide',
      },
    ],
    customNodeRefs: [
      {
        entityId: 'CNODE-COMFY-CONTROLNET-AUX',
        revisionId: '1.0.7',
        label: 'comfyui_controlnet_aux (Apache-2.0)',
      },
    ],
    seedSupported: true,
    defaultSeed: 408192,
    generationSummary:
      '28-step DPM++ 2M Karras atmospheric documentary background plate (1920×1080). Fixed seed does NOT guarantee bit-identical output across GPUs, drivers, or model revisions.',
    executionTarget: 'worker',
    cancellationCapability: 'best-effort',
    outputMediaTypes: ['image'],
    licenseFindings: [
      'ComfyUI host runtime uses GPL-3.0; keep isolated behind external worker boundary.',
      'Checkpoint OpenRAIL++ terms restrict misleading medical/factual impersonation.',
    ],
    compatibilityFindings: [
      'Local simulation only — external ComfyUI WebSocket/HTTP runtime is not connected in this frontend checkout.',
    ],
    verificationStatus: 'not-verified',
  },
] as const;

export function createProductionEntities(): ProductionEntityRecord[] {
  return [
    {
      ref: {
        entityId: 'SCN-04',
        revisionId: 'rev-3',
        workspaceId: 'VAS',
        projectId: 'valley',
        module: 'Scenes & Topics',
        entityType: 'scene',
      },
      workspaceId: 'VAS',
      projectId: 'valley',
      entityType: 'scene',
      title: 'Scene 04 — Correlation vs Causation Observatory',
      summary:
        'Explain why ice-core CO2 and temperature co-variation requires mechanistic physics rather than naive visual curve overlays.',
      durationMs: 42000,
    },
    {
      ref: {
        entityId: 'BLK-04-02',
        revisionId: 'rev-5',
        workspaceId: 'VAS',
        projectId: 'valley',
        module: 'Script',
        entityType: 'block',
      },
      workspaceId: 'VAS',
      projectId: 'valley',
      entityType: 'block',
      title: 'Script Block 04.02 — Narration',
      summary:
        '“When two signals rise together across eight hundred thousand years, the eye sees one story—but physics asks which force leads.”',
    },
    {
      ref: {
        entityId: 'CLM-04',
        revisionId: 'rev-2',
        workspaceId: 'VAS',
        projectId: 'valley',
        module: 'Research Lab',
        entityType: 'claim',
      },
      workspaceId: 'VAS',
      projectId: 'valley',
      entityType: 'claim',
      title: 'Research Claim CLM-04 — Vostok & EPICA Lag Intervals',
      summary: 'Approved Research Lab claim with verified source snapshot SRC-EPICA@snap-4.',
    },
    {
      ref: {
        entityId: 'SH-041',
        revisionId: 'rev-2',
        workspaceId: 'VAS',
        projectId: 'valley',
        module: 'Shot List',
        entityType: 'shot',
      },
      workspaceId: 'VAS',
      projectId: 'valley',
      entityType: 'shot',
      title: 'Shot 01 (SH-041) — Wide Observatory Desk',
      summary: 'Establishing wide shot of twilight observatory desk before data callout.',
      durationMs: 12000,
    },
    {
      ref: {
        entityId: 'SH-042',
        revisionId: 'rev-2',
        workspaceId: 'VAS',
        projectId: 'valley',
        module: 'Shot List',
        entityType: 'shot',
      },
      workspaceId: 'VAS',
      projectId: 'valley',
      entityType: 'shot',
      title: 'Shot 02 (SH-042) — Dual-Axis Ice Core Plate',
      summary:
        ' atmospheric ice-core plate paired with deterministic Research-backed axis overlay.',
      durationMs: 16000,
    },
    {
      ref: {
        entityId: 'SH-043',
        revisionId: 'rev-2',
        workspaceId: 'VAS',
        projectId: 'valley',
        module: 'Shot List',
        entityType: 'shot',
      },
      workspaceId: 'VAS',
      projectId: 'valley',
      entityType: 'shot',
      title: 'Shot 03 (SH-043) — Synthesis Resolution Frame',
      summary: 'Closing synthesis visual leading into Blueprint requirement REQ-002.',
      durationMs: 14000,
    },
    {
      ref: {
        entityId: 'LIB-VIDEO-ARCHIVE-09',
        revisionId: 'v2.0',
        workspaceId: 'VAS',
        projectId: 'valley',
        module: 'Library',
        entityType: 'asset',
      },
      workspaceId: 'VAS',
      projectId: 'valley',
      entityType: 'asset',
      title: 'Library Video — Ice Core Drill Core Plate (4K ProRes Ref)',
      summary:
        'Canonical Library video asset shared by reference across nodes without payload copying.',
      rightsCleared: true,
    },
    {
      ref: {
        entityId: 'LIB-RESTRICTED-99',
        revisionId: 'v1.0',
        workspaceId: 'VAS',
        projectId: 'valley',
        module: 'Library',
        entityType: 'asset',
      },
      workspaceId: 'VAS',
      projectId: 'valley',
      entityType: 'asset',
      title: 'Archival Broadcast Clip (Rights Expired)',
      summary: 'Restricted archival clip blocked for commercial/downstream creative workflows.',
      rightsCleared: false,
    },
    {
      ref: {
        entityId: 'BP-CLIMATE',
        revisionId: 'rev-2',
        workspaceId: 'VAS',
        projectId: 'valley',
        module: 'Templates',
        entityType: 'brand-policy',
      },
      workspaceId: 'VAS',
      projectId: 'valley',
      entityType: 'brand-policy',
      title: 'Brand Policy — Scientific Documentary Slate & Teal',
      summary:
        'Restrained cyan/slate palette, Inter/IBM Plex typography, no unverified synthetic charts.',
    },
    {
      ref: {
        entityId: 'TL-CTX-EP04',
        revisionId: 'rev-1',
        workspaceId: 'VAS',
        projectId: 'valley',
        module: 'Story Intelligence',
        entityType: 'timeline-context',
      },
      workspaceId: 'VAS',
      projectId: 'valley',
      entityType: 'timeline-context',
      title: 'Episode 04 Scene 04 Content-Time Window',
      summary: 'Content-time span 00:00.000 – 00:42.000 (distinct from Studio NLE track time).',
      durationMs: 42000,
    },
    {
      ref: {
        entityId: 'GATE-RDY-EP04',
        revisionId: 'rev-1',
        workspaceId: 'VAS',
        projectId: 'valley',
        module: 'Readiness',
        entityType: 'readiness-gate',
      },
      workspaceId: 'VAS',
      projectId: 'valley',
      entityType: 'readiness-gate',
      title: 'Readiness Gate — EP-04 Studio Handoff Preflight',
      summary: 'Target-scoped Readiness gate passport for Studio Hub / CIB package export.',
      readinessApproved: true,
    },
    // Second isolated workspace (`vas-workspace` / `vsa`)
    {
      ref: {
        entityId: 'VSA-SCN-02',
        revisionId: 'rev-2',
        workspaceId: 'vas-workspace',
        projectId: 'vsa',
        module: 'Scenes & Topics',
        entityType: 'scene',
      },
      workspaceId: 'vas-workspace',
      projectId: 'vsa',
      entityType: 'scene',
      title: 'VSA Scene 02 — Bounded Delegation Architecture (EN / العربية)',
      summary: 'Explains why deterministic validators wrap bounded specialist agents.',
      durationMs: 55000,
    },
    {
      ref: {
        entityId: 'VSA-BLK-02-AR',
        revisionId: 'rev-3',
        workspaceId: 'vas-workspace',
        projectId: 'vsa',
        module: 'Script',
        entityType: 'block',
      },
      workspaceId: 'vas-workspace',
      projectId: 'vsa',
      entityType: 'block',
      title: 'VSA Bilingual Script Block (EN/AR)',
      summary: 'تظل القرارات الإبداعية والاعتمادات تحت إشراف الإنسان داخل استوديو VAS.',
    },
    {
      ref: {
        entityId: 'LIB-VSA-DIAGRAM-01',
        revisionId: 'v1.1',
        workspaceId: 'vas-workspace',
        projectId: 'vsa',
        module: 'Library',
        entityType: 'asset',
      },
      workspaceId: 'vas-workspace',
      projectId: 'vsa',
      entityType: 'asset',
      title: 'VSA Architecture Plate Asset (Workspace B)',
      summary: 'Canonical asset owned exclusively by vas-workspace / vsa.',
      rightsCleared: true,
    },
  ];
}

export interface CreativeWorkflowsFixtureDataset {
  policy: AgentRunPolicy;
  budgetLedger: BudgetLedger;
  entities: ProductionEntityRecord[];
  workflows: WorkflowRecord[];
  revisions: WorkflowRevision[];
  layouts: GraphLayoutRevision[];
  recipes: WorkflowRecipe[];
  sessions: CouncilSession[];
  proposals: CouncilProposal[];
  approvals: ApprovalRecord[];
  plans: ExecutionPlan[];
  runs: WorkflowRun[];
  attempts: NodeAttemptRecord[];
  runEvents: Record<ID, RunEventEnvelope[]>;
  candidates: CandidateArtifactRecord[];
  branches: CreativeBranchRecord[];
  registrationProposals: LibraryRegistrationProposal[];
  temporalBindings: TemporalBinding[];
  handoffPreviews: StudioHandoffPreview[];
}

export function createCreativeWorkflowsFixtures(): CreativeWorkflowsFixtureDataset {
  const entities = createProductionEntities();
  const scene04Ref = entities.find((e) => e.ref.entityId === 'SCN-04')!.ref;
  const block04Ref = entities.find((e) => e.ref.entityId === 'BLK-04-02')!.ref;
  const claim04Ref = entities.find((e) => e.ref.entityId === 'CLM-04')!.ref;
  const shot01Ref = entities.find((e) => e.ref.entityId === 'SH-041')!.ref;
  const shot02Ref = entities.find((e) => e.ref.entityId === 'SH-042')!.ref;
  const shot03Ref = entities.find((e) => e.ref.entityId === 'SH-043')!.ref;
  const brandRef = entities.find((e) => e.ref.entityId === 'BP-CLIMATE')!.ref;
  const vsaSceneRef = entities.find((e) => e.ref.entityId === 'VSA-SCN-02')!.ref;
  const vsaBlockArRef = entities.find((e) => e.ref.entityId === 'VSA-BLK-02-AR')!.ref;

  // Primary Demo Workflow Revision (Scientific Visual Explanation — Scene 04)
  const primaryRevId = 'wf-scene04-rev-2';
  const primaryNodes: GraphNode[] = [
    {
      id: 'n-scene-ctx',
      definitionId: 'def-context-scene',
      definitionVersionId: 'v1.2',
      label: 'Scene 04 Reference',
      parameters: [
        { key: 'entityRef', value: { kind: 'reference', value: scene04Ref } },
        {
          key: 'notes',
          value: {
            kind: 'text',
            value: 'Shot 02 focus: atmospheric plate without raster chart text.',
          },
        },
      ],
      contextRefs: [scene04Ref, shot02Ref],
      enabled: true,
    },
    {
      id: 'n-script-block',
      definitionId: 'def-context-script-block',
      definitionVersionId: 'v1.2',
      label: 'Script Block 04.02',
      parameters: [{ key: 'entityRef', value: { kind: 'reference', value: block04Ref } }],
      contextRefs: [block04Ref],
      enabled: true,
    },
    {
      id: 'n-prompt-compile',
      definitionId: 'def-skill-prompt-compiler',
      definitionVersionId: 'v1.3',
      label: 'Prompt Compilation',
      parameters: [
        {
          key: 'visualIntent',
          value: {
            kind: 'text',
            value:
              'Twilight polar observatory desk with illuminated ice-core cylinder, shallow depth of field, clean negative space on right for data overlay.',
          },
        },
        { key: 'stylePreset', value: { kind: 'enum', value: 'documentary-realism' } },
        { key: 'excludeTextLabelsInRaster', value: { kind: 'boolean', value: false } },
      ],
      contextRefs: [scene04Ref, shot02Ref, brandRef],
      enabled: true,
    },
    {
      id: 'n-comfy-gen',
      definitionId: 'def-subgraph-comfy-keyframe',
      definitionVersionId: 'v2.1',
      label: 'Image Generation Subgraph',
      parameters: [
        { key: 'aspectRatio', value: { kind: 'enum', value: '16:9' } },
        { key: 'steps', value: { kind: 'number', value: 28 } },
        { key: 'seed', value: { kind: 'number', value: 408192 } },
      ],
      contextRefs: [shot02Ref],
      enabled: true,
      subgraphId: 'sg-comfy-scene-plate',
    },
    {
      id: 'n-stage-artifact',
      definitionId: 'def-artifact-stage',
      definitionVersionId: 'v1.2',
      label: 'Stage Candidate Artifact',
      parameters: [
        { key: 'stagingNamespace', value: { kind: 'text', value: 'stage://valley/scn04/shot02' } },
      ],
      contextRefs: [shot02Ref],
      enabled: true,
    },
    {
      id: 'n-quality-review',
      definitionId: 'def-skill-media-review',
      definitionVersionId: 'v1.2',
      label: 'Visual Quality Review',
      parameters: [
        { key: 'rubricProfile', value: { kind: 'enum', value: 'scientific-accuracy-v2' } },
      ],
      contextRefs: [brandRef, shot02Ref],
      enabled: true,
    },
    {
      id: 'n-human-select',
      definitionId: 'def-human-approval-selection',
      definitionVersionId: 'v1.2',
      label: 'Human Selection',
      parameters: [{ key: 'reviewerRole', value: { kind: 'enum', value: 'Science Producer' } }],
      contextRefs: [shot02Ref],
      enabled: true,
    },
    {
      id: 'n-lib-register',
      definitionId: 'def-artifact-register-proposal',
      definitionVersionId: 'v1.2',
      label: 'Library Registration Proposal',
      parameters: [
        { key: 'targetCollection', value: { kind: 'text', value: 'EP-04 Approved Plates' } },
      ],
      contextRefs: [shot02Ref],
      enabled: true,
    },
    {
      id: 'n-temporal-bind',
      definitionId: 'def-temporal-shot-binding',
      definitionVersionId: 'v1.1',
      label: 'Temporal Binding (Shot 02)',
      parameters: [{ key: 'targetRef', value: { kind: 'reference', value: shot02Ref } }],
      contextRefs: [shot02Ref],
      enabled: true,
    },
    {
      id: 'n-studio-handoff',
      definitionId: 'def-integration-studio-handoff',
      definitionVersionId: 'v1.2',
      label: 'Studio Handoff Proposal',
      parameters: [
        { key: 'targetProviderId', value: { kind: 'enum', value: 'filmcraft-pro' } },
        { key: 'operation', value: { kind: 'enum', value: 'prepare-editor-package' } },
      ],
      contextRefs: [scene04Ref, shot02Ref],
      enabled: true,
    },
  ];

  const primaryEdges: GraphEdge[] = [
    {
      id: 'e-scn-prompt',
      source: { nodeId: 'n-scene-ctx', portId: 'out-context' },
      target: { nodeId: 'n-prompt-compile', portId: 'in-scene-ctx' },
      kind: 'context',
    },
    {
      id: 'e-blk-prompt',
      source: { nodeId: 'n-script-block', portId: 'out-narration-text' },
      target: { nodeId: 'n-prompt-compile', portId: 'in-narration' },
      kind: 'data',
    },
    {
      id: 'e-prompt-comfy',
      source: { nodeId: 'n-prompt-compile', portId: 'out-prompt-text' },
      target: { nodeId: 'n-comfy-gen', portId: 'in-prompt' },
      kind: 'data',
    },
    {
      id: 'e-comfy-stage',
      source: { nodeId: 'n-comfy-gen', portId: 'out-image' },
      target: { nodeId: 'n-stage-artifact', portId: 'in-media' },
      kind: 'data',
    },
    {
      id: 'e-stage-qual',
      source: { nodeId: 'n-stage-artifact', portId: 'out-candidate' },
      target: { nodeId: 'n-quality-review', portId: 'in-candidate' },
      kind: 'data',
    },
    {
      id: 'e-qual-human',
      source: { nodeId: 'n-quality-review', portId: 'out-reviewed-candidate' },
      target: { nodeId: 'n-human-select', portId: 'in-candidates' },
      kind: 'data',
    },
    {
      id: 'e-qual-findings',
      source: { nodeId: 'n-quality-review', portId: 'out-findings' },
      target: { nodeId: 'n-human-select', portId: 'in-findings' },
      kind: 'data',
    },
    {
      id: 'e-human-reg-cand',
      source: { nodeId: 'n-human-select', portId: 'out-selected-candidate' },
      target: { nodeId: 'n-lib-register', portId: 'in-selected-candidate' },
      kind: 'data',
    },
    {
      id: 'e-human-reg-app',
      source: { nodeId: 'n-human-select', portId: 'out-approval' },
      target: { nodeId: 'n-lib-register', portId: 'in-approval' },
      kind: 'approval',
    },
    {
      id: 'e-reg-temporal',
      source: { nodeId: 'n-lib-register', portId: 'out-registered-asset' },
      target: { nodeId: 'n-temporal-bind', portId: 'in-asset' },
      kind: 'data',
    },
    {
      id: 'e-reg-handoff',
      source: { nodeId: 'n-lib-register', portId: 'out-registered-asset' },
      target: { nodeId: 'n-studio-handoff', portId: 'in-approved-asset' },
      kind: 'data',
    },
    {
      id: 'e-temp-handoff',
      source: { nodeId: 'n-temporal-bind', portId: 'out-temporal' },
      target: { nodeId: 'n-studio-handoff', portId: 'in-temporal-binding' },
      kind: 'data',
    },
  ];

  const primaryLayouts: NodeLayout[] = [
    { nodeId: 'n-scene-ctx', x: 48, y: 72, collapsed: false },
    { nodeId: 'n-script-block', x: 48, y: 268, collapsed: false },
    { nodeId: 'n-prompt-compile', x: 332, y: 158, collapsed: false },
    { nodeId: 'n-comfy-gen', x: 628, y: 158, collapsed: false },
    { nodeId: 'n-stage-artifact', x: 924, y: 158, collapsed: false },
    { nodeId: 'n-quality-review', x: 332, y: 416, collapsed: false },
    { nodeId: 'n-human-select', x: 628, y: 416, collapsed: false },
    { nodeId: 'n-lib-register', x: 924, y: 416, collapsed: false },
    { nodeId: 'n-temporal-bind', x: 1218, y: 298, collapsed: false },
    { nodeId: 'n-studio-handoff', x: 1498, y: 416, collapsed: false },
  ];

  // Historical Rev-1 of primary workflow (for revision diff inspection)
  const primaryRev1: WorkflowRevision = {
    id: 'wf-scene04-rev-1',
    workflowId: 'wf-scene04-sci-explainer',
    workspaceId: 'VAS',
    projectId: 'valley',
    schemaVersion: 'cw-v12.1',
    nodes: primaryNodes.slice(0, 8),
    edges: primaryEdges.slice(0, 9),
    contextRefs: [scene04Ref, block04Ref, brandRef],
    temporalBindingIds: [],
    policyRef: {
      entityId: DEFAULT_MVP_AGENT_POLICY.id,
      revisionId: DEFAULT_MVP_AGENT_POLICY.revisionId,
    },
    createdAt: '2026-11-26T14:20:00Z',
    summary: 'Initial draft prior to Temporal Binding and Studio Hub CIB handoff nodes.',
    published: true,
  };

  const primaryRev2: WorkflowRevision = {
    id: primaryRevId,
    workflowId: 'wf-scene04-sci-explainer',
    workspaceId: 'VAS',
    projectId: 'valley',
    parentRevisionId: 'wf-scene04-rev-1',
    schemaVersion: 'cw-v12.1',
    nodes: primaryNodes,
    edges: primaryEdges,
    contextRefs: [scene04Ref, block04Ref, claim04Ref, shot02Ref, brandRef],
    temporalBindingIds: ['tb-scn04-shot01', 'tb-scn04-shot02', 'tb-scn04-shot03'],
    policyRef: {
      entityId: DEFAULT_MVP_AGENT_POLICY.id,
      revisionId: DEFAULT_MVP_AGENT_POLICY.revisionId,
    },
    createdAt: '2026-11-28T08:00:00Z',
    summary: 'Complete Scene 04 vertical pipeline with Temporal Binding and Studio Handoff.',
    published: false,
  };

  // Second Workflow in VAS: Diagnostics & Unavailable Provider Demo (`wf-consistency-audit`)
  const diagRev: WorkflowRevision = {
    id: 'wf-consistency-rev-1',
    workflowId: 'wf-consistency-audit',
    workspaceId: 'VAS',
    projectId: 'valley',
    schemaVersion: 'cw-v12.1',
    nodes: [
      {
        id: 'nd-script',
        definitionId: 'def-context-script-block',
        definitionVersionId: 'v1.2',
        label: 'Script Block 04.02',
        parameters: [{ key: 'entityRef', value: { kind: 'reference', value: block04Ref } }],
        contextRefs: [block04Ref],
        enabled: true,
      },
      {
        id: 'nd-cloud-unavail',
        definitionId: 'def-external-cloud-render',
        definitionVersionId: 'v0.9',
        label: 'Cloud Cinema Video (Unavailable)',
        parameters: [{ key: 'note', value: { kind: 'text', value: 'External cloud test' } }],
        contextRefs: [scene04Ref],
        enabled: true,
      },
    ],
    edges: [
      {
        id: 'ed-script-cloud',
        source: { nodeId: 'nd-script', portId: 'out-narration-text' },
        target: { nodeId: 'nd-cloud-unavail', portId: 'in-prompt' },
        kind: 'data',
      },
    ],
    contextRefs: [scene04Ref, block04Ref],
    temporalBindingIds: [],
    policyRef: {
      entityId: DEFAULT_MVP_AGENT_POLICY.id,
      revisionId: DEFAULT_MVP_AGENT_POLICY.revisionId,
    },
    createdAt: '2026-11-27T11:00:00Z',
    summary:
      'Demonstrates Graph Doctor blocking findings for unavailable cloud runtime (Scenario F).',
    published: false,
  };

  // Third Workflow in VAS: Shared Video Asset Reference Demo (`wf-motion-callout-pack` — Scenario K)
  const libVideoRef = entities.find((e) => e.ref.entityId === 'LIB-VIDEO-ARCHIVE-09')!.ref;
  const motionRev: WorkflowRevision = {
    id: 'wf-motion-rev-1',
    workflowId: 'wf-motion-callout-pack',
    workspaceId: 'VAS',
    projectId: 'valley',
    schemaVersion: 'cw-v12.1',
    nodes: [
      {
        id: 'nm-shared-video-a',
        definitionId: 'def-context-library-asset',
        definitionVersionId: 'v1.0',
        label: 'Ice Core Plate Ref (Primary)',
        parameters: [{ key: 'entityRef', value: { kind: 'reference', value: libVideoRef } }],
        contextRefs: [libVideoRef],
        enabled: true,
      },
      {
        id: 'nm-shared-video-b',
        definitionId: 'def-context-library-asset',
        definitionVersionId: 'v1.0',
        label: 'Ice Core Plate Ref (Comparison)',
        parameters: [{ key: 'entityRef', value: { kind: 'reference', value: libVideoRef } }],
        contextRefs: [libVideoRef],
        enabled: true,
      },
      {
        id: 'nm-handoff',
        definitionId: 'def-integration-studio-handoff',
        definitionVersionId: 'v1.2',
        label: 'Studio 03L Motion Pack Handoff',
        parameters: [
          { key: 'targetProviderId', value: { kind: 'enum', value: 'studio-03l' } },
          { key: 'operation', value: { kind: 'enum', value: 'import-media' } },
        ],
        contextRefs: [scene04Ref],
        enabled: true,
      },
    ],
    edges: [
      {
        id: 'em-a-h',
        source: { nodeId: 'nm-shared-video-a', portId: 'out-asset-ref' },
        target: { nodeId: 'nm-handoff', portId: 'in-approved-asset' },
        kind: 'data',
      },
      {
        id: 'em-b-h',
        source: { nodeId: 'nm-shared-video-b', portId: 'out-asset-ref' },
        target: { nodeId: 'nm-handoff', portId: 'in-approved-asset' },
        kind: 'data',
      },
    ],
    contextRefs: [scene04Ref, libVideoRef],
    temporalBindingIds: [],
    policyRef: {
      entityId: DEFAULT_MVP_AGENT_POLICY.id,
      revisionId: DEFAULT_MVP_AGENT_POLICY.revisionId,
    },
    createdAt: '2026-11-27T16:45:00Z',
    summary: 'Multiple nodes reference LIB-VIDEO-ARCHIVE-09@v2.0 without copying media payloads.',
    published: true,
  };

  // Workspace B (`vas-workspace` / `vsa`) Bilingual Voice & Diagram Workflow
  const vsaRev: WorkflowRevision = {
    id: 'wf-vsa-voice-rev-1',
    workflowId: 'wf-vsa-bilingual-voice',
    workspaceId: 'vas-workspace',
    projectId: 'vsa',
    schemaVersion: 'cw-v12.1',
    nodes: [
      {
        id: 'nv-script-ar',
        definitionId: 'def-context-script-block',
        definitionVersionId: 'v1.2',
        label: 'Arabic/English Script Block',
        parameters: [
          { key: 'entityRef', value: { kind: 'reference', value: vsaBlockArRef } },
          {
            key: 'notes',
            value: {
              kind: 'text',
              value: 'مراجعة النطق العربي والمصطلحات التقنية قبل التسجيل الصوتي.',
            },
          },
        ],
        contextRefs: [vsaSceneRef, vsaBlockArRef],
        enabled: true,
      },
      {
        id: 'nv-voice-brief',
        definitionId: 'def-skill-voice-brief',
        definitionVersionId: 'v1.0',
        label: 'Bilingual Voice Production Brief',
        parameters: [
          { key: 'languageTag', value: { kind: 'enum', value: 'bilingual-en-ar' } },
          {
            key: 'voiceDirection',
            value: {
              kind: 'text',
              value: 'Measured educator cadence; clear RTL term transitions.',
            },
          },
        ],
        contextRefs: [vsaSceneRef],
        enabled: true,
      },
    ],
    edges: [
      {
        id: 'ev-ar-voice',
        source: { nodeId: 'nv-script-ar', portId: 'out-narration-text' },
        target: { nodeId: 'nv-voice-brief', portId: 'in-script-text' },
        kind: 'data',
      },
    ],
    contextRefs: [vsaSceneRef, vsaBlockArRef],
    temporalBindingIds: [],
    policyRef: {
      entityId: DEFAULT_MVP_AGENT_POLICY.id,
      revisionId: DEFAULT_MVP_AGENT_POLICY.revisionId,
    },
    createdAt: '2026-11-28T07:15:00Z',
    summary: 'Isolated VAS Technical Education bilingual EN/AR voice brief workflow.',
    published: true,
  };

  const workflows: WorkflowRecord[] = [
    {
      id: 'wf-scene04-sci-explainer',
      workspaceId: 'VAS',
      projectId: 'valley',
      seriesId: 'sci-series-s1',
      episodeId: 'EP-04',
      name: 'Scientific Visual Explanation — Scene 04',
      purpose:
        'Generate atmospheric Scene 04 plates, review candidates, register approved media in Library, bind Shot 02, and prepare FilmCraft CIB handoff.',
      workflowType: 'image-generation',
      currentRevisionId: primaryRevId,
      publishedRevisionId: 'wf-scene04-rev-1',
      currentLayoutRevisionId: 'layout-wf-scene04-1',
      status: 'draft',
      favorite: true,
      recipeOriginRef: { entityId: 'rcp-scene-visual-brief', revisionId: 'rev-1' },
      previewKind: 'scientific-scene',
      usageRefs: [scene04Ref, shot02Ref, block04Ref],
      updatedAt: '2026-11-28T08:00:00Z',
    },
    {
      id: 'wf-motion-callout-pack',
      workspaceId: 'VAS',
      projectId: 'valley',
      seriesId: 'sci-series-s1',
      episodeId: 'EP-04',
      name: 'Ice Core Shared Video Plate & Studio Pack',
      purpose:
        'Demonstrate zero-duplication Library video version references across parallel branches into Studio 03L.',
      workflowType: 'motion-graphics-preparation',
      currentRevisionId: 'wf-motion-rev-1',
      publishedRevisionId: 'wf-motion-rev-1',
      currentLayoutRevisionId: 'layout-wf-motion-1',
      status: 'published',
      favorite: false,
      previewKind: 'motion-pack',
      usageRefs: [scene04Ref, libVideoRef],
      updatedAt: '2026-11-27T16:45:00Z',
    },
    {
      id: 'wf-consistency-audit',
      workspaceId: 'VAS',
      projectId: 'valley',
      seriesId: 'sci-series-s1',
      episodeId: 'EP-04',
      name: 'External Cloud Provider Preflight Diagnostic',
      purpose:
        'Inspectable diagnostic graph showing how Graph Doctor blocks unavailable external cloud providers in Personal Private Edition.',
      workflowType: 'visual-consistency-review',
      currentRevisionId: 'wf-consistency-rev-1',
      currentLayoutRevisionId: 'layout-wf-consistency-1',
      status: 'draft',
      favorite: false,
      previewKind: 'consistency-gate',
      usageRefs: [scene04Ref],
      updatedAt: '2026-11-27T11:00:00Z',
    },
    {
      id: 'wf-vsa-bilingual-voice',
      workspaceId: 'vas-workspace',
      projectId: 'vsa',
      seriesId: 'vsa',
      episodeId: 'vsa-s1-e02',
      name: 'VSA Episode 02 — Bilingual EN/AR Voice Brief',
      purpose:
        'Compile Arabic and English script blocks into governed synthetic voice production briefs.',
      workflowType: 'voice-production',
      currentRevisionId: 'wf-vsa-voice-rev-1',
      publishedRevisionId: 'wf-vsa-voice-rev-1',
      currentLayoutRevisionId: 'layout-wf-vsa-1',
      status: 'published',
      favorite: true,
      previewKind: 'voice-brief',
      usageRefs: [vsaSceneRef, vsaBlockArRef],
      updatedAt: '2026-11-28T07:15:00Z',
    },
  ];

  const layouts: GraphLayoutRevision[] = [
    {
      id: 'layout-wf-scene04-1',
      workflowId: 'wf-scene04-sci-explainer',
      nodeLayouts: primaryLayouts,
      groups: [
        {
          id: 'grp-context-intake',
          label: 'Production Context Intake',
          nodeIds: ['n-scene-ctx', 'n-script-block'],
          collapsed: false,
        },
        {
          id: 'grp-gen-stage',
          label: 'Prompt & ComfyUI Subgraph',
          nodeIds: ['n-prompt-compile', 'n-comfy-gen', 'n-stage-artifact'],
          collapsed: false,
        },
      ],
      viewport: { x: 24, y: 18, zoom: 0.88 },
    },
    {
      id: 'layout-wf-motion-1',
      workflowId: 'wf-motion-callout-pack',
      nodeLayouts: [
        { nodeId: 'nm-shared-video-a', x: 64, y: 90, collapsed: false },
        { nodeId: 'nm-shared-video-b', x: 64, y: 290, collapsed: false },
        { nodeId: 'nm-handoff', x: 430, y: 185, collapsed: false },
      ],
      viewport: { x: 20, y: 20, zoom: 1 },
    },
    {
      id: 'layout-wf-consistency-1',
      workflowId: 'wf-consistency-audit',
      nodeLayouts: [
        { nodeId: 'nd-script', x: 80, y: 140, collapsed: false },
        { nodeId: 'nd-cloud-unavail', x: 420, y: 140, collapsed: false },
      ],
      viewport: { x: 20, y: 20, zoom: 1 },
    },
    {
      id: 'layout-wf-vsa-1',
      workflowId: 'wf-vsa-bilingual-voice',
      nodeLayouts: [
        { nodeId: 'nv-script-ar', x: 80, y: 130, collapsed: false },
        { nodeId: 'nv-voice-brief', x: 430, y: 130, collapsed: false },
      ],
      viewport: { x: 20, y: 20, zoom: 1 },
    },
  ];

  const recipes: WorkflowRecipe[] = [
    {
      id: 'rcp-scene-visual-brief',
      revisionId: 'rev-1',
      workspaceId: 'VAS',
      name: 'Recipe — Governed Scene Keyframe & CIB Handoff',
      description:
        'Build once, instantiate per scene/shot: links Scene + Script Block → Prompt Skill → ComfyUI Subgraph → Review → Registration → Studio Handoff.',
      workflowType: 'image-generation',
      requiredContextSlots: ['scene', 'shot', 'block', 'brand-policy'],
      templateNodes: primaryNodes.slice(0, 6),
      templateEdges: primaryEdges.slice(0, 5),
      defaultLayouts: primaryLayouts.slice(0, 6),
      instantiatedWorkflowIds: ['wf-scene04-sci-explainer'],
      createdAt: '2026-11-25T10:00:00Z',
    },
    {
      id: 'rcp-bilingual-voice-prep',
      revisionId: 'rev-1',
      workspaceId: 'VAS',
      name: 'Recipe — Bilingual Narration Voice Brief (EN/AR)',
      description:
        'Reusable voice preparation contract accepting any Script Block reference without duplicating graph definitions.',
      workflowType: 'voice-production',
      requiredContextSlots: ['scene', 'block'],
      templateNodes: vsaRev.nodes,
      templateEdges: vsaRev.edges,
      defaultLayouts: layouts[3].nodeLayouts,
      instantiatedWorkflowIds: [],
      createdAt: '2026-11-26T12:00:00Z',
    },
  ];

  // Council Session & Proposal (Separating deterministic scientific chart from AI imagery!)
  const sessions: CouncilSession[] = [
    {
      id: 'cs-scene04-01',
      workspaceId: 'VAS',
      projectId: 'valley',
      workflowRevisionId: primaryRevId,
      goal: 'Ensure Scene 04 Shot 02 communicates EPICA ice-core co-variation accurately without rasterizing hallucinated chart axis labels.',
      contextRefs: [scene04Ref, block04Ref, claim04Ref, shot02Ref, brandRef],
      activeSpecialistIds: ['spec-coordinator', 'spec-architect', 'spec-critic'],
      policyRef: {
        entityId: DEFAULT_MVP_AGENT_POLICY.id,
        revisionId: DEFAULT_MVP_AGENT_POLICY.revisionId,
      },
      reviewRoundsCompleted: 1,
      scopes: {
        projectContextRefs: [scene04Ref, brandRef],
        taskContextSummary: 'Shot 02 visual explanation plate + verified axis separation.',
        sessionMemoryNotes: [
          'Round 1: Creative Critic flagged raster chart text risk against Brand Policy BP-CLIMATE@rev-2.',
          'Round 1: Creative Architect drafted a 4-operation GraphPatch adding Research Evidence + Deterministic Chart Spec.',
        ],
        runMemorySummary: 'RUN-101 produced 3 candidate plates; human selection pending.',
        allowedToolContextIds: DEFAULT_MVP_AGENT_POLICY.allowedToolIds,
      },
      learningNotes: [
        'Separate factual data-axis rendering (deterministic Templates / Chart Spec) from atmospheric diffusion background plates.',
        'Research Lab remains canonical owner of claim CLM-04 verification.',
      ],
      status: 'waiting-user',
    },
  ];

  const proposals: CouncilProposal[] = [
    {
      id: 'prop-chart-separation-01',
      sessionId: 'cs-scene04-01',
      title: 'Separate Deterministic Chart Spec from Atmospheric AI Plate',
      summary:
        'Adds Research Claim CLM-04 intake and a Deterministic Scientific Chart Spec node, wires it into Candidate Staging, and sets excludeTextLabelsInRaster=true on Prompt Compilation.',
      expectedBenefit:
        'Eliminates AI-hallucinated axis labels while preserving atmospheric documentary lighting from ComfyUI.',
      baseWorkflowRevisionId: primaryRevId,
      contextRefs: [scene04Ref, claim04Ref, shot02Ref, brandRef],
      graphPatch: [
        {
          op: 'add-node',
          node: {
            id: 'n-research-claim',
            definitionId: 'def-context-research-claim',
            definitionVersionId: 'v1.1',
            label: 'Research Claim CLM-04',
            parameters: [{ key: 'entityRef', value: { kind: 'reference', value: claim04Ref } }],
            contextRefs: [claim04Ref],
            enabled: true,
          },
        },
        {
          op: 'add-node',
          node: {
            id: 'n-chart-spec',
            definitionId: 'def-data-chart-spec',
            definitionVersionId: 'v1.0',
            label: 'Deterministic Ice-Core Chart Spec',
            parameters: [
              { key: 'chartTemplateId', value: { kind: 'text', value: 'TPL-013-DATA-CALLOUT' } },
              { key: 'axisVerifiedFromResearch', value: { kind: 'boolean', value: true } },
            ],
            contextRefs: [claim04Ref, shot02Ref],
            enabled: true,
          },
        },
        {
          op: 'set-parameter',
          nodeId: 'n-prompt-compile',
          parameter: {
            key: 'excludeTextLabelsInRaster',
            value: { kind: 'boolean', value: true },
          },
        },
        {
          op: 'connect-edge',
          edge: {
            id: 'e-claim-chart',
            source: { nodeId: 'n-research-claim', portId: 'out-claim-json' },
            target: { nodeId: 'n-chart-spec', portId: 'in-claim-data' },
            kind: 'data',
          },
        },
        {
          op: 'connect-edge',
          edge: {
            id: 'e-chart-stage',
            source: { nodeId: 'n-chart-spec', portId: 'out-chart-artifact' },
            target: { nodeId: 'n-stage-artifact', portId: 'in-media' },
            kind: 'data',
          },
        },
      ],
      findings: [
        {
          id: 'af-critic-01',
          specialistId: 'spec-critic',
          proposalId: 'prop-chart-separation-01',
          category: 'creative',
          severity: 'warning',
          explanation:
            'Generating scientific CO2/temperature curves directly inside SDXL raster prompts risks illegible or factually inaccurate axis ticks.',
          evidenceRefs: [claim04Ref, brandRef],
          suggestedAction:
            'Enable excludeTextLabelsInRaster and pair atmospheric plate with deterministic Chart Spec backed by CLM-04.',
          basis: 'simulated-agent-assessment',
        },
        {
          id: 'af-coord-02',
          specialistId: 'spec-coordinator',
          proposalId: 'prop-chart-separation-01',
          category: 'technical',
          severity: 'info',
          explanation:
            'Proposed 5-operation GraphPatch passes DAG, typed port, cardinality, and workspace isolation checks.',
          evidenceRefs: [scene04Ref],
          basis: 'deterministic-validation',
        },
      ],
      alternatives: [
        {
          id: 'alt-minimalist-mg',
          title: 'Pure Motion Graphics Template Only (Zero Diffusion)',
          rationale:
            'Use Templates V7 Explainer Data Callout without any ComfyUI background plate.',
          tradeoff: 'Zero GPU spend, but loses cinematic observatory continuity with Shot 01.',
        },
        {
          id: 'alt-doc-plate-split',
          title: 'Recommended Hybrid: Clean Atmospheric Plate + Deterministic Axis Spec',
          rationale:
            'Preserves visual continuity with Shot 01 while locking factual data to CLM-04.',
          tradeoff: 'Adds 2 deterministic local nodes; zero extra LLM or GPU calls.',
        },
      ],
      estimatedAdditionalModelCalls: 0,
      estimatedAdditionalMediaRuns: 0,
      status: 'validated',
    },
    {
      id: 'prop-rejected-cloud-02',
      sessionId: 'cs-scene04-01',
      title: 'Rejected Alternative — Unbounded Cloud 60fps Video Render',
      summary: 'Previously rejected proposal that requested external cloud execution.',
      expectedBenefit: 'Higher frame-rate motion.',
      baseWorkflowRevisionId: 'wf-scene04-rev-1',
      contextRefs: [scene04Ref],
      graphPatch: [],
      findings: [
        {
          id: 'af-policy-block-01',
          specialistId: 'spec-coordinator',
          proposalId: 'prop-rejected-cloud-02',
          category: 'resource',
          severity: 'blocking',
          explanation: 'Blocked by Personal Private Edition policy (allowCloudExecution: false).',
          evidenceRefs: [],
          basis: 'deterministic-validation',
        },
      ],
      alternatives: [],
      estimatedAdditionalModelCalls: 4,
      estimatedAdditionalMediaRuns: 3,
      status: 'rejected',
    },
  ];

  const budgetLedger: BudgetLedger = {
    id: 'BDG-SESSION-SCENE04',
    revisionId: 'rev-1',
    policyRef: {
      entityId: DEFAULT_MVP_AGENT_POLICY.id,
      revisionId: DEFAULT_MVP_AGENT_POLICY.revisionId,
    },
    llmInputTokens: 5400,
    llmOutputTokens: 2100,
    modelCalls: 2,
    toolCalls: 4,
    councilReviewRounds: 1,
    generationAttempts: 1,
    reasoningDurationMs: 14200,
    mediaProcessingDurationMs: 18500,
    estimatedProviderSpendUsd: 0.24,
    gpuResourceClassRequired: 'local-vram-12gb',
    simulation: true,
  };

  const plans: ExecutionPlan[] = [
    {
      id: 'plan-scene04-rev2-full',
      workflowRevisionId: primaryRevId,
      workspaceId: 'VAS',
      projectId: 'valley',
      scope: { kind: 'entire-workflow' },
      contextSnapshotId: 'ctx-snap-scn04-v1',
      policyRevisionId: DEFAULT_MVP_AGENT_POLICY.revisionId,
      runtimeCapabilityRefs: [
        { entityId: 'rt-vas-local', revisionId: 'rev-1' },
        { entityId: 'rt-skill-adapter', revisionId: 'rev-1' },
        { entityId: 'rt-comfyui-subgraph', revisionId: 'rev-1' },
      ],
      nodeIds: primaryNodes.map((n) => n.id),
      dependencyRefs: [scene04Ref, block04Ref, shot02Ref, brandRef],
      temporalBindingIds: ['tb-scn04-shot01', 'tb-scn04-shot02', 'tb-scn04-shot03'],
      estimatedBudgetRef: { entityId: budgetLedger.id, revisionId: budgetLedger.revisionId },
      requestedPermissionIds: [
        'perm-read-context',
        'perm-stage-proposal',
        'perm-candidate-stage',
        'perm-gpu-local',
        'perm-human-review',
        'perm-propose-library-write',
        'perm-bind-temporal',
        'perm-propose-studio-handoff',
      ],
      approvalRequirementIds: ['req-exec-plan-scene04-rev2-full'],
      sideEffectSummary: [
        'Stage Candidate Artifact: candidate-write',
        'Library Registration Proposal: owner-write-request',
        'Studio Handoff Proposal: owner-write-request',
      ],
      idempotencyKey: 'idem-wf-scene04-rev-2-full',
      simulation: true,
    },
  ];

  // Three Independent Approval Gates (Section 26)
  const approvals: ApprovalRecord[] = [
    {
      id: 'app-gate2-exec-01',
      kind: 'execution',
      workspaceId: 'VAS',
      projectId: 'valley',
      subjectId: 'plan-scene04-rev2-full',
      subjectRevisionId: primaryRevId,
      contextSnapshotId: 'ctx-snap-scn04-v1',
      policyRevisionId: DEFAULT_MVP_AGENT_POLICY.revisionId,
      readinessReceiptRef: { entityId: 'GATE-RDY-EP04', revisionId: 'rev-1' },
      reviewer: 'Dr. Musab (Science Producer)',
      decision: 'approved',
      rationale: 'Authorized local simulation of Scene 04 candidate generation (Gate 2 only).',
      decidedAt: '2026-11-28T08:10:00Z',
      simulation: true,
    },
    {
      id: 'app-gate3-reg-shot01',
      kind: 'artifact-registration',
      workspaceId: 'VAS',
      projectId: 'valley',
      subjectId: 'cand-shot01-approved',
      subjectRevisionId: 'wf-scene04-rev-1',
      contextSnapshotId: 'ctx-snap-scn04-v1',
      policyRevisionId: DEFAULT_MVP_AGENT_POLICY.revisionId,
      reviewer: 'Dr. Musab (Science Producer)',
      decision: 'approved',
      rationale: 'Approved Shot 01 observatory desk plate for Library registration.',
      decidedAt: '2026-11-27T19:00:00Z',
      simulation: true,
    },
  ];

  // Runs covering all required governance states (Sections 29–32)
  const runs: WorkflowRun[] = [
    {
      id: 'RUN-101',
      planId: 'plan-scene04-rev2-full',
      workflowId: 'wf-scene04-sci-explainer',
      workflowRevisionId: primaryRevId,
      workspaceId: 'VAS',
      projectId: 'valley',
      authorizationId: 'app-gate2-exec-01',
      scopeLabel: 'Run A — Candidate Generation (Scene 04 · Shot 02)',
      status: 'completed',
      externalJobStatus: 'completed',
      providerJobId: 'comfy-job-8841',
      idempotencyKey: 'idem-run-101',
      simulatedDurationMs: 18500,
      createdAt: '2026-11-28T08:15:00Z',
      simulation: true,
    },
    {
      id: 'RUN-102',
      planId: 'plan-scene04-rev2-full',
      workflowId: 'wf-scene04-sci-explainer',
      workflowRevisionId: primaryRevId,
      workspaceId: 'VAS',
      projectId: 'valley',
      authorizationId: 'app-gate2-exec-01',
      scopeLabel: 'Failed Attempt — Missing ControlNet Checkpoint',
      status: 'failed',
      externalJobStatus: 'failed',
      providerJobId: 'comfy-job-8830',
      simulatedDurationMs: 4200,
      createdAt: '2026-11-28T07:50:00Z',
      simulation: true,
    },
    {
      id: 'RUN-103',
      planId: 'plan-scene04-rev2-full',
      workflowId: 'wf-scene04-sci-explainer',
      workflowRevisionId: primaryRevId,
      workspaceId: 'VAS',
      projectId: 'valley',
      authorizationId: 'app-gate2-exec-01',
      scopeLabel: 'Confirmed Cancellation — Local Adapter Stop',
      status: 'cancelled',
      externalJobStatus: 'cancel-confirmed',
      providerJobId: 'vas-job-8821',
      simulatedDurationMs: 3100,
      createdAt: '2026-11-28T07:30:00Z',
      simulation: true,
    },
    {
      id: 'RUN-104',
      planId: 'plan-scene04-rev2-full',
      workflowId: 'wf-scene04-sci-explainer',
      workflowRevisionId: primaryRevId,
      workspaceId: 'VAS',
      projectId: 'valley',
      authorizationId: 'app-gate2-exec-01',
      scopeLabel: 'Best-Effort Cancel — External ComfyUI Job Still Active',
      status: 'cancel-requested',
      externalJobStatus: 'active',
      providerJobId: 'comfy-job-8835',
      simulatedDurationMs: 9400,
      createdAt: '2026-11-28T07:40:00Z',
      simulation: true,
    },
    {
      id: 'RUN-105',
      planId: 'plan-scene04-rev2-full',
      workflowId: 'wf-scene04-sci-explainer',
      workflowRevisionId: primaryRevId,
      workspaceId: 'VAS',
      projectId: 'valley',
      authorizationId: 'app-gate2-exec-01',
      scopeLabel: 'Uncertain Outcome — Worker Heartbeat Lost',
      status: 'unknown-outcome',
      externalJobStatus: 'unknown',
      providerJobId: 'nt-worker-4402',
      simulatedDurationMs: 15000,
      createdAt: '2026-11-28T07:10:00Z',
      simulation: true,
    },
    {
      id: 'RUN-106',
      planId: 'plan-scene04-rev2-full',
      workflowId: 'wf-scene04-sci-explainer',
      workflowRevisionId: primaryRevId,
      workspaceId: 'VAS',
      projectId: 'valley',
      authorizationId: 'app-gate2-exec-01',
      scopeLabel: 'Completed After Cancel — Late Artifact Quarantined',
      status: 'completed-after-cancel',
      externalJobStatus: 'completed',
      providerJobId: 'comfy-job-8839',
      simulatedDurationMs: 21300,
      createdAt: '2026-11-28T08:02:00Z',
      simulation: true,
    },
  ];

  const attempts: NodeAttemptRecord[] = [
    {
      attemptId: 'att-101-prompt',
      runId: 'RUN-101',
      nodeId: 'n-prompt-compile',
      state: 'completed',
      providerJobId: 'skill-mock-01',
      outputCandidateIds: [],
      startedAt: '2026-11-28T08:15:01Z',
      completedAt: '2026-11-28T08:15:04Z',
    },
    {
      attemptId: 'att-101-comfy',
      runId: 'RUN-101',
      nodeId: 'n-comfy-gen',
      state: 'completed',
      providerJobId: 'comfy-job-8841',
      outputCandidateIds: ['cand-04-doc-real', 'cand-04-sci-illus', 'cand-04-min-motion'],
      startedAt: '2026-11-28T08:15:05Z',
      completedAt: '2026-11-28T08:15:18Z',
    },
    {
      attemptId: 'att-102-comfy-fail',
      runId: 'RUN-102',
      nodeId: 'n-comfy-gen',
      state: 'failed',
      providerJobId: 'comfy-job-8830',
      outputCandidateIds: [],
      errorCode: 'ERR_COMFY_MODEL_MISSING',
      errorMessage: 'Simulated missing ControlNet depth checkpoint MDL-CONTROLNET-DEPTH@v1.1.',
      startedAt: '2026-11-28T07:50:01Z',
      completedAt: '2026-11-28T07:50:04Z',
    },
    {
      attemptId: 'att-106-late',
      runId: 'RUN-106',
      nodeId: 'n-comfy-gen',
      state: 'completed',
      providerJobId: 'comfy-job-8839',
      outputCandidateIds: ['cand-04-late-quarantined'],
      startedAt: '2026-11-28T08:02:01Z',
      completedAt: '2026-11-28T08:02:21Z',
    },
  ];

  const runEvents: Record<ID, RunEventEnvelope[]> = {
    'RUN-101': [
      {
        eventId: 'ev-101-1',
        sequence: 1,
        timestamp: '2026-11-28T08:15:00Z',
        event: { kind: 'run-started', runId: 'RUN-101' },
        simulation: true,
      },
      {
        eventId: 'ev-101-2',
        sequence: 2,
        timestamp: '2026-11-28T08:15:01Z',
        event: {
          kind: 'node-started',
          runId: 'RUN-101',
          nodeId: 'n-prompt-compile',
          attemptId: 'att-101-prompt',
        },
        simulation: true,
      },
      {
        eventId: 'ev-101-3',
        sequence: 3,
        timestamp: '2026-11-28T08:15:04Z',
        event: {
          kind: 'node-completed',
          runId: 'RUN-101',
          nodeId: 'n-prompt-compile',
          attemptId: 'att-101-prompt',
          outputRefs: ['brief-scn04-v2'],
        },
        simulation: true,
      },
      {
        eventId: 'ev-101-4',
        sequence: 4,
        timestamp: '2026-11-28T08:15:05Z',
        event: {
          kind: 'node-started',
          runId: 'RUN-101',
          nodeId: 'n-comfy-gen',
          attemptId: 'att-101-comfy',
        },
        simulation: true,
      },
      {
        eventId: 'ev-101-5',
        sequence: 5,
        timestamp: '2026-11-28T08:15:15Z',
        event: { kind: 'external-status-changed', runId: 'RUN-101', status: 'completed' },
        simulation: true,
      },
      {
        eventId: 'ev-101-6',
        sequence: 6,
        timestamp: '2026-11-28T08:15:16Z',
        event: {
          kind: 'node-completed',
          runId: 'RUN-101',
          nodeId: 'n-comfy-gen',
          attemptId: 'att-101-comfy',
          outputRefs: ['cand-04-doc-real', 'cand-04-sci-illus', 'cand-04-min-motion'],
        },
        simulation: true,
      },
      {
        eventId: 'ev-101-7',
        sequence: 7,
        timestamp: '2026-11-28T08:15:17Z',
        event: { kind: 'artifact-staged', runId: 'RUN-101', candidateId: 'cand-04-doc-real' },
        simulation: true,
      },
      {
        eventId: 'ev-101-8',
        sequence: 8,
        timestamp: '2026-11-28T08:15:17Z',
        event: { kind: 'artifact-staged', runId: 'RUN-101', candidateId: 'cand-04-sci-illus' },
        simulation: true,
      },
      {
        eventId: 'ev-101-9',
        sequence: 9,
        timestamp: '2026-11-28T08:15:18Z',
        event: { kind: 'artifact-staged', runId: 'RUN-101', candidateId: 'cand-04-min-motion' },
        simulation: true,
      },
      {
        eventId: 'ev-101-10',
        sequence: 10,
        timestamp: '2026-11-28T08:15:19Z',
        event: { kind: 'run-finished', runId: 'RUN-101', status: 'completed' },
        simulation: true,
      },
    ],
    'RUN-102': [
      {
        eventId: 'ev-102-1',
        sequence: 1,
        timestamp: '2026-11-28T07:50:00Z',
        event: { kind: 'run-started', runId: 'RUN-102' },
        simulation: true,
      },
      {
        eventId: 'ev-102-2',
        sequence: 2,
        timestamp: '2026-11-28T07:50:01Z',
        event: {
          kind: 'node-started',
          runId: 'RUN-102',
          nodeId: 'n-comfy-gen',
          attemptId: 'att-102-comfy-fail',
        },
        simulation: true,
      },
      {
        eventId: 'ev-102-3',
        sequence: 3,
        timestamp: '2026-11-28T07:50:04Z',
        event: {
          kind: 'node-failed',
          runId: 'RUN-102',
          nodeId: 'n-comfy-gen',
          attemptId: 'att-102-comfy-fail',
          errorCode: 'ERR_COMFY_MODEL_MISSING',
          message: 'Simulated missing ControlNet depth checkpoint MDL-CONTROLNET-DEPTH@v1.1.',
        },
        simulation: true,
      },
      {
        eventId: 'ev-102-4',
        sequence: 4,
        timestamp: '2026-11-28T07:50:05Z',
        event: { kind: 'run-finished', runId: 'RUN-102', status: 'failed' },
        simulation: true,
      },
    ],
    'RUN-104': [
      {
        eventId: 'ev-104-1',
        sequence: 1,
        timestamp: '2026-11-28T07:40:00Z',
        event: { kind: 'run-started', runId: 'RUN-104' },
        simulation: true,
      },
      {
        eventId: 'ev-104-2',
        sequence: 2,
        timestamp: '2026-11-28T07:40:03Z',
        event: { kind: 'external-status-changed', runId: 'RUN-104', status: 'active' },
        simulation: true,
      },
      {
        eventId: 'ev-104-3',
        sequence: 3,
        timestamp: '2026-11-28T07:40:09Z',
        event: { kind: 'cancellation-requested', runId: 'RUN-104' },
        simulation: true,
      },
    ],
    'RUN-106': [
      {
        eventId: 'ev-106-1',
        sequence: 1,
        timestamp: '2026-11-28T08:02:00Z',
        event: { kind: 'run-started', runId: 'RUN-106' },
        simulation: true,
      },
      {
        eventId: 'ev-106-2',
        sequence: 2,
        timestamp: '2026-11-28T08:02:08Z',
        event: { kind: 'cancellation-requested', runId: 'RUN-106' },
        simulation: true,
      },
      {
        eventId: 'ev-106-3',
        sequence: 3,
        timestamp: '2026-11-28T08:02:19Z',
        event: { kind: 'external-status-changed', runId: 'RUN-106', status: 'completed' },
        simulation: true,
      },
      {
        eventId: 'ev-106-4',
        sequence: 4,
        timestamp: '2026-11-28T08:02:20Z',
        event: {
          kind: 'artifact-staged',
          runId: 'RUN-106',
          candidateId: 'cand-04-late-quarantined',
        },
        simulation: true,
      },
      {
        eventId: 'ev-106-5',
        sequence: 5,
        timestamp: '2026-11-28T08:02:21Z',
        event: { kind: 'run-finished', runId: 'RUN-106', status: 'completed-after-cancel' },
        simulation: true,
      },
    ],
  };

  // Creative Branches & Candidate Artifacts (Sections 33, 36, 37)
  const branches: CreativeBranchRecord[] = [
    {
      id: 'br-doc-realism',
      workflowId: 'wf-scene04-sci-explainer',
      baseWorkflowRevisionId: primaryRevId,
      title: 'Branch A — Documentary Realism',
      objective:
        'Twilight observatory glass & illuminated ice core with clean negative space for chart.',
      sceneRef: scene04Ref,
      parameterOverrides: [
        { key: 'stylePreset', value: { kind: 'enum', value: 'documentary-realism' } },
        { key: 'seed', value: { kind: 'number', value: 408192 } },
      ],
      candidateIds: ['cand-04-doc-real'],
      simulatedAttempts: 1,
      simulatedMediaCostUsd: 0.08,
    },
    {
      id: 'br-sci-illustration',
      workflowId: 'wf-scene04-sci-explainer',
      baseWorkflowRevisionId: primaryRevId,
      title: 'Branch B — Scientific Illustration',
      objective: 'Cross-section diagram aesthetic emphasizing trapped gas bubbles.',
      sceneRef: scene04Ref,
      parameterOverrides: [
        { key: 'stylePreset', value: { kind: 'enum', value: 'scientific-illustration' } },
        { key: 'seed', value: { kind: 'number', value: 519204 } },
      ],
      candidateIds: ['cand-04-sci-illus'],
      simulatedAttempts: 1,
      simulatedMediaCostUsd: 0.08,
    },
    {
      id: 'br-min-motion',
      workflowId: 'wf-scene04-sci-explainer',
      baseWorkflowRevisionId: primaryRevId,
      title: 'Branch C — Minimalist Motion Graphics Plate',
      objective: 'Dark slate textured grid backing high-contrast vector callout.',
      sceneRef: scene04Ref,
      parameterOverrides: [
        { key: 'stylePreset', value: { kind: 'enum', value: 'minimalist-motion-graphics' } },
        { key: 'seed', value: { kind: 'number', value: 620991 } },
      ],
      candidateIds: ['cand-04-min-motion'],
      simulatedAttempts: 1,
      simulatedMediaCostUsd: 0.08,
    },
  ];

  const candidates: CandidateArtifactRecord[] = [
    {
      id: 'cand-shot01-approved',
      label: 'Artifact A — Shot 01 Wide Observatory Desk',
      branchId: 'br-doc-realism',
      approachTitle: 'Documentary Realism (Shot 01)',
      artifactRef: {
        kind: 'candidate',
        candidateId: 'cand-shot01-approved',
        mediaType: 'image',
        stagingRef: 'stage://valley/scn04/shot01/plate-a',
        sizeBytes: 4_820_000,
        previewRef: '/images/reference-1.png',
      },
      context: {
        workspaceId: 'VAS',
        projectId: 'valley',
        workflowRevisionId: 'wf-scene04-rev-1',
        runId: 'RUN-098-HIST',
        nodeId: 'n-comfy-gen',
        attemptId: 'att-098-1',
        variantId: 'var-shot01-a',
        contextSnapshotId: 'ctx-snap-scn04-v1',
        sceneRef: scene04Ref,
        shotRef: shot01Ref,
      },
      sourceAssetRefs: [],
      subgraphRef: { entityId: 'sg-comfy-scene-plate', revisionId: 'rev-2' },
      skillRef: { entityId: 'scene-prompt-packager-skill', revisionId: 'snapshot-2026-09-07' },
      runtimeDescriptorId: 'rt-comfyui-subgraph',
      parametersSnapshot: [{ key: 'seed', value: { kind: 'number', value: 301112 } }],
      seed: 301112,
      rightsRef: brandRef,
      freshness: 'current',
      reviewStatus: 'approved',
      quarantinedLateArrival: false,
      reviewerNotes: 'Approved & registered in Library for Shot 01.',
      rubric: [
        {
          criterion: 'scene-relevance',
          status: 'pass',
          basis: 'Matches Shot 01 wide framing spec.',
        },
        {
          criterion: 'brand-compatibility',
          status: 'pass',
          basis: 'Matches BP-CLIMATE@rev-2 slate/teal.',
        },
      ],
      registeredAssetRef: {
        kind: 'registered-asset',
        assetId: 'LIB-ASSET-SCN04-SH01',
        assetVersionId: 'v1.0',
        mediaType: 'image',
      },
      createdAt: '2026-11-27T18:50:00Z',
    },
    {
      id: 'cand-04-doc-real',
      label: 'Artifact B1 — Shot 02 Documentary Ice-Core Plate',
      branchId: 'br-doc-realism',
      approachTitle: 'Documentary Realism (Shot 02)',
      artifactRef: {
        kind: 'candidate',
        candidateId: 'cand-04-doc-real',
        mediaType: 'image',
        stagingRef: 'stage://valley/scn04/shot02/cand-b1',
        sizeBytes: 5_140_000,
        previewRef: '/images/reference-4.png',
      },
      context: {
        workspaceId: 'VAS',
        projectId: 'valley',
        workflowRevisionId: primaryRevId,
        runId: 'RUN-101',
        nodeId: 'n-comfy-gen',
        attemptId: 'att-101-comfy',
        variantId: 'var-doc-real',
        contextSnapshotId: 'ctx-snap-scn04-v1',
        sceneRef: scene04Ref,
        shotRef: shot02Ref,
      },
      sourceAssetRefs: [libVideoRef],
      subgraphRef: { entityId: 'sg-comfy-scene-plate', revisionId: 'rev-2' },
      skillRef: { entityId: 'scene-prompt-packager-skill', revisionId: 'snapshot-2026-09-07' },
      runtimeDescriptorId: 'rt-comfyui-subgraph',
      parametersSnapshot: [
        { key: 'stylePreset', value: { kind: 'enum', value: 'documentary-realism' } },
        { key: 'seed', value: { kind: 'number', value: 408192 } },
      ],
      seed: 408192,
      rightsRef: brandRef,
      freshness: 'current',
      reviewStatus: 'pending',
      quarantinedLateArrival: false,
      reviewerNotes: 'Strong negative space on right for deterministic CLM-04 axis overlay.',
      rubric: [
        {
          criterion: 'scene-relevance',
          status: 'pass',
          basis: 'Directly supports Script Block 04.02.',
        },
        {
          criterion: 'intent-alignment',
          status: 'pass',
          basis: 'Clean right-hand safe zone for chart.',
        },
        {
          criterion: 'continuity',
          status: 'pass',
          basis: 'Matches Shot 01 observatory desk palette.',
        },
        {
          criterion: 'brand-compatibility',
          status: 'pass',
          basis: 'Verified against BP-CLIMATE@rev-2.',
        },
        {
          criterion: 'rights-clearance',
          status: 'review-needed',
          basis: 'Requires Gate 3 human sign-off.',
        },
      ],
      createdAt: '2026-11-28T08:15:17Z',
    },
    {
      id: 'cand-04-sci-illus',
      label: 'Artifact B2 — Shot 02 Cross-Section Illustration',
      branchId: 'br-sci-illustration',
      approachTitle: 'Scientific Illustration (Shot 02)',
      artifactRef: {
        kind: 'candidate',
        candidateId: 'cand-04-sci-illus',
        mediaType: 'image',
        stagingRef: 'stage://valley/scn04/shot02/cand-b2',
        sizeBytes: 4_610_000,
        previewRef: '/images/reference-8.png',
      },
      context: {
        workspaceId: 'VAS',
        projectId: 'valley',
        workflowRevisionId: primaryRevId,
        runId: 'RUN-101',
        nodeId: 'n-comfy-gen',
        attemptId: 'att-101-comfy',
        variantId: 'var-sci-illus',
        contextSnapshotId: 'ctx-snap-scn04-v1',
        sceneRef: scene04Ref,
        shotRef: shot02Ref,
      },
      sourceAssetRefs: [],
      subgraphRef: { entityId: 'sg-comfy-scene-plate', revisionId: 'rev-2' },
      skillRef: { entityId: 'scene-prompt-packager-skill', revisionId: 'snapshot-2026-09-07' },
      runtimeDescriptorId: 'rt-comfyui-subgraph',
      parametersSnapshot: [
        { key: 'stylePreset', value: { kind: 'enum', value: 'scientific-illustration' } },
        { key: 'seed', value: { kind: 'number', value: 519204 } },
      ],
      seed: 519204,
      rightsRef: brandRef,
      freshness: 'current',
      reviewStatus: 'pending',
      quarantinedLateArrival: false,
      reviewerNotes:
        'Contains synthetic pseudo-labels in ice strata; review against Critic warning.',
      rubric: [
        { criterion: 'scene-relevance', status: 'pass', basis: 'Clear ice-bubble detail.' },
        {
          criterion: 'technical-suitability',
          status: 'review-needed',
          basis: 'Contains faint raster text artifacts flagged by Creative Critic.',
        },
        {
          criterion: 'continuity',
          status: 'review-needed',
          basis: 'Shifts away from live-action desk tone.',
        },
      ],
      createdAt: '2026-11-28T08:15:17Z',
    },
    {
      id: 'cand-04-min-motion',
      label: 'Artifact B3 — Shot 02 Minimalist Slate Grid',
      branchId: 'br-min-motion',
      approachTitle: 'Minimalist Motion Graphics (Shot 02)',
      artifactRef: {
        kind: 'candidate',
        candidateId: 'cand-04-min-motion',
        mediaType: 'image',
        stagingRef: 'stage://valley/scn04/shot02/cand-b3',
        sizeBytes: 3_190_000,
        previewRef: '/images/reference-12.png',
      },
      context: {
        workspaceId: 'VAS',
        projectId: 'valley',
        workflowRevisionId: primaryRevId,
        runId: 'RUN-101',
        nodeId: 'n-comfy-gen',
        attemptId: 'att-101-comfy',
        variantId: 'var-min-motion',
        contextSnapshotId: 'ctx-snap-scn04-v1',
        sceneRef: scene04Ref,
        shotRef: shot02Ref,
      },
      sourceAssetRefs: [],
      subgraphRef: { entityId: 'sg-comfy-scene-plate', revisionId: 'rev-2' },
      runtimeDescriptorId: 'rt-comfyui-subgraph',
      parametersSnapshot: [
        { key: 'stylePreset', value: { kind: 'enum', value: 'minimalist-motion-graphics' } },
        { key: 'seed', value: { kind: 'number', value: 620991 } },
      ],
      seed: 620991,
      rightsRef: brandRef,
      freshness: 'current',
      reviewStatus: 'pending',
      quarantinedLateArrival: false,
      reviewerNotes: 'Ultra-clean backdrop, though slightly abstract.',
      rubric: [
        {
          criterion: 'brand-compatibility',
          status: 'pass',
          basis: 'Exact match with VAS Slate palette.',
        },
        { criterion: 'intent-alignment', status: 'pass', basis: 'Zero raster text distraction.' },
      ],
      createdAt: '2026-11-28T08:15:18Z',
    },
    {
      id: 'cand-shot03-approved',
      label: 'Artifact C — Shot 03 Synthesis Resolution Frame',
      branchId: 'br-doc-realism',
      approachTitle: 'Documentary Realism (Shot 03)',
      artifactRef: {
        kind: 'candidate',
        candidateId: 'cand-shot03-approved',
        mediaType: 'image',
        stagingRef: 'stage://valley/scn04/shot03/plate-c',
        sizeBytes: 4_950_000,
        previewRef: '/images/reference-6.png',
      },
      context: {
        workspaceId: 'VAS',
        projectId: 'valley',
        workflowRevisionId: 'wf-scene04-rev-1',
        runId: 'RUN-099-HIST',
        nodeId: 'n-comfy-gen',
        attemptId: 'att-099-1',
        variantId: 'var-shot03-c',
        contextSnapshotId: 'ctx-snap-scn04-v1',
        sceneRef: scene04Ref,
        shotRef: shot03Ref,
      },
      sourceAssetRefs: [],
      subgraphRef: { entityId: 'sg-comfy-scene-plate', revisionId: 'rev-2' },
      runtimeDescriptorId: 'rt-comfyui-subgraph',
      parametersSnapshot: [{ key: 'seed', value: { kind: 'number', value: 777103 } }],
      seed: 777103,
      rightsRef: brandRef,
      freshness: 'current',
      reviewStatus: 'approved',
      quarantinedLateArrival: false,
      reviewerNotes: 'Approved & registered in Library for Shot 03.',
      rubric: [
        { criterion: 'continuity', status: 'pass', basis: 'Resolves Scene 04 visual arc cleanly.' },
      ],
      registeredAssetRef: {
        kind: 'registered-asset',
        assetId: 'LIB-ASSET-SCN04-SH03',
        assetVersionId: 'v1.0',
        mediaType: 'image',
      },
      createdAt: '2026-11-27T19:20:00Z',
    },
    {
      id: 'cand-04-late-quarantined',
      label: 'Late Candidate Q1 — Arrived After Cancel (Quarantined)',
      branchId: 'br-doc-realism',
      approachTitle: 'Completed After Cancel (RUN-106)',
      artifactRef: {
        kind: 'candidate',
        candidateId: 'cand-04-late-quarantined',
        mediaType: 'image',
        stagingRef: 'stage://valley/scn04/quarantine/late-q1',
        sizeBytes: 5_010_000,
        previewRef: '/images/reference-14.png',
      },
      context: {
        workspaceId: 'VAS',
        projectId: 'valley',
        workflowRevisionId: primaryRevId,
        runId: 'RUN-106',
        nodeId: 'n-comfy-gen',
        attemptId: 'att-106-late',
        variantId: 'var-late-q1',
        contextSnapshotId: 'ctx-snap-scn04-v1',
        sceneRef: scene04Ref,
        shotRef: shot02Ref,
      },
      sourceAssetRefs: [],
      subgraphRef: { entityId: 'sg-comfy-scene-plate', revisionId: 'rev-2' },
      runtimeDescriptorId: 'rt-comfyui-subgraph',
      parametersSnapshot: [{ key: 'seed', value: { kind: 'number', value: 408199 } }],
      seed: 408199,
      rightsRef: brandRef,
      freshness: 'current',
      reviewStatus: 'pending',
      quarantinedLateArrival: true,
      reviewerNotes: 'Arrived from ComfyUI worker after cancellation request; held in quarantine.',
      rubric: [
        {
          criterion: 'rights-clearance',
          status: 'review-needed',
          basis: 'Late arrival after cancel — requires explicit disposition before review.',
        },
      ],
      createdAt: '2026-11-28T08:02:20Z',
    },
  ];

  const temporalBindings: TemporalBinding[] = [
    {
      id: 'tb-scn04-shot01',
      workspaceId: 'VAS',
      projectId: 'valley',
      workflowRevisionId: primaryRevId,
      candidateArtifactId: 'cand-shot01-approved',
      registeredAssetRef: {
        kind: 'registered-asset',
        assetId: 'LIB-ASSET-SCN04-SH01',
        assetVersionId: 'v1.0',
        mediaType: 'image',
      },
      runId: 'RUN-098-HIST',
      target: { kind: 'shot', shotRef: shot01Ref },
      label: 'Scene 04 · Shot 01 (00:00–00:12) — Artifact A',
      status: 'current',
    },
    {
      id: 'tb-scn04-shot02',
      workspaceId: 'VAS',
      projectId: 'valley',
      workflowRevisionId: primaryRevId,
      nodeId: 'n-temporal-bind',
      candidateArtifactId: 'cand-04-doc-real',
      runId: 'RUN-101',
      target: { kind: 'shot', shotRef: shot02Ref },
      label: 'Scene 04 · Shot 02 (00:12–00:28) — Artifact B1 (Pending Gate 3)',
      status: 'current',
    },
    {
      id: 'tb-scn04-shot03',
      workspaceId: 'VAS',
      projectId: 'valley',
      workflowRevisionId: primaryRevId,
      candidateArtifactId: 'cand-shot03-approved',
      registeredAssetRef: {
        kind: 'registered-asset',
        assetId: 'LIB-ASSET-SCN04-SH03',
        assetVersionId: 'v1.0',
        mediaType: 'image',
      },
      runId: 'RUN-099-HIST',
      target: { kind: 'shot', shotRef: shot03Ref },
      label: 'Scene 04 · Shot 03 (00:28–00:42) — Artifact C',
      status: 'current',
    },
  ];

  const registrationProposals: LibraryRegistrationProposal[] = [
    {
      id: 'reg-prop-cand-shot01-approved',
      workspaceId: 'VAS',
      projectId: 'valley',
      candidateId: 'cand-shot01-approved',
      workflowRevisionId: 'wf-scene04-rev-1',
      runId: 'RUN-098-HIST',
      approvalId: 'app-gate3-reg-shot01',
      proposedDisplayName: 'Artifact A — Shot 01 Wide Observatory Desk',
      mediaType: 'image',
      provenanceSummary: 'Workflow wf-scene04-rev-1 · Run RUN-098-HIST · Attempt att-098-1',
      rightsRef: brandRef,
      status: 'simulated-registered',
      registeredAssetRef: {
        kind: 'registered-asset',
        assetId: 'LIB-ASSET-SCN04-SH01',
        assetVersionId: 'v1.0',
        mediaType: 'image',
      },
      simulation: true,
    },
  ];

  const handoffPreviews: StudioHandoffPreview[] = [
    {
      id: 'handoff-ep04-filmcraft-01',
      workspaceId: 'VAS',
      projectId: 'valley',
      workflowRevisionId: primaryRevId,
      targetProviderId: 'filmcraft-pro',
      targetDocumentRef: {
        entityId: 'FC-PROJ-VALLEY-EP04',
        revisionId: 'tl-rev-4',
        workspaceId: 'VAS',
        projectId: 'valley',
        module: 'Studio',
      },
      approvedArtifactRefs: [
        {
          kind: 'registered-asset',
          assetId: 'LIB-ASSET-SCN04-SH01',
          assetVersionId: 'v1.0',
          mediaType: 'image',
        },
        {
          kind: 'registered-asset',
          assetId: 'LIB-ASSET-SCN04-SH03',
          assetVersionId: 'v1.0',
          mediaType: 'image',
        },
      ],
      temporalBindingIds: ['tb-scn04-shot01', 'tb-scn04-shot03'],
      requestedOperation: 'prepare-editor-package',
      requiredCapabilityIds: ['cib-manifest-v1', 'versioned-asset-import', 'temporal-marker-read'],
      approvalIds: ['app-gate3-reg-shot01'],
      reviewNotes:
        'Shot 01 & Shot 03 registered assets ready for FilmCraft CIB import; Shot 02 awaits Gate 3 selection.',
      blockingReasons: [],
      status: 'reviewed',
      simulation: true,
    },
  ];

  return {
    policy: { ...DEFAULT_MVP_AGENT_POLICY },
    budgetLedger,
    entities,
    workflows,
    revisions: [primaryRev1, primaryRev2, motionRev, diagRev, vsaRev],
    layouts,
    recipes,
    sessions,
    proposals,
    approvals,
    plans,
    runs,
    attempts,
    runEvents,
    candidates,
    branches,
    registrationProposals,
    temporalBindings,
    handoffPreviews,
  };
}

/**
 * Deterministic performance evaluation graph generator (25, 100, or 300 nodes — Section 48).
 * Produces valid typed DAG chains for testing validation and Canvas rendering responsiveness.
 */
export function generateBenchmarkGraph(
  nodeCount: 25 | 100 | 300,
  workspaceId: ID = 'VAS',
  projectId: ID = 'valley',
): { revision: WorkflowRevision; layout: GraphLayoutRevision } {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const nodeLayouts: NodeLayout[] = [];

  const scope = createProductionEntities().filter(
    (e) => e.workspaceId === workspaceId && e.projectId === projectId,
  );
  const sceneRef = scope.find((e) => e.entityType === 'scene')?.ref;
  const blockRef = scope.find((e) => e.entityType === 'block')?.ref;
  if (!sceneRef || !blockRef)
    throw Error('The benchmark fixture requires a scene and script block in this project.');
  const suffix =
    workspaceId === 'VAS' && projectId === 'valley'
      ? ''
      : ':' + encodeURIComponent(workspaceId) + ':' + encodeURIComponent(projectId);
  const workflowId = `wf-bench-${nodeCount}${suffix}`;

  for (let i = 0; i < nodeCount; i++) {
    const col = i % 10;
    const row = Math.floor(i / 10);
    const id = `bench-n-${i}`;

    if (i % 5 === 0) {
      nodes.push({
        id,
        definitionId: 'def-context-script-block',
        definitionVersionId: 'v1.2',
        label: `Script Ref #${i + 1}`,
        parameters: [
          {
            key: 'entityRef',
            value: {
              kind: 'reference',
              value: blockRef,
            },
          },
        ],
        contextRefs: [sceneRef],
        enabled: true,
      });
    } else if (i % 5 === 1) {
      nodes.push({
        id,
        definitionId: 'def-skill-voice-brief',
        definitionVersionId: 'v1.0',
        label: `Voice Brief #${i + 1}`,
        parameters: [
          { key: 'languageTag', value: { kind: 'enum', value: 'en-US' } },
          { key: 'voiceDirection', value: { kind: 'text', value: 'Measured documentary tone' } },
        ],
        contextRefs: [sceneRef],
        enabled: true,
      });
      edges.push({
        id: `bench-e-${i}`,
        source: { nodeId: `bench-n-${i - 1}`, portId: 'out-narration-text' },
        target: { nodeId: id, portId: 'in-script-text' },
        kind: 'data',
      });
    } else if (i % 5 === 2) {
      nodes.push({
        id,
        definitionId: 'def-data-text-to-json',
        definitionVersionId: 'v1.0',
        label: `JSON Parse #${i + 1}`,
        parameters: [],
        contextRefs: [sceneRef],
        enabled: true,
      });
      edges.push({
        id: `bench-e-${i}`,
        source: { nodeId: `bench-n-${i - 1}`, portId: 'out-voice-brief' },
        target: { nodeId: id, portId: 'in-text' },
        kind: 'data',
      });
    } else if (i % 5 === 3) {
      nodes.push({
        id,
        definitionId: 'def-data-chart-spec',
        definitionVersionId: 'v1.0',
        label: `Chart Spec #${i + 1}`,
        parameters: [
          { key: 'chartTemplateId', value: { kind: 'text', value: 'TPL-BENCH' } },
          { key: 'axisVerifiedFromResearch', value: { kind: 'boolean', value: true } },
        ],
        contextRefs: [sceneRef],
        enabled: true,
      });
      edges.push({
        id: `bench-e-${i}`,
        source: { nodeId: `bench-n-${i - 1}`, portId: 'out-json' },
        target: { nodeId: id, portId: 'in-claim-data' },
        kind: 'data',
      });
    } else {
      nodes.push({
        id,
        definitionId: 'def-artifact-stage',
        definitionVersionId: 'v1.2',
        label: `Stage Artifact #${i + 1}`,
        parameters: [
          { key: 'stagingNamespace', value: { kind: 'text', value: `stage://bench/${i}` } },
        ],
        contextRefs: [sceneRef],
        enabled: true,
      });
      edges.push({
        id: `bench-e-${i}`,
        source: { nodeId: `bench-n-${i - 1}`, portId: 'out-chart-artifact' },
        target: { nodeId: id, portId: 'in-media' },
        kind: 'data',
      });
    }

    nodeLayouts.push({
      nodeId: id,
      x: 40 + col * 270,
      y: 40 + row * 165,
      collapsed: nodeCount >= 100,
    });
  }

  return {
    revision: {
      id: `${workflowId}-rev-1`,
      workflowId,
      workspaceId,
      projectId,
      schemaVersion: 'cw-v12.1',
      nodes,
      edges,
      contextRefs: [sceneRef],
      temporalBindingIds: [],
      policyRef: {
        entityId: DEFAULT_MVP_AGENT_POLICY.id,
        revisionId: DEFAULT_MVP_AGENT_POLICY.revisionId,
      },
      createdAt: '2026-11-28T09:00:00Z',
      summary: `Synthetic ${nodeCount}-node performance evaluation fixture.`,
    },
    layout: {
      id: `layout-bench-${nodeCount}${suffix}`,
      workflowId,
      nodeLayouts,
      viewport: { x: 16, y: 16, zoom: nodeCount === 300 ? 0.55 : 0.75 },
    },
  };
}

export interface SessionCreativeWorkflowsSeed {
  workspaceId: string;
  workspaceName: string;
  projectId: string;
  projectTitle: string;
}

export function createSessionCreativeWorkflowsDataset(seed: SessionCreativeWorkflowsSeed): {
  workspace: CreativeWorkspaceInfo;
  data: CreativeWorkflowsFixtureDataset;
} {
  const slug = seed.projectId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 28) || 'project';
  const wfId = `wf-${slug}-main`;
  const revId = `${wfId}-rev-1`;
  const layoutId = `layout-${wfId}-1`;
  const sceneEntityId = `SCN-${slug}-01`;
  const nowIso = '2026-12-22T00:00:00Z';

  const sceneRef = {
    entityId: sceneEntityId,
    revisionId: 'rev-1',
    workspaceId: seed.workspaceId,
    projectId: seed.projectId,
    module: 'Story Intelligence',
    entityType: 'scene' as const,
  };

  const brandRef = {
    entityId: `BP-${slug}`,
    revisionId: 'rev-1',
    workspaceId: seed.workspaceId,
    projectId: seed.projectId,
    module: 'Templates',
    entityType: 'brand-policy' as const,
  };

  const workspace: CreativeWorkspaceInfo = {
    id: seed.workspaceId,
    name: seed.workspaceName,
    projectId: seed.projectId,
    projectName: seed.projectTitle,
    seriesLabel: seed.workspaceName,
    episodeLabel: `${seed.projectTitle} · Scoped Graph`,
  };

  const entities: ProductionEntityRecord[] = [
    {
      ref: sceneRef,
      workspaceId: seed.workspaceId,
      projectId: seed.projectId,
      entityType: 'scene',
      title: `Scene 01 — ${seed.projectTitle}`,
      summary: `Canonical project scene reference for "${seed.projectTitle}" (${seed.workspaceName}).`,
      durationMs: 30000,
    },
    {
      ref: brandRef,
      workspaceId: seed.workspaceId,
      projectId: seed.projectId,
      entityType: 'brand-policy',
      title: `Workspace Rights & Brand Policy — ${seed.workspaceName}`,
      summary: `Scoped workspace rights & visual policy reference for "${seed.projectTitle}".`,
      rightsCleared: true,
    },
  ];

  const nodes: GraphNode[] = [
    {
      id: 'n-ctx-scene',
      definitionId: 'def-context-scene',
      definitionVersionId: 'v1.2',
      label: 'Project Scene Context',
      parameters: [
        { key: 'entityRef', value: { kind: 'reference', value: sceneRef } },
        {
          key: 'notes',
          value: { kind: 'text', value: `Scoped starter context for ${seed.projectTitle}.` },
        },
      ],
      contextRefs: [sceneRef],
      enabled: true,
    },
    {
      id: 'n-prompt-brief',
      definitionId: 'def-skill-prompt-compiler',
      definitionVersionId: 'v1.3',
      label: 'Scene Prompt Packager',
      parameters: [
        {
          key: 'visualIntent',
          value: {
            kind: 'text',
            value: `Compile visual execution brief for ${seed.projectTitle} using canonical project assets.`,
          },
        },
        { key: 'stylePreset', value: { kind: 'enum', value: 'documentary-realism' } },
        { key: 'excludeTextLabelsInRaster', value: { kind: 'boolean', value: true } },
      ],
      contextRefs: [sceneRef],
      enabled: true,
    },
    {
      id: 'n-plate-gen',
      definitionId: 'def-subgraph-comfy-keyframe',
      definitionVersionId: 'v2.1',
      label: 'Scene Plate Subgraph (Simulated)',
      parameters: [
        { key: 'aspectRatio', value: { kind: 'enum', value: '16:9' } },
        { key: 'steps', value: { kind: 'number', value: 24 } },
        { key: 'seed', value: { kind: 'number', value: 102400 } },
      ],
      contextRefs: [sceneRef],
      enabled: true,
      subgraphId: 'sg-comfy-scene-plate',
    },
    {
      id: 'n-stage-candidate',
      definitionId: 'def-artifact-stage',
      definitionVersionId: 'v1.2',
      label: 'Stage Candidate Artifact',
      parameters: [
        {
          key: 'stagingNamespace',
          value: { kind: 'text', value: `stage://${seed.workspaceId}/${seed.projectId}/scene-01` },
        },
      ],
      contextRefs: [sceneRef],
      enabled: true,
    },
  ];

  const edges: GraphEdge[] = [
    {
      id: 'e-scene-prompt',
      source: { nodeId: 'n-ctx-scene', portId: 'out-context' },
      target: { nodeId: 'n-prompt-brief', portId: 'in-scene-ctx' },
      kind: 'context',
    },
    {
      id: 'e-prompt-plate',
      source: { nodeId: 'n-prompt-brief', portId: 'out-prompt-text' },
      target: { nodeId: 'n-plate-gen', portId: 'in-prompt' },
      kind: 'data',
    },
    {
      id: 'e-plate-stage',
      source: { nodeId: 'n-plate-gen', portId: 'out-image' },
      target: { nodeId: 'n-stage-candidate', portId: 'in-media' },
      kind: 'data',
    },
  ];

  const revision: WorkflowRevision = {
    id: revId,
    workflowId: wfId,
    workspaceId: seed.workspaceId,
    projectId: seed.projectId,
    schemaVersion: 'cw-v12.1',
    nodes,
    edges,
    contextRefs: [sceneRef, brandRef],
    temporalBindingIds: [],
    policyRef: {
      entityId: DEFAULT_MVP_AGENT_POLICY.id,
      revisionId: DEFAULT_MVP_AGENT_POLICY.revisionId,
    },
    createdAt: nowIso,
    summary: `Initial project-scoped workflow draft for ${seed.projectTitle}.`,
    published: false,
  };

  const layout: GraphLayoutRevision = {
    id: layoutId,
    workflowId: wfId,
    nodeLayouts: [
      { nodeId: 'n-ctx-scene', x: 64, y: 120, collapsed: false },
      { nodeId: 'n-prompt-brief', x: 360, y: 120, collapsed: false },
      { nodeId: 'n-plate-gen', x: 660, y: 120, collapsed: false },
      { nodeId: 'n-stage-candidate', x: 960, y: 120, collapsed: false },
    ],
    viewport: { x: 24, y: 24, zoom: 0.9 },
  };

  const workflow: WorkflowRecord = {
    id: wfId,
    workspaceId: seed.workspaceId,
    projectId: seed.projectId,
    name: `${seed.projectTitle} — Creative Graph`,
    purpose: `Scoped Creative Workflows DAG for ${seed.projectTitle}. Pin Library assets, simulate, review candidates, and prepare Studio Hub handoffs.`,
    workflowType: 'image-generation',
    currentRevisionId: revId,
    currentLayoutRevisionId: layoutId,
    status: 'draft',
    favorite: false,
    previewKind: 'scientific-scene',
    usageRefs: [sceneRef],
    updatedAt: nowIso,
  };

  const budgetLedger: BudgetLedger = {
    id: `budget-${slug}`,
    revisionId: 'rev-1',
    policyRef: {
      entityId: DEFAULT_MVP_AGENT_POLICY.id,
      revisionId: DEFAULT_MVP_AGENT_POLICY.revisionId,
    },
    llmInputTokens: 0,
    llmOutputTokens: 0,
    modelCalls: 0,
    toolCalls: 0,
    councilReviewRounds: 0,
    generationAttempts: 0,
    reasoningDurationMs: 0,
    mediaProcessingDurationMs: 0,
    estimatedProviderSpendUsd: 0,
    gpuResourceClassRequired: 'none',
    simulation: true,
  };

  return {
    workspace,
    data: {
      policy: { ...DEFAULT_MVP_AGENT_POLICY },
      budgetLedger,
      entities,
      workflows: [workflow],
      revisions: [revision],
      layouts: [layout],
      recipes: [],
      sessions: [],
      proposals: [],
      approvals: [],
      plans: [],
      runs: [],
      attempts: [],
      runEvents: {},
      candidates: [],
      branches: [],
      registrationProposals: [],
      temporalBindings: [],
      handoffPreviews: [],
    },
  };
}
