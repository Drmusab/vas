// Pure TypeScript Graph, Port, Parameter, Cycle, Closure, Subgraph & Revision Validation Services.
// Zero UI dependencies. Returns structured findings rather than generic booleans.

import type {
  AgentRunPolicy,
  ApprovalRecord,
  EdgeKind,
  ExecutionScope,
  GraphEdge,
  GraphFinding,
  GraphNode,
  ID,
  NodeDefinition,
  NodeParameter,
  ParameterSchema,
  PortDefinition,
  PortType,
  ProductionEntityRecord,
  RevisionRef,
  RuntimeCapabilityDescriptor,
  SkillInvocationDescriptor,
  SubgraphManifest,
  TemporalBinding,
  ValidationReadinessSummary,
  WorkflowRevision,
} from './domain.ts';

export interface GraphValidationContext {
  definitions: readonly NodeDefinition[];
  parameterSchemas: readonly ParameterSchema[];
  subgraphs: readonly SubgraphManifest[];
  runtimes: readonly RuntimeCapabilityDescriptor[];
  skills: readonly SkillInvocationDescriptor[];
  entities: readonly ProductionEntityRecord[];
  temporalBindings?: readonly TemporalBinding[];
  approvals?: readonly ApprovalRecord[];
  policy?: AgentRunPolicy;
}

export interface ConnectionValidationResult {
  valid: boolean;
  code?: string;
  reason?: string;
  suggestedConverterDefinitionId?: ID;
  findings: readonly GraphFinding[];
}

export interface CycleDetectionResult {
  hasCycle: boolean;
  cycleNodePaths: readonly (readonly ID[])[];
  cycleEdgeIds: readonly ID[];
}

export interface DependencyClosureResult {
  orderedNodeIds: readonly ID[];
  upstreamNodeIds: readonly ID[];
  downstreamNodeIds: readonly ID[];
  missingUpstreamNodeIds: readonly ID[];
}

export interface CompatibleNodeSuggestion {
  definition: NodeDefinition;
  targetPort: PortDefinition;
  matchKind: 'direct' | 'via-converter';
  converterDefinitionId?: ID;
  rankScore: number;
  rationale: string;
}

export interface WorkflowRevisionDiff {
  baseRevisionId: ID;
  targetRevisionId: ID;
  addedNodeIds: readonly ID[];
  removedNodeIds: readonly ID[];
  modifiedNodeIds: readonly ID[];
  parameterChanges: readonly {
    nodeId: ID;
    key: string;
    before?: string;
    after?: string;
  }[];
  enabledChanges: readonly {
    nodeId: ID;
    before: boolean;
    after: boolean;
  }[];
  addedEdgeIds: readonly ID[];
  removedEdgeIds: readonly ID[];
  executionRelevantChanged: boolean;
}

const PORT_COMPATIBILITY: Readonly<Record<PortType, readonly PortType[]>> = {
  text: ['text'],
  number: ['number'],
  boolean: ['boolean'],
  json: ['json'],
  'image-ref': ['image-ref', 'artifact-ref'],
  'video-ref': ['video-ref', 'artifact-ref'],
  'audio-ref': ['audio-ref', 'artifact-ref'],
  'asset-ref': ['asset-ref'],
  'artifact-ref': ['artifact-ref'],
  'context-ref': ['context-ref'],
  'temporal-ref': ['temporal-ref'],
  'proposal-ref': ['proposal-ref'],
  'approval-ref': ['approval-ref'],
  control: ['control'],
};

export function arePortTypesCompatible(sourceType: PortType, targetType: PortType): boolean {
  if (sourceType === targetType) return true;
  return PORT_COMPATIBILITY[sourceType]?.includes(targetType) ?? false;
}

export function isEdgeKindCompatibleWithPorts(
  kind: EdgeKind,
  sourcePort: PortDefinition,
  targetPort: PortDefinition,
): boolean {
  if (kind === 'control') {
    return sourcePort.type === 'control' || targetPort.type === 'control';
  }
  if (kind === 'approval') {
    return sourcePort.type === 'approval-ref' || targetPort.type === 'approval-ref';
  }
  if (kind === 'context') {
    return sourcePort.type === 'context-ref' && targetPort.type === 'context-ref';
  }
  // 'data' edge handles typed data/media/artifact/asset/temporal/proposal ports and context refs
  return sourcePort.type !== 'control' && targetPort.type !== 'control';
}

export function validateNodeDefinition(def: NodeDefinition): readonly GraphFinding[] {
  const findings: GraphFinding[] = [];
  if (!def.id.trim() || !def.versionId.trim() || !def.label.trim()) {
    findings.push({
      id: `fnd-def-meta-${def.id || 'empty'}`,
      code: 'NODE_DEF_INVALID_IDENTITY',
      category: 'definition',
      severity: 'blocking',
      message: `Node definition "${def.id || '(unnamed)'}" is missing a valid id, versionId, or label.`,
      constraint: 'Every NodeDefinition must declare stable id, versionId, and label.',
      nodeIds: [],
      edgeIds: [],
      relatedRefs: [],
    });
  }
  const seenPorts = new Set<string>();
  for (const port of [...def.inputPorts, ...def.outputPorts]) {
    if (seenPorts.has(port.id)) {
      findings.push({
        id: `fnd-def-dup-port-${def.id}-${port.id}`,
        code: 'NODE_DEF_DUPLICATE_PORT',
        category: 'port',
        severity: 'blocking',
        message: `Node definition "${def.label}" has duplicate port ID "${port.id}".`,
        constraint: 'Port IDs within a NodeDefinition must be unique.',
        nodeIds: [],
        edgeIds: [],
        relatedRefs: [],
      });
    }
    seenPorts.add(port.id);
  }
  if (
    def.category === 'model' &&
    (def.sideEffect === 'candidate-write' || def.sideEffect === 'owner-write-request')
  ) {
    findings.push({
      id: `fnd-def-model-write-${def.id}`,
      code: 'MODEL_NODE_SIDE_EFFECT_FORBIDDEN',
      category: 'policy',
      severity: 'blocking',
      message: `Model node "${def.label}" cannot perform write or installation side effects.`,
      constraint:
        'Model nodes only reference AI System model capabilities; they never install models.',
      nodeIds: [],
      edgeIds: [],
      relatedRefs: [],
    });
  }
  return findings;
}

export function validateNodeParameters(
  node: GraphNode,
  def: NodeDefinition,
  schema: ParameterSchema | undefined,
  workspaceId: ID,
  projectId: ID,
  entities: readonly ProductionEntityRecord[] = [],
): readonly GraphFinding[] {
  const findings: GraphFinding[] = [];
  if (!schema || schema.id !== def.parameterSchemaRef.entityId) {
    findings.push({
      id: `fnd-param-schema-${node.id}`,
      code: 'PARAMETER_SCHEMA_MISSING',
      category: 'parameter',
      severity: 'blocking',
      message: `Node "${node.label}" references missing parameter schema "${def.parameterSchemaRef.entityId}".`,
      constraint: 'Dynamic parameter values must be validated against their versioned schema.',
      nodeIds: [node.id],
      edgeIds: [],
      relatedRefs: [def.parameterSchemaRef],
    });
    return findings;
  }

  const paramMap = new Map<string, NodeParameter>();
  for (const param of node.parameters) {
    paramMap.set(param.key, param);
  }

  for (const field of schema.fields) {
    const supplied = paramMap.get(field.key);
    if (!supplied) {
      if (field.required && field.defaultValue === undefined) {
        findings.push({
          id: `fnd-param-req-${node.id}-${field.key}`,
          code: 'PARAMETER_REQUIRED_MISSING',
          category: 'parameter',
          severity: 'blocking',
          message: `Node "${node.label}" is missing required parameter "${field.label}".`,
          constraint: `Schema ${schema.id}@${schema.revisionId} requires "${field.key}".`,
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [def.parameterSchemaRef],
          ...(field.kind === 'text'
            ? {
                suggestedFix: {
                  op: 'set-parameter',
                  nodeId: node.id,
                  parameter: {
                    key: field.key,
                    value: { kind: 'text', value: 'Configured draft value' },
                  },
                },
              }
            : {}),
        });
      }
      continue;
    }

    if (supplied.value.kind !== field.kind) {
      findings.push({
        id: `fnd-param-kind-${node.id}-${field.key}`,
        code: 'PARAMETER_TYPE_MISMATCH',
        category: 'parameter',
        severity: 'blocking',
        message: `Parameter "${field.label}" on "${node.label}" expected ${field.kind} but received ${supplied.value.kind}.`,
        constraint: `Schema ${schema.id} enforces strict parameter value kinds.`,
        nodeIds: [node.id],
        edgeIds: [],
        relatedRefs: [def.parameterSchemaRef],
      });
      continue;
    }

    if (supplied.value.kind === 'number') {
      const num = supplied.value.value;
      if (!Number.isFinite(num)) {
        findings.push({
          id: `fnd-param-nan-${node.id}-${field.key}`,
          code: 'PARAMETER_NUMBER_INVALID',
          category: 'parameter',
          severity: 'blocking',
          message: `Parameter "${field.label}" on "${node.label}" must be a finite number.`,
          constraint: 'Numeric parameters must be finite.',
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [],
        });
      } else if (
        (field.min !== undefined && num < field.min) ||
        (field.max !== undefined && num > field.max)
      ) {
        findings.push({
          id: `fnd-param-range-${node.id}-${field.key}`,
          code: 'PARAMETER_OUT_OF_RANGE',
          category: 'parameter',
          severity: 'blocking',
          message: `Parameter "${field.label}" (${num}) on "${node.label}" is outside [${field.min ?? '-∞'}, ${field.max ?? '+∞'}].`,
          constraint: `Allowed range: ${field.min ?? 'any'} to ${field.max ?? 'any'}.`,
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [],
        });
      }
    } else if (supplied.value.kind === 'enum' && field.enumValues) {
      if (!field.enumValues.includes(supplied.value.value)) {
        findings.push({
          id: `fnd-param-enum-${node.id}-${field.key}`,
          code: 'PARAMETER_ENUM_INVALID',
          category: 'parameter',
          severity: 'blocking',
          message: `Parameter "${field.label}" has unsupported option "${supplied.value.value}".`,
          constraint: `Allowed options: ${field.enumValues.join(', ')}.`,
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [],
        });
      }
    } else if (supplied.value.kind === 'text') {
      if (field.required && !supplied.value.value.trim()) {
        findings.push({
          id: `fnd-param-empty-${node.id}-${field.key}`,
          code: 'PARAMETER_TEXT_EMPTY',
          category: 'parameter',
          severity: 'blocking',
          message: `Required text parameter "${field.label}" on "${node.label}" cannot be empty.`,
          constraint: 'Required text parameters must contain non-whitespace characters.',
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [],
        });
      }
    } else if (supplied.value.kind === 'reference') {
      const refVal = supplied.value.value;
      if (refVal.workspaceId && refVal.workspaceId !== workspaceId) {
        findings.push({
          id: `fnd-param-scope-${node.id}-${field.key}`,
          code: 'CROSS_WORKSPACE_REFERENCE_REJECTED',
          category: 'scope',
          severity: 'blocking',
          message: `Node "${node.label}" references "${refVal.entityId}" from workspace "${refVal.workspaceId}" outside active workspace "${workspaceId}".`,
          constraint:
            'Workspace isolation prohibits cross-workspace references without an owner transfer.',
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [refVal],
        });
      } else if (refVal.projectId && refVal.projectId !== projectId) {
        findings.push({
          id: `fnd-param-proj-scope-${node.id}-${field.key}`,
          code: 'CROSS_PROJECT_REFERENCE_REJECTED',
          category: 'scope',
          severity: 'blocking',
          message: `Node "${node.label}" references "${refVal.entityId}" from project "${refVal.projectId}" outside project "${projectId}".`,
          constraint: 'Project scope isolation requires matching projectId.',
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [refVal],
        });
      } else if (entities.length > 0) {
        const entityMatch = entities.find(
          (e) =>
            e.ref.entityId === refVal.entityId &&
            e.workspaceId === workspaceId &&
            e.projectId === projectId,
        );
        if (!entityMatch) {
          findings.push({
            id: `fnd-param-missing-ref-${node.id}-${field.key}`,
            code: 'REFERENCED_ENTITY_MISSING',
            category: 'asset',
            severity: 'blocking',
            message: `Node "${node.label}" references missing entity "${refVal.entityId}".`,
            constraint:
              'Referenced Library assets and Pre-Production entities must exist in scope.',
            nodeIds: [node.id],
            edgeIds: [],
            relatedRefs: [refVal],
          });
        } else if (entityMatch.ref.revisionId !== refVal.revisionId) {
          findings.push({
            id: `fnd-param-stale-ref-${node.id}-${field.key}`,
            code: 'STALE_CONTEXT_REVISION',
            category: 'context',
            severity: 'warning',
            message: `Node "${node.label}" pins ${refVal.entityId}@${refVal.revisionId}, while canonical revision is ${entityMatch.ref.revisionId}.`,
            constraint:
              'Upstream revision changes mark dependent workflow bindings stale for review.',
            nodeIds: [node.id],
            edgeIds: [],
            relatedRefs: [refVal, entityMatch.ref],
          });
        }
      }
    }
  }

  for (const param of node.parameters) {
    if (!schema.fields.some((f) => f.key === param.key)) {
      findings.push({
        id: `fnd-param-unknown-${node.id}-${param.key}`,
        code: 'PARAMETER_KEY_UNKNOWN',
        category: 'parameter',
        severity: 'warning',
        message: `Node "${node.label}" contains undeclared parameter "${param.key}".`,
        constraint: `Parameter keys must be declared in schema ${schema.id}.`,
        nodeIds: [node.id],
        edgeIds: [],
        relatedRefs: [def.parameterSchemaRef],
      });
    }
  }

  return findings;
}

export function detectGraphCycles(
  nodes: readonly GraphNode[],
  edges: readonly GraphEdge[],
): CycleDetectionResult {
  const nodeIds = new Set(nodes.map((n) => n.id));
  const adjacency = new Map<ID, { targetNodeId: ID; edgeId: ID }[]>();
  for (const id of nodeIds) adjacency.set(id, []);
  for (const edge of edges) {
    if (nodeIds.has(edge.source.nodeId) && nodeIds.has(edge.target.nodeId)) {
      adjacency.get(edge.source.nodeId)!.push({
        targetNodeId: edge.target.nodeId,
        edgeId: edge.id,
      });
    }
  }

  const state = new Map<ID, 'visiting' | 'visited'>();
  const stackNodes: ID[] = [];
  const stackEdges: ID[] = [];
  const cycleNodePaths: ID[][] = [];
  const cycleEdgeSet = new Set<ID>();

  function dfs(current: ID) {
    state.set(current, 'visiting');
    stackNodes.push(current);

    for (const next of adjacency.get(current) ?? []) {
      const nextState = state.get(next.targetNodeId);
      if (nextState === 'visiting') {
        const idx = stackNodes.indexOf(next.targetNodeId);
        const cyclePath = [...stackNodes.slice(idx), next.targetNodeId];
        cycleNodePaths.push(cyclePath);
        for (const eId of stackEdges.slice(idx)) cycleEdgeSet.add(eId);
        cycleEdgeSet.add(next.edgeId);
      } else if (!nextState) {
        stackEdges.push(next.edgeId);
        dfs(next.targetNodeId);
        stackEdges.pop();
      }
    }

    stackNodes.pop();
    state.set(current, 'visited');
  }

  for (const id of nodeIds) {
    if (!state.has(id)) dfs(id);
  }

  return {
    hasCycle: cycleNodePaths.length > 0,
    cycleNodePaths,
    cycleEdgeIds: [...cycleEdgeSet],
  };
}

type ConnectionGraph = Pick<WorkflowRevision, 'workspaceId' | 'projectId' | 'nodes' | 'edges'>;

function portKey(nodeId: ID, portId: ID) {
  return JSON.stringify([nodeId, portId]);
}

function connectionIndex(graph: ConnectionGraph, definitions: readonly NodeDefinition[]) {
  const inputs = new Map<string, number>();
  const firstInput = new Map<string, GraphEdge>();
  const outputs = new Map<string, number>();
  const pairs = new Map<string, number>();
  function count(counts: Map<string, number>, key: string) {
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  for (const edge of graph.edges) {
    const { source, target } = edge;
    const output = portKey(source.nodeId, source.portId);
    const input = portKey(target.nodeId, target.portId);
    if (!firstInput.has(input)) firstInput.set(input, edge);
    count(inputs, input);
    count(outputs, output);
    count(pairs, JSON.stringify([output, input]));
  }
  return {
    nodes: new Map(graph.nodes.map((n) => [n.id, n])),
    definitions: new Map(definitions.map((d) => [d.id, d])),
    inputs,
    outputs,
    pairs,
    firstInput,
  };
}

function checkEdge(
  candidateEdge: GraphEdge,
  revision: ConnectionGraph,
  definitions: readonly NodeDefinition[],
  index: ReturnType<typeof connectionIndex>,
  ownCount: 0 | 1,
): ConnectionValidationResult {
  const defMap = index.definitions;
  const sourceNode = index.nodes.get(candidateEdge.source.nodeId);
  const targetNode = index.nodes.get(candidateEdge.target.nodeId);

  const reject = (
    code: string,
    reason: string,
    suggestedConverterDefinitionId?: ID,
  ): ConnectionValidationResult => ({
    valid: false,
    code,
    reason,
    ...(suggestedConverterDefinitionId ? { suggestedConverterDefinitionId } : {}),
    findings: [
      {
        id: `fnd-conn-${candidateEdge.id}-${code}`,
        code,
        category: 'port',
        severity: 'blocking',
        message: reason,
        constraint:
          'Connections must satisfy node, port, direction, type, cardinality, scope, and DAG rules.',
        nodeIds: [candidateEdge.source.nodeId, candidateEdge.target.nodeId].filter(Boolean),
        edgeIds: [candidateEdge.id],
        relatedRefs: [],
      },
    ],
  });

  if (!sourceNode) {
    return reject(
      'EDGE_SOURCE_NODE_MISSING',
      `Source node "${candidateEdge.source.nodeId}" does not exist.`,
    );
  }
  if (!targetNode) {
    return reject(
      'EDGE_TARGET_NODE_MISSING',
      `Target node "${candidateEdge.target.nodeId}" does not exist.`,
    );
  }
  if (sourceNode.id === targetNode.id) {
    return reject(
      'EDGE_SELF_LOOP_REJECTED',
      `Self-connection on node "${sourceNode.label}" is not allowed.`,
    );
  }

  const sourceDef = defMap.get(sourceNode.definitionId);
  const targetDef = defMap.get(targetNode.definitionId);
  if (!sourceDef) {
    return reject(
      'SOURCE_NODE_DEF_UNKNOWN',
      `Unknown definition "${sourceNode.definitionId}" on source node.`,
    );
  }
  if (!targetDef) {
    return reject(
      'TARGET_NODE_DEF_UNKNOWN',
      `Unknown definition "${targetNode.definitionId}" on target node.`,
    );
  }

  // Check direction explicitly: if someone tried connecting an input port as source or output port as target
  const sourceOutPort = sourceDef.outputPorts.find((p) => p.id === candidateEdge.source.portId);
  const sourceInPort = sourceDef.inputPorts.find((p) => p.id === candidateEdge.source.portId);
  if (!sourceOutPort) {
    if (sourceInPort) {
      return reject(
        'EDGE_DIRECTION_INVALID',
        `Port "${sourceInPort.name}" on "${sourceNode.label}" is an input port; connections must go output → input.`,
      );
    }
    return reject(
      'EDGE_SOURCE_PORT_MISSING',
      `Output port "${candidateEdge.source.portId}" does not exist on "${sourceNode.label}".`,
    );
  }

  const targetInPort = targetDef.inputPorts.find((p) => p.id === candidateEdge.target.portId);
  const targetOutPort = targetDef.outputPorts.find((p) => p.id === candidateEdge.target.portId);
  if (!targetInPort) {
    if (targetOutPort) {
      return reject(
        'EDGE_DIRECTION_INVALID',
        `Port "${targetOutPort.name}" on "${targetNode.label}" is an output port; connections must go output → input.`,
      );
    }
    return reject(
      'EDGE_TARGET_PORT_MISSING',
      `Input port "${candidateEdge.target.portId}" does not exist on "${targetNode.label}".`,
    );
  }

  // Check approved-asset-only handoff constraint before generic port type check so error is crystal clear
  if (targetInPort.requiresApprovedAsset && sourceOutPort.type !== 'asset-ref') {
    const regConverter = definitions.find(
      (d) => d.convertsFromTo?.from === sourceOutPort.type && d.convertsFromTo.to === 'asset-ref',
    );
    return reject(
      'UNAPPROVED_CANDIDATE_HANDOFF_REJECTED',
      `Port "${targetInPort.name}" on "${targetNode.label}" requires an approved registered Library asset (asset-ref), not unapproved "${sourceOutPort.type}".`,
      regConverter?.id,
    );
  }

  if (!arePortTypesCompatible(sourceOutPort.type, targetInPort.type)) {
    const converter = definitions.find(
      (d) =>
        d.convertsFromTo?.from === sourceOutPort.type &&
        arePortTypesCompatible(d.convertsFromTo.to, targetInPort.type),
    );
    return reject(
      'PORT_TYPE_INCOMPATIBLE',
      `Incompatible port types: cannot connect "${sourceOutPort.name}" (${sourceOutPort.type}) on "${sourceNode.label}" to "${targetInPort.name}" (${targetInPort.type}) on "${targetNode.label}".`,
      converter?.id,
    );
  }

  if (
    sourceOutPort.schemaRef &&
    targetInPort.schemaRef &&
    (sourceOutPort.schemaRef.entityId !== targetInPort.schemaRef.entityId ||
      sourceOutPort.schemaRef.revisionId !== targetInPort.schemaRef.revisionId)
  ) {
    return reject(
      'PORT_SCHEMA_REVISION_MISMATCH',
      `Schema mismatch between ${sourceOutPort.schemaRef.entityId}@${sourceOutPort.schemaRef.revisionId} and ${targetInPort.schemaRef.entityId}@${targetInPort.schemaRef.revisionId}.`,
    );
  }

  if (!isEdgeKindCompatibleWithPorts(candidateEdge.kind, sourceOutPort, targetInPort)) {
    return reject(
      'EDGE_KIND_INCOMPATIBLE',
      `Edge kind "${candidateEdge.kind}" is incompatible with ports ${sourceOutPort.type} → ${targetInPort.type}.`,
    );
  }

  // Check exact duplicate connection
  const output = portKey(sourceNode.id, sourceOutPort.id);
  const input = portKey(targetNode.id, targetInPort.id);
  if ((index.pairs.get(JSON.stringify([output, input])) ?? 0) > ownCount) {
    return reject(
      'EDGE_DUPLICATE_CONNECTION',
      `Connection from "${sourceNode.label}.${sourceOutPort.name}" to "${targetNode.label}.${targetInPort.name}" already exists.`,
    );
  }

  // Check cardinality on target input port and source output port
  if (targetInPort.cardinality === 'single') {
    if ((index.inputs.get(input) ?? 0) > ownCount) {
      return reject(
        'PORT_CARDINALITY_SINGLE_EXCEEDED',
        `Input port "${targetInPort.name}" on "${targetNode.label}" accepts only a single connection.`,
      );
    }
  }
  if (sourceOutPort.cardinality === 'single') {
    if ((index.outputs.get(output) ?? 0) > ownCount) {
      return reject(
        'OUTPUT_PORT_CARDINALITY_SINGLE_EXCEEDED',
        `Output port "${sourceOutPort.name}" on "${sourceNode.label}" allows only a single outbound connection.`,
      );
    }
  }

  // Workspace/project scope check on node contextRefs
  for (const node of [sourceNode, targetNode]) {
    for (const ctxRef of node.contextRefs) {
      if (ctxRef.workspaceId && ctxRef.workspaceId !== revision.workspaceId) {
        return reject(
          'CROSS_WORKSPACE_REFERENCE_REJECTED',
          `Node "${node.label}" carries context from workspace "${ctxRef.workspaceId}" outside active workspace "${revision.workspaceId}".`,
        );
      }
      if (ctxRef.projectId && ctxRef.projectId !== revision.projectId) {
        return reject(
          'CROSS_PROJECT_REFERENCE_REJECTED',
          `Node "${node.label}" carries context from project "${ctxRef.projectId}" outside project "${revision.projectId}".`,
        );
      }
    }
  }

  return { valid: true, findings: [] };
}

export function validateConnection(
  candidateEdge: GraphEdge,
  revision: ConnectionGraph,
  definitions: readonly NodeDefinition[],
): ConnectionValidationResult {
  // A proposed replacement occupies the old edge's slot.
  const existing = {
    ...revision,
    edges: revision.edges.filter((edge) => edge.id !== candidateEdge.id),
  };
  const index = connectionIndex(existing, definitions);
  const checked = checkEdge(candidateEdge, existing, definitions, index, 0);
  if (!checked.valid) return checked;
  const cycleCheck = detectGraphCycles(revision.nodes, [...existing.edges, candidateEdge]);
  if (cycleCheck.hasCycle) {
    const reason = `Connection creates an execution cycle (${cycleCheck.cycleNodePaths[0]?.join(' → ')}).`;
    const code = 'GRAPH_CYCLE_DETECTED';
    return {
      valid: false,
      code,
      reason,
      findings: [
        {
          id: `fnd-conn-${candidateEdge.id}-${code}`,
          code,
          category: 'cycle',
          severity: 'blocking',
          message: reason,
          constraint: 'Logical graphs must be acyclic.',
          nodeIds: [candidateEdge.source.nodeId, candidateEdge.target.nodeId],
          edgeIds: [candidateEdge.id],
          relatedRefs: [],
        },
      ],
    };
  }
  return checked;
}

export function resolveSubgraphManifest(
  ref: RevisionRef,
  subgraphs: readonly SubgraphManifest[],
): SubgraphManifest | undefined {
  return subgraphs.find((s) => s.id === ref.entityId && s.revisionId === ref.revisionId);
}

export function detectRecursiveSubgraphs(subgraphs: readonly SubgraphManifest[]): {
  hasRecursion: boolean;
  recursiveChains: readonly (readonly ID[])[];
} {
  const byKey = new Map<string, SubgraphManifest>();
  for (const sg of subgraphs) {
    byKey.set(`${sg.id}@${sg.revisionId}`, sg);
  }

  const chains: ID[][] = [];
  const state = new Map<string, 'visiting' | 'visited'>();
  const stack: string[] = [];

  function visit(key: string) {
    state.set(key, 'visiting');
    stack.push(key);
    const sg = byKey.get(key);
    for (const childRef of sg?.childSubgraphRefs ?? []) {
      const childKey = `${childRef.entityId}@${childRef.revisionId}`;
      const childState = state.get(childKey);
      if (childState === 'visiting') {
        const idx = stack.indexOf(childKey);
        chains.push([...stack.slice(idx), childKey]);
      } else if (!childState && byKey.has(childKey)) {
        visit(childKey);
      }
    }
    stack.pop();
    state.set(key, 'visited');
  }

  for (const key of byKey.keys()) {
    if (!state.has(key)) visit(key);
  }

  return {
    hasRecursion: chains.length > 0,
    recursiveChains: chains,
  };
}

export function resolveDependencyClosure(
  revision: Pick<WorkflowRevision, 'nodes' | 'edges'>,
  scope: ExecutionScope,
  definitions: readonly NodeDefinition[],
  staleNodeIds: ReadonlySet<ID> = new Set(),
  temporalBindings: readonly TemporalBinding[] = [],
): DependencyClosureResult {
  const enabledNodes = new Map(revision.nodes.filter((n) => n.enabled).map((n) => [n.id, n]));
  const defMap = new Map(definitions.map((d) => [d.id, d]));

  let seedIds: ID[] = [];
  if (scope.kind === 'entire-workflow') {
    seedIds = [...enabledNodes.keys()];
  } else if (scope.kind === 'selected-node' || scope.kind === 'selected-branch') {
    if (enabledNodes.has(scope.targetNodeId)) seedIds = [scope.targetNodeId];
  } else if (scope.kind === 'stale-branch') {
    seedIds = [...staleNodeIds].filter((id) => enabledNodes.has(id));
  } else if (scope.kind === 'selected-scene') {
    seedIds = revision.nodes
      .filter(
        (n) =>
          n.enabled &&
          (n.contextRefs.some((r) => r.entityId === scope.sceneRef.entityId) ||
            temporalBindings.some(
              (tb) =>
                tb.nodeId === n.id &&
                tb.target.kind === 'scene' &&
                tb.target.sceneRef.entityId === scope.sceneRef.entityId,
            )),
      )
      .map((n) => n.id);
  } else if (scope.kind === 'selected-shot') {
    seedIds = revision.nodes
      .filter(
        (n) =>
          n.enabled &&
          (n.contextRefs.some((r) => r.entityId === scope.shotRef.entityId) ||
            temporalBindings.some(
              (tb) =>
                tb.nodeId === n.id &&
                tb.target.kind === 'shot' &&
                tb.target.shotRef.entityId === scope.shotRef.entityId,
            )),
      )
      .map((n) => n.id);
  }

  const upstreamSet = new Set<ID>();
  const downstreamSet = new Set<ID>();

  // Walk upstream
  const upQueue = [...seedIds];
  while (upQueue.length > 0) {
    const curr = upQueue.shift()!;
    for (const edge of revision.edges) {
      if (edge.target.nodeId === curr && enabledNodes.has(edge.source.nodeId)) {
        if (!upstreamSet.has(edge.source.nodeId)) {
          upstreamSet.add(edge.source.nodeId);
          upQueue.push(edge.source.nodeId);
        }
      }
    }
  }

  // Walk downstream if branch/scene/shot/stale-branch
  if (scope.kind !== 'selected-node') {
    const downQueue = [...seedIds];
    while (downQueue.length > 0) {
      const curr = downQueue.shift()!;
      for (const edge of revision.edges) {
        if (edge.source.nodeId === curr && enabledNodes.has(edge.target.nodeId)) {
          if (!downstreamSet.has(edge.target.nodeId)) {
            downstreamSet.add(edge.target.nodeId);
            downQueue.push(edge.target.nodeId);
          }
        }
      }
    }
  }

  // Also include upstream dependencies required by any included downstream node
  const combined = new Set<ID>([...seedIds, ...upstreamSet, ...downstreamSet]);
  const closureQueue = [...combined];
  while (closureQueue.length > 0) {
    const curr = closureQueue.shift()!;
    for (const edge of revision.edges) {
      if (edge.target.nodeId === curr && enabledNodes.has(edge.source.nodeId)) {
        if (!combined.has(edge.source.nodeId)) {
          combined.add(edge.source.nodeId);
          upstreamSet.add(edge.source.nodeId);
          closureQueue.push(edge.source.nodeId);
        }
      }
    }
  }

  // Check missing required upstream inputs for every node in combined
  const missingUpstreamNodeIds: ID[] = [];
  for (const nodeId of combined) {
    const node = enabledNodes.get(nodeId);
    const def = node ? defMap.get(node.definitionId) : undefined;
    if (!node || !def) continue;
    for (const inPort of def.inputPorts) {
      if (!inPort.required) continue;
      const connectedEdge = revision.edges.find(
        (e) => e.target.nodeId === nodeId && e.target.portId === inPort.id,
      );
      if (!connectedEdge || !enabledNodes.has(connectedEdge.source.nodeId)) {
        missingUpstreamNodeIds.push(nodeId);
        break;
      }
    }
  }

  // Topological sort over combined
  const inDegree = new Map<ID, number>();
  const adj = new Map<ID, ID[]>();
  for (const id of combined) {
    inDegree.set(id, 0);
    adj.set(id, []);
  }
  for (const edge of revision.edges) {
    if (combined.has(edge.source.nodeId) && combined.has(edge.target.nodeId)) {
      adj.get(edge.source.nodeId)!.push(edge.target.nodeId);
      inDegree.set(edge.target.nodeId, (inDegree.get(edge.target.nodeId) ?? 0) + 1);
    }
  }
  const ready: ID[] = [...combined].filter((id) => (inDegree.get(id) ?? 0) === 0);
  const orderedNodeIds: ID[] = [];
  while (ready.length > 0) {
    const id = ready.shift()!;
    orderedNodeIds.push(id);
    for (const nxt of adj.get(id) ?? []) {
      const deg = (inDegree.get(nxt) ?? 1) - 1;
      inDegree.set(nxt, deg);
      if (deg === 0) ready.push(nxt);
    }
  }
  // Fallback deterministic inclusion if graph has cycles
  for (const id of combined) {
    if (!orderedNodeIds.includes(id)) orderedNodeIds.push(id);
  }

  return {
    orderedNodeIds,
    upstreamNodeIds: [...upstreamSet],
    downstreamNodeIds: [...downstreamSet],
    missingUpstreamNodeIds,
  };
}

export function resolveCompatibleNodes(
  sourcePort: PortDefinition,
  definitions: readonly NodeDefinition[],
  options?: { includeAdvanced?: boolean; includeProviderNative?: boolean },
): readonly CompatibleNodeSuggestion[] {
  const includeAdvanced = options?.includeAdvanced ?? true;
  const includeProviderNative = options?.includeProviderNative ?? true;
  const out: CompatibleNodeSuggestion[] = [];

  for (const def of definitions) {
    if (def.deprecated) continue;
    if (def.tier === 'advanced' && !includeAdvanced) continue;
    if (def.tier === 'provider-native' && !includeProviderNative) continue;

    if (sourcePort.direction === 'output') {
      for (const inPort of def.inputPorts) {
        if (inPort.requiresApprovedAsset && sourcePort.type !== 'asset-ref') {
          const converter = definitions.find(
            (c) =>
              c.convertsFromTo?.from === sourcePort.type && c.convertsFromTo.to === 'asset-ref',
          );
          if (converter) {
            out.push({
              definition: def,
              targetPort: inPort,
              matchKind: 'via-converter',
              converterDefinitionId: converter.id,
              rankScore: 55,
              rationale: `Requires approved Library asset; insert "${converter.label}" first.`,
            });
          }
          continue;
        }
        if (arePortTypesCompatible(sourcePort.type, inPort.type)) {
          const exactBonus = sourcePort.type === inPort.type ? 20 : 10;
          const curatedBonus = def.tier === 'curated' ? 15 : def.tier === 'advanced' ? 8 : 3;
          const runtimeBonus = def.verificationStatus !== 'unavailable' ? 10 : 0;
          out.push({
            definition: def,
            targetPort: inPort,
            matchKind: 'direct',
            rankScore: 60 + exactBonus + curatedBonus + runtimeBonus,
            rationale: `Direct ${sourcePort.type} → ${inPort.type} port contract match (${def.tier}).`,
          });
        } else {
          const converter = definitions.find(
            (c) =>
              c.convertsFromTo?.from === sourcePort.type &&
              arePortTypesCompatible(c.convertsFromTo.to, inPort.type),
          );
          if (converter && converter.id !== def.id) {
            out.push({
              definition: def,
              targetPort: inPort,
              matchKind: 'via-converter',
              converterDefinitionId: converter.id,
              rankScore: 45,
              rationale: `Compatible via typed converter "${converter.label}" (${sourcePort.type} → ${converter.convertsFromTo?.to}).`,
            });
          }
        }
      }
    } else {
      for (const outPort of def.outputPorts) {
        if (arePortTypesCompatible(outPort.type, sourcePort.type)) {
          out.push({
            definition: def,
            targetPort: outPort,
            matchKind: 'direct',
            rankScore: 75 + (def.tier === 'curated' ? 15 : 5),
            rationale: `Produces compatible ${outPort.type} for "${sourcePort.name}".`,
          });
        }
      }
    }
  }

  return out.sort(
    (a, b) => b.rankScore - a.rankScore || a.definition.label.localeCompare(b.definition.label),
  );
}

export function validateGraph(
  revision: WorkflowRevision,
  ctx: GraphValidationContext,
): { findings: readonly GraphFinding[]; summary: ValidationReadinessSummary } {
  const findings: GraphFinding[] = [];
  const index = connectionIndex(revision, ctx.definitions);
  const defMap = index.definitions;
  const schemaMap = new Map(ctx.parameterSchemas.map((s) => [s.id, s]));
  const runtimeMap = new Map(ctx.runtimes.map((r) => [r.runtime, r]));

  if (revision.nodes.length === 0) {
    findings.push({
      id: `fnd-empty-graph-${revision.id}`,
      code: 'GRAPH_EMPTY',
      category: 'structure',
      severity: 'warning',
      message: 'Workflow graph contains zero nodes.',
      constraint: 'Add at least one node to prepare a local simulation plan.',
      nodeIds: [],
      edgeIds: [],
      relatedRefs: [],
    });
  }

  // Subgraph recursion check
  const rec = detectRecursiveSubgraphs(ctx.subgraphs);
  if (rec.hasRecursion) {
    findings.push({
      id: `fnd-subgraph-rec-${revision.id}`,
      code: 'SUBGRAPH_RECURSION_DETECTED',
      category: 'subgraph',
      severity: 'blocking',
      message: `Recursive subgraph reference detected: ${rec.recursiveChains[0]?.join(' → ')}.`,
      constraint: 'Subgraph manifests must form a non-recursive hierarchy.',
      nodeIds: [],
      edgeIds: [],
      relatedRefs: [],
    });
  }

  // Validate workflow-level contextRefs scope
  for (const ref of revision.contextRefs) {
    if (ref.projectId && ref.projectId !== revision.projectId) {
      findings.push({
        id: `fnd-wf-project-${ref.entityId}`,
        code: 'CROSS_PROJECT_REFERENCE_REJECTED',
        category: 'scope',
        severity: 'blocking',
        message: `Workflow reference "${ref.entityId}" belongs to another project.`,
        constraint: 'Use a reference from this project.',
        nodeIds: [],
        edgeIds: [],
        relatedRefs: [ref],
      });
    }
    if (ref.workspaceId && ref.workspaceId !== revision.workspaceId) {
      findings.push({
        id: `fnd-wf-ctx-ws-${ref.entityId}`,
        code: 'CROSS_WORKSPACE_REFERENCE_REJECTED',
        category: 'scope',
        severity: 'blocking',
        message: `Workflow context reference "${ref.entityId}" belongs to workspace "${ref.workspaceId}" instead of "${revision.workspaceId}".`,
        constraint: 'Cross-workspace references are prohibited without an owner operation.',
        nodeIds: [],
        edgeIds: [],
        relatedRefs: [ref],
      });
    }
  }

  // Validate nodes
  const seenNodeIds = new Set<ID>();
  for (const node of revision.nodes) {
    if (seenNodeIds.has(node.id)) {
      findings.push({
        id: `fnd-dup-node-${node.id}`,
        code: 'GRAPH_DUPLICATE_NODE_ID',
        category: 'structure',
        severity: 'blocking',
        message: `Duplicate node ID "${node.id}" in workflow revision.`,
        constraint: 'Node instance IDs must be unique within a workflow revision.',
        nodeIds: [node.id],
        edgeIds: [],
        relatedRefs: [],
      });
    }
    seenNodeIds.add(node.id);

    const def = defMap.get(node.definitionId);
    if (!def) {
      findings.push({
        id: `fnd-unknown-def-${node.id}`,
        code: 'NODE_DEFINITION_UNKNOWN',
        category: 'definition',
        severity: 'blocking',
        message: `Node "${node.label}" (${node.id}) references unknown definition "${node.definitionId}".`,
        constraint: 'Every GraphNode must resolve to a registered NodeDefinition.',
        nodeIds: [node.id],
        edgeIds: [],
        relatedRefs: [],
        suggestedFix: { op: 'remove-node', nodeId: node.id },
      });
      continue;
    }

    findings.push(...validateNodeDefinition(def));

    if (def.versionId !== node.definitionVersionId) {
      findings.push({
        id: `fnd-def-ver-${node.id}`,
        code: 'NODE_DEFINITION_VERSION_PIN_DRIFT',
        category: 'definition',
        severity: 'warning',
        message: `Node "${node.label}" pins definition ${def.id}@${node.definitionVersionId} (registry current: ${def.versionId}).`,
        constraint: 'Pinned node versions are preserved until explicitly upgraded.',
        nodeIds: [node.id],
        edgeIds: [],
        relatedRefs: [],
      });
    }

    // Node contextRefs scope check
    for (const ctxRef of node.contextRefs) {
      if (ctxRef.workspaceId && ctxRef.workspaceId !== revision.workspaceId) {
        findings.push({
          id: `fnd-node-ws-${node.id}-${ctxRef.entityId}`,
          code: 'CROSS_WORKSPACE_REFERENCE_REJECTED',
          category: 'scope',
          severity: 'blocking',
          message: `Node "${node.label}" references "${ctxRef.entityId}" from workspace "${ctxRef.workspaceId}".`,
          constraint: 'Workspace isolation prohibits cross-workspace data access.',
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [ctxRef],
        });
      }
      if (ctxRef.projectId && ctxRef.projectId !== revision.projectId) {
        findings.push({
          id: `fnd-node-project-${node.id}-${ctxRef.entityId}`,
          code: 'CROSS_PROJECT_REFERENCE_REJECTED',
          category: 'scope',
          severity: 'blocking',
          message: `Node "${node.label}" references another project.`,
          constraint: 'Use a reference from this project.',
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [ctxRef],
        });
      }
      const entity = ctx.entities.find(
        (e) =>
          e.ref.entityId === ctxRef.entityId &&
          e.workspaceId === revision.workspaceId &&
          e.projectId === revision.projectId,
      );
      if (entity && entity.ref.revisionId !== ctxRef.revisionId) {
        findings.push({
          id: `fnd-node-stale-ctx-${node.id}-${ctxRef.entityId}`,
          code: 'STALE_CONTEXT_REVISION',
          category: 'context',
          severity: 'warning',
          message: `Node "${node.label}" references ${ctxRef.entityId}@${ctxRef.revisionId}, superseded by ${entity.ref.revisionId}.`,
          constraint: 'Stale production context invalidates downstream freshness.',
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [ctxRef, entity.ref],
        });
      }
      if (entity && entity.rightsCleared === false) {
        findings.push({
          id: `fnd-node-rights-${node.id}-${ctxRef.entityId}`,
          code: 'ASSET_RIGHTS_RESTRICTED',
          category: 'rights',
          severity: 'blocking',
          message: `Referenced asset "${entity.title}" (${ctxRef.entityId}) does not have cleared production rights.`,
          constraint: 'Library rights policies govern downstream creative reuse.',
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [ctxRef],
        });
      }
    }

    // Parameter validation
    const schema = schemaMap.get(def.parameterSchemaRef.entityId);
    findings.push(
      ...validateNodeParameters(
        node,
        def,
        schema,
        revision.workspaceId,
        revision.projectId,
        ctx.entities,
      ),
    );

    if (!node.enabled) continue;

    // Required input ports check
    for (const inPort of def.inputPorts) {
      if (!inPort.required) continue;
      const inbound = index.firstInput.get(portKey(node.id, inPort.id));
      if (!inbound) {
        findings.push({
          id: `fnd-missing-in-${node.id}-${inPort.id}`,
          code: 'REQUIRED_INPUT_PORT_UNCONNECTED',
          category: 'port',
          severity: 'blocking',
          message: `Node "${node.label}" requires an input connection on port "${inPort.name}" (${inPort.type}).`,
          constraint: `Required port "${inPort.id}" must be connected before simulation.`,
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [],
        });
      } else {
        const srcNode = index.nodes.get(inbound.source.nodeId);
        if (srcNode && !srcNode.enabled) {
          findings.push({
            id: `fnd-disabled-upstream-${node.id}-${inPort.id}`,
            code: 'REQUIRED_INPUT_SOURCE_DISABLED',
            category: 'port',
            severity: 'blocking',
            message: `Required port "${inPort.name}" on "${node.label}" depends on disabled node "${srcNode.label}".`,
            constraint:
              'Enabled nodes cannot consume required outputs from disabled upstream nodes.',
            nodeIds: [node.id, srcNode.id],
            edgeIds: [inbound.id],
            relatedRefs: [],
            suggestedFix: { op: 'set-node-enabled', nodeId: srcNode.id, enabled: true },
          });
        }
      }
    }

    // Runtime & provider capability check
    const rt = runtimeMap.get(def.runtime);
    if (!rt || rt.verificationStatus === 'unavailable') {
      findings.push({
        id: `fnd-rt-unavail-${node.id}`,
        code: 'RUNTIME_UNAVAILABLE',
        category: 'runtime',
        severity: 'blocking',
        message: `Node "${node.label}" requires runtime "${def.runtime}" which is unavailable in Personal Private Edition.`,
        constraint: 'Unavailable runtimes remain inspectable on Canvas but block execution plans.',
        nodeIds: [node.id],
        edgeIds: [],
        relatedRefs: [],
        suggestedFix: { op: 'set-node-enabled', nodeId: node.id, enabled: false },
      });
    } else if (!rt.supportedNodeDefinitionIds.includes(def.id)) {
      findings.push({
        id: `fnd-rt-unsupported-node-${node.id}`,
        code: 'RUNTIME_CAPABILITY_MISSING',
        category: 'runtime',
        severity: 'blocking',
        message: `Runtime "${rt.label}" does not advertise support for node definition "${def.id}".`,
        constraint: 'Runtime adapter must support all enabled node definition IDs.',
        nodeIds: [node.id],
        edgeIds: [],
        relatedRefs: [],
      });
    } else if (def.runtime !== 'vas-local' && rt.verificationStatus === 'not-verified') {
      findings.push({
        id: `fnd-rt-unverified-${node.id}`,
        code: 'EXTERNAL_RUNTIME_NOT_VERIFIED',
        category: 'runtime',
        severity: 'info',
        message: `Node "${node.label}" targets delegated runtime "${def.runtime}" (simulated locally; external runtime not verified).`,
        constraint: 'Frontend simulation never proves external NodeTool or ComfyUI compatibility.',
        nodeIds: [node.id],
        edgeIds: [],
        relatedRefs: [],
      });
    }

    // Cloud policy check
    if (ctx.policy && !ctx.policy.allowCloudExecution && def.runtime === 'external') {
      findings.push({
        id: `fnd-policy-cloud-${node.id}`,
        code: 'POLICY_CLOUD_EXECUTION_FORBIDDEN',
        category: 'policy',
        severity: 'blocking',
        message: `Policy ${ctx.policy.id} forbids cloud/external execution required by "${node.label}".`,
        constraint: 'System policies take precedence over node preferences.',
        nodeIds: [node.id],
        edgeIds: [],
        relatedRefs: [],
      });
    }

    // Skill reference check
    if (def.skillRef) {
      const skill = ctx.skills.find(
        (s) =>
          s.skillId === def.skillRef!.entityId || s.registryRecordId === def.skillRef!.entityId,
      );
      if (!skill || skill.registryStatus === 'unknown') {
        findings.push({
          id: `fnd-skill-missing-${node.id}`,
          code: 'SKILL_REFERENCE_MISSING',
          category: 'skill',
          severity: 'blocking',
          message: `Node "${node.label}" references missing AI System skill "${def.skillRef.entityId}".`,
          constraint: 'Skill nodes must reference canonical AI System skill descriptors.',
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [def.skillRef],
        });
      } else if (skill.registryStatus === 'prototype') {
        findings.push({
          id: `fnd-skill-proto-${node.id}`,
          code: 'SKILL_PROTOTYPE_UNVERIFIED',
          category: 'skill',
          severity: 'info',
          message: `Skill "${skill.label}" is registered as "${skill.registryStatus}" (${skill.scriptCount} historical scripts; mock adapter only).`,
          constraint: 'Registry coverage does not certify executable skill readiness.',
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [def.skillRef],
        });
      }
    }

    // Subgraph reference check
    if (def.subgraphRef) {
      const sg = resolveSubgraphManifest(def.subgraphRef, ctx.subgraphs);
      if (!sg) {
        findings.push({
          id: `fnd-sg-missing-${node.id}`,
          code: 'SUBGRAPH_MANIFEST_MISSING',
          category: 'subgraph',
          severity: 'blocking',
          message: `Subgraph node "${node.label}" references missing manifest ${def.subgraphRef.entityId}@${def.subgraphRef.revisionId}.`,
          constraint: 'Subgraph nodes must pin an existing versioned SubgraphManifest.',
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [def.subgraphRef],
        });
      } else if (sg.license?.copyleftRisk === 'strong-agpl-review') {
        findings.push({
          id: `fnd-sg-license-${node.id}`,
          code: 'LICENSE_COPYLEFT_REVIEW_REQUIRED',
          category: 'rights',
          severity: 'warning',
          message: `Subgraph "${sg.label}" carries ${sg.license.spdxIdentifier} copyleft notice requiring dependency gate verification.`,
          constraint: 'Process isolation does not automatically waive AGPL-3.0 review obligations.',
          nodeIds: [node.id],
          edgeIds: [],
          relatedRefs: [def.subgraphRef],
        });
      }
    }
  }

  // Validate edges (excluding cycle check per-edge so we report cycles cleanly once)
  const edgeIds = new Set<ID>();
  for (const edge of revision.edges) {
    if (edgeIds.has(edge.id)) {
      findings.push({
        id: `fnd-dup-edge-${edge.id}`,
        code: 'GRAPH_DUPLICATE_EDGE_ID',
        category: 'structure',
        severity: 'blocking',
        message: `More than one edge uses ID "${edge.id}".`,
        constraint: 'Each edge must have a unique ID.',
        nodeIds: [],
        edgeIds: [edge.id],
        relatedRefs: [],
      });
    }
    edgeIds.add(edge.id);
    const res = checkEdge(edge, revision, ctx.definitions, index, 1);
    if (!res.valid) {
      findings.push({
        id: `fnd-edge-${edge.id}`,
        code: res.code ?? 'EDGE_INVALID',
        category: res.code?.includes('CARDINALITY')
          ? 'cardinality'
          : res.code?.includes('WORKSPACE') || res.code?.includes('PROJECT')
            ? 'scope'
            : 'port',
        severity: 'blocking',
        message: res.reason ?? `Edge "${edge.id}" is invalid.`,
        constraint:
          'All graph edges must satisfy typed port, direction, cardinality, and scope contracts.',
        nodeIds: [edge.source.nodeId, edge.target.nodeId],
        edgeIds: [edge.id],
        relatedRefs: [],
        suggestedFix: { op: 'disconnect-edge', edgeId: edge.id },
      });
    }
  }

  // Explicit cycle check once across the revision
  const cycles = detectGraphCycles(revision.nodes, revision.edges);
  if (cycles.hasCycle) {
    const offendingEdgeId = cycles.cycleEdgeIds[0];
    findings.push({
      id: `fnd-cycle-${revision.id}`,
      code: 'GRAPH_CYCLE_DETECTED',
      category: 'cycle',
      severity: 'blocking',
      message: `Execution cycle detected across nodes: ${cycles.cycleNodePaths[0]?.join(' → ')}.`,
      constraint: 'VAS logical creative graphs must be directed acyclic graphs (DAGs).',
      nodeIds: [...new Set(cycles.cycleNodePaths.flat())],
      edgeIds: cycles.cycleEdgeIds,
      relatedRefs: [],
      ...(offendingEdgeId
        ? { suggestedFix: { op: 'disconnect-edge', edgeId: offendingEdgeId } }
        : {}),
    });
  }

  // Stale approvals check
  for (const app of ctx.approvals ?? []) {
    if (app.decision === 'stale') {
      findings.push({
        id: `fnd-stale-approval-${app.id}`,
        code: 'APPROVAL_STALE',
        category: 'approval',
        severity: 'warning',
        message: `Approval ${app.id} (${app.kind}) is stale against current workflow revision ${revision.id}.`,
        constraint: 'Stale approvals cannot authorize patches, runs, or asset registration.',
        nodeIds: [],
        edgeIds: [],
        relatedRefs: [{ entityId: app.subjectId, revisionId: app.subjectRevisionId }],
      });
    }
  }

  const structuralCategories = new Set([
    'structure',
    'definition',
    'port',
    'cardinality',
    'cycle',
    'subgraph',
  ]);
  const configCategories = new Set(['parameter', 'asset', 'skill', 'context']);
  const policyCategories = new Set(['policy', 'rights', 'budget', 'scope']);

  const structurallyValid =
    revision.nodes.length > 0 &&
    !findings.some((f) => f.severity === 'blocking' && structuralCategories.has(f.category));
  const configurationValid =
    structurallyValid &&
    !findings.some((f) => f.severity === 'blocking' && configCategories.has(f.category));
  const policyValid = !findings.some(
    (f) => f.severity === 'blocking' && policyCategories.has(f.category),
  );
  const blockingCount = findings.filter((f) => f.severity === 'blocking').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const infoCount = findings.filter((f) => f.severity === 'info').length;
  const localSimulationEligible = revision.nodes.some((n) => n.enabled) && blockingCount === 0;

  return {
    findings,
    summary: {
      structurallyValid,
      configurationValid,
      policyValid,
      localSimulationEligible,
      externallyExecutable: 'not-verified',
      blockingCount,
      warningCount,
      infoCount,
    },
  };
}

export function compareWorkflowRevisions(
  base: WorkflowRevision,
  target: WorkflowRevision,
): WorkflowRevisionDiff {
  const baseNodes = new Map(base.nodes.map((n) => [n.id, n]));
  const targetNodes = new Map(target.nodes.map((n) => [n.id, n]));

  const addedNodeIds: ID[] = [];
  const removedNodeIds: ID[] = [];
  const modifiedNodeIds = new Set<ID>();
  const parameterChanges: { nodeId: ID; key: string; before?: string; after?: string }[] = [];
  const enabledChanges: { nodeId: ID; before: boolean; after: boolean }[] = [];

  for (const [id, tNode] of targetNodes) {
    const bNode = baseNodes.get(id);
    if (!bNode) {
      addedNodeIds.push(id);
      continue;
    }
    if (bNode.enabled !== tNode.enabled) {
      enabledChanges.push({ nodeId: id, before: bNode.enabled, after: tNode.enabled });
      modifiedNodeIds.add(id);
    }
    if (
      bNode.definitionId !== tNode.definitionId ||
      bNode.definitionVersionId !== tNode.definitionVersionId ||
      bNode.subgraphId !== tNode.subgraphId ||
      JSON.stringify(bNode.contextRefs) !== JSON.stringify(tNode.contextRefs)
    ) {
      modifiedNodeIds.add(id);
    }
    const bParams = new Map(bNode.parameters.map((p) => [p.key, JSON.stringify(p.value)]));
    const tParams = new Map(tNode.parameters.map((p) => [p.key, JSON.stringify(p.value)]));
    const allKeys = new Set([...bParams.keys(), ...tParams.keys()]);
    for (const key of allKeys) {
      const before = bParams.get(key);
      const after = tParams.get(key);
      if (before !== after) {
        parameterChanges.push({ nodeId: id, key, before, after });
        modifiedNodeIds.add(id);
      }
    }
  }

  for (const id of baseNodes.keys()) {
    if (!targetNodes.has(id)) removedNodeIds.push(id);
  }

  const baseEdges = new Map(base.edges.map((e) => [e.id, JSON.stringify(e)]));
  const targetEdges = new Map(target.edges.map((e) => [e.id, JSON.stringify(e)]));
  const addedEdgeIds: ID[] = [];
  const removedEdgeIds: ID[] = [];
  for (const [id, sig] of targetEdges) {
    if (baseEdges.get(id) !== sig) addedEdgeIds.push(id);
  }
  for (const [id, sig] of baseEdges) {
    if (targetEdges.get(id) !== sig) removedEdgeIds.push(id);
  }

  const executionRelevantChanged =
    addedNodeIds.length > 0 ||
    removedNodeIds.length > 0 ||
    modifiedNodeIds.size > 0 ||
    addedEdgeIds.length > 0 ||
    removedEdgeIds.length > 0 ||
    JSON.stringify(base.contextRefs) !== JSON.stringify(target.contextRefs) ||
    JSON.stringify(base.temporalBindingIds) !== JSON.stringify(target.temporalBindingIds) ||
    JSON.stringify(base.policyRef) !== JSON.stringify(target.policyRef);

  return {
    baseRevisionId: base.id,
    targetRevisionId: target.id,
    addedNodeIds,
    removedNodeIds,
    modifiedNodeIds: [...modifiedNodeIds],
    parameterChanges,
    enabledChanges,
    addedEdgeIds,
    removedEdgeIds,
    executionRelevantChanged,
  };
}
