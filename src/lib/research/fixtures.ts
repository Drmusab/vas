import type { ResearchAgent, ResearchState, ResearchProject, ResearchRequest } from './models';
import { applyResearchEvent, makeResearchEvent, nextRunEvent } from './events.ts';
import { prepareProductionHandoff } from './domain.ts';

const stamp = '2026-11-14T09:00:00Z';
const stages = () =>
  ['Ideas', 'Research', 'Script', 'Storyboard', 'Shot List', 'Production Plan'].map(
    (name, index) => ({
      name,
      status: (index === 0
        ? 'Complete'
        : index === 1
          ? 'In Progress'
          : 'Not Started') as ResearchProject['productionStages'][number]['status'],
    }),
  );
export const researchAgents: ResearchAgent[] = [
  {
    id: 'strategist',
    name: 'Research Strategist',
    responsibility: 'Plan questions, scope, and evidence requirements.',
    skillIds: ['story-search-query-generator-skill'],
    configured: true,
    connected: false,
  },
  {
    id: 'scout',
    name: 'Discovery Scout',
    responsibility: 'Collect source candidates for a bounded investigation.',
    skillIds: ['story-research-sprint-skill'],
    configured: false,
    connected: false,
  },
  {
    id: 'auditor',
    name: 'Source Auditor',
    responsibility: 'Inspect credibility and provenance independently of claim support.',
    skillIds: ['source-reliability-ranking-skill'],
    configured: true,
    connected: false,
  },
  {
    id: 'analyst',
    name: 'Evidence Analyst',
    responsibility: 'Extract located evidence from immutable source snapshots.',
    skillIds: ['source-pack-builder-skill'],
    configured: true,
    connected: false,
  },
  {
    id: 'verifier',
    name: 'Claim Verifier',
    responsibility: 'Prepare claim support reviews for an editor.',
    skillIds: ['contradiction-story-finder-skill'],
    configured: false,
    connected: false,
  },
  {
    id: 'critic',
    name: 'Evidence Critic',
    responsibility: 'Challenge weak claims and inspect source independence.',
    skillIds: ['contradiction-story-finder-skill'],
    configured: true,
    connected: false,
  },
  {
    id: 'trend',
    name: 'Trend Analyzer',
    responsibility: 'Review dated observations without inventing live demand.',
    skillIds: [],
    configured: false,
    connected: false,
  },
  {
    id: 'chronology',
    name: 'Chronology Investigator',
    responsibility: 'Organize dated evidence and historical context.',
    skillIds: ['technical-timeline-investigator-skill'],
    configured: false,
    connected: false,
  },
  {
    id: 'synthesizer',
    name: 'Research Synthesizer',
    responsibility: 'Prepare evidence-linked findings and limitations.',
    skillIds: ['deep-story-dossier-skill'],
    configured: true,
    connected: false,
  },
  {
    id: 'bridge',
    name: 'Script Bridge Agent',
    responsibility: 'Propose research-to-production handoffs without editing artifacts.',
    skillIds: ['research-to-script-skill'],
    configured: false,
    connected: false,
  },
];

/** Synthetic teaching fixtures. Citations, quotations, and reviews are illustrative, not research conclusions. */
export const ideasResearchScope = {
  workspaceId: 'medical-media',
  projectId: 'ct-interpretation-ep2',
} as const;
export function createResearchFixtures(
  workspace: 'vas-workspace' | 'medical-media' = 'vas-workspace',
): ResearchState {
  const state: ResearchState = {
    schemaVersion: 1,
    workspace: { id: 'vas-workspace', name: 'VAS Creative Workspace' },
    projects: [
      {
        id: 'vsa',
        workspaceId: 'vas-workspace',
        title: 'Virtual Assistant Systems',
        subtitle: 'Productivity, delegation & workflow automation',
        objective:
          'Investigate when virtual assistant systems help a workflow, where verification adds cost, and how to explain the limits.',
        audience: 'Creators, operators, and small teams',
        domain: 'technology',
        tags: ['Productivity', 'Delegation', 'SOPs', 'Workflow'],
        lens: 'Workflow',
        image: -1,
        status: 'in-progress',
        scope:
          'Bounded operational tasks, evidence quality, delegation friction, and reusable workflows.',
        revision: 1,
        productionStages: stages(),
      },
      {
        id: 'ct',
        workspaceId: 'vas-workspace',
        title: 'CT Interpretation · Episode 2',
        subtitle: 'Subdural hematoma educational research',
        objective:
          'Prepare an evidence-aware educational explanation of CT findings while preserving clinical context and source limitations.',
        audience: 'Medical learners and qualified clinical reviewers',
        domain: 'medical',
        tags: ['Educational', 'CT interpretation', 'Clinical review'],
        lens: 'Clinical',
        image: 0,
        status: 'review',
        scope:
          'Educational descriptions only; no patient-specific diagnosis or treatment guidance.',
        revision: 1,
        productionStages: stages(),
      },
      {
        id: 'apollo',
        workspaceId: 'vas-workspace',
        title: 'Apollo Mission Control',
        subtitle: 'Engineering decisions under uncertainty',
        objective:
          'Compare primary mission records and later accounts to develop a documentary about engineering decisions and uncertainty.',
        audience: 'Science and history documentary audiences',
        domain: 'history',
        tags: ['Documentary', 'Archives', 'Engineering', 'Chronology'],
        lens: 'Historical',
        image: -1,
        status: 'in-progress',
        scope:
          'Source provenance, dated observations, retrospective accounts, and editorial interpretation.',
        revision: 1,
        productionStages: stages(),
      },
    ],
    questions: [],
    queries: [],
    sources: [],
    snapshots: [],
    spans: [],
    evidence: [],
    claims: [],
    links: [],
    decisions: [],
    findings: [],
    insights: [],
    agents: researchAgents,
    tools: [
      {
        id: 'vane-candidate',
        name: 'Vane search provider',
        kind: 'search',
        connected: false,
        description: 'Gate B candidate; no API contract or service is connected.',
      },
      {
        id: 'academic-candidate',
        name: 'Academic retrieval',
        kind: 'retrieval',
        connected: false,
        description: 'Future approved retrieval adapter; fixtures only in Gate A.',
      },
      {
        id: 'vault-export',
        name: 'Vault export boundary',
        kind: 'export',
        connected: false,
        description: 'Local payload previews; no external vault or citation manager writes.',
      },
    ],
    runs: [],
    events: [],
    executions: [],
    gaps: [],
    reviews: [],
    notes: [],
    visuals: [],
    dossiers: [],
    collections: [],
    researchSnapshots: [],
    artifacts: [],
    handoffs: [],
    challenges: [],
    impacts: [],
    selectedSkillIds: [
      'story-search-query-generator-skill',
      'source-reliability-ranking-skill',
      'deep-story-dossier-skill',
    ],
    skillConfigurations: [],
  };
  if (workspace === ideasResearchScope.workspaceId) {
    state.workspace = { id: workspace, name: 'Medical Media' };
    state.projects = [
      {
        ...state.projects[1],
        workspaceId: workspace,
        id: ideasResearchScope.projectId,
        status: 'in-progress',
        subtitle: 'Research briefs from Ideas Lab',
        objective: 'Review approved editorial questions and collect supporting evidence.',
        scope: 'Questions and evidence collected in the Medical Media workspace.',
      },
    ];
    return state;
  }
  const content = {
    vsa: {
      sources: [
        'Support workflow field study',
        'Productivity study — derivative report',
        'Delegation and verification experiment',
        'Workflow walkthrough interview',
        'SOP benchmark proposal',
      ],
      claims: [
        'A defined support workflow can benefit from assistance under the studied conditions.',
        'Assistance always improves every task without additional review.',
        'Verification and handoff effort should be measured alongside task output.',
        'Reusable SOP automation has a demonstrated fixed return on investment.',
      ],
      spans: [
        'In this illustrative bounded task, assistance improved completion while the workflow and task definition remained fixed.',
        'This secondary report summarizes the same original task observation; it is not an independent study.',
        'The illustrative comparison includes verification overhead and cases where assistance did not improve the task.',
        'A participant describes the need for explicit handoffs and review. This is anecdotal context, not a controlled comparison.',
        'The proposed benchmark has not been conducted. No return-on-investment result is supplied.',
      ],
      finding: 'Benefits are conditional on task and workflow',
      summary:
        'Use a bounded task example and state its limits. Count the derivative report as the same evidence lineage.',
      angle: 'The delegation promise and the hidden verification cost',
    },
    ct: {
      sources: [
        'CT teaching reference — example case',
        'Teaching summary derived from the example case',
        'Imaging interpretation comparison',
        'Clinical educator interview excerpt',
        'Educational image rights checklist',
      ],
      claims: [
        'An imaging description should be presented with its source context and limitations.',
        'One CT description alone determines the same management for every patient.',
        'Clinical context and expert review remain necessary for educational claims.',
        'All illustrative images are already licensed for publication.',
      ],
      spans: [
        'This illustrative teaching case provides a located imaging description, not a patient-specific recommendation.',
        'This summary derives from the same teaching case and must not be counted as an independent clinical observation.',
        'The illustrative comparison highlights contextual differences; a single description does not establish universal management.',
        'The mock interview recommends qualified review of clinical statements and case privacy before publication.',
        'Image rights and consent have not been verified. No publication licence is asserted.',
      ],
      finding: 'Preserve clinical context in educational explanations',
      summary:
        'Build a clear teaching explanation from located descriptions and keep clinical limitations visible.',
      angle: 'From a visible finding to a responsible explanation',
    },
    apollo: {
      sources: [
        'Mission operations log — archive example',
        'Retrospective account derived from the log',
        'Independent engineering analysis',
        'Oral history interview excerpt',
        'Archive reproduction request',
      ],
      claims: [
        'A dated mission record supports a bounded account of one decision.',
        'Every later retelling supplies an independent confirmation of the event.',
        'Retrospective accounts should be compared with primary chronology.',
        'Every archive image can be reused without checking rights.',
      ],
      spans: [
        'The illustrative primary log records one decision in its dated operational context.',
        'This retrospective account cites the same mission log. Repetition is not independent corroboration.',
        'The illustrative independent analysis distinguishes contemporaneous evidence from later interpretation.',
        'The mock oral history adds perspective and uncertainty rather than establishing the entire chronology.',
        'Reproduction terms are not supplied. Verify asset rights and credit requirements before use.',
      ],
      finding: 'Separate the primary record from the retelling',
      summary: 'Use a traceable primary chronology and label later interpretation as such.',
      angle: 'A decision room, a record, and the stories that followed',
    },
  };
  for (const project of state.projects) {
    const sample = content[project.id as keyof typeof content];
    const p = project.id;
    state.questions.push(
      { id: `${p}-q1`, projectId: p, text: project.objective, status: 'open' },
      {
        id: `${p}-q2`,
        projectId: p,
        text: 'Which source relationships, limitations, or contradictions change the explanation?',
        status: 'open',
      },
    );
    state.queries.push({
      id: `${p}-query1`,
      projectId: p,
      text: project.tags.slice(0, 2).join(' '),
      lens: project.lens,
      mode: project.domain === 'history' ? 'Local' : 'Academic',
      createdAt: stamp,
      saved: true,
    });
    sample.sources.forEach((title, index) => {
      const n = index + 1,
        id = `${p}-s${n}`,
        snapId = `${id}-v1`,
        spanId = `${snapId}-span1`;
      state.sources.push({
        id,
        projectId: p,
        title,
        authors: ['Illustrative research team'],
        publisher:
          index === 0 || index === 1
            ? 'Example Research Archive'
            : index === 2
              ? 'Independent Example Lab'
              : 'Project reference desk',
        year: 2022 + Math.min(index, 4),
        type:
          index === 0 || index === 2
            ? project.domain === 'history'
              ? 'Archive'
              : 'Paper'
            : index === 1
              ? 'Report'
              : index === 3
                ? 'Video'
                : 'Document',
        credibility: index < 3 ? 'high' : index === 3 ? 'medium' : 'unassessed',
        relevance: index === 4 ? 'medium' : 'high',
        questionIds: [`${p}-q${index === 2 ? 2 : 1}`],
        bookmarked: index === 0 || index === 4,
        collected: index < 4,
        tags: [
          project.tags[index % project.tags.length],
          index === 1 ? 'Derivative report' : 'Illustrative',
        ],
        currentSnapshotId: snapId,
        image: project.image,
        lineage:
          index === 0
            ? 'original'
            : index === 1
              ? 'secondary'
              : index === 2
                ? 'independent'
                : 'uncertain',
        ...(index === 1 ? { derivedFromSourceId: `${p}-s1` } : {}),
        independenceGroup: `${p}-lineage-${index === 1 ? 1 : n}`,
        citation: `${title}. Synthetic fixture, ${2022 + Math.min(index, 4)}. No actual publication is asserted.`,
        illustrative: true,
      });
      state.snapshots.push({
        id: snapId,
        sourceId: id,
        version: 1,
        capturedAt: stamp,
        content: sample.spans[index],
        contentHash: `fixture-${p}-${n}-v1`,
        immutable: true,
      });
      state.spans.push({
        id: spanId,
        snapshotId: snapId,
        text: sample.spans[index],
        locator:
          index === 3
            ? '00:42–01:06 (mock transcript)'
            : `Section ${n}, paragraph 1 (illustrative)`,
        kind: index === 3 ? 'timestamp' : 'paragraph',
      });
      if (index < 4)
        state.evidence.push({
          id: `${p}-e${n}`,
          projectId: p,
          sourceSpanId: spanId,
          summary: sample.spans[index],
          quality: index === 0 || index === 2 ? 'strong' : index === 1 ? 'moderate' : 'weak',
          extractedBy: 'fixture',
          reviewStatus: index === 0 || index === 2 ? 'approved' : 'pending',
        });
    });
    // A newer secondary snapshot does not rewrite evidence extracted from version 1.
    const secondary = state.sources.find((source) => source.id === `${p}-s2`)!;
    secondary.currentSnapshotId = `${p}-s2-v2`;
    state.snapshots.push({
      id: `${p}-s2-v2`,
      sourceId: secondary.id,
      version: 2,
      capturedAt: stamp,
      content: `${sample.spans[1]} Revised source presentation; the underlying observation is unchanged.`,
      contentHash: `fixture-${p}-2-v2`,
      immutable: true,
    });
    state.spans.push({
      id: `${p}-s2-v2-span1`,
      snapshotId: `${p}-s2-v2`,
      text: sample.spans[1],
      locator: 'Revised summary, paragraph 1 (illustrative)',
      kind: 'paragraph',
    });
    sample.claims.forEach((text, index) =>
      state.claims.push({
        id: `${p}-c${index + 1}`,
        projectId: p,
        text,
        status:
          index === 0
            ? 'supported'
            : index === 1
              ? 'challenged'
              : index === 2
                ? 'unreviewed'
                : 'insufficient',
        revision: 1,
        productionRelevance:
          index === 0
            ? 'Bounded opening example'
            : index === 1
              ? 'Limits and counter-evidence'
              : 'Further verification required',
      }),
    );
    const linkSeeds = [
      { claim: 1, evidence: 1, relation: 'supports' as const, reviewed: true },
      { claim: 1, evidence: 2, relation: 'supports' as const, reviewed: false },
      { claim: 2, evidence: 1, relation: 'contextualizes' as const, reviewed: true },
      { claim: 2, evidence: 3, relation: 'contradicts' as const, reviewed: true },
      { claim: 3, evidence: 3, relation: 'supports' as const, reviewed: false },
      { claim: 3, evidence: 4, relation: 'contextualizes' as const, reviewed: false },
    ];
    linkSeeds.forEach((link, index) =>
      state.links.push({
        id: `${p}-link${index + 1}`,
        claimId: `${p}-c${link.claim}`,
        evidenceId: `${p}-e${link.evidence}`,
        relation: link.relation,
        rationale:
          link.evidence === 2
            ? 'Same original observation as source 1; not independent confirmation.'
            : 'Located illustrative excerpt; keep scope and limitations visible.',
        reviewStatus: link.reviewed ? 'approved' : 'pending',
        ...(link.reviewed ? { reviewerId: 'demo-editor', reviewedAt: stamp } : {}),
      }),
    );
    state.decisions.push({
      id: `${p}-decision1`,
      claimId: `${p}-c1`,
      claimRevision: 1,
      decision: 'supported',
      rationale:
        'Illustrative editorial review of the bounded claim; no actual research verification is claimed.',
      reviewerId: 'demo-editor',
      reviewedAt: stamp,
      evidenceLinkIds: [`${p}-link1`],
      illustrative: true,
    });
    state.findings.push(
      {
        id: `${p}-f1`,
        projectId: p,
        title: sample.finding,
        summary: sample.summary,
        claimIds: [`${p}-c1`],
        evidenceIds: [`${p}-e1`, `${p}-e2`],
        reviewStatus: 'approved',
        limitations: [
          'Synthetic example, not a research conclusion.',
          'Two source records share one primary observation.',
          'Asset rights remain unverified.',
        ],
        revision: 1,
      },
      {
        id: `${p}-f2`,
        projectId: p,
        title: 'The unresolved limits',
        summary:
          'Address counter-evidence and gather missing information before making broader statements.',
        claimIds: [`${p}-c2`, `${p}-c3`],
        evidenceIds: [`${p}-e3`, `${p}-e4`],
        reviewStatus: 'pending',
        limitations: ['Contradictory and unreviewed claims remain.'],
        revision: 1,
      },
    );
    state.insights.push({
      id: `${p}-i1`,
      projectId: p,
      title: sample.angle,
      description:
        'Creative hypothesis: show the bounded observation, then contrast it with limits and unanswered questions.',
      findingIds: [`${p}-f1`, `${p}-f2`],
      kind: 'creative-hypothesis',
      reviewStatus: 'pending',
    });
    state.gaps.push(
      {
        id: `${p}-gap1`,
        projectId: p,
        title: 'Independent corroboration and primary material needed',
        kind: 'independence',
        claimId: `${p}-c3`,
        status: 'open',
      },
      {
        id: `${p}-gap2`,
        projectId: p,
        title: 'Rights and citation data remain unverified',
        kind: 'citation',
        claimId: `${p}-c4`,
        status: 'open',
      },
    );
    state.reviews.push(
      {
        id: `${p}-review1`,
        projectId: p,
        title: 'Review the broad, contradicted claim',
        kind: 'claim',
        entityId: `${p}-c2`,
        status: 'pending',
        rationale: 'A high-credibility source does not establish universal claim support.',
      },
      {
        id: `${p}-review2`,
        projectId: p,
        title: 'Review evidence independence and missing context',
        kind: 'claim',
        entityId: `${p}-c3`,
        status: 'pending',
        rationale: 'Inspect original versus derived observations before deciding.',
      },
    );
    state.notes.push({
      id: `${p}-note1`,
      projectId: p,
      title: 'Editorial research questions',
      text: 'Keep claims atomic. Preserve exact source locators, scope, limitations, and counter-evidence.',
      sourceIds: [`${p}-s1`],
      updatedAt: stamp,
    });
    state.visuals.push({
      id: `${p}-visual1`,
      projectId: p,
      title:
        project.domain === 'medical'
          ? 'Annotated teaching image concept'
          : project.domain === 'history'
            ? 'Archive document and chronology graphic'
            : 'Workflow comparison graphic',
      sourceId: `${p}-s1`,
      image: project.image,
      rights: 'unverified',
      proposedUse: 'A proposed explanation visual; availability and rights must be reviewed.',
    });
    state.dossiers.push({
      id: `${p}-dossier1`,
      projectId: p,
      title: `${project.title} — Research dossier`,
      findingIds: [`${p}-f1`, `${p}-f2`],
      claimIds: sample.claims.map((_, index) => `${p}-c${index + 1}`),
      snapshotIds: [`${p}-s1-v1`, `${p}-s2-v1`, `${p}-s3-v1`],
      reviewStatus: 'pending',
    });
    state.collections.push({
      id: `${p}-collection1`,
      projectId: p,
      name: 'Project evidence pack',
      description:
        'Canonical sources, findings, and dossier references; no copied evidence objects.',
      sourceIds: [`${p}-s1`, `${p}-s2`, `${p}-s3`],
      findingIds: [`${p}-f1`],
      dossierIds: [`${p}-dossier1`],
      noteIds: [`${p}-note1`],
      archived: false,
    });
    state.researchSnapshots.push({
      id: `${p}-snapshot1`,
      projectId: p,
      title: 'Initial research snapshot',
      createdAt: stamp,
      sourceSnapshotIds: [`${p}-s1-v1`, `${p}-s2-v1`, `${p}-s3-v1`],
      claimRevisions: sample.claims.map((_, index) => ({
        claimId: `${p}-c${index + 1}`,
        revision: 1,
      })),
      findingRevisions: [{ findingId: `${p}-f1`, revision: 1 }],
    });
    state.artifacts.push(
      {
        id: `${p}-script1`,
        projectId: p,
        title: 'Evidence-led opening section',
        kind: 'script',
        findingIds: [`${p}-f1`],
        claimIds: [`${p}-c1`],
        status: 'approved',
        needsReview: false,
      },
      {
        id: `${p}-scene1`,
        projectId: p,
        title: 'Source-to-observation visual concept',
        kind: 'scene',
        findingIds: [`${p}-f1`],
        claimIds: [`${p}-c1`],
        status: 'draft',
        needsReview: false,
      },
    );
    for (const kind of ['idea', 'episode', 'plan'] as const) {
      state.artifacts.push({
        id: `${p}-${kind}1`,
        projectId: p,
        title: `Illustrative ${kind} using the bounded research finding`,
        kind,
        findingIds: [`${p}-f1`],
        claimIds: [`${p}-c1`],
        status: 'draft',
        needsReview: false,
      });
    }
  }
  let seeded = state;
  for (const project of state.projects) {
    const runId = `${project.id}-demo-run1`;
    const request: ResearchRequest = {
      projectId: project.id,
      objective: project.objective,
      questionIds: state.questions
        .filter((item) => item.projectId === project.id)
        .map((item) => item.id),
      sourceIds: state.sources
        .filter((item) => item.projectId === project.id && item.collected)
        .map((item) => item.id),
      skillIds: [...state.selectedSkillIds],
      agentIds: ['strategist', 'analyst'],
      mode: 'Local',
      depth: 'standard',
      scenario: 'review',
      budget: {
        timeoutMs: 30000,
        maxSources: 20,
        maxParallel: 2,
        tokenBudget: null,
        costLimit: null,
        capabilities: ['read-selected-project'],
        enforced: false,
      },
    };
    seeded = applyResearchEvent(
      seeded,
      makeResearchEvent(runId, 1, { type: 'run.created', request }, stamp),
    );
    for (let count = 0; count < 12; count++) {
      const event = nextRunEvent(seeded, runId);
      if (!event) break;
      seeded = applyResearchEvent(seeded, event);
    }
    const handoff = {
      ...prepareProductionHandoff(seeded, project.id, 'Script', [`${project.id}-f1`]),
      id: `${project.id}-handoff1`,
      createdAt: stamp,
    };
    seeded = {
      ...seeded,
      handoffs: [...seeded.handoffs, handoff],
      reviews: [
        ...seeded.reviews,
        {
          id: `${handoff.id}-review`,
          projectId: project.id,
          title: 'Review the illustrative Script handoff',
          kind: 'handoff',
          entityId: handoff.id,
          status: 'pending',
          rationale:
            'Inspect the bounded finding, captured source snapshots and limitations. This is an unapplied local preview.',
        },
      ],
      executions: [
        ...seeded.executions,
        ...request.skillIds.map((skillId) => ({
          id: `${runId}:${skillId}`,
          runId,
          skillId,
          status: 'planned' as const,
          warnings: ['Illustrative run plan. No skill script or provider was executed.'],
          simulated: true as const,
        })),
      ],
    };
  }
  return structuredClone(seeded);
}

export interface SessionResearchWorkspaceSeed {
  workspaceId: string;
  name: string;
  niche?: string;
}

export interface SessionResearchProjectSeed {
  projectId: string;
  workspaceId: string;
  title: string;
  brief?: string;
}

function inferResearchDomain(
  workspaceId: string,
  name: string,
  niche = '',
): ResearchProject['domain'] {
  const text = `${workspaceId} ${name} ${niche}`.toLowerCase();
  if (/history|تاريخ|atlas|cartograph|urban/.test(text)) return 'history';
  if (/medical|clinical|health|ct|ecg/.test(text)) return 'medical';
  return 'technology';
}

function defaultLensForDomain(domain: ResearchProject['domain']): ResearchProject['lens'] {
  if (domain === 'history') return 'Historical';
  if (domain === 'medical') return 'Clinical';
  return 'Workflow';
}

function buildSessionResearchProject(
  workspace: SessionResearchWorkspaceSeed,
  project: SessionResearchProjectSeed,
): ResearchProject {
  const domain = inferResearchDomain(workspace.workspaceId, workspace.name, workspace.niche);
  return {
    id: project.projectId,
    workspaceId: workspace.workspaceId,
    title: project.title,
    subtitle: workspace.niche?.trim() || 'Session workspace project (simulated boundary)',
    objective:
      project.brief?.trim() ||
      'Review approved editorial questions and gather verifiable sources before scripting.',
    audience: `${workspace.name} audience`,
    domain,
    tags: ['session-only', 'simulated-boundary'],
    lens: defaultLensForDomain(domain),
    image: -1,
    status: 'in-progress',
    scope: `Session-only Research project in ${workspace.name}. No live search providers or external demo fixtures are attached.`,
    revision: 1,
    productionStages: stages(),
  };
}

/**
 * Creates a clean, isolated, session-only ResearchState for workspaces outside the persisted
 * demo fixtures (e.g., history-atlas or user-created session workspaces).
 * Never substitutes foreign VSA or CT fixtures as live evidence.
 */
export function createSessionResearchState(
  workspace: SessionResearchWorkspaceSeed,
  projects: readonly SessionResearchProjectSeed[] = [],
): ResearchState {
  const scopedProjects = projects
    .filter((item) => item.workspaceId === workspace.workspaceId)
    .map((item) => buildSessionResearchProject(workspace, item));

  const effectiveProjects = scopedProjects.length
    ? scopedProjects
    : [
        buildSessionResearchProject(workspace, {
          projectId: `${workspace.workspaceId}-workspace-shell`,
          workspaceId: workspace.workspaceId,
          title: `${workspace.name} — Session Research Shell`,
          brief:
            'No active projects in this workspace yet. Promote an inbox signal or create a Draft project in Home to begin research intake.',
        }),
      ];

  return {
    schemaVersion: 1,
    workspace: { id: workspace.workspaceId, name: workspace.name },
    projects: effectiveProjects,
    questions: [],
    queries: [],
    sources: [],
    snapshots: [],
    spans: [],
    evidence: [],
    claims: [],
    links: [],
    decisions: [],
    findings: [],
    insights: [],
    agents: structuredClone(researchAgents),
    tools: [
      {
        id: 'vane-candidate',
        name: 'Vane search provider',
        kind: 'search',
        connected: false,
        description: 'Gate B candidate; no API contract or service is connected.',
      },
      {
        id: 'academic-candidate',
        name: 'Academic retrieval',
        kind: 'retrieval',
        connected: false,
        description: 'Future approved retrieval adapter; simulated boundary only.',
      },
      {
        id: 'vault-export',
        name: 'Vault export boundary',
        kind: 'export',
        connected: false,
        description: 'Local payload previews; no external vault or citation manager writes.',
      },
    ],
    runs: [],
    events: [],
    executions: [],
    gaps: [],
    reviews: [],
    notes: [],
    visuals: [],
    dossiers: [],
    collections: [],
    researchSnapshots: [],
    artifacts: [],
    handoffs: [],
    challenges: [],
    impacts: [],
    selectedSkillIds: [
      'story-search-query-generator-skill',
      'source-reliability-ranking-skill',
      'deep-story-dossier-skill',
    ],
    skillConfigurations: [],
  };
}

/**
 * Ensures a real same-workspace portal project exists inside the receiving ResearchState.
 * Rejects cross-workspace mismatches strictly before mutating state.
 */
export function ensureResearchProject(
  state: ResearchState,
  project: SessionResearchProjectSeed,
  workspaceNiche = '',
): ResearchState {
  if (project.workspaceId !== state.workspace.id) {
    throw new Error(
      `Cross-workspace Research project mismatch: project "${project.projectId}" belongs to "${project.workspaceId}", not "${state.workspace.id}".`,
    );
  }
  const existing = state.projects.find((item) => item.id === project.projectId);
  if (existing) {
    return state;
  }
  const created = buildSessionResearchProject(
    {
      workspaceId: state.workspace.id,
      name: state.workspace.name,
      niche: workspaceNiche,
    },
    project,
  );
  const shellId = `${state.workspace.id}-workspace-shell`;
  const existingProjects = state.projects.filter((item) => item.id !== shellId);
  return {
    ...state,
    projects: [...existingProjects, created],
  };
}
