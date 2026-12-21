import type { ChangeImpact, EpisodeWorkflowStatus, SeriesState, SeriesView } from './models';
import { RegistrySeriesSkillCatalog } from './services.ts';

const stamp = '2026-11-15T09:00:00Z';
export function createSeriesFixtures(
  workspace: 'vas-workspace' | 'medical-media' = 'vas-workspace',
): SeriesState {
  const medical = workspace === 'medical-media';
  const state: SeriesState = {
    schemaVersion: 1,
    workspace: medical
      ? { id: 'medical-media', name: 'Medical Media' }
      : { id: 'vas-workspace', name: 'VAS Creative Workspace' },
    series: [],
    seasons: [],
    audiences: [],
    promises: [],
    blueprints: [],
    bibles: [],
    canon: [],
    editorialRules: [],
    visualRules: [],
    episodes: [],
    episodeBeats: [],
    dependencies: [],
    threads: [],
    arcBeats: [],
    setups: [],
    researchReferences: [],
    revisions: [],
    proposals: [],
    impacts: [],
    agentProposals: [],
    agents: [],
    skillAssignments: [],
    agentRuns: [],
    events: [],
    handoffs: [],
    conceptMappings: [],
  };
  const definitions = medical
    ? [
        {
          id: 'ct-series',
          title: 'CT Interpretation — Clinical Foundations',
          description:
            'A structured medical education series covering systematic CT review, windowing, and diagnostic caveats.',
          category: 'Medical Education',
          domain: 'Medicine',
          format: 'Clinical explainer',
          audience: 'Medical trainees and clinicians',
          level: 'intermediate',
          promise:
            'Build a repeatable CT interpretation workflow grounded in primary imaging evidence.',
          term: 'Systematic window review',
          definition:
            'A repeatable multi-window reading sequence that checks anatomy, artifacts, and clinical context before forming an impression.',
          seasons: [
            ['Windowing Foundations', 'Artifact vs Pathology', 'Systematic Checklist in Practice'],
          ],
        },
      ]
    : [
        {
          id: 'vsa',
          title: 'VSA — Intelligent Delegation Systems',
          description:
            'A bounded investigation of intelligent delegation, evidence, workflow design and human oversight.',
          category: 'Technical Education',
          domain: 'Technology',
          format: 'Educational explainer',
          audience: 'Creators, operators and small teams',
          level: 'beginner',
          promise: 'Understand how to design and assess bounded human–AI delegation workflows.',
          term: 'Virtual assistant system',
          definition:
            'An editorial term for a bounded assistance workflow with an explicit task, review process and accountable human operator.',
          seasons: [
            [
              'Foundations of VSA',
              'Productivity Evidence',
              'Delegation Failures',
              'Workflow Design',
              'Automation Costs',
              'Human–AI Operating Model',
            ],
            ['Delegation in Practice', 'Verification Operations', 'Scaling Responsible Workflows'],
          ],
        },
        {
          id: 'apollo',
          title: 'Apollo — Decisions Under Uncertainty',
          description:
            'A documentary series separating contemporary mission records from later interpretations.',
          category: 'Historical Documentary',
          domain: 'History',
          format: 'Documentary',
          audience: 'Science and history documentary audiences',
          level: 'general',
          promise:
            'Understand how dated records, uncertainty and human decisions shape a historical account.',
          term: 'Primary mission record',
          definition:
            'A contemporaneous source whose date, authorship, purpose and context are retained when presenting an editorial interpretation.',
          seasons: [
            [
              'Inside Mission Control',
              'The Evidence Behind a Decision',
              'Engineering Under Pressure',
              'The Record and the Retelling',
            ],
            ['Archive Gaps', 'What the Record Cannot Tell Us'],
          ],
        },
      ];
  for (const sample of definitions) {
    const s = sample.id;
    state.series.push({
      id: s,
      workspaceId: state.workspace.id,
      title: sample.title,
      description: sample.description,
      category: sample.category,
      domain: sample.domain,
      format: sample.format,
      language: 'English',
      platforms: ['YouTube', 'Learning library'],
      tags:
        s === 'vsa'
          ? ['Delegation', 'Workflow', 'Evidence']
          : ['History', 'Archives', 'Engineering'],
      image: -1,
      status: 'in-progress',
      revision: 1,
    });
    state.audiences.push({
      id: `${s}-audience`,
      seriesId: s,
      profile: sample.audience,
      priorKnowledge:
        s === 'vsa'
          ? 'No specialist automation background required.'
          : 'General familiarity with space exploration.',
      needs: 'Clear definitions, traceable examples, honest limitations and practical context.',
      outcomes: [
        'Distinguish observations from interpretations.',
        'Recognize uncertainty and limits.',
      ],
      expectations: 'One clear question and a bounded answer per episode.',
      revision: 1,
    });
    state.promises.push({
      id: `${s}-promise`,
      seriesId: s,
      text: sample.promise,
      audienceLevel: sample.level,
      status: 'approved',
      revision: 1,
    });
    state.blueprints.push({
      id: `${s}-blueprint`,
      seriesId: s,
      premise: sample.description,
      valueProposition:
        'Connect concrete cases with evidence provenance and a coherent multi-episode explanation.',
      audienceId: `${s}-audience`,
      promiseId: `${s}-promise`,
      includedTopics:
        s === 'vsa'
          ? [
              'Definitions',
              'Bounded productivity evidence',
              'Failure modes',
              'Workflow design',
              'Costs',
              'Human oversight',
            ]
          : [
              'Primary records',
              'Chronology',
              'Engineering context',
              'Retrospective interpretation',
            ],
      excludedTopics:
        s === 'vsa'
          ? ['Guaranteed ROI', 'Autonomous decision authority']
          : ['Unsupported motives', 'Invented archival quotations'],
      depth: 'Introductory explanation with selected deeper case studies.',
      boundaries: 'State the limits of every illustrative claim.',
      researchRequirements:
        'Located primary material, explicit claim review and retained source versions.',
      editorialConstraints: 'No unsupported universal claims; no unreviewed publication rights.',
      revision: 1,
    });
    state.bibles.push({
      id: `${s}-bible`,
      seriesId: s,
      title: `${sample.title} — Living Bible`,
      overview:
        'Structured editorial canon and standards. Authoritative evidence remains in Research Lab.',
      revision: 1,
    });
    state.canon.push(
      {
        id: `${s}-definition`,
        seriesId: s,
        title: sample.term,
        type: 'definition',
        definition: sample.definition,
        usageExample:
          s === 'vsa'
            ? 'Describe the task, assistance and review boundary before discussing outcomes.'
            : 'Introduce a dated record before describing what it can support.',
        scope: 'All seasons',
        approval: 'approved',
        normative: 'required',
        aliases: [],
        linkedConceptIds: [],
        episodeIds: [],
        researchReferenceIds: [`${s}-ref-canon`],
        revision: 2,
        needsReview: false,
      },
      {
        id: `${s}-limits`,
        seriesId: s,
        title: 'Evidence limits',
        type: 'editorial-rule',
        definition:
          'Separate source credibility, claim support, independent observations and editorial interpretation.',
        usageExample: 'A repeated account does not create a second independent observation.',
        scope: 'All episodes',
        approval: 'approved',
        normative: 'required',
        aliases: [],
        linkedConceptIds: [`${s}-definition`],
        episodeIds: [],
        researchReferenceIds: [],
        revision: 1,
        needsReview: false,
      },
      {
        id: `${s}-forbidden`,
        seriesId: s,
        title: s === 'vsa' ? 'Guaranteed productivity' : 'Every retelling is independent',
        type: 'prohibited-framing',
        definition: 'Do not use this unqualified framing without a reviewed bounded explanation.',
        usageExample: 'Replace absolute wording with the supported scope and limitations.',
        scope: 'Titles, promises and takeaways',
        approval: 'approved',
        normative: 'forbidden',
        aliases: [],
        linkedConceptIds: [],
        episodeIds: [],
        researchReferenceIds: [],
        revision: 1,
        needsReview: false,
      },
    );
    state.editorialRules.push(
      {
        id: `${s}-rule-audience`,
        seriesId: s,
        title: 'Audience and format',
        text: 'Introduce terminology before using it and close each episode with its central takeaway.',
        category: 'audience',
        normative: 'required',
        approval: 'approved',
        revision: 1,
      },
      {
        id: `${s}-rule-evidence`,
        seriesId: s,
        title: 'Evidence and disclosure',
        text: 'Cite exact source snapshots; preserve contradictions, uncertainty and asset-rights limitations.',
        category: 'evidence',
        normative: 'required',
        approval: 'approved',
        revision: 1,
      },
    );
    state.visualRules.push({
      id: `${s}-visual`,
      seriesId: s,
      title: 'Source-led visual language',
      text: 'Use legible source locators and restrained comparison graphics. Verify asset rights separately.',
      motif: s === 'vsa' ? 'Task → assistance → review' : 'Record → context → interpretation',
      approval: 'approved',
      revision: 1,
    });
    state.researchReferences.push({
      id: `${s}-ref-canon`,
      seriesId: s,
      canonEntryId: `${s}-definition`,
      researchProjectId: s,
      workspaceId: state.workspace.id,
      sourceId: `${s}-s1`,
      sourceSnapshotId: `${s}-s1-v1`,
      claimId: `${s}-c1`,
      claimRevision: 1,
      evidenceId: `${s}-e1`,
      findingId: `${s}-f1`,
      findingRevision: 1,
      linkedAt: stamp,
      reviewedAt: stamp,
      reviewState: 'reviewed',
      required: true,
    });
    sample.seasons.forEach((titles, seasonIndex) => {
      const seasonId = `${s}-season${seasonIndex + 1}`,
        prefix = `${s}-s${seasonIndex + 1}`;
      state.seasons.push({
        id: seasonId,
        seriesId: s,
        title: seasonIndex === 0 ? 'Season 1 — Foundations' : 'Season 2 — Applications and Limits',
        order: seasonIndex + 1,
        objective:
          seasonIndex === 0
            ? 'Establish shared definitions and build toward a responsible synthesis.'
            : 'Extend the framework through new cases and unresolved questions.',
        status: 'in-progress',
        revision: 1,
      });
      const statuses: EpisodeWorkflowStatus[] = [
        'ready-for-script',
        'evidence-review',
        'drafting',
        'editorial-review',
        'evidence-review',
        'locked',
      ];
      titles.forEach((title, index) => {
        const episodeId = `${prefix}-e${String(index + 1).padStart(2, '0')}`,
          referenceId = `${episodeId}-research`;
        const stale = s === 'vsa' && seasonIndex === 0 && index === 1;
        state.episodes.push({
          id: episodeId,
          seriesId: s,
          seasonId,
          order: index + 1,
          title,
          centralQuestion: `What does ${title.toLowerCase()} establish, and where are its limits?`,
          viewerPromise: `Explain ${title.toLowerCase()} through one traceable, bounded example.`,
          objective: `Develop a clear account of ${title.toLowerCase()} within the season objective.`,
          takeaway:
            'Distinguish the supported observation from assumptions and unresolved questions.',
          viewerSuccessCriterion: `The viewer can explain ${title.toLowerCase()} and name at least one explicit boundary or assumption.`,
          narrativeFunction:
            index === 0
              ? 'Introduce the framework'
              : index === titles.length - 1
                ? 'Synthesize and resolve'
                : 'Develop the central question',
          audienceLevel:
            s === 'vsa' && seasonIndex === 0 && index === 3 ? 'intermediate' : sample.level,
          format: sample.format,
          estimatedDurationMinutes: 12 + index,
          status: seasonIndex === 0 ? (statuses[index] ?? 'drafting') : 'drafting',
          opening: 'Begin with one concrete question and its source context.',
          topics: ['Context and terminology', 'Located evidence', 'Limits and implications'],
          examples: ['A bounded illustrative case'],
          resolution: 'Return to the central question and state what remains uncertain.',
          nextConnection:
            index < titles.length - 1
              ? titles[index + 1]
              : 'Close the season and identify future questions.',
          researchReferenceIds: [referenceId],
          canonEntryIds: [`${s}-definition`, `${s}-limits`],
          narrativeThreadIds: [],
          requiredClaimIds: [`${s}-c1`],
          evidenceReview: stale ? 'pending' : 'approved',
          editorialApproval: index === 0 || index === titles.length - 1 ? 'approved' : 'pending',
          blockingWaiver: '',
          releaseDate: `2026-12-${String(1 + seasonIndex * 12 + index).padStart(2, '0')}`,
          revision: 1,
          needsReview: false,
        });
        state.researchReferences.push({
          id: referenceId,
          seriesId: s,
          episodeId,
          researchProjectId: s,
          workspaceId: state.workspace.id,
          sourceId: `${s}-s${stale ? 2 : 1}`,
          sourceSnapshotId: `${s}-s${stale ? 2 : 1}-v1`,
          claimId: `${s}-c1`,
          claimRevision: 1,
          evidenceId: `${s}-e${stale ? 2 : 1}`,
          findingId: `${s}-f1`,
          findingRevision: 1,
          linkedAt: stamp,
          reviewedAt: stamp,
          reviewState: 'reviewed',
          required: true,
        });
        for (const [beatIndex, beatTitle] of [
          'Opening question',
          'Evidence and explanation',
          'Bounded takeaway',
        ].entries())
          state.episodeBeats.push({
            id: `${episodeId}-planbeat${beatIndex + 1}`,
            seriesId: s,
            episodeId,
            order: beatIndex + 1,
            title: beatTitle,
            description:
              beatIndex === 1
                ? 'Use the exact linked source context; retain uncertainty.'
                : 'A planned editorial beat, not generated script text.',
            type: beatIndex === 0 ? 'setup' : beatIndex === 2 ? 'resolution' : 'development',
            researchReferenceIds: beatIndex === 1 ? [referenceId] : [],
            revision: 1,
          });
      });
      const epIds = state.episodes
        .filter((episode) => episode.seasonId === seasonId)
        .map((episode) => episode.id);
      const threadNames =
        s === 'vsa' && seasonIndex === 0
          ? [
              'Core Definition',
              'Productivity Evidence',
              'Failure & Risk',
              'Workflow Design',
              'Cost & ROI',
              'Human–AI Collaboration',
              'Audience Promise',
              'Research Validation',
            ]
          : ['Core Question', 'Evidence and Interpretation', 'Human Decisions'];
      threadNames.forEach((title, index) => {
        const threadId = `${prefix}-thread${index + 1}`,
          start = epIds[Math.min(index, epIds.length - 1)],
          end = epIds[epIds.length - 1];
        state.threads.push({
          id: threadId,
          seriesId: s,
          seasonId,
          title,
          description: `Track how ${title.toLowerCase()} develops across episodes.`,
          category:
            index === 1
              ? 'Evidence progression'
              : index === 2
                ? 'Conflict/risk'
                : 'Thematic development',
          status: 'active',
          color: ['#6bbfb1', '#88a9cf', '#b79bca', '#d1ad73'][index % 4],
          revision: 1,
        });
        state.arcBeats.push({
          id: `${threadId}-setup`,
          seriesId: s,
          threadId,
          episodeId: start,
          title: `Introduce ${title}`,
          type: 'setup',
          description: 'Establish a bounded narrative promise.',
          researchReferenceIds: [`${start}-research`],
          approval: 'approved',
          revision: 1,
        });
        if (index !== 2)
          state.arcBeats.push({
            id: `${threadId}-payoff`,
            seriesId: s,
            threadId,
            episodeId: end,
            title: `Resolve ${title}`,
            type: 'payoff',
            description: 'Return to the original promise and make remaining limitations explicit.',
            researchReferenceIds: [`${end}-research`],
            approval: 'approved',
            revision: 1,
          });
        state.setups.push({
          id: `${threadId}-link`,
          seriesId: s,
          seasonId,
          threadId,
          setupBeatId: `${threadId}-setup`,
          payoffBeatId: index === 2 ? null : `${threadId}-payoff`,
          promise: `Develop and revisit ${title.toLowerCase()}.`,
          status: index === 2 ? 'open' : 'resolved',
          reviewStatus: index === 2 ? 'pending' : 'approved',
          nonlinearReviewed: false,
          reviewRationale: index === 2 ? '' : 'Reviewed linear setup and payoff placement.',
          revision: 1,
        });
        for (const episode of state.episodes.filter(
          (episode) => episode.id === start || episode.id === end,
        ))
          episode.narrativeThreadIds.push(threadId);
      });
      const pairs =
        s === 'vsa' && seasonIndex === 0
          ? [
              [0, 2],
              [1, 4],
              [2, 3],
              [3, 5],
              [4, 5],
            ]
          : [[0, 1]];
      for (const [index, pair] of pairs.entries())
        state.dependencies.push({
          id: `${prefix}-dep${index + 1}`,
          seriesId: s,
          seasonId,
          fromEpisodeId: epIds[pair[0]],
          toEpisodeId: epIds[pair[1]],
          type: 'prerequisite',
          description: 'Establish the earlier concept before its dependent explanation.',
          status: 'approved',
          revision: 1,
        });
      if (s === 'vsa' && seasonIndex === 0) {
        state.dependencies.push({
          id: 'vsa-invalid-candidate',
          seriesId: s,
          seasonId,
          fromEpisodeId: epIds[5],
          toEpisodeId: epIds[0],
          type: 'prerequisite',
          description:
            'Deliberately invalid cycle candidate for preview and validator testing; inactive.',
          status: 'proposed',
          revision: 1,
        });
        state.conceptMappings!.push(
          {
            id: 'vsa-cm-task-boundary',
            seriesId: s,
            seasonId,
            conceptId: 'concept-task-boundary',
            label: 'Task–review boundary',
            introducedInEpisodeId: epIds[0],
            introducedInBeatId: `${epIds[0]}-planbeat2`,
            requiredByEpisodeIds: [epIds[2]],
            recapHint:
              'Recap in 20s: VSA delegates bounded steps while a named human operator keeps review ownership.',
          },
          {
            id: 'vsa-cm-net-time-saved',
            seriesId: s,
            seasonId,
            conceptId: 'concept-net-time-saved',
            label: 'Net time saved',
            introducedInEpisodeId: epIds[1],
            introducedInBeatId: `${epIds[1]}-planbeat2`,
            requiredByEpisodeIds: [epIds[4]],
            recapHint:
              'Recap in 25s: Net time saved subtracts review and verification overhead from gross task time saved.',
          },
          {
            id: 'vsa-cm-failure-modes',
            seriesId: s,
            seasonId,
            conceptId: 'concept-failure-modes',
            label: 'Delegation failure modes',
            introducedInEpisodeId: epIds[2],
            introducedInBeatId: `${epIds[2]}-planbeat2`,
            requiredByEpisodeIds: [epIds[3]],
            recapHint:
              'Recap in 20s: Unchecked handoffs fail silently when scope boundaries and error checks are missing.',
          },
          {
            id: 'vsa-cm-review-checkpoint',
            seriesId: s,
            seasonId,
            conceptId: 'concept-review-checkpoint',
            label: 'Review checkpoint',
            introducedInEpisodeId: epIds[3],
            introducedInBeatId: `${epIds[3]}-planbeat2`,
            requiredByEpisodeIds: [epIds[5]],
            recapHint:
              'Recap in 20s: A review checkpoint verifies outputs against source rules before downstream handoff.',
          },
          {
            id: 'vsa-cm-break-even',
            seriesId: s,
            seasonId,
            conceptId: 'concept-break-even',
            label: 'Break-even',
            introducedInEpisodeId: epIds[4],
            introducedInBeatId: `${epIds[4]}-planbeat2`,
            requiredByEpisodeIds: [epIds[5]],
            recapHint:
              'Recap in 25s: Automation reaches break-even only when cumulative net time saved exceeds setup and maintenance cost.',
          },
        );
      }
      if (s === 'apollo' && seasonIndex === 0) {
        state.conceptMappings!.push(
          {
            id: 'apollo-cm-primary-record',
            seriesId: s,
            seasonId,
            conceptId: 'concept-primary-mission-record',
            label: 'Primary mission record',
            introducedInEpisodeId: epIds[0],
            introducedInBeatId: `${epIds[0]}-planbeat2`,
            requiredByEpisodeIds: [epIds[1], epIds[3]],
            recapHint:
              'Recap in 20s: Contemporaneous mission logs preserve date, authorship and operational uncertainty.',
          },
          {
            id: 'apollo-cm-decision-context',
            seriesId: s,
            seasonId,
            conceptId: 'concept-dated-decision-context',
            label: 'Dated decision context',
            introducedInEpisodeId: epIds[1],
            introducedInBeatId: `${epIds[1]}-planbeat2`,
            requiredByEpisodeIds: [epIds[3]],
            recapHint:
              'Recap in 25s: Decisions are evaluated against what flight controllers knew at that timestamp, not retrospective summaries.',
          },
        );
      }
      if (s === 'ct-series' && seasonIndex === 0) {
        state.conceptMappings!.push({
          id: 'ct-cm-window-sequence',
          seriesId: s,
          seasonId,
          conceptId: 'concept-window-sequence',
          label: 'Systematic window sequence',
          introducedInEpisodeId: epIds[0],
          introducedInBeatId: `${epIds[0]}-planbeat2`,
          requiredByEpisodeIds: [epIds[1], epIds[2]],
          recapHint:
            'Recap in 20s: Review brain, subdural and bone windows systematically before forming an impression.',
        });
      }
    });
    const episodeIds = state.episodes
      .filter((episode) => episode.seriesId === s)
      .map((episode) => episode.id);
    for (const entry of state.canon.filter(
      (entry) => entry.seriesId === s && entry.normative !== 'forbidden',
    ))
      entry.episodeIds = [...episodeIds];
    const entry = state.canon.find((item) => item.id === `${s}-definition`)!;
    const before = {
      ...structuredClone(entry),
      definition: 'An earlier approved editorial definition with narrower wording.',
      revision: 1,
    };
    state.revisions.push({
      id: `${s}-revision1`,
      seriesId: s,
      targetKind: 'canon',
      targetId: entry.id,
      previousRevision: 1,
      revision: 2,
      actor: 'local-editor',
      at: stamp,
      summary: 'Clarified definition while retaining evidence scope.',
      approval: 'approved',
      before,
      after: structuredClone(entry),
      affectedEpisodeIds: episodeIds,
    });
    const impact: ChangeImpact = {
      id: `${s}-canon-impact`,
      seriesId: s,
      targetKind: 'canon',
      targetId: entry.id,
      episodeIds,
      threadIds: state.threads.filter((thread) => thread.seriesId === s).map((thread) => thread.id),
      canonEntryIds: state.canon
        .filter((c) => c.seriesId === s && c.episodeIds.length > 0)
        .map((c) => c.id),
      researchReferenceIds: state.researchReferences
        .filter((r) => r.seriesId === s)
        .map((r) => r.id),
      lockedEpisodeIds: state.episodes
        .filter((episode) => episode.seriesId === s && episode.status === 'locked')
        .map((episode) => episode.id),
      actions: [
        'Review affected episodes and linked research references.',
        'Approved and locked content is preserved until an explicit change is applied.',
      ],
      approvalState: 'pending',
      simulated: true,
    };
    state.impacts.push(impact);
    state.proposals.push(
      {
        id: `${s}-proposal-canon`,
        seriesId: s,
        targetKind: 'canon',
        targetId: entry.id,
        baseRevision: entry.revision,
        changes: {
          definition: `${entry.definition} Keep the audience-facing explanation concise and source-bounded.`,
        },
        summary: 'Clarify the canonical definition',
        rationale: 'Deterministic local editorial suggestion; no skill executed.',
        actor: 'continuity-guardian',
        status: 'pending',
        impact: structuredClone(impact),
        createdAt: stamp,
        reviewedAt: null,
        simulated: true,
      },
      {
        id: `${s}-proposal-rejected`,
        seriesId: s,
        targetKind: 'canon',
        targetId: entry.id,
        baseRevision: entry.revision,
        changes: { definition: 'Treat all illustrative observations as universal facts.' },
        summary: 'Rejected unqualified framing',
        rationale: 'This proposal discards evidence limitations and was explicitly rejected.',
        actor: 'local-editor',
        status: 'rejected',
        impact: {
          ...structuredClone(impact),
          id: `${s}-rejected-impact`,
          approvalState: 'rejected',
        },
        createdAt: stamp,
        reviewedAt: stamp,
        simulated: true,
      },
    );
    state.agentProposals.push({
      id: `${s}-agent-proposal1`,
      seriesId: s,
      agentId: 'continuity-guardian',
      title: 'Review the proposed definition change',
      explanation:
        'Compare its wording, linked episodes and immutable research basis before making a decision.',
      changeProposalId: `${s}-proposal-canon`,
      episodeIds,
      status: 'pending',
      simulated: true,
    });
    state.agentRuns.push({
      id: `${s}-agent-run1`,
      seriesId: s,
      agentId: 'continuity-guardian',
      episodeId: null,
      status: 'completed',
      proposalIds: [`${s}-agent-proposal1`],
      summary: 'Illustrative rule-based review. No provider, model or skill script was executed.',
      at: stamp,
      simulated: true,
    });
    state.events.push({
      id: `${s}-event1`,
      seriesId: s,
      sequence: state.events.length + 1,
      at: stamp,
      type: 'created',
      entityId: s,
      message: 'Deterministic Series Studio fixtures loaded.',
      simulated: true,
    });
  }
  buildSeriesCouncilMetadata(state);
  return structuredClone(state);
}

function buildSeriesCouncilMetadata(state: SeriesState) {
  const catalog = new RegistrySeriesSkillCatalog();
  const agents = [
    [
      'strategist',
      'Series Strategist',
      'Series scope and audience alignment',
      'series-builder',
      'builder',
    ],
    [
      'continuity-guardian',
      'Continuity Guardian',
      'Canon and cross-episode continuity',
      'canon-keeper-skill',
      'bible',
    ],
    [
      'research-advisor',
      'Research Advisor',
      'Evidence-aware editorial review',
      'research-to-script-skill',
      'episodes',
    ],
    [
      'episode-architect',
      'Episode Architect',
      'Episode structure and viewer promise',
      'long-form-episode-architect-skill',
      'episodes',
    ],
    [
      'thread-architect',
      'Thread Architect',
      'Narrative arc and setup/payoff review',
      'series-arc-orchestrator-skill',
      'arc-timeline',
    ],
    [
      'editorial-guardian',
      'Editorial Guardian',
      'Tone, terminology and editorial standards',
      'story-red-team',
      'bible',
    ],
    [
      'impact-reviewer',
      'Impact Reviewer',
      'Proposed change impact and stable relationships',
      'story-series-builder-skill',
      'builder',
    ],
  ];
  agents.forEach(([id, name, capability, requestedSkillId, view]) => {
    const skill = catalog.resolve(requestedSkillId);
    state.agents.push({
      id,
      name,
      role: name,
      capability,
      skillIds: skill ? [skill.id] : [],
      configured: id === 'continuity-guardian' || id === 'strategist',
      connected: false,
    });
    state.skillAssignments.push({
      id: `${id}-assignment`,
      agentId: id,
      requestedSkillId,
      skillId: skill?.id ?? null,
      views: [view as SeriesView],
      capability,
      mappingBasis: skill
        ? `Resolved supplied token to historical registry ID ${skill.id}; execution remains ${skill.manifest.executableStatus}.`
        : 'No exact ID or unique display alias matched the imported registry. Unavailable.',
    });
  });
  const supporting: [string, string, SeriesView[], string][] = [
    [
      'strategist',
      'series-universe-skill',
      ['builder', 'bible'],
      'Series identity and shared canon vocabulary',
    ],
    ['episode-architect', 'story-beats', ['episodes', 'arc-timeline'], 'Narrative beat structure'],
    ['episode-architect', 'story-matchmaker-skill', ['episodes'], 'Story archetype selection'],
    [
      'strategist',
      'narrative-batching-skill',
      ['builder', 'episodes'],
      'Thematic grouping and production batches',
    ],
    [
      'research-advisor',
      'story-to-script-skill',
      ['episodes'],
      'Structured script handoff context',
    ],
  ];
  for (const [agentId, requestedSkillId, views, capability] of supporting) {
    const skill = catalog.resolve(requestedSkillId);
    state.skillAssignments.push({
      id: `${agentId}-${requestedSkillId}`,
      agentId,
      requestedSkillId,
      skillId: skill?.id ?? null,
      views,
      capability,
      mappingBasis: skill
        ? `Resolved supplied registry token to ${skill.id}. Runtime execution remains unverified.`
        : 'No exact ID or unique supplied alias found; unavailable.',
    });
    if (skill) state.agents.find((a) => a.id === agentId)!.skillIds.push(skill.id);
  }
}

export interface SessionSeriesWorkspaceSeed {
  workspaceId: string;
  name: string;
}

/**
 * Creates an honest empty Series Studio state for any newly created or non-fixture session workspace.
 * Contains zero VSA, Apollo, or Medical Media fixture records while keeping domain-neutral council descriptors.
 */
export function createSessionSeriesState(workspace: SessionSeriesWorkspaceSeed): SeriesState {
  const state: SeriesState = {
    schemaVersion: 1,
    workspace: {
      id: workspace.workspaceId,
      name: workspace.name,
    },
    series: [],
    seasons: [],
    audiences: [],
    promises: [],
    blueprints: [],
    bibles: [],
    canon: [],
    editorialRules: [],
    visualRules: [],
    episodes: [],
    episodeBeats: [],
    dependencies: [],
    threads: [],
    arcBeats: [],
    setups: [],
    researchReferences: [],
    revisions: [],
    proposals: [],
    impacts: [],
    agentProposals: [],
    agents: [],
    skillAssignments: [],
    agentRuns: [],
    events: [],
    handoffs: [],
    conceptMappings: [],
  };
  buildSeriesCouncilMetadata(state);
  return structuredClone(state);
}
