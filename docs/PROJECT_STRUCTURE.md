# VAS project structure

**14 December 2026** · **804 files** · [Directory tree](#directory-tree) · [AI System](#ai-system) · [Project setup](#project-setup)

Video Agent Studio uses SvelteKit for the application and a local Python service for transcription. Start with the directory tree to locate a file, or choose a feature below to see its routes, logic, interface, documentation and tests together.

## File index

| Area | Jump to file summaries |
| --- | --- |
| AI and workflows | [AI System](#ai-system) · [Creative Workflows](#creative-workflows) |
| Application | [Project setup](#project-setup) · [Shared navigation](#shared-navigation) · [Production integration](#production-integration) |
| Ideas and research | [Ideas Lab](#ideas-lab) · [Research Lab](#research-lab) · [Series Studio](#series-studio) · [Transcript](#transcript) |
| Story Intelligence | [Narrative Structure](#narrative-structure) · [Key Moments](#key-moments) · [Scenes and Topics](#scenes-and-topics) · [Teaching Flow](#teaching-flow) · [Story Diagnostics](#story-diagnostics) · [Compare Versions](#compare-versions) |
| Writing and visual planning | [Script](#script) · [Storyboard](#storyboard) · [Shot List](#shot-list) |
| Production Plan | [Blueprint](#blueprint) · [Runway](#runway) · [Readiness](#readiness) |
| Media and execution | [Library](#library) · [Media Intelligence](#media-intelligence) · [Templates](#templates) · [Studio](#studio) |
| Analysis and distribution | [Analyze](#analyze) · [Channels](#channels) |
| Supporting files | [Static assets](#static-assets) · [Verification tools](#verification-tools) |

Each table header gives the folder relative to `vas/`. Select a filename to open it. Browser result files record earlier runs. The corresponding smoke scripts exercise those views.

## Directory tree

```text
vas/
├── docs/                 Implementation reports, integration notes and this guide
├── services/
│   └── transcript/       Local Whisper setup and transcription server
├── src/
│   ├── lib/
│   │   ├── ai-system/    AI policies, scenarios, skill registry and state
│   │   ├── components/   Shared controls and feature interfaces
│   │   ├── data/         Navigation and Ideas Lab data
│   │   ├── integration/  Shared sessions, revision links and handoffs
│   │   └── types/        Shared idea and production definitions
│   ├── routes/           SvelteKit pages, layouts, loaders and redirects
│   ├── app.css           Global styles
│   └── app.html          HTML document shell
├── static/               Browser icon and reference images
└── verification/         Tests, browser checks, saved results and helper scripts
```

This overview shows the main folders. The expanded tree covers every project file Git lists, including local additions and this guide. Git metadata, installed dependencies, generated builds, local models, caches and ignored screenshots are excluded.

<details>
<summary>Expand the complete tree (804 files in 116 subdirectories)</summary>

```text
vas/
├── docs/
│   ├── agents-v21.md
│   ├── ai-system-v20.md
│   ├── analyze-v14.md
│   ├── audience-v17.md
│   ├── BUILD_LEDGER.md
│   ├── channels-v27.md
│   ├── compare-versions-v5.md
│   ├── content-retention-v15.md
│   ├── context-memory-v24.md
│   ├── creative-workflows-v12.md
│   ├── evolution-lab-v26.md
│   ├── experiments-v18.md
│   ├── ideas-lab-v3.md
│   ├── key-moments-v7.md
│   ├── learning-v19.md
│   ├── library-v7.md
│   ├── media-intelligence-v7.md
│   ├── narrative-structure-v4.md
│   ├── opportunities-v16.md
│   ├── pre-production-integration-gate.md
│   ├── production-blueprint-v6.md
│   ├── production-readiness-v7.md
│   ├── production-runway-v6.md
│   ├── PROJECT_STRUCTURE.md
│   ├── research-integration-blueprint.md
│   ├── research-lab-v3.1.md
│   ├── scenes-topics-v3.1.md
│   ├── script-intelligence-v5.md
│   ├── series-studio-v3.1.md
│   ├── shot-list-intelligence-v5.md
│   ├── skills-tools-v22.md
│   ├── story-diagnostics-v6.md
│   ├── story-intelligence-navigation-v4.md
│   ├── storyboard-intelligence-v5.md
│   ├── studio-v13.md
│   ├── teaching-flow-v4.md
│   ├── templates-v7.md
│   ├── transcript-intelligence-v3.md
│   └── workspace-navigation-v7.md
├── services/
│   └── transcript/
│       ├── download_model.py
│       ├── requirements.txt
│       └── server.py
├── src/
│   ├── lib/
│   │   ├── ai-system/
│   │   │   ├── agents-councils-engine.ts
│   │   │   ├── agents-v21-domain.ts
│   │   │   ├── agents-v21-engine.ts
│   │   │   ├── agents-v21-fixtures.ts
│   │   │   ├── capabilities-routing-engine.ts
│   │   │   ├── context-governance-budget-engine.ts
│   │   │   ├── context-memory-v24-domain.ts
│   │   │   ├── context-memory-v24-engine.ts
│   │   │   ├── context-memory-v24-fixtures.ts
│   │   │   ├── domain.ts
│   │   │   ├── engines.ts
│   │   │   ├── evolution-lab-v26-domain.ts
│   │   │   ├── evolution-lab-v26-engine.ts
│   │   │   ├── evolution-lab-v26-fixtures.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── navigation.ts
│   │   │   ├── registry.generated.ts
│   │   │   ├── runs-evolution-engine.ts
│   │   │   ├── scene-operation.ts
│   │   │   ├── skills-tools-v22-domain.ts
│   │   │   ├── skills-tools-v22-engine.ts
│   │   │   ├── skills-tools-v22-fixtures.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── analyze/
│   │   │   ├── audience-v17-domain.ts
│   │   │   ├── audience-v17-engine.ts
│   │   │   ├── audience-v17-fixtures.ts
│   │   │   ├── domain.ts
│   │   │   ├── engines.ts
│   │   │   ├── experiment-learning-engine.ts
│   │   │   ├── experiments-v18-domain.ts
│   │   │   ├── experiments-v18-engine.ts
│   │   │   ├── experiments-v18-fixtures.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── learning-v19-domain.ts
│   │   │   ├── learning-v19-engine.ts
│   │   │   ├── learning-v19-fixtures.ts
│   │   │   ├── metric-baseline-engine.ts
│   │   │   ├── navigation.ts
│   │   │   ├── opportunities-v16-domain.ts
│   │   │   ├── opportunities-v16-engine.ts
│   │   │   ├── opportunities-v16-fixtures.ts
│   │   │   ├── retention-evidence-engine.ts
│   │   │   ├── retention-v15-domain.ts
│   │   │   ├── retention-v15-engine.ts
│   │   │   ├── retention-v15-fixtures.ts
│   │   │   ├── skills-platforms.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── blueprint/
│   │   │   ├── analysis.ts
│   │   │   ├── compiler.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── handoff.ts
│   │   │   ├── models.ts
│   │   │   ├── repository.ts
│   │   │   ├── skills.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── channels/
│   │   │   ├── domain.ts
│   │   │   ├── engine.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── navigation.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── compare-versions/
│   │   │   ├── compare.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── merge.ts
│   │   │   ├── models.ts
│   │   │   ├── review.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── components/
│   │   │   ├── ai-system/
│   │   │   │   ├── agents/
│   │   │   │   │   ├── AgentsArchitectMode.svelte
│   │   │   │   │   ├── AgentsAuthorityInspector.svelte
│   │   │   │   │   ├── AgentsBottomDock.svelte
│   │   │   │   │   ├── AgentsCompareMode.svelte
│   │   │   │   │   ├── AgentsCouncilMode.svelte
│   │   │   │   │   ├── AgentsModals.svelte
│   │   │   │   │   ├── AgentsRegistryMode.svelte
│   │   │   │   │   ├── AgentsRegistryRail.svelte
│   │   │   │   │   ├── AgentsRelationshipMode.svelte
│   │   │   │   │   └── AgentsSummaryHeader.svelte
│   │   │   │   ├── context-memory/
│   │   │   │   │   ├── ContextComposerAndRetrievalModes.svelte
│   │   │   │   │   ├── ContextIntegrityAndContinuityModes.svelte
│   │   │   │   │   ├── ContextMemoryAndLifecycleModes.svelte
│   │   │   │   │   ├── ContextMemoryBottomDock.svelte
│   │   │   │   │   ├── ContextMemoryLeftRail.svelte
│   │   │   │   │   ├── ContextMemoryRightInspector.svelte
│   │   │   │   │   ├── ContextMemorySummaryHeader.svelte
│   │   │   │   │   └── ContextTemporalAndOptimizationModes.svelte
│   │   │   │   ├── evolution-lab/
│   │   │   │   │   ├── EvolutionArenaMode.svelte
│   │   │   │   │   ├── EvolutionCampaignsAndBenchmarksModes.svelte
│   │   │   │   │   ├── EvolutionEvaluatorsAndMutationsModes.svelte
│   │   │   │   │   ├── EvolutionLabBottomDock.svelte
│   │   │   │   │   ├── EvolutionLabLeftRail.svelte
│   │   │   │   │   ├── EvolutionLabRightInspector.svelte
│   │   │   │   │   ├── EvolutionLabSummaryHeader.svelte
│   │   │   │   │   └── EvolutionRegressionLineageReleaseModes.svelte
│   │   │   │   ├── skills-tools/
│   │   │   │   │   ├── SkillsToolsAtlasAndRegistryModes.svelte
│   │   │   │   │   ├── SkillsToolsBottomDock.svelte
│   │   │   │   │   ├── SkillsToolsCreationModal.svelte
│   │   │   │   │   ├── SkillsToolsDepAndMaintModes.svelte
│   │   │   │   │   ├── SkillsToolsEngineeringMode.svelte
│   │   │   │   │   ├── SkillsToolsLeftRail.svelte
│   │   │   │   │   ├── SkillsToolsResolutionMode.svelte
│   │   │   │   │   ├── SkillsToolsRightInspector.svelte
│   │   │   │   │   ├── SkillsToolsSummaryHeader.svelte
│   │   │   │   │   └── SkillsToolsToolAndCertModes.svelte
│   │   │   │   ├── AgentsView.svelte
│   │   │   │   ├── AiSystemContextHeader.svelte
│   │   │   │   ├── AiSystemRightInspector.svelte
│   │   │   │   ├── AiSystemShell.svelte
│   │   │   │   ├── BudgetGovernorStrip.svelte
│   │   │   │   ├── CommandCenterView.svelte
│   │   │   │   ├── ContextMemoryView.svelte
│   │   │   │   ├── EvolutionLabView.svelte
│   │   │   │   ├── GovernanceView.svelte
│   │   │   │   ├── ModelsView.svelte
│   │   │   │   ├── ProvidersView.svelte
│   │   │   │   ├── RunsObservabilityView.svelte
│   │   │   │   └── SkillsToolsView.svelte
│   │   │   ├── analyze/
│   │   │   │   ├── audience/
│   │   │   │   │   ├── AudienceCohortAtlasPanel.svelte
│   │   │   │   │   ├── AudienceComparativeAlignmentPanel.svelte
│   │   │   │   │   ├── AudienceEvidenceInspector.svelte
│   │   │   │   │   ├── AudienceVoiceNeedsPanel.svelte
│   │   │   │   │   └── AudienceWorkbenchToolbar.svelte
│   │   │   │   ├── experiments/
│   │   │   │   │   ├── ExperimentAnalysisAndDecisionStage.svelte
│   │   │   │   │   ├── ExperimentBottomDock.svelte
│   │   │   │   │   ├── ExperimentDesignAndMonitoringStage.svelte
│   │   │   │   │   ├── ExperimentMethodologyInspector.svelte
│   │   │   │   │   ├── ExperimentRegisterRail.svelte
│   │   │   │   │   └── ExperimentWorkbenchHeader.svelte
│   │   │   │   ├── learning/
│   │   │   │   │   ├── LearningBottomDock.svelte
│   │   │   │   │   ├── LearningEvolutionPlaybookImpactStage.svelte
│   │   │   │   │   ├── LearningInboxAndExplorerRail.svelte
│   │   │   │   │   ├── LearningKnowledgeInspector.svelte
│   │   │   │   │   ├── LearningRegistryAndGraphStage.svelte
│   │   │   │   │   └── LearningWorkbenchHeader.svelte
│   │   │   │   ├── opportunities/
│   │   │   │   │   ├── OpportunityAnalyticalDock.svelte
│   │   │   │   │   ├── OpportunityDecisionInspector.svelte
│   │   │   │   │   ├── OpportunityFrontierAndPortfolio.svelte
│   │   │   │   │   └── OpportunityWorkbenchToolbar.svelte
│   │   │   │   ├── retention/
│   │   │   │   │   ├── RetentionEvidenceInspector.svelte
│   │   │   │   │   ├── RetentionSecondaryPanels.svelte
│   │   │   │   │   ├── RetentionWorkbenchToolbar.svelte
│   │   │   │   │   └── SemanticRetentionCanvas.svelte
│   │   │   │   ├── ActionHandoffModal.svelte
│   │   │   │   ├── AnalyzeContextHeader.svelte
│   │   │   │   ├── AnalyzeRightInspector.svelte
│   │   │   │   ├── AnalyzeShell.svelte
│   │   │   │   ├── AudienceView.svelte
│   │   │   │   ├── ContentRetentionView.svelte
│   │   │   │   ├── ExperimentsView.svelte
│   │   │   │   ├── LearningView.svelte
│   │   │   │   ├── OpportunitiesView.svelte
│   │   │   │   └── OverviewView.svelte
│   │   │   ├── channels/
│   │   │   │   ├── ChannelsAudienceView.svelte
│   │   │   │   ├── ChannelsBottomDock.svelte
│   │   │   │   ├── ChannelsContextHeader.svelte
│   │   │   │   ├── ChannelsOperationsView.svelte
│   │   │   │   ├── ChannelsOverviewView.svelte
│   │   │   │   ├── ChannelsRightInspector.svelte
│   │   │   │   ├── ChannelsShell.svelte
│   │   │   │   ├── CompetitorsView.svelte
│   │   │   │   ├── ConnectedChannelsView.svelte
│   │   │   │   ├── DistributionView.svelte
│   │   │   │   └── PublishingView.svelte
│   │   │   ├── library/
│   │   │   │   ├── AssetBrowser.svelte
│   │   │   │   ├── AssetExplorer.svelte
│   │   │   │   ├── AssetInspector.svelte
│   │   │   │   ├── AssetOperationsDock.svelte
│   │   │   │   ├── BulkOperationsModal.svelte
│   │   │   │   ├── DuplicateInspector.svelte
│   │   │   │   ├── HandoffPreviewModal.svelte
│   │   │   │   ├── IngestWizard.svelte
│   │   │   │   ├── LibraryAdvisorDrawer.svelte
│   │   │   │   ├── LibraryHeader.svelte
│   │   │   │   ├── LibraryWorkspace.svelte
│   │   │   │   ├── PortabilityManifestModal.svelte
│   │   │   │   └── RelinkResolver.svelte
│   │   │   ├── media-intelligence/
│   │   │   │   ├── discovery/
│   │   │   │   │   ├── ContextCapsule.svelte
│   │   │   │   │   ├── DiscoveryAdvisor.svelte
│   │   │   │   │   ├── DiscoveryCanvas.svelte
│   │   │   │   │   ├── DiscoveryCommandBar.svelte
│   │   │   │   │   ├── DiscoveryScopes.svelte
│   │   │   │   │   ├── ExplainableRetrieval.svelte
│   │   │   │   │   ├── HandoffPreview.svelte
│   │   │   │   │   ├── IndexHealth.svelte
│   │   │   │   │   ├── MediaDetail.svelte
│   │   │   │   │   ├── MediaIntelligenceWorkspace.svelte
│   │   │   │   │   ├── MediaSourceViewer.svelte
│   │   │   │   │   ├── RetrievalPassport.svelte
│   │   │   │   │   ├── SearchResultList.svelte
│   │   │   │   │   ├── SemanticTemporalSpine.svelte
│   │   │   │   │   ├── SmartCollections.svelte
│   │   │   │   │   └── TemporalInspector.svelte
│   │   │   │   └── scenes-topics/
│   │   │   │       ├── OpportunityPanel.svelte
│   │   │   │       ├── ReferenceList.svelte
│   │   │   │       ├── SceneExplorer.svelte
│   │   │   │       ├── SceneInspector.svelte
│   │   │   │       ├── ScenesAdvisor.svelte
│   │   │   │       ├── ScenesDialogs.svelte
│   │   │   │       ├── ScenesTopicsWorkspace.svelte
│   │   │   │       ├── SceneTopicMatrix.svelte
│   │   │   │       ├── SceneTopicTimeline.svelte
│   │   │   │       └── TopicExplorer.svelte
│   │   │   ├── pre-production/
│   │   │   │   ├── blueprint/
│   │   │   │   │   ├── Canvas.svelte
│   │   │   │   │   ├── Contract.svelte
│   │   │   │   │   ├── Diagnostics.svelte
│   │   │   │   │   ├── Dialog.svelte
│   │   │   │   │   ├── Editor.svelte
│   │   │   │   │   ├── Inspector.svelte
│   │   │   │   │   ├── Matrix.svelte
│   │   │   │   │   └── Workspace.svelte
│   │   │   │   ├── compare-versions/
│   │   │   │   │   ├── Canvas.svelte
│   │   │   │   │   ├── Dialog.svelte
│   │   │   │   │   ├── Inspector.svelte
│   │   │   │   │   ├── ReviewPanels.svelte
│   │   │   │   │   ├── VersionStack.svelte
│   │   │   │   │   └── Workspace.svelte
│   │   │   │   ├── creative-workflows/
│   │   │   │   │   ├── BottomDock.svelte
│   │   │   │   │   ├── ContextualInspector.svelte
│   │   │   │   │   ├── CreativeWorkflowsShell.svelte
│   │   │   │   │   ├── ExecutionHistoryView.svelte
│   │   │   │   │   ├── ExecutionPlanModal.svelte
│   │   │   │   │   ├── GraphCanvas.svelte
│   │   │   │   │   ├── GraphCommandBar.svelte
│   │   │   │   │   ├── GraphEditorView.svelte
│   │   │   │   │   ├── GraphLeftRail.svelte
│   │   │   │   │   ├── ManifestImportExportModal.svelte
│   │   │   │   │   ├── SkillMapInsightsDrawer.svelte
│   │   │   │   │   └── WorkflowLibraryView.svelte
│   │   │   │   ├── ideas/
│   │   │   │   │   ├── IdeaAgentPanel.svelte
│   │   │   │   │   ├── IdeaBriefDialog.svelte
│   │   │   │   │   ├── IdeaCard.svelte
│   │   │   │   │   ├── IdeaDialog.svelte
│   │   │   │   │   ├── IdeaInbox.svelte
│   │   │   │   │   ├── IdeaInspector.svelte
│   │   │   │   │   ├── IdeaMutationCanvas.svelte
│   │   │   │   │   ├── IdeasBoard.svelte
│   │   │   │   │   ├── IdeasClusters.svelte
│   │   │   │   │   ├── IdeasHeader.svelte
│   │   │   │   │   ├── IdeasTimeline.svelte
│   │   │   │   │   └── IdeaVault.svelte
│   │   │   │   ├── key-moments/
│   │   │   │   │   ├── Atlas.svelte
│   │   │   │   │   ├── CandidateImport.svelte
│   │   │   │   │   ├── Compare.svelte
│   │   │   │   │   ├── CutSandbox.svelte
│   │   │   │   │   ├── EditorialReview.svelte
│   │   │   │   │   ├── Handoff.svelte
│   │   │   │   │   ├── Inspector.svelte
│   │   │   │   │   ├── MomentsWorkspace.svelte
│   │   │   │   │   ├── Overview.svelte
│   │   │   │   │   ├── Passport.svelte
│   │   │   │   │   └── Still.svelte
│   │   │   │   ├── narrative/
│   │   │   │   │   ├── BeatInspector.svelte
│   │   │   │   │   ├── DigitalTwin.svelte
│   │   │   │   │   ├── NarrativeDialogs.svelte
│   │   │   │   │   ├── NarrativeWorkspace.svelte
│   │   │   │   │   ├── Relationships.svelte
│   │   │   │   │   ├── StoryCouncil.svelte
│   │   │   │   │   └── StoryOutline.svelte
│   │   │   │   ├── readiness/
│   │   │   │   │   ├── Badge.svelte
│   │   │   │   │   ├── Dialog.svelte
│   │   │   │   │   ├── Inspector.svelte
│   │   │   │   │   ├── Lower.svelte
│   │   │   │   │   ├── Navigator.svelte
│   │   │   │   │   └── Workspace.svelte
│   │   │   │   ├── research/
│   │   │   │   │   ├── ResearchCouncil.svelte
│   │   │   │   │   ├── ResearchDiscovery.svelte
│   │   │   │   │   ├── ResearchEvidence.svelte
│   │   │   │   │   ├── ResearchHandoffDialog.svelte
│   │   │   │   │   ├── ResearchOverview.svelte
│   │   │   │   │   ├── ResearchRuns.svelte
│   │   │   │   │   ├── ResearchScenePreview.svelte
│   │   │   │   │   ├── ResearchShell.svelte
│   │   │   │   │   ├── ResearchSkills.svelte
│   │   │   │   │   ├── ResearchSynthesis.svelte
│   │   │   │   │   └── ResearchVaults.svelte
│   │   │   │   ├── runway/
│   │   │   │   │   ├── Dialog.svelte
│   │   │   │   │   ├── Dock.svelte
│   │   │   │   │   ├── Edit.svelte
│   │   │   │   │   ├── Gantt.svelte
│   │   │   │   │   ├── Inspector.svelte
│   │   │   │   │   └── Workspace.svelte
│   │   │   │   ├── script/
│   │   │   │   │   ├── AuthoringForm.svelte
│   │   │   │   │   ├── Canvas.svelte
│   │   │   │   │   ├── Dialog.svelte
│   │   │   │   │   ├── EditorialForm.svelte
│   │   │   │   │   ├── Inspector.svelte
│   │   │   │   │   ├── Navigator.svelte
│   │   │   │   │   ├── Panels.svelte
│   │   │   │   │   ├── ProductionForm.svelte
│   │   │   │   │   └── Workspace.svelte
│   │   │   │   ├── series/
│   │   │   │   │   ├── ArcTimeline.svelte
│   │   │   │   │   ├── EpisodePlanner.svelte
│   │   │   │   │   ├── SeriesBible.svelte
│   │   │   │   │   ├── SeriesBuilder.svelte
│   │   │   │   │   ├── SeriesCouncil.svelte
│   │   │   │   │   ├── SeriesEditDialog.svelte
│   │   │   │   │   ├── SeriesHandoffDialog.svelte
│   │   │   │   │   ├── SeriesImpactDialog.svelte
│   │   │   │   │   ├── SeriesResearchDialog.svelte
│   │   │   │   │   ├── SeriesReviewDialog.svelte
│   │   │   │   │   └── SeriesShell.svelte
│   │   │   │   ├── shot-list/
│   │   │   │   │   ├── Dialog.svelte
│   │   │   │   │   ├── EditForm.svelte
│   │   │   │   │   ├── ExecutionTable.svelte
│   │   │   │   │   ├── Handoff.svelte
│   │   │   │   │   ├── Inspector.svelte
│   │   │   │   │   ├── Lens.svelte
│   │   │   │   │   ├── Navigator.svelte
│   │   │   │   │   ├── Planning.svelte
│   │   │   │   │   ├── Review.svelte
│   │   │   │   │   └── Workspace.svelte
│   │   │   │   ├── story-diagnostics/
│   │   │   │   │   ├── Analysis.svelte
│   │   │   │   │   ├── Dialog.svelte
│   │   │   │   │   ├── Evidence.svelte
│   │   │   │   │   ├── Inspector.svelte
│   │   │   │   │   ├── Queue.svelte
│   │   │   │   │   ├── Records.svelte
│   │   │   │   │   └── Workspace.svelte
│   │   │   │   ├── storyboard/
│   │   │   │   │   ├── Canvas.svelte
│   │   │   │   │   ├── Dialog.svelte
│   │   │   │   │   ├── EditForm.svelte
│   │   │   │   │   ├── Frame.svelte
│   │   │   │   │   ├── Inspector.svelte
│   │   │   │   │   ├── Navigator.svelte
│   │   │   │   │   ├── ProductionForm.svelte
│   │   │   │   │   ├── ReviewForm.svelte
│   │   │   │   │   ├── Sketch.svelte
│   │   │   │   │   ├── Strip.svelte
│   │   │   │   │   └── Workspace.svelte
│   │   │   │   ├── teaching-flow/
│   │   │   │   │   ├── Choices.svelte
│   │   │   │   │   ├── CompareLab.svelte
│   │   │   │   │   ├── Editor.svelte
│   │   │   │   │   ├── Inspector.svelte
│   │   │   │   │   ├── Journey.svelte
│   │   │   │   │   ├── Knowledge.svelte
│   │   │   │   │   ├── Objectives.svelte
│   │   │   │   │   ├── Panel.svelte
│   │   │   │   │   ├── Planning.svelte
│   │   │   │   │   ├── ReviewControls.svelte
│   │   │   │   │   └── ReviewDesk.svelte
│   │   │   │   └── transcript/
│   │   │   │       ├── AIEditorialCouncil.svelte
│   │   │   │       ├── ClaimEvidencePanel.svelte
│   │   │   │       ├── ContextualActionBar.svelte
│   │   │   │       ├── ContextualInspector.svelte
│   │   │   │       ├── EditProposalPanel.svelte
│   │   │   │       ├── MediaPreview.svelte
│   │   │   │       ├── TranscriptDialogs.svelte
│   │   │   │       ├── TranscriptEditor.svelte
│   │   │   │       ├── TranscriptHeader.svelte
│   │   │   │       ├── TranscriptInsights.svelte
│   │   │   │       ├── TranscriptSearch.svelte
│   │   │   │       ├── TranscriptSegmentRow.svelte
│   │   │   │       └── TranscriptWorkspace.svelte
│   │   │   ├── shared/
│   │   │   │   ├── modal.ts
│   │   │   │   ├── PackageTransfer.svelte
│   │   │   │   ├── ProductionLinks.svelte
│   │   │   │   ├── ProductionReview.svelte
│   │   │   │   ├── ReferenceTarget.svelte
│   │   │   │   └── WorkspacePanel.svelte
│   │   │   ├── shell/
│   │   │   │   ├── LegacySeriesRedirect.svelte
│   │   │   │   ├── LegacyStoryRedirect.svelte
│   │   │   │   ├── Sidebar.svelte
│   │   │   │   ├── Topbar.svelte
│   │   │   │   └── WorkspacePlaceholder.svelte
│   │   │   ├── studio/
│   │   │   │   ├── CommandAuthorizationModal.svelte
│   │   │   │   ├── CreativeApplicationsView.svelte
│   │   │   │   ├── ExecutionHubView.svelte
│   │   │   │   ├── HandoffManifestModal.svelte
│   │   │   │   ├── OperationsView.svelte
│   │   │   │   ├── ReviewCompareView.svelte
│   │   │   │   ├── SceneContextRail.svelte
│   │   │   │   ├── StudioBottomDock.svelte
│   │   │   │   ├── StudioCommandPaletteModal.svelte
│   │   │   │   ├── StudioHeader.svelte
│   │   │   │   ├── StudioPreview.svelte
│   │   │   │   ├── StudioRightInspector.svelte
│   │   │   │   ├── StudioShell.svelte
│   │   │   │   └── StudioStatusStrip.svelte
│   │   │   ├── templates/
│   │   │   │   ├── CreateTemplateModal.svelte
│   │   │   │   ├── MigrationLabModal.svelte
│   │   │   │   ├── PackageImportModal.svelte
│   │   │   │   ├── PortableManifestModal.svelte
│   │   │   │   ├── StudioHandoffModal.svelte
│   │   │   │   ├── TemplateAdvisorModal.svelte
│   │   │   │   ├── TemplateExplorer.svelte
│   │   │   │   ├── TemplateGallery.svelte
│   │   │   │   ├── TemplateHeader.svelte
│   │   │   │   ├── TemplateHealthDock.svelte
│   │   │   │   ├── TemplateInspector.svelte
│   │   │   │   ├── TemplatePosterPreview.svelte
│   │   │   │   └── TemplatesWorkspace.svelte
│   │   │   └── Icon.svelte
│   │   ├── creative-workflows/
│   │   │   ├── domain.ts
│   │   │   ├── execution.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── graph-validation.ts
│   │   │   ├── navigation.ts
│   │   │   ├── patch-council.ts
│   │   │   ├── services.ts
│   │   │   ├── skills-adapters.ts
│   │   │   ├── temporal-artifacts.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── data/
│   │   │   ├── ideas.handoff.ts
│   │   │   ├── ideas.mock.ts
│   │   │   ├── ideas.state.ts
│   │   │   ├── mutations.mock.ts
│   │   │   ├── navigation.ts
│   │   │   ├── series-navigation.ts
│   │   │   ├── skills.adapter.ts
│   │   │   └── story-navigation.ts
│   │   ├── integration/
│   │   │   ├── graph.ts
│   │   │   ├── lifetime.svelte.ts
│   │   │   ├── links.ts
│   │   │   ├── owners.svelte.ts
│   │   │   ├── packages.ts
│   │   │   ├── planning.svelte.ts
│   │   │   ├── research-spaces.svelte.ts
│   │   │   ├── review.ts
│   │   │   ├── series-spaces.svelte.ts
│   │   │   └── session.ts
│   │   ├── key-moments/
│   │   │   ├── domain.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── models.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── library/
│   │   │   ├── dependencies.ts
│   │   │   ├── duplicates.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── ingest.ts
│   │   │   ├── models.ts
│   │   │   ├── portability.ts
│   │   │   ├── relink.ts
│   │   │   ├── rights.ts
│   │   │   ├── skills.ts
│   │   │   ├── storage.ts
│   │   │   ├── validators.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── media-intelligence/
│   │   │   ├── collections.ts
│   │   │   ├── filters.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── handoffs.ts
│   │   │   ├── indexHealth.ts
│   │   │   ├── models.ts
│   │   │   ├── search.ts
│   │   │   ├── skills.ts
│   │   │   ├── temporal.ts
│   │   │   ├── validators.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── narrative/
│   │   │   ├── catalog.ts
│   │   │   ├── domain.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── models.ts
│   │   │   ├── narrative.css
│   │   │   └── narrative.state.svelte.ts
│   │   ├── readiness/
│   │   │   ├── advisors.ts
│   │   │   ├── catalog.ts
│   │   │   ├── engine.ts
│   │   │   ├── intake.ts
│   │   │   ├── models.ts
│   │   │   ├── repository.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── research/
│   │   │   ├── domain.ts
│   │   │   ├── events.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── idea-intake.ts
│   │   │   ├── models.ts
│   │   │   ├── registry.generated.ts
│   │   │   ├── research.css
│   │   │   ├── research.state.svelte.ts
│   │   │   ├── routes.ts
│   │   │   └── services.ts
│   │   ├── runway/
│   │   │   ├── analysis.ts
│   │   │   ├── calendar.ts
│   │   │   ├── contracts.ts
│   │   │   ├── engine.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── models.ts
│   │   │   ├── repository.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── scenes-topics/
│   │   │   ├── catalog.ts
│   │   │   ├── domain.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── models.ts
│   │   │   ├── scenes.css
│   │   │   └── scenes.state.svelte.ts
│   │   ├── script/
│   │   │   ├── editing.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── integrity.ts
│   │   │   ├── models.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── series/
│   │   │   ├── context.ts
│   │   │   ├── domain.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── models.ts
│   │   │   ├── routes.ts
│   │   │   ├── series.css
│   │   │   ├── series.state.svelte.ts
│   │   │   ├── services.ts
│   │   │   └── validators.ts
│   │   ├── shot-list/
│   │   │   ├── adapters.ts
│   │   │   ├── commands.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── models.ts
│   │   │   ├── production.ts
│   │   │   ├── validation.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── story-diagnostics/
│   │   │   ├── adapters.ts
│   │   │   ├── domain.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── models.ts
│   │   │   ├── rules.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── storyboard/
│   │   │   ├── fixtures.ts
│   │   │   ├── models.ts
│   │   │   ├── planning.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── studio/
│   │   │   ├── capabilities-routing.ts
│   │   │   ├── domain.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── navigation.ts
│   │   │   ├── proposals-commands.ts
│   │   │   ├── review-delivery.ts
│   │   │   ├── services.ts
│   │   │   ├── sessions-reconciliation.ts
│   │   │   ├── skills-adapters.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── teaching-flow/
│   │   │   ├── domain.ts
│   │   │   ├── editors.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── models.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── templates/
│   │   │   ├── compatibility.ts
│   │   │   ├── dependencies.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── governance.ts
│   │   │   ├── inputs.ts
│   │   │   ├── migration.ts
│   │   │   ├── models.ts
│   │   │   ├── workspace.css
│   │   │   └── workspace.svelte.ts
│   │   ├── transcript/
│   │   │   ├── domain.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── models.ts
│   │   │   ├── scene-reference-fixtures.ts
│   │   │   ├── transcript.css
│   │   │   └── transcript.state.svelte.ts
│   │   └── types/
│   │       ├── ideas.ts
│   │       └── production.ts
│   ├── routes/
│   │   ├── [...section]/
│   │   │   ├── +page.svelte
│   │   │   └── +page.ts
│   │   ├── ai-system/
│   │   │   ├── [view]/
│   │   │   │   ├── +page.svelte
│   │   │   │   └── +page.ts
│   │   │   └── +page.ts
│   │   ├── analyze/
│   │   │   ├── [view]/
│   │   │   │   ├── +page.svelte
│   │   │   │   └── +page.ts
│   │   │   └── +page.ts
│   │   ├── channels/
│   │   │   ├── [view]/
│   │   │   │   ├── +page.svelte
│   │   │   │   └── +page.ts
│   │   │   └── +page.ts
│   │   ├── library/
│   │   │   └── +page.svelte
│   │   ├── media-intelligence/
│   │   │   ├── semantic-search/
│   │   │   │   └── +page.svelte
│   │   │   ├── smart-collections/
│   │   │   │   └── +page.svelte
│   │   │   ├── story/
│   │   │   │   └── scenes-topics/
│   │   │   │       └── +page.svelte
│   │   │   └── +page.ts
│   │   ├── pre-production/
│   │   │   ├── creative-workflows/
│   │   │   │   ├── [view]/
│   │   │   │   │   ├── +page.svelte
│   │   │   │   │   └── +page.ts
│   │   │   │   └── +page.ts
│   │   │   ├── ideas/
│   │   │   │   └── +page.svelte
│   │   │   ├── production-plan/
│   │   │   │   ├── blueprint/
│   │   │   │   │   └── +page.svelte
│   │   │   │   ├── readiness/
│   │   │   │   │   └── +page.svelte
│   │   │   │   ├── resources/
│   │   │   │   │   └── +page.ts
│   │   │   │   └── runway/
│   │   │   │       └── +page.svelte
│   │   │   ├── research/
│   │   │   │   ├── [view]/
│   │   │   │   │   ├── +page.svelte
│   │   │   │   │   └── +page.ts
│   │   │   │   ├── +layout.svelte
│   │   │   │   └── +page.svelte
│   │   │   ├── script/
│   │   │   │   └── +page.svelte
│   │   │   ├── series-studio/
│   │   │   │   ├── [view]/
│   │   │   │   │   ├── +page.svelte
│   │   │   │   │   └── +page.ts
│   │   │   │   └── +page.svelte
│   │   │   ├── shot-list/
│   │   │   │   └── +page.svelte
│   │   │   ├── story/
│   │   │   │   ├── [view]/
│   │   │   │   │   ├── +page.svelte
│   │   │   │   │   └── +page.ts
│   │   │   │   ├── compare-versions/
│   │   │   │   │   └── +page.svelte
│   │   │   │   ├── key-moments/
│   │   │   │   │   └── +page.svelte
│   │   │   │   ├── narrative-structure/
│   │   │   │   │   └── +page.svelte
│   │   │   │   ├── scenes-topics/
│   │   │   │   │   └── +page.svelte
│   │   │   │   ├── story-diagnostics/
│   │   │   │   │   └── +page.svelte
│   │   │   │   └── teaching-flow/
│   │   │   │       └── +page.svelte
│   │   │   ├── storyboard/
│   │   │   │   └── +page.svelte
│   │   │   └── transcript/
│   │   │       └── +page.svelte
│   │   ├── series-studio/
│   │   │   ├── [view]/
│   │   │   │   ├── +page.svelte
│   │   │   │   └── +page.ts
│   │   │   ├── +layout.svelte
│   │   │   └── +page.ts
│   │   ├── studio/
│   │   │   ├── [view]/
│   │   │   │   ├── +page.svelte
│   │   │   │   └── +page.ts
│   │   │   └── +page.ts
│   │   ├── templates/
│   │   │   └── +page.svelte
│   │   ├── +layout.svelte
│   │   ├── +layout.ts
│   │   └── +page.ts
│   ├── app.css
│   └── app.html
├── static/
│   ├── images/
│   │   ├── moment-reference.png
│   │   ├── reference-0.png
│   │   ├── reference-1.png
│   │   ├── reference-2.png
│   │   ├── reference-3.png
│   │   ├── reference-4.png
│   │   ├── reference-5.png
│   │   ├── reference-6.png
│   │   ├── reference-7.png
│   │   ├── reference-8.png
│   │   ├── reference-9.png
│   │   ├── reference-10.png
│   │   ├── reference-11.png
│   │   ├── reference-12.png
│   │   ├── reference-13.png
│   │   ├── reference-14.png
│   │   ├── reference-15.png
│   │   ├── reference-16.png
│   │   └── reference-17.png
│   └── favicon.svg
├── verification/
│   ├── agents-v21-browser-results.json
│   ├── agents-v21-browser-smoke.mjs
│   ├── agents-v21.test.ts
│   ├── ai-system-browser-results.json
│   ├── ai-system-v20-browser-results.json
│   ├── ai-system-v20-browser-smoke.mjs
│   ├── ai-system-v20.test.ts
│   ├── analyze-browser-results.json
│   ├── analyze-browser-smoke.mjs
│   ├── analyze-state.test.ts
│   ├── audience-v17-browser-results.json
│   ├── audience-v17-browser-smoke.mjs
│   ├── audience-v17.test.ts
│   ├── blueprint-browser-results.json
│   ├── blueprint-browser-smoke.mjs
│   ├── blueprint-state.test.ts
│   ├── browser-results.json
│   ├── channels-v27-browser-results.json
│   ├── channels-v27-browser-smoke.mjs
│   ├── channels-v27.test.ts
│   ├── compare-versions-browser-results.json
│   ├── compare-versions-browser-smoke.mjs
│   ├── compare-versions-state.test.ts
│   ├── content-retention-v15-browser-results.json
│   ├── content-retention-v15-browser-smoke.mjs
│   ├── content-retention-v15.test.ts
│   ├── context-memory-v24-browser-results.json
│   ├── context-memory-v24-browser-smoke.mjs
│   ├── context-memory-v24.test.ts
│   ├── creative-workflows-benchmark.mjs
│   ├── creative-workflows-browser-results.json
│   ├── creative-workflows-browser-smoke.mjs
│   ├── creative-workflows-state.test.ts
│   ├── evolution-lab-v26-browser-results.json
│   ├── evolution-lab-v26-browser-smoke.mjs
│   ├── evolution-lab-v26.test.ts
│   ├── experiments-v18-browser-results.json
│   ├── experiments-v18-browser-smoke.mjs
│   ├── experiments-v18.test.ts
│   ├── ideas-state.test.ts
│   ├── import-skills-map.mjs
│   ├── key-moments-browser-results.json
│   ├── key-moments-browser-smoke.mjs
│   ├── key-moments-state.test.ts
│   ├── learning-v19-browser-results.json
│   ├── learning-v19-browser-smoke.mjs
│   ├── learning-v19.test.ts
│   ├── library-browser-results.json
│   ├── library-browser-smoke.mjs
│   ├── library-state.test.ts
│   ├── media-intelligence-browser-results.json
│   ├── media-intelligence-browser-smoke.mjs
│   ├── media-intelligence-state.test.ts
│   ├── narrative-browser-results.json
│   ├── narrative-browser-smoke.mjs
│   ├── narrative-state.test.ts
│   ├── opportunities-v16-browser-results.json
│   ├── opportunities-v16-browser-smoke.mjs
│   ├── opportunities-v16.test.ts
│   ├── production-integration-browser-results.json
│   ├── production-integration-browser-smoke.mjs
│   ├── production-integration.test.ts
│   ├── readiness-browser-results.json
│   ├── readiness-browser-smoke.mjs
│   ├── readiness-state.test.ts
│   ├── README.md
│   ├── research-browser-results.json
│   ├── research-registry.test.mjs
│   ├── research-state.test.ts
│   ├── routes-smoke.mjs
│   ├── run-routes-smoke.mjs
│   ├── runway-browser-results.json
│   ├── runway-browser-smoke.mjs
│   ├── runway-state.test.ts
│   ├── scenes-browser-results.json
│   ├── scenes-browser-smoke.mjs
│   ├── scenes-state.test.ts
│   ├── script-browser-results.json
│   ├── script-browser-smoke.mjs
│   ├── script-state.test.ts
│   ├── series-browser-results.json
│   ├── series-browser-smoke.mjs
│   ├── series-state.test.ts
│   ├── shot-list-browser-results.json
│   ├── shot-list-browser-smoke.mjs
│   ├── shot-list-state.test.ts
│   ├── skills-tools-v22-browser-results.json
│   ├── skills-tools-v22-browser-smoke.mjs
│   ├── skills-tools-v22.test.ts
│   ├── story-diagnostics-browser-results.json
│   ├── story-diagnostics-browser-smoke.mjs
│   ├── story-diagnostics-state.test.ts
│   ├── story-navigation-browser-results.json
│   ├── story-navigation-browser-smoke.mjs
│   ├── story-navigation.test.ts
│   ├── storyboard-browser-results.json
│   ├── storyboard-browser-smoke.mjs
│   ├── storyboard-state.test.ts
│   ├── studio-browser-results.json
│   ├── studio-browser-smoke.mjs
│   ├── studio-state.test.ts
│   ├── teaching-flow-browser-results.json
│   ├── teaching-flow-browser-smoke.mjs
│   ├── teaching-flow-state.test.ts
│   ├── templates-browser-results.json
│   ├── templates-browser-smoke.mjs
│   ├── templates-state.test.ts
│   ├── transcript-browser-results.json
│   ├── transcript-browser-smoke.mjs
│   ├── transcript-state.test.ts
│   ├── workspace-browser-harness.mjs
│   ├── workspace-navigation-v7-browser-results.json
│   ├── workspace-navigation-v7-browser-smoke.mjs
│   └── workspace-navigation-v7.test.ts
├── .gitignore
├── .prettierignore
├── .prettierrc.json
├── eslint.config.js
├── package-lock.json
├── package.json
├── README.md
├── svelte.config.js
├── tsconfig.json
└── vite.config.ts
```

</details>

## AI System

**97 files** · [Back to index](#file-index)

`/ai-system` opens Command Center. The `[view]` loader checks the requested page against `navigation.ts`, then `AiSystemShell.svelte` renders the matching view. For a simulated scene request, follow `CommandCenterView.svelte` → `workspace.svelte.ts` → `scene-operation.ts` to see how the app checks the target revision and policy.

| `src/routes/` | Purpose |
| --- | --- |
| [`ai-system/[view]/+page.svelte`](../src/routes/ai-system/%5Bview%5D/+page.svelte) | Renders the AI System shell for the validated view. |
| [`ai-system/[view]/+page.ts`](../src/routes/ai-system/%5Bview%5D/+page.ts) | Enumerates AI System pages for prerendering and rejects unknown view identifiers. |
| [`ai-system/+page.ts`](../src/routes/ai-system/+page.ts) | Redirects the AI System landing URL to Command Center. |

| `src/lib/ai-system/` | Purpose |
| --- | --- |
| [`agents-councils-engine.ts`](../src/lib/ai-system/agents-councils-engine.ts) | Checks agent eligibility, council composition patterns, delegation limits and stopping rules. |
| [`agents-v21-domain.ts`](../src/lib/ai-system/agents-v21-domain.ts) | Defines agent missions, permissions, capability bindings, lifecycle states and revision contracts. |
| [`agents-v21-engine.ts`](../src/lib/ai-system/agents-v21-engine.ts) | Validates agent configurations, selects council members and assesses changes before migration or retirement. |
| [`agents-v21-fixtures.ts`](../src/lib/ai-system/agents-v21-fixtures.ts) | Supplies sample agents, contracts, revisions and council scenarios for the Agents workbench. |
| [`capabilities-routing-engine.ts`](../src/lib/ai-system/capabilities-routing-engine.ts) | Matches capabilities and ranks eligible model routes by privacy, capacity and cost. |
| [`context-governance-budget-engine.ts`](../src/lib/ai-system/context-governance-budget-engine.ts) | Builds context packets, validates approval grants and reconciles reserved budgets. |
| [`context-memory-v24-domain.ts`](../src/lib/ai-system/context-memory-v24-domain.ts) | Defines scoped context requests, retrieval records, memory revisions and retention policies. |
| [`context-memory-v24-engine.ts`](../src/lib/ai-system/context-memory-v24-engine.ts) | Filters sources, budgets tokens, assembles snapshots and checks memory conflicts and freshness. |
| [`context-memory-v24-fixtures.ts`](../src/lib/ai-system/context-memory-v24-fixtures.ts) | Supplies sample sources, memory records and scenarios for testing context decisions. |
| [`domain.ts`](../src/lib/ai-system/domain.ts) | Defines shared types for agents, capabilities, model routing, approvals, budgets and runs. |
| [`engines.ts`](../src/lib/ai-system/engines.ts) | Re-exports AI System decision functions through one shared module. |
| [`evolution-lab-v26-domain.ts`](../src/lib/ai-system/evolution-lab-v26-domain.ts) | Defines evaluation protocols, benchmark cases, model comparisons and release evidence. |
| [`evolution-lab-v26-engine.ts`](../src/lib/ai-system/evolution-lab-v26-engine.ts) | Scores paired trials, detects regressions and checks whether candidates qualify for release. |
| [`evolution-lab-v26-fixtures.ts`](../src/lib/ai-system/evolution-lab-v26-fixtures.ts) | Provides sample campaigns, test cases, evaluator judgments and release scenarios. |
| [`fixtures.ts`](../src/lib/ai-system/fixtures.ts) | Provides the original control plane’s simulated providers, agents, policies and run records. |
| [`navigation.ts`](../src/lib/ai-system/navigation.ts) | Registers the nine AI System views, their URLs and navigation labels. |
| [`registry.generated.ts`](../src/lib/ai-system/registry.generated.ts) | Stores imported Skills Map metadata for catalog browsing without executing the listed scripts. |
| [`runs-evolution-engine.ts`](../src/lib/ai-system/runs-evolution-engine.ts) | Checks run transitions, replay, cancellation, release approvals and rollback eligibility. |
| [`scene-operation.ts`](../src/lib/ai-system/scene-operation.ts) | Binds simulated scene operations to the approved target, revision and operation fingerprint. |
| [`skills-tools-v22-domain.ts`](../src/lib/ai-system/skills-tools-v22-domain.ts) | Describes skill manifests, tool effects, pinned dependencies and certification records. |
| [`skills-tools-v22-engine.ts`](../src/lib/ai-system/skills-tools-v22-engine.ts) | Validates imported capabilities, checks dependencies and ranks eligible skills for tasks. |
| [`skills-tools-v22-fixtures.ts`](../src/lib/ai-system/skills-tools-v22-fixtures.ts) | Supplies capability revisions, tool examples, certificates and resolution scenarios. |
| [`workspace.css`](../src/lib/ai-system/workspace.css) | Styles AI System panels, status indicators, controls and responsive workbench layouts. |
| [`workspace.svelte.ts`](../src/lib/ai-system/workspace.svelte.ts) | Coordinates reactive selections, simulated operations, approvals, budgets and run history. |

| `src/lib/components/ai-system/` | Purpose |
| --- | --- |
| [`AgentsView.svelte`](../src/lib/components/ai-system/AgentsView.svelte) | Coordinates the Agents views, registry, authority inspector and creation dialogs. |
| [`AiSystemContextHeader.svelte`](../src/lib/components/ai-system/AiSystemContextHeader.svelte) | Controls workspace scope, reporting period and AI System metadata search. |
| [`AiSystemRightInspector.svelte`](../src/lib/components/ai-system/AiSystemRightInspector.svelte) | Displays details about the selected control plane item in a shared inspector. |
| [`AiSystemShell.svelte`](../src/lib/components/ai-system/AiSystemShell.svelte) | Selects the active workbench and arranges shared controls, budget and inspector. |
| [`BudgetGovernorStrip.svelte`](../src/lib/components/ai-system/BudgetGovernorStrip.svelte) | Shows available spending capacity, reservations and budget warnings. |
| [`CommandCenterView.svelte`](../src/lib/components/ai-system/CommandCenterView.svelte) | Summarizes operations and simulates an approved scene moving from Storyboard to Library. |
| [`ContextMemoryView.svelte`](../src/lib/components/ai-system/ContextMemoryView.svelte) | Combines context composition, retrieval and memory review with contextual side panels. |
| [`EvolutionLabView.svelte`](../src/lib/components/ai-system/EvolutionLabView.svelte) | Coordinates evaluation campaigns, candidate comparisons and release evidence review. |
| [`GovernanceView.svelte`](../src/lib/components/ai-system/GovernanceView.svelte) | Simulates permission decisions for an operation, target workspace and expected revision. |
| [`ModelsView.svelte`](../src/lib/components/ai-system/ModelsView.svelte) | Compares model capabilities and previews routes under cost, privacy and token constraints. |
| [`ProvidersView.svelte`](../src/lib/components/ai-system/ProvidersView.svelte) | Lists provider runtimes and distinguishes advertised capabilities from simulated verification results. |
| [`RunsObservabilityView.svelte`](../src/lib/components/ai-system/RunsObservabilityView.svelte) | Explores recorded runs, decision histories, trace timing and simulated replay. |
| [`SkillsToolsView.svelte`](../src/lib/components/ai-system/SkillsToolsView.svelte) | Combines the capability catalog, engineering tools, resolver and trust inspector. |

| `src/lib/components/ai-system/agents/` | Purpose |
| --- | --- |
| [`AgentsArchitectMode.svelte`](../src/lib/components/ai-system/agents/AgentsArchitectMode.svelte) | Inspects an agent revision’s identity, mission, instructions, capabilities and operating constraints. |
| [`AgentsAuthorityInspector.svelte`](../src/lib/components/ai-system/agents/AgentsAuthorityInspector.svelte) | Shows effective permissions, mandatory checks and policy references for the selected agent. |
| [`AgentsBottomDock.svelte`](../src/lib/components/ai-system/agents/AgentsBottomDock.svelte) | Tracks the simulated agent revision lifecycle and related review actions. |
| [`AgentsCompareMode.svelte`](../src/lib/components/ai-system/agents/AgentsCompareMode.svelte) | Compares two agent revisions, readiness evidence and effects on dependent consumers. |
| [`AgentsCouncilMode.svelte`](../src/lib/components/ai-system/agents/AgentsCouncilMode.svelte) | Builds a council for a task and explains exclusions and handoff checks. |
| [`AgentsModals.svelte`](../src/lib/components/ai-system/agents/AgentsModals.svelte) | Presents agent creation, blueprint selection and simulated drafting dialogs. |
| [`AgentsRegistryMode.svelte`](../src/lib/components/ai-system/agents/AgentsRegistryMode.svelte) | Filters the agent registry by family, revision state and availability. |
| [`AgentsRegistryRail.svelte`](../src/lib/components/ai-system/agents/AgentsRegistryRail.svelte) | Provides a searchable sidebar for selecting an agent. |
| [`AgentsRelationshipMode.svelte`](../src/lib/components/ai-system/agents/AgentsRelationshipMode.svelte) | Maps relationships around the selected agent in a diagram and accessible list. |
| [`AgentsSummaryHeader.svelte`](../src/lib/components/ai-system/agents/AgentsSummaryHeader.svelte) | Switches agent modes, simulated operator roles and example scenarios. |

| `src/lib/components/ai-system/context-memory/` | Purpose |
| --- | --- |
| [`ContextComposerAndRetrievalModes.svelte`](../src/lib/components/ai-system/context-memory/ContextComposerAndRetrievalModes.svelte) | Composes context packets and explains source retrieval choices and token allocation. |
| [`ContextIntegrityAndContinuityModes.svelte`](../src/lib/components/ai-system/context-memory/ContextIntegrityAndContinuityModes.svelte) | Shows role-specific context, untrusted instructions, invalidation checks and fixture import validation. |
| [`ContextMemoryAndLifecycleModes.svelte`](../src/lib/components/ai-system/context-memory/ContextMemoryAndLifecycleModes.svelte) | Browses memory records and previews promotion, conflict and retention decisions. |
| [`ContextMemoryBottomDock.svelte`](../src/lib/components/ai-system/context-memory/ContextMemoryBottomDock.svelte) | Steps through a sample context request and displays policy checks. |
| [`ContextMemoryLeftRail.svelte`](../src/lib/components/ai-system/context-memory/ContextMemoryLeftRail.svelte) | Navigates memory scopes, source owners and library signals. |
| [`ContextMemoryRightInspector.svelte`](../src/lib/components/ai-system/context-memory/ContextMemoryRightInspector.svelte) | Explains context origins, access restrictions, coverage and memory promotion eligibility. |
| [`ContextMemorySummaryHeader.svelte`](../src/lib/components/ai-system/context-memory/ContextMemorySummaryHeader.svelte) | Switches Context & Memory modes and loads deterministic scenarios. |
| [`ContextTemporalAndOptimizationModes.svelte`](../src/lib/components/ai-system/context-memory/ContextTemporalAndOptimizationModes.svelte) | Reconstructs context at a selected time and compares optimization effects. |

| `src/lib/components/ai-system/evolution-lab/` | Purpose |
| --- | --- |
| [`EvolutionArenaMode.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionArenaMode.svelte) | Compares baseline and challenger results across paired cases and statistical tests. |
| [`EvolutionCampaignsAndBenchmarksModes.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionCampaignsAndBenchmarksModes.svelte) | Edits campaign hypotheses and inspects locked evaluation protocols and benchmark datasets. |
| [`EvolutionEvaluatorsAndMutationsModes.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionEvaluatorsAndMutationsModes.svelte) | Reviews evaluator calibration, conflicting judgments and proposed candidate changes. |
| [`EvolutionLabBottomDock.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionLabBottomDock.svelte) | Steps through evaluation examples, quarantine records and rollback checks. |
| [`EvolutionLabLeftRail.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionLabLeftRail.svelte) | Navigates campaigns, benchmark datasets, evaluation gaps and Skills Map audit results. |
| [`EvolutionLabRightInspector.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionLabRightInspector.svelte) | Explains selected case outcomes, evaluator validity and release eligibility. |
| [`EvolutionLabSummaryHeader.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionLabSummaryHeader.svelte) | Selects candidate revisions, evaluation modes and example campaigns. |
| [`EvolutionRegressionLineageReleaseModes.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionRegressionLineageReleaseModes.svelte) | Traces regressions, converts incidents into tests and reviews release decisions. |

| `src/lib/components/ai-system/skills-tools/` | Purpose |
| --- | --- |
| [`SkillsToolsAtlasAndRegistryModes.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsAtlasAndRegistryModes.svelte) | Browses catalog entries by capability type, execution method, certification and availability. |
| [`SkillsToolsBottomDock.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsBottomDock.svelte) | Walks through generated media review, capability differences and proposed reference packs. |
| [`SkillsToolsCreationModal.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsCreationModal.svelte) | Previews new skills and validates untrusted manifest imports before acceptance. |
| [`SkillsToolsDepAndMaintModes.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsDepAndMaintModes.svelte) | Maps pinned dependencies, identifies cycles and surfaces catalog maintenance findings. |
| [`SkillsToolsEngineeringMode.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsEngineeringMode.svelte) | Inspects capability revisions and edits draft specifications and contracts. |
| [`SkillsToolsLeftRail.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsLeftRail.svelte) | Searches the capability registry by identifier, name, owner or lifecycle stage. |
| [`SkillsToolsResolutionMode.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsResolutionMode.svelte) | Explains capability selection for a task under modality, privacy and version constraints. |
| [`SkillsToolsRightInspector.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsRightInspector.svelte) | Summarizes provenance, declared side effects, certification evidence and blockers. |
| [`SkillsToolsSummaryHeader.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsSummaryHeader.svelte) | Displays catalog statistics and switches between modes and simulated scenarios. |
| [`SkillsToolsToolAndCertModes.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsToolAndCertModes.svelte) | Reviews tool effects, retry safety, failure handling and certification scope. |

| `docs/` | Purpose |
| --- | --- |
| [`agents-v21.md`](./agents-v21.md) | Describes agent configuration, council selection, authority and revision management. |
| [`ai-system-v20.md`](./ai-system-v20.md) | Introduces the AI control plane, its nine workspaces and simulated execution boundaries. |
| [`context-memory-v24.md`](./context-memory-v24.md) | Covers scoped retrieval, token allocation, memory provenance and lifecycle controls. |
| [`evolution-lab-v26.md`](./evolution-lab-v26.md) | Describes benchmark protocols, evaluator calibration, regression checks and release decisions. |
| [`skills-tools-v22.md`](./skills-tools-v22.md) | Explains skill and tool manifests, certification, dependency review and task matching. |

| `verification/` | Purpose |
| --- | --- |
| [`agents-v21-browser-results.json`](../verification/agents-v21-browser-results.json) | Records 10 browser checks for agent creation, council selection and revision comparisons. |
| [`agents-v21-browser-smoke.mjs`](../verification/agents-v21-browser-smoke.mjs) | Exercises agent creation, council selection and revision comparisons in the browser. |
| [`agents-v21.test.ts`](../verification/agents-v21.test.ts) | Tests agent eligibility, immutable releases, role boundaries and manifest validation. |
| [`ai-system-browser-results.json`](../verification/ai-system-browser-results.json) | Records the separate 26-check run covering Command Center scenarios and compact layouts. |
| [`ai-system-v20-browser-results.json`](../verification/ai-system-v20-browser-results.json) | Records 15 browser checks for AI navigation, agent branching, context budgets and release gates. |
| [`ai-system-v20-browser-smoke.mjs`](../verification/ai-system-v20-browser-smoke.mjs) | Exercises AI navigation, agent branching, context budgets and release gates in the browser. |
| [`ai-system-v20.test.ts`](../verification/ai-system-v20.test.ts) | Tests agent governance, routing, budgets, run transitions and release controls. |
| [`context-memory-v24-browser-results.json`](../verification/context-memory-v24-browser-results.json) | Records 10 browser checks for context assembly, conflicting memories and checkpoint recovery. |
| [`context-memory-v24-browser-smoke.mjs`](../verification/context-memory-v24-browser-smoke.mjs) | Exercises context assembly, conflicting memories and checkpoint recovery in the browser. |
| [`context-memory-v24.test.ts`](../verification/context-memory-v24.test.ts) | Tests token accounting, source access, temporal validity and memory isolation. |
| [`evolution-lab-v26-browser-results.json`](../verification/evolution-lab-v26-browser-results.json) | Records 10 browser checks for candidate comparisons, evaluator calibration and release reviews. |
| [`evolution-lab-v26-browser-smoke.mjs`](../verification/evolution-lab-v26-browser-smoke.mjs) | Exercises candidate comparisons, evaluator calibration and release reviews in the browser. |
| [`evolution-lab-v26.test.ts`](../verification/evolution-lab-v26.test.ts) | Tests locked protocols, holdout independence, paired results and regression gates. |
| [`skills-tools-v22-browser-results.json`](../verification/skills-tools-v22-browser-results.json) | Records 10 browser checks for capability maintenance, certification and trust inspection. |
| [`skills-tools-v22-browser-smoke.mjs`](../verification/skills-tools-v22-browser-smoke.mjs) | Exercises capability maintenance, certification and trust inspection in the browser. |
| [`skills-tools-v22.test.ts`](../verification/skills-tools-v22.test.ts) | Tests manifest normalization, instruction checks, dependency validation and skill selection. |

## Project setup

**14 files** · [Back to index](#file-index)

`package.json` lists the development, build and test commands. The shared layout and route handling are under [Shared navigation](#shared-navigation).

| Repository root | Purpose |
| --- | --- |
| [`.gitignore`](../.gitignore) | Excludes local dependencies, generated builds, caches and private runtime data from Git. |
| [`.prettierignore`](../.prettierignore) | Skips generated files, static assets and selected source files during formatting. |
| [`.prettierrc.json`](../.prettierrc.json) | Sets formatting rules and enables the Svelte parser for component files. |
| [`eslint.config.js`](../eslint.config.js) | Defines ESLint checks for JavaScript, TypeScript and Svelte files. |
| [`package-lock.json`](../package-lock.json) | Locks npm dependency versions and integrity hashes for reproducible installation. |
| [`package.json`](../package.json) | Declares dependencies and commands for development, builds, validation and testing. |
| [`README.md`](../README.md) | Introduces VAS workspaces, local setup, supported interactions and implementation limits. |
| [`svelte.config.js`](../svelte.config.js) | Configures the static SvelteKit build and the fallback page for client routes. |
| [`tsconfig.json`](../tsconfig.json) | Extends SvelteKit defaults with strict type checking and bundler module resolution. |
| [`vite.config.ts`](../vite.config.ts) | Loads the Tailwind CSS and SvelteKit plugins into Vite. |

| `src/` | Purpose |
| --- | --- |
| [`app.css`](../src/app.css) | Loads Tailwind and sets the shared dark palette, typography and layout rules. |
| [`app.html`](../src/app.html) | Provides the HTML document shell where SvelteKit inserts head and body content. |

| `docs/` | Purpose |
| --- | --- |
| [`BUILD_LEDGER.md`](./BUILD_LEDGER.md) | Tracks frontend milestones, verification runs and known limitations by release. |
| [`PROJECT_STRUCTURE.md`](./PROJECT_STRUCTURE.md) | Maps the repository tree and explains the purpose of each project file. |

## Shared navigation

**26 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`[...section]/+page.svelte`](../src/routes/%5B...section%5D/+page.svelte) | Resolves older story and series links or displays a workspace placeholder. |
| [`[...section]/+page.ts`](../src/routes/%5B...section%5D/+page.ts) | Disables prerendering for the catch-all route. |
| [`+layout.svelte`](../src/routes/+layout.svelte) | Provides the shared production session, navigation shell and linked record target. |
| [`+layout.ts`](../src/routes/+layout.ts) | Enables server-side rendering and prerendering by default across the application. |
| [`+page.ts`](../src/routes/+page.ts) | Redirects the site root to Ideas Lab. |
| [`pre-production/story/[view]/+page.svelte`](../src/routes/pre-production/story/%5Bview%5D/+page.svelte) | Provides a placeholder component for the story fallback route. |
| [`pre-production/story/[view]/+page.ts`](../src/routes/pre-production/story/%5Bview%5D/+page.ts) | Returns a 404 for story paths outside the six dedicated views. |

| `src/lib/data/` | Purpose |
| --- | --- |
| [`navigation.ts`](../src/lib/data/navigation.ts) | Defines the sidebar tree, active routes, breadcrumbs and command palette destinations. |
| [`series-navigation.ts`](../src/lib/data/series-navigation.ts) | Maps Series Studio views and resolves older URLs to their current destinations. |
| [`story-navigation.ts`](../src/lib/data/story-navigation.ts) | Maps Story Intelligence pages and redirects legacy story paths. |

| `src/lib/components/` | Purpose |
| --- | --- |
| [`Icon.svelte`](../src/lib/components/Icon.svelte) | Maps shared icon names to Lucide components with configurable size and stroke. |

| `src/lib/components/shared/` | Purpose |
| --- | --- |
| [`modal.ts`](../src/lib/components/shared/modal.ts) | Opens native modal dialogs and returns focus to the original control. |
| [`WorkspacePanel.svelte`](../src/lib/components/shared/WorkspacePanel.svelte) | Renders shared workspace panels with optional actions and collapsible headings. |

| `src/lib/components/shell/` | Purpose |
| --- | --- |
| [`LegacySeriesRedirect.svelte`](../src/lib/components/shell/LegacySeriesRedirect.svelte) | Redirects legacy Series Studio paths while preserving query parameters and fragments. |
| [`LegacyStoryRedirect.svelte`](../src/lib/components/shell/LegacyStoryRedirect.svelte) | Redirects legacy Story Intelligence paths while preserving query parameters and fragments. |
| [`Sidebar.svelte`](../src/lib/components/shell/Sidebar.svelte) | Displays expandable workspace navigation, active routes, and mobile menu controls. |
| [`Topbar.svelte`](../src/lib/components/shell/Topbar.svelte) | Shows workspace breadcrumbs, global search controls, and notifications. |
| [`WorkspacePlaceholder.svelte`](../src/lib/components/shell/WorkspacePlaceholder.svelte) | Displays route-specific placeholder content for unfinished or unknown workspaces. |

| `docs/` | Purpose |
| --- | --- |
| [`story-intelligence-navigation-v4.md`](./story-intelligence-navigation-v4.md) | Records the consolidation of Story Intelligence navigation and support for older URLs. |
| [`workspace-navigation-v7.md`](./workspace-navigation-v7.md) | Describes the workspace navigation hierarchy, shared breadcrumbs and route migrations. |

| `verification/` | Purpose |
| --- | --- |
| [`story-navigation-browser-results.json`](../verification/story-navigation-browser-results.json) | Records 54 browser checks for story sidebar placement, canonical pages and older links. |
| [`story-navigation-browser-smoke.mjs`](../verification/story-navigation-browser-smoke.mjs) | Exercises story sidebar placement, canonical pages and older links in the browser. |
| [`story-navigation.test.ts`](../verification/story-navigation.test.ts) | Tests story page ordering, unique destinations and legacy URL resolution. |
| [`workspace-navigation-v7-browser-results.json`](../verification/workspace-navigation-v7-browser-results.json) | Records 20 browser checks for sidebar grouping, media breadcrumbs and workspace switching. |
| [`workspace-navigation-v7-browser-smoke.mjs`](../verification/workspace-navigation-v7-browser-smoke.mjs) | Exercises sidebar grouping, media breadcrumbs and workspace switching in the browser. |
| [`workspace-navigation-v7.test.ts`](../verification/workspace-navigation-v7.test.ts) | Tests workspace hierarchy, route identity and context isolation. |

## Production integration

**19 files** · [Back to index](#file-index)

A production session retains workspace state while users move between pages. Revision references connect source material to downstream records, and review queues track handoffs.

| `src/lib/integration/` | Purpose |
| --- | --- |
| [`graph.ts`](../src/lib/integration/graph.ts) | Builds a project dependency graph from research, story, script and production records. |
| [`lifetime.svelte.ts`](../src/lib/integration/lifetime.svelte.ts) | Keeps shared state alive across view changes and manages workspace labels. |
| [`links.ts`](../src/lib/integration/links.ts) | Encodes and reads deep links to specific production records and revisions. |
| [`owners.svelte.ts`](../src/lib/integration/owners.svelte.ts) | Connects workspace stores so changes can be traced across production stages. |
| [`packages.ts`](../src/lib/integration/packages.ts) | Checks a compiled Blueprint package against its current scope, contents and references. |
| [`planning.svelte.ts`](../src/lib/integration/planning.svelte.ts) | Coordinates package review across Blueprint, Runway scheduling and Readiness gates. |
| [`research-spaces.svelte.ts`](../src/lib/integration/research-spaces.svelte.ts) | Keeps separate research stores for the active workspace and Ideas Lab context. |
| [`review.ts`](../src/lib/integration/review.ts) | Resolves revision references, traces affected records and queues handoffs for review. |
| [`series-spaces.svelte.ts`](../src/lib/integration/series-spaces.svelte.ts) | Selects the active Series Studio store and isolates workspace-specific series data. |
| [`session.ts`](../src/lib/integration/session.ts) | Owns shared stores, review queues and cleanup for one production session. |

| `src/lib/types/` | Purpose |
| --- | --- |
| [`production.ts`](../src/lib/types/production.ts) | Defines production owners, scoped identities, revision references and handoff manifests. |

| `src/lib/components/shared/` | Purpose |
| --- | --- |
| [`PackageTransfer.svelte`](../src/lib/components/shared/PackageTransfer.svelte) | Reviews incoming production packages and handles approval, rejection, or cancellation. |
| [`ProductionLinks.svelte`](../src/lib/components/shared/ProductionLinks.svelte) | Loads the production reference inspector when its disclosure opens. |
| [`ProductionReview.svelte`](../src/lib/components/shared/ProductionReview.svelte) | Previews linked production sources and records handoff review decisions. |
| [`ReferenceTarget.svelte`](../src/lib/components/shared/ReferenceTarget.svelte) | Resolves incoming reference links after navigation and locates the owning workspace record. |

| `docs/` | Purpose |
| --- | --- |
| [`pre-production-integration-gate.md`](./pre-production-integration-gate.md) | Records how pre-production modules share revisions, review handoffs and detect stale inputs. |

| `verification/` | Purpose |
| --- | --- |
| [`production-integration-browser-results.json`](../verification/production-integration-browser-results.json) | Records 24 browser checks for research deep links, accepted packages and Runway scenarios. |
| [`production-integration-browser-smoke.mjs`](../verification/production-integration-browser-smoke.mjs) | Exercises research deep links, accepted packages and Runway scenarios in the browser. |
| [`production-integration.test.ts`](../verification/production-integration.test.ts) | Tests cross-module handoffs, revision ownership and workspace isolation. |

## Ideas Lab

**22 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/ideas/+page.svelte`](../src/routes/pre-production/ideas/+page.svelte) | Coordinates Ideas Lab views, saved ideas, skill proposals and downstream handoffs. |

| `src/lib/data/` | Purpose |
| --- | --- |
| [`ideas.handoff.ts`](../src/lib/data/ideas.handoff.ts) | Prepares selected ideas for handoff as research briefs or series proposals. |
| [`ideas.mock.ts`](../src/lib/data/ideas.mock.ts) | Seeds the idea board, sources, clusters, timeline and recommendations. |
| [`ideas.state.ts`](../src/lib/data/ideas.state.ts) | Validates saved ideas, synchronizes clusters and applies approved skill proposals. |
| [`mutations.mock.ts`](../src/lib/data/mutations.mock.ts) | Simulates variations of a seed idea across creative dimensions. |
| [`skills.adapter.ts`](../src/lib/data/skills.adapter.ts) | Lists Ideas Lab skill capabilities and simulates supported proposal requests. |

| `src/lib/types/` | Purpose |
| --- | --- |
| [`ideas.ts`](../src/lib/types/ideas.ts) | Defines idea, source, cluster, mutation and handoff types plus image path helpers. |

| `src/lib/components/pre-production/ideas/` | Purpose |
| --- | --- |
| [`IdeaAgentPanel.svelte`](../src/lib/components/pre-production/ideas/IdeaAgentPanel.svelte) | Presents idea specialists, selected clusters and proposed variations for editorial review. |
| [`IdeaBriefDialog.svelte`](../src/lib/components/pre-production/ideas/IdeaBriefDialog.svelte) | Prepares reviewable research or series briefs from selected ideas and source references. |
| [`IdeaCard.svelte`](../src/lib/components/pre-production/ideas/IdeaCard.svelte) | Displays an idea’s priority, tags, source count, editorial status and save action. |
| [`IdeaDialog.svelte`](../src/lib/components/pre-production/ideas/IdeaDialog.svelte) | Collects title, cluster, audience, priority and board stage for new or edited ideas. |
| [`IdeaInbox.svelte`](../src/lib/components/pre-production/ideas/IdeaInbox.svelte) | Filters research signals and source material for developing new ideas. |
| [`IdeaInspector.svelte`](../src/lib/components/pre-production/ideas/IdeaInspector.svelte) | Shows audience, editorial angle, learning outcome, related ideas and attached sources. |
| [`IdeaMutationCanvas.svelte`](../src/lib/components/pre-production/ideas/IdeaMutationCanvas.svelte) | Explores variations of a seed idea and compares proposed creative changes. |
| [`IdeasBoard.svelte`](../src/lib/components/pre-production/ideas/IdeasBoard.svelte) | Groups ideas by stage and advances candidates toward research readiness. |
| [`IdeasClusters.svelte`](../src/lib/components/pre-production/ideas/IdeasClusters.svelte) | Compares thematic clusters and supports renaming, merging, splitting and membership edits. |
| [`IdeasHeader.svelte`](../src/lib/components/pre-production/ideas/IdeasHeader.svelte) | Summarizes the active Ideas Lab project and its pre-production progress. |
| [`IdeasTimeline.svelte`](../src/lib/components/pre-production/ideas/IdeasTimeline.svelte) | Displays development stages and tracks tasks along the idea timeline. |
| [`IdeaVault.svelte`](../src/lib/components/pre-production/ideas/IdeaVault.svelte) | Browses saved ideas in switchable grid and list layouts. |

| `docs/` | Purpose |
| --- | --- |
| [`ideas-lab-v3.md`](./ideas-lab-v3.md) | Summarizes Ideas Lab views, creative skill integration and proposal handoffs. |

| `verification/` | Purpose |
| --- | --- |
| [`browser-results.json`](../verification/browser-results.json) | Records 55 Ideas Lab browser checks for navigation, timeline, vault and proposal safeguards. |
| [`ideas-state.test.ts`](../verification/ideas-state.test.ts) | Checks idea migration, stored data validation, cluster updates and downstream proposals. |

## Research Lab

**30 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/research/[view]/+page.svelte`](../src/routes/pre-production/research/%5Bview%5D/+page.svelte) | Chooses the requested research view and supplies its workspace state. |
| [`pre-production/research/[view]/+page.ts`](../src/routes/pre-production/research/%5Bview%5D/+page.ts) | Disables prerendering for dynamic research views. |
| [`pre-production/research/+layout.svelte`](../src/routes/pre-production/research/+layout.svelte) | Provides scoped research stores to the Research Lab pages. |
| [`pre-production/research/+page.svelte`](../src/routes/pre-production/research/+page.svelte) | Displays the research overview for the current workspace. |

| `src/lib/research/` | Purpose |
| --- | --- |
| [`domain.ts`](../src/lib/research/domain.ts) | Traces evidence sources, reviews claims and checks research integrity before production handoff. |
| [`events.ts`](../src/lib/research/events.ts) | Validates research events, advances run phases and replays execution journals. |
| [`fixtures.ts`](../src/lib/research/fixtures.ts) | Creates sample research projects, agent profiles and a shared Ideas Lab scope. |
| [`idea-intake.ts`](../src/lib/research/idea-intake.ts) | Imports questions from an Ideas Lab brief into the matching research workspace. |
| [`models.ts`](../src/lib/research/models.ts) | Defines research projects, evidence, claims, run events and service interfaces. |
| [`registry.generated.ts`](../src/lib/research/registry.generated.ts) | Re-exports the shared AI skill registry for existing research and planning imports. |
| [`research.css`](../src/lib/research/research.css) | Styles Research Lab controls, review tables, provenance details and notifications. |
| [`research.state.svelte.ts`](../src/lib/research/research.state.svelte.ts) | Manages project navigation, research reviews, saved collections, dossiers and local state. |
| [`routes.ts`](../src/lib/research/routes.ts) | Maps Research Lab views to navigation labels, icons and paths. |
| [`services.ts`](../src/lib/research/services.ts) | Provides research search and run services with cancellation, resumption and replay. |

| `src/lib/components/pre-production/research/` | Purpose |
| --- | --- |
| [`ResearchCouncil.svelte`](../src/lib/components/pre-production/research/ResearchCouncil.svelte) | Coordinates research specialists, skill assignments, run activity and pending editorial reviews. |
| [`ResearchDiscovery.svelte`](../src/lib/components/pre-production/research/ResearchDiscovery.svelte) | Searches and filters candidate sources and compares selected research material. |
| [`ResearchEvidence.svelte`](../src/lib/components/pre-production/research/ResearchEvidence.svelte) | Inspects source revisions, extracts evidence spans and links them to claims. |
| [`ResearchHandoffDialog.svelte`](../src/lib/components/pre-production/research/ResearchHandoffDialog.svelte) | Reviews findings, supporting sources and limitations before exporting research handoffs. |
| [`ResearchOverview.svelte`](../src/lib/components/pre-production/research/ResearchOverview.svelte) | Summarizes project questions, evidence gaps, recent activity and items awaiting review. |
| [`ResearchRuns.svelte`](../src/lib/components/pre-production/research/ResearchRuns.svelte) | Configures simulated research runs and displays phases, assignments, warnings and event history. |
| [`ResearchScenePreview.svelte`](../src/lib/components/pre-production/research/ResearchScenePreview.svelte) | Turns a finding into a scene concept while preserving its evidence lineage. |
| [`ResearchShell.svelte`](../src/lib/components/pre-production/research/ResearchShell.svelte) | Manages research project switching, local persistence, display density and Council access. |
| [`ResearchSkills.svelte`](../src/lib/components/pre-production/research/ResearchSkills.svelte) | Searches research capabilities and manages selected skills and draft configurations. |
| [`ResearchSynthesis.svelte`](../src/lib/components/pre-production/research/ResearchSynthesis.svelte) | Combines findings, insights and limitations into dossiers, creative directions and production handoffs. |
| [`ResearchVaults.svelte`](../src/lib/components/pre-production/research/ResearchVaults.svelte) | Browses research collections, tracks source versions and traces links to production uses. |

| `docs/` | Purpose |
| --- | --- |
| [`research-integration-blueprint.md`](./research-integration-blueprint.md) | Maps Research Lab ownership, current integration boundaries and intended connections. |
| [`research-lab-v3.1.md`](./research-lab-v3.1.md) | Documents the research workflow from source discovery through evidence review and synthesis. |

| `verification/` | Purpose |
| --- | --- |
| [`research-browser-results.json`](../verification/research-browser-results.json) | Records 34 browser checks for research runs, saved preferences and keyboard access to the council. |
| [`research-registry.test.mjs`](../verification/research-registry.test.mjs) | Verifies Skills Map imports, catalog counts, unique identifiers and rejection of incomplete data. |
| [`research-state.test.ts`](../verification/research-state.test.ts) | Checks project isolation, immutable source revisions and valid evidence lineage. |

## Series Studio

**31 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/series-studio/[view]/+page.svelte`](../src/routes/pre-production/series-studio/%5Bview%5D/+page.svelte) | Resolves older series view URLs to their current Series Studio pages. |
| [`pre-production/series-studio/[view]/+page.ts`](../src/routes/pre-production/series-studio/%5Bview%5D/+page.ts) | Excludes legacy dynamic series redirects from prerendering. |
| [`pre-production/series-studio/+page.svelte`](../src/routes/pre-production/series-studio/+page.svelte) | Redirects the old pre-production Series Studio landing page to Series Builder. |
| [`series-studio/[view]/+page.svelte`](../src/routes/series-studio/%5Bview%5D/+page.svelte) | Selects the series workspace view and connects its active series context. |
| [`series-studio/[view]/+page.ts`](../src/routes/series-studio/%5Bview%5D/+page.ts) | Disables prerendering for the dynamic Series Studio views. |
| [`series-studio/+layout.svelte`](../src/routes/series-studio/+layout.svelte) | Shares session-backed Series Studio state across its child pages. |
| [`series-studio/+page.ts`](../src/routes/series-studio/+page.ts) | Redirects the Series Studio root to Series Builder. |

| `src/lib/series/` | Purpose |
| --- | --- |
| [`context.ts`](../src/lib/series/context.ts) | Resolves episode project context and builds links between Series Studio and Script. |
| [`domain.ts`](../src/lib/series/domain.ts) | Previews change impacts, applies approved proposals and manages episode transitions and handoffs. |
| [`fixtures.ts`](../src/lib/series/fixtures.ts) | Builds sample series, episode plans and continuity scenarios for Series Studio. |
| [`models.ts`](../src/lib/series/models.ts) | Defines series blueprints, canon, episode dependencies, narrative arcs and service interfaces. |
| [`routes.ts`](../src/lib/series/routes.ts) | Converts shared series navigation entries into workspace view definitions. |
| [`series.css`](../src/lib/series/series.css) | Styles Series Studio tabs, status indicators, tables, dialogs and notifications. |
| [`series.state.svelte.ts`](../src/lib/series/series.state.svelte.ts) | Coordinates series navigation, evidence reviews, council recommendations, handoffs and persistence. |
| [`services.ts`](../src/lib/series/services.ts) | Provides mock research access, registry skill lookup and series undo support. |
| [`validators.ts`](../src/lib/series/validators.ts) | Validates research references, episode dependencies, continuity and production readiness. |

| `src/lib/components/pre-production/series/` | Purpose |
| --- | --- |
| [`ArcTimeline.svelte`](../src/lib/components/pre-production/series/ArcTimeline.svelte) | Maps narrative threads across episodes and links beats to evidence and payoffs. |
| [`EpisodePlanner.svelte`](../src/lib/components/pre-production/series/EpisodePlanner.svelte) | Plans episode questions, viewer promises, examples, dependencies and release readiness. |
| [`SeriesBible.svelte`](../src/lib/components/pre-production/series/SeriesBible.svelte) | Organizes series canon, audience rules, editorial standards and visual guidance. |
| [`SeriesBuilder.svelte`](../src/lib/components/pre-production/series/SeriesBuilder.svelte) | Defines the series premise, audience, scope and season objectives and creates episodes. |
| [`SeriesCouncil.svelte`](../src/lib/components/pre-production/series/SeriesCouncil.svelte) | Presents continuity checks, editorial recommendations and a history of local evaluations. |
| [`SeriesEditDialog.svelte`](../src/lib/components/pre-production/series/SeriesEditDialog.svelte) | Collects proposed edits to series records for later review. |
| [`SeriesHandoffDialog.svelte`](../src/lib/components/pre-production/series/SeriesHandoffDialog.svelte) | Reviews episode outlines and preserved context before exporting a series handoff. |
| [`SeriesImpactDialog.svelte`](../src/lib/components/pre-production/series/SeriesImpactDialog.svelte) | Identifies episodes and narrative threads affected by a proposed series change. |
| [`SeriesResearchDialog.svelte`](../src/lib/components/pre-production/series/SeriesResearchDialog.svelte) | Reviews captured research references and refreshes their supporting source information. |
| [`SeriesReviewDialog.svelte`](../src/lib/components/pre-production/series/SeriesReviewDialog.svelte) | Compares proposed changes with their impact and applies approved edits. |
| [`SeriesShell.svelte`](../src/lib/components/pre-production/series/SeriesShell.svelte) | Coordinates workspace, series and season selection, saved state and Council visibility. |

| `docs/` | Purpose |
| --- | --- |
| [`series-studio-v3.1.md`](./series-studio-v3.1.md) | Covers series planning, canon management, episode dependencies and narrative arcs. |

| `verification/` | Purpose |
| --- | --- |
| [`series-browser-results.json`](../verification/series-browser-results.json) | Records 37 browser checks for series navigation, editorial rule edits and episode creation. |
| [`series-browser-smoke.mjs`](../verification/series-browser-smoke.mjs) | Exercises series navigation, editorial rule edits and episode creation in the browser. |
| [`series-state.test.ts`](../verification/series-state.test.ts) | Tests series isolation, seasons, episode links and read-only adapter refreshes. |

## Creative Workflows

**31 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/creative-workflows/[view]/+page.svelte`](../src/routes/pre-production/creative-workflows/%5Bview%5D/+page.svelte) | Mounts the creative workflow shell for the requested view. |
| [`pre-production/creative-workflows/[view]/+page.ts`](../src/routes/pre-production/creative-workflows/%5Bview%5D/+page.ts) | Enumerates workflow destinations and validates the requested page. |
| [`pre-production/creative-workflows/+page.ts`](../src/routes/pre-production/creative-workflows/+page.ts) | Redirects Creative Workflows to its workflow library. |

| `src/lib/creative-workflows/` | Purpose |
| --- | --- |
| [`domain.ts`](../src/lib/creative-workflows/domain.ts) | Defines workflow nodes, typed ports, artifacts, branches and production handoff records. |
| [`execution.ts`](../src/lib/creative-workflows/execution.ts) | Prepares execution plans, simulates outputs and handles approvals, cancellations and retries. |
| [`fixtures.ts`](../src/lib/creative-workflows/fixtures.ts) | Provides workflow nodes, reusable subgraphs, production examples and benchmark graph generation. |
| [`graph-validation.ts`](../src/lib/creative-workflows/graph-validation.ts) | Checks node settings, port compatibility, cycles and dependencies across nested workflows. |
| [`navigation.ts`](../src/lib/creative-workflows/navigation.ts) | Maps creative workflow pages to routes and identifies the active page. |
| [`patch-council.ts`](../src/lib/creative-workflows/patch-council.ts) | Previews and applies graph edits under agent policies and simulated budgets. |
| [`services.ts`](../src/lib/creative-workflows/services.ts) | Re-exports graph validation, execution, patch and artifact services. |
| [`skills-adapters.ts`](../src/lib/creative-workflows/skills-adapters.ts) | Links candidate creative skills to registry metadata, runtime capabilities and council specialists. |
| [`temporal-artifacts.ts`](../src/lib/creative-workflows/temporal-artifacts.ts) | Tracks timing, artifact lineage and outdated dependencies across imports, exports and handoffs. |
| [`workspace.css`](../src/lib/creative-workflows/workspace.css) | Styles the graph workspace, command bar, node library, dock and mobile drawers. |
| [`workspace.svelte.ts`](../src/lib/creative-workflows/workspace.svelte.ts) | Manages workflow selection, graph edits, history, manifest transfers and sample scenarios. |

| `src/lib/components/pre-production/creative-workflows/` | Purpose |
| --- | --- |
| [`BottomDock.svelte`](../src/lib/components/pre-production/creative-workflows/BottomDock.svelte) | Consolidates graph diagnostics, candidate decisions, replay controls and simulated budget details. |
| [`ContextualInspector.svelte`](../src/lib/components/pre-production/creative-workflows/ContextualInspector.svelte) | Inspects node settings, graph proposals, diagnostics, artifact lineage and Studio handoffs. |
| [`CreativeWorkflowsShell.svelte`](../src/lib/components/pre-production/creative-workflows/CreativeWorkflowsShell.svelte) | Shares workflow state across routes and adapts the diagnostics dock for narrow screens. |
| [`ExecutionHistoryView.svelte`](../src/lib/components/pre-production/creative-workflows/ExecutionHistoryView.svelte) | Connects simulated runs to attempts and candidates, with cancellation, retry and event replay. |
| [`ExecutionPlanModal.svelte`](../src/lib/components/pre-production/creative-workflows/ExecutionPlanModal.svelte) | Reviews execution scope, dependencies and estimated budget before authorizing a simulation. |
| [`GraphCanvas.svelte`](../src/lib/components/pre-production/creative-workflows/GraphCanvas.svelte) | Renders draggable nodes, typed connections, zoom controls and a navigable graph minimap. |
| [`GraphCommandBar.svelte`](../src/lib/components/pre-production/creative-workflows/GraphCommandBar.svelte) | Switches workspaces and views, saves drafts and exposes graph history controls. |
| [`GraphEditorView.svelte`](../src/lib/components/pre-production/creative-workflows/GraphEditorView.svelte) | Arranges the graph canvas, node library, contextual inspector and collapsible diagnostics dock. |
| [`GraphLeftRail.svelte`](../src/lib/components/pre-production/creative-workflows/GraphLeftRail.svelte) | Searches node definitions and recipes and provides keyboard-accessible graph navigation. |
| [`ManifestImportExportModal.svelte`](../src/lib/components/pre-production/creative-workflows/ManifestImportExportModal.svelte) | Exports workflow JSON and validates imported manifests before loading them. |
| [`SkillMapInsightsDrawer.svelte`](../src/lib/components/pre-production/creative-workflows/SkillMapInsightsDrawer.svelte) | Explains the skill catalog, proposed NodeTool integration and workflow architecture decisions. |
| [`WorkflowLibraryView.svelte`](../src/lib/components/pre-production/creative-workflows/WorkflowLibraryView.svelte) | Creates, searches, forks and archives workflows and saves reusable recipes. |

| `docs/` | Purpose |
| --- | --- |
| [`creative-workflows-v12.md`](./creative-workflows-v12.md) | Records the workflow graph editor design, validation rules and simulated execution. |

| `verification/` | Purpose |
| --- | --- |
| [`creative-workflows-benchmark.mjs`](../verification/creative-workflows-benchmark.mjs) | Measures how long graph validation takes on generated workflow graphs. |
| [`creative-workflows-browser-results.json`](../verification/creative-workflows-browser-results.json) | Records 24 browser checks for workflow editing, rejected connections and Studio handoffs. |
| [`creative-workflows-browser-smoke.mjs`](../verification/creative-workflows-browser-smoke.mjs) | Exercises workflow editing, rejected connections and Studio handoffs in the browser. |
| [`creative-workflows-state.test.ts`](../verification/creative-workflows-state.test.ts) | Tests graph integrity, execution plan identity, import validation and candidate history. |

## Transcript

**27 files** · [Back to index](#file-index)

The browser workspace handles transcript review. The separate Python service under `services/transcript/` handles local recordings and Whisper jobs.

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/transcript/+page.svelte`](../src/routes/pre-production/transcript/+page.svelte) | Opens the transcript review workspace and its media controls. |

| `src/lib/transcript/` | Purpose |
| --- | --- |
| [`domain.ts`](../src/lib/transcript/domain.ts) | Formats transcript text, validates time ranges and manages edit proposals and handoffs. |
| [`fixtures.ts`](../src/lib/transcript/fixtures.ts) | Builds sample transcript segments and recommendations for an editorial review session. |
| [`models.ts`](../src/lib/transcript/models.ts) | Defines transcript segments, annotations, translations, edit proposals and production handoff previews. |
| [`scene-reference-fixtures.ts`](../src/lib/transcript/scene-reference-fixtures.ts) | Creates a longer source edition with transcript, visual observations and recognized text. |
| [`transcript.css`](../src/lib/transcript/transcript.css) | Styles transcript segments, media controls, translations, excerpts and detail dialogs. |
| [`transcript.state.svelte.ts`](../src/lib/transcript/transcript.state.svelte.ts) | Coordinates segment selection, editorial decisions, research reviews and production handoff previews. |

| `src/lib/components/pre-production/transcript/` | Purpose |
| --- | --- |
| [`AIEditorialCouncil.svelte`](../src/lib/components/pre-production/transcript/AIEditorialCouncil.svelte) | Presents specialist recommendations and records editorial decisions on transcript suggestions. |
| [`ClaimEvidencePanel.svelte`](../src/lib/components/pre-production/transcript/ClaimEvidencePanel.svelte) | Connects transcript claims to supporting evidence and opens review requests. |
| [`ContextualActionBar.svelte`](../src/lib/components/pre-production/transcript/ContextualActionBar.svelte) | Offers annotation, proposal and handoff actions for the current transcript selection. |
| [`ContextualInspector.svelte`](../src/lib/components/pre-production/transcript/ContextualInspector.svelte) | Inspects original speech, corrections, translations, concepts, saved quotes and revision history. |
| [`EditProposalPanel.svelte`](../src/lib/components/pre-production/transcript/EditProposalPanel.svelte) | Arranges selected excerpts into an edit proposal while retaining their source ranges. |
| [`MediaPreview.svelte`](../src/lib/components/pre-production/transcript/MediaPreview.svelte) | Synchronizes source media playback, seeking and reference frames with transcript selection. |
| [`TranscriptDialogs.svelte`](../src/lib/components/pre-production/transcript/TranscriptDialogs.svelte) | Collects transcript corrections, comments, review requests and handoff approvals. |
| [`TranscriptEditor.svelte`](../src/lib/components/pre-production/transcript/TranscriptEditor.svelte) | Presents transcript segments with keyboard navigation, filtering feedback and selection controls. |
| [`TranscriptHeader.svelte`](../src/lib/components/pre-production/transcript/TranscriptHeader.svelte) | Switches transcript projects, documents and languages and exposes editing actions. |
| [`TranscriptInsights.svelte`](../src/lib/components/pre-production/transcript/TranscriptInsights.svelte) | Summarizes transcript findings and the progress of segment reviews. |
| [`TranscriptSearch.svelte`](../src/lib/components/pre-production/transcript/TranscriptSearch.svelte) | Searches transcript text and observations by category, speaker and time range. |
| [`TranscriptSegmentRow.svelte`](../src/lib/components/pre-production/transcript/TranscriptSegmentRow.svelte) | Displays a timed transcript segment and supports individual word selection. |
| [`TranscriptWorkspace.svelte`](../src/lib/components/pre-production/transcript/TranscriptWorkspace.svelte) | Coordinates transcript editing, media preview, contextual inspection and keyboard shortcuts. |

| `services/transcript/` | Purpose |
| --- | --- |
| [`download_model.py`](../services/transcript/download_model.py) | Downloads the multilingual Whisper base model into local model storage. |
| [`requirements.txt`](../services/transcript/requirements.txt) | Pins the faster-whisper dependency for local speech recognition. |
| [`server.py`](../services/transcript/server.py) | Serves local media and transcript requests, stores records in SQLite and manages transcription jobs. |

| `docs/` | Purpose |
| --- | --- |
| [`transcript-intelligence-v3.md`](./transcript-intelligence-v3.md) | Explains transcript review, timed search, source links and editorial suggestions. |

| `verification/` | Purpose |
| --- | --- |
| [`transcript-browser-results.json`](../verification/transcript-browser-results.json) | Records 41 browser checks for transcript navigation, quoted excerpts and recommendation review. |
| [`transcript-browser-smoke.mjs`](../verification/transcript-browser-smoke.mjs) | Exercises transcript navigation, quoted excerpts and recommendation review in the browser. |
| [`transcript-state.test.ts`](../verification/transcript-state.test.ts) | Tests aligned phrase search, transcript links and long recording timestamps. |

## Narrative Structure

**18 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/story/narrative-structure/+page.svelte`](../src/routes/pre-production/story/narrative-structure/+page.svelte) | Opens the narrative outline and beat dependency workspace. |

| `src/lib/narrative/` | Purpose |
| --- | --- |
| [`catalog.ts`](../src/lib/narrative/catalog.ts) | Resolves story source anchors and lists council roles, skills and narrative guidance. |
| [`domain.ts`](../src/lib/narrative/domain.ts) | Checks beat dependencies, previews editorial proposals and records reversible story changes. |
| [`fixtures.ts`](../src/lib/narrative/fixtures.ts) | Builds sample narratives with source anchors and connections between beats. |
| [`models.ts`](../src/lib/narrative/models.ts) | Defines story beats, source anchors, dependencies, editorial proposals and revision history. |
| [`narrative.css`](../src/lib/narrative/narrative.css) | Styles narrative panels, comparison views, framework guidance and the beat inspector. |
| [`narrative.state.svelte.ts`](../src/lib/narrative/narrative.state.svelte.ts) | Coordinates beat selection, story edits, source inspection, proposals and handoff dialogs. |

| `src/lib/components/pre-production/narrative/` | Purpose |
| --- | --- |
| [`BeatInspector.svelte`](../src/lib/components/pre-production/narrative/BeatInspector.svelte) | Explains the selected beat’s sources, threads, relationships and downstream handoff options. |
| [`DigitalTwin.svelte`](../src/lib/components/pre-production/narrative/DigitalTwin.svelte) | Compares source and narrative order with navigable lanes and setup–payoff links. |
| [`NarrativeDialogs.svelte`](../src/lib/components/pre-production/narrative/NarrativeDialogs.svelte) | Handles beat edits, source attachment, dependency changes, promises and proposal reviews. |
| [`NarrativeWorkspace.svelte`](../src/lib/components/pre-production/narrative/NarrativeWorkspace.svelte) | Coordinates narrative frameworks, project selection, workspace views and editing history. |
| [`Relationships.svelte`](../src/lib/components/pre-production/narrative/Relationships.svelte) | Visualizes beat dependencies, setup–payoff relationships and illustrative tension and clarity curves. |
| [`StoryCouncil.svelte`](../src/lib/components/pre-production/narrative/StoryCouncil.svelte) | Displays story specialist recommendations and opens proposals for review or handoff. |
| [`StoryOutline.svelte`](../src/lib/components/pre-production/narrative/StoryOutline.svelte) | Searches and selects beats within the story outline and adds drafts. |

| `docs/` | Purpose |
| --- | --- |
| [`narrative-structure-v4.md`](./narrative-structure-v4.md) | Describes narrative ordering, beat dependencies, supporting evidence and proposed changes. |

| `verification/` | Purpose |
| --- | --- |
| [`narrative-browser-results.json`](../verification/narrative-browser-results.json) | Records 53 browser checks for beat navigation, missing references and readiness review. |
| [`narrative-browser-smoke.mjs`](../verification/narrative-browser-smoke.mjs) | Exercises beat navigation, missing references and readiness review in the browser. |
| [`narrative-state.test.ts`](../verification/narrative-state.test.ts) | Tests beat ordering, claim references and validation of larger story outlines. |

## Key Moments

**21 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/story/key-moments/+page.svelte`](../src/routes/pre-production/story/key-moments/+page.svelte) | Opens Key Moments for reviewing and selecting source moments. |

| `src/lib/key-moments/` | Purpose |
| --- | --- |
| [`domain.ts`](../src/lib/key-moments/domain.ts) | Checks source ranges and review decisions, compares moments and arranges timeline tracks. |
| [`fixtures.ts`](../src/lib/key-moments/fixtures.ts) | Creates sample moment collections with candidate clips, scenarios and skill references. |
| [`models.ts`](../src/lib/key-moments/models.ts) | Defines moment roles, review states, relationships and time display helpers. |
| [`workspace.css`](../src/lib/key-moments/workspace.css) | Styles the moment library, role filters, passport, portfolio and comparison panels. |
| [`workspace.svelte.ts`](../src/lib/key-moments/workspace.svelte.ts) | Coordinates moment selection, playback seeking, edits, history and project switching. |

| `src/lib/components/pre-production/key-moments/` | Purpose |
| --- | --- |
| [`Atlas.svelte`](../src/lib/components/pre-production/key-moments/Atlas.svelte) | Maps moments onto source time with zoomable lanes and seek controls. |
| [`CandidateImport.svelte`](../src/lib/components/pre-production/key-moments/CandidateImport.svelte) | Creates candidates from simulated imports, manual marks or selected transcript passages. |
| [`Compare.svelte`](../src/lib/components/pre-production/key-moments/Compare.svelte) | Compares candidate moments by intended use and records an editorial preference. |
| [`CutSandbox.svelte`](../src/lib/components/pre-production/key-moments/CutSandbox.svelte) | Tests alternate cut boundaries and records the consequences of omitting a moment. |
| [`EditorialReview.svelte`](../src/lib/components/pre-production/key-moments/EditorialReview.svelte) | Collects reviewer decisions, conditions and rationale against specific source revisions. |
| [`Handoff.svelte`](../src/lib/components/pre-production/key-moments/Handoff.svelte) | Prepares destination-specific moment handoffs with notes and source lineage. |
| [`Inspector.svelte`](../src/lib/components/pre-production/key-moments/Inspector.svelte) | Shows specialist recommendations, referenced passages and editorial coverage across moments. |
| [`MomentsWorkspace.svelte`](../src/lib/components/pre-production/key-moments/MomentsWorkspace.svelte) | Coordinates moment search, sorting, playhead movement, selection and review panels. |
| [`Overview.svelte`](../src/lib/components/pre-production/key-moments/Overview.svelte) | Presents surrounding passages, narrative relationships and evidence for the selected moment. |
| [`Passport.svelte`](../src/lib/components/pre-production/key-moments/Passport.svelte) | Summarizes a moment’s source range, editorial role, freshness and reuse constraints. |
| [`Still.svelte`](../src/lib/components/pre-production/key-moments/Still.svelte) | Displays a cropped reference still or a transcript-only fallback. |

| `docs/` | Purpose |
| --- | --- |
| [`key-moments-v7.md`](./key-moments-v7.md) | Documents moment selection, source context, editorial decisions and proposal review. |

| `verification/` | Purpose |
| --- | --- |
| [`key-moments-browser-results.json`](../verification/key-moments-browser-results.json) | Records 32 browser checks for moment previews, approval history and portfolio selection. |
| [`key-moments-browser-smoke.mjs`](../verification/key-moments-browser-smoke.mjs) | Exercises moment previews, approval history and portfolio selection in the browser. |
| [`key-moments-state.test.ts`](../verification/key-moments-state.test.ts) | Tests source time bounds, stable moment identities and undo behavior. |

## Scenes and Topics

**22 files** · [Back to index](#file-index)

The current page is under Story Intelligence. Its components still live in the Media Intelligence folder, and the old route redirects to the current page.

| `src/routes/` | Purpose |
| --- | --- |
| [`media-intelligence/story/scenes-topics/+page.svelte`](../src/routes/media-intelligence/story/scenes-topics/+page.svelte) | Forwards the old Scenes & Topics link to Story Intelligence. |
| [`pre-production/story/scenes-topics/+page.svelte`](../src/routes/pre-production/story/scenes-topics/+page.svelte) | Displays scene and topic exploration within Story Intelligence. |

| `src/lib/scenes-topics/` | Purpose |
| --- | --- |
| [`catalog.ts`](../src/lib/scenes-topics/catalog.ts) | Lists scene titles, media boundaries, source editions and available analysis skills. |
| [`domain.ts`](../src/lib/scenes-topics/domain.ts) | Checks scene intervals, reviews topic links and prepares editorial opportunities for handoff. |
| [`fixtures.ts`](../src/lib/scenes-topics/fixtures.ts) | Builds example scenes and topic relationships against known source editions. |
| [`models.ts`](../src/lib/scenes-topics/models.ts) | Defines scene intervals, shots, topic associations, revisions and editorial handoffs. |
| [`scenes.css`](../src/lib/scenes-topics/scenes.css) | Styles scene explorers, topic controls, context rows and advisor dialogs. |
| [`scenes.state.svelte.ts`](../src/lib/scenes-topics/scenes.state.svelte.ts) | Coordinates scene and topic selection, opportunity edits, recommendations and handoff approval. |

| `src/lib/components/media-intelligence/scenes-topics/` | Purpose |
| --- | --- |
| [`OpportunityPanel.svelte`](../src/lib/components/media-intelligence/scenes-topics/OpportunityPanel.svelte) | Builds typed content opportunity proposals from the selected scene. |
| [`ReferenceList.svelte`](../src/lib/components/media-intelligence/scenes-topics/ReferenceList.svelte) | Deduplicates scene references and flags unavailable sources for review. |
| [`SceneExplorer.svelte`](../src/lib/components/media-intelligence/scenes-topics/SceneExplorer.svelte) | Searches and sorts scenes and filters them by topic. |
| [`SceneInspector.svelte`](../src/lib/components/media-intelligence/scenes-topics/SceneInspector.svelte) | Shows selected scene notes, topic occurrences, and related references. |
| [`ScenesAdvisor.svelte`](../src/lib/components/media-intelligence/scenes-topics/ScenesAdvisor.svelte) | Presents scene recommendations alongside source context and review items. |
| [`ScenesDialogs.svelte`](../src/lib/components/media-intelligence/scenes-topics/ScenesDialogs.svelte) | Handles scene boundary edits, proposed change reviews, and opportunity routing. |
| [`ScenesTopicsWorkspace.svelte`](../src/lib/components/media-intelligence/scenes-topics/ScenesTopicsWorkspace.svelte) | Synchronizes scene and topic explorers, timeline selection, and keyboard navigation. |
| [`SceneTopicMatrix.svelte`](../src/lib/components/media-intelligence/scenes-topics/SceneTopicMatrix.svelte) | Supports keyboard navigation across scene and topic intersections. |
| [`SceneTopicTimeline.svelte`](../src/lib/components/media-intelligence/scenes-topics/SceneTopicTimeline.svelte) | Displays zoomable scene boundaries, topic occurrences, and a sample waveform. |
| [`TopicExplorer.svelte`](../src/lib/components/media-intelligence/scenes-topics/TopicExplorer.svelte) | Finds topics by name or alias and filters them by category. |

| `docs/` | Purpose |
| --- | --- |
| [`scenes-topics-v3.1.md`](./scenes-topics-v3.1.md) | Explains linked scenes, topics, transcript coverage and editorial proposals. |

| `verification/` | Purpose |
| --- | --- |
| [`scenes-browser-results.json`](../verification/scenes-browser-results.json) | Records 52 browser checks for scene selection, timeline zoom and advisor recommendations. |
| [`scenes-browser-smoke.mjs`](../verification/scenes-browser-smoke.mjs) | Exercises scene selection, timeline zoom and advisor recommendations in the browser. |
| [`scenes-state.test.ts`](../verification/scenes-state.test.ts) | Tests scene identities, interval overlap, empty projects and large topic matrices. |

## Teaching Flow

**22 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/story/teaching-flow/+page.svelte`](../src/routes/pre-production/story/teaching-flow/+page.svelte) | Coordinates learning objectives, prerequisite maps, comprehension checks and teaching handoffs. |

| `src/lib/teaching-flow/` | Purpose |
| --- | --- |
| [`domain.ts`](../src/lib/teaching-flow/domain.ts) | Orders teaching units, checks learning blockers and reviews proposals and handoffs. |
| [`editors.ts`](../src/lib/teaching-flow/editors.ts) | Resolves editable teaching units, objectives, dependencies and checks from a draft. |
| [`fixtures.ts`](../src/lib/teaching-flow/fixtures.ts) | Builds sample teaching journeys, skill references, decisions and handoff examples. |
| [`models.ts`](../src/lib/teaching-flow/models.ts) | Defines teaching units, learning objectives, prerequisites, assessments and review states. |
| [`workspace.css`](../src/lib/teaching-flow/workspace.css) | Styles teaching journey panels, editing forms, review controls and mobile inspection. |
| [`workspace.svelte.ts`](../src/lib/teaching-flow/workspace.svelte.ts) | Preserves draft edits and undo history separately for each teaching session. |

| `src/lib/components/pre-production/teaching-flow/` | Purpose |
| --- | --- |
| [`Choices.svelte`](../src/lib/components/pre-production/teaching-flow/Choices.svelte) | Renders a labeled selection control for linking teaching records. |
| [`CompareLab.svelte`](../src/lib/components/pre-production/teaching-flow/CompareLab.svelte) | Compares alternative teaching sequences and records the producer’s preferred arrangement. |
| [`Editor.svelte`](../src/lib/components/pre-production/teaching-flow/Editor.svelte) | Edits teaching units, objectives, visual explanations, source anchors and learning activities. |
| [`Inspector.svelte`](../src/lib/components/pre-production/teaching-flow/Inspector.svelte) | Summarizes a teaching unit’s objectives, prerequisite concepts, timing and review status. |
| [`Journey.svelte`](../src/lib/components/pre-production/teaching-flow/Journey.svelte) | Orders teaching units by planned delivery time and highlights missing prerequisites. |
| [`Knowledge.svelte`](../src/lib/components/pre-production/teaching-flow/Knowledge.svelte) | Visualizes prerequisite relationships and compares information density across teaching units. |
| [`Objectives.svelte`](../src/lib/components/pre-production/teaching-flow/Objectives.svelte) | Maps learning outcomes to units and checks and supports reordering objectives. |
| [`Panel.svelte`](../src/lib/components/pre-production/teaching-flow/Panel.svelte) | Provides the reusable panel layout for teaching workbench sections and controls. |
| [`Planning.svelte`](../src/lib/components/pre-production/teaching-flow/Planning.svelte) | Organizes misconception annotations, comprehension checks and transfer activities for review. |
| [`ReviewControls.svelte`](../src/lib/components/pre-production/teaching-flow/ReviewControls.svelte) | Collects review rationale, enforces approval checks and revalidates source references. |
| [`ReviewDesk.svelte`](../src/lib/components/pre-production/teaching-flow/ReviewDesk.svelte) | Reviews teaching proposals and routes approved changes to their destination workspaces. |

| `docs/` | Purpose |
| --- | --- |
| [`teaching-flow-v4.md`](./teaching-flow-v4.md) | Documents learning objectives, concept prerequisites, pacing and comprehension checks. |

| `verification/` | Purpose |
| --- | --- |
| [`teaching-flow-browser-results.json`](../verification/teaching-flow-browser-results.json) | Records 39 browser checks for prerequisite review, keyboard reordering and skill details. |
| [`teaching-flow-browser-smoke.mjs`](../verification/teaching-flow-browser-smoke.mjs) | Exercises prerequisite review, keyboard reordering and skill details in the browser. |
| [`teaching-flow-state.test.ts`](../verification/teaching-flow-state.test.ts) | Tests stage durations, learning objective coverage and unavailable visuals. |

## Story Diagnostics

**19 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/story/story-diagnostics/+page.svelte`](../src/routes/pre-production/story/story-diagnostics/+page.svelte) | Opens the editorial diagnosis and repair review workspace. |

| `src/lib/story-diagnostics/` | Purpose |
| --- | --- |
| [`adapters.ts`](../src/lib/story-diagnostics/adapters.ts) | Maps diagnostic skills, imports candidate findings and exports quality review reports. |
| [`domain.ts`](../src/lib/story-diagnostics/domain.ts) | Manages diagnostic findings, repair simulations, review snapshots and editorial handoffs. |
| [`fixtures.ts`](../src/lib/story-diagnostics/fixtures.ts) | Builds sample findings and repair options for repeated text and missing causal links. |
| [`models.ts`](../src/lib/story-diagnostics/models.ts) | Defines issue categories, severity levels, review decisions and repair strategies. |
| [`rules.ts`](../src/lib/story-diagnostics/rules.ts) | Applies diagnostic rules to story snapshots and checks repair proposals for outdated references. |
| [`workspace.css`](../src/lib/story-diagnostics/workspace.css) | Styles the findings queue, repair comparisons, receipts and inspector. |
| [`workspace.svelte.ts`](../src/lib/story-diagnostics/workspace.svelte.ts) | Manages finding selection, project switching, repair drafts and review history. |

| `src/lib/components/pre-production/story-diagnostics/` | Purpose |
| --- | --- |
| [`Analysis.svelte`](../src/lib/components/pre-production/story-diagnostics/Analysis.svelte) | Compares potential causes, supporting evidence, downstream effects and repair strategies. |
| [`Dialog.svelte`](../src/lib/components/pre-production/story-diagnostics/Dialog.svelte) | Captures diagnostic decisions, repair proposals, sandbox operations and handoff details. |
| [`Evidence.svelte`](../src/lib/components/pre-production/story-diagnostics/Evidence.svelte) | Displays the flagged source passage, surrounding context and diagnostic hypothesis. |
| [`Inspector.svelte`](../src/lib/components/pre-production/story-diagnostics/Inspector.svelte) | Shows severity, freshness, review ownership and editorial actions for a finding. |
| [`Queue.svelte`](../src/lib/components/pre-production/story-diagnostics/Queue.svelte) | Orders diagnostic findings and supports navigating the review queue. |
| [`Records.svelte`](../src/lib/components/pre-production/story-diagnostics/Records.svelte) | Tracks regressions, deferred issues, repair verification and diagnostic skill references. |
| [`Workspace.svelte`](../src/lib/components/pre-production/story-diagnostics/Workspace.svelte) | Coordinates diagnostic projects, source revisions, filters and the selected finding. |

| `docs/` | Purpose |
| --- | --- |
| [`story-diagnostics-v6.md`](./story-diagnostics-v6.md) | Documents editorial findings, root causes, proposed repairs and verification records. |

| `verification/` | Purpose |
| --- | --- |
| [`story-diagnostics-browser-results.json`](../verification/story-diagnostics-browser-results.json) | Records 41 browser checks for finding navigation, repair proposals and unsent handoffs. |
| [`story-diagnostics-browser-smoke.mjs`](../verification/story-diagnostics-browser-smoke.mjs) | Exercises finding navigation, repair proposals and unsent handoffs in the browser. |
| [`story-diagnostics-state.test.ts`](../verification/story-diagnostics-state.test.ts) | Tests finding-specific advice, independent review history and diagnostic export content. |

## Compare Versions

**18 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/story/compare-versions/+page.svelte`](../src/routes/pre-production/story/compare-versions/+page.svelte) | Opens the narrative revision comparison workspace. |

| `src/lib/compare-versions/` | Purpose |
| --- | --- |
| [`compare.ts`](../src/lib/compare-versions/compare.ts) | Aligns story revisions and detects text, meaning and narrative promise changes. |
| [`fixtures.ts`](../src/lib/compare-versions/fixtures.ts) | Supplies sample revisions, provenance records, comparison skills and editorial advisors. |
| [`merge.ts`](../src/lib/compare-versions/merge.ts) | Traces common revision ancestry and compares proposed changes for merge conflicts. |
| [`models.ts`](../src/lib/compare-versions/models.ts) | Defines comparison layers and helpers for capturing snapshots and validating revision pairs. |
| [`review.ts`](../src/lib/compare-versions/review.ts) | Records review decisions, handles conflicts and prepares adoption receipts. |
| [`workspace.css`](../src/lib/compare-versions/workspace.css) | Styles the version stack, split comparison view, inspector and dialogs. |
| [`workspace.svelte.ts`](../src/lib/compare-versions/workspace.svelte.ts) | Coordinates revision selection, snapshots, merge reviews, history and handoffs. |

| `src/lib/components/pre-production/compare-versions/` | Purpose |
| --- | --- |
| [`Canvas.svelte`](../src/lib/components/pre-production/compare-versions/Canvas.svelte) | Aligns narrative versions and navigates changes through a grouped comparison rail. |
| [`Dialog.svelte`](../src/lib/components/pre-production/compare-versions/Dialog.svelte) | Captures review verdicts, entity alignments, merge resolutions, snapshots and handoff requests. |
| [`Inspector.svelte`](../src/lib/components/pre-production/compare-versions/Inspector.svelte) | Explains a selected change’s alignment, semantic risk, supporting references and decision. |
| [`ReviewPanels.svelte`](../src/lib/components/pre-production/compare-versions/ReviewPanels.svelte) | Lists change decisions, possible shifts in meaning and affected downstream references. |
| [`VersionStack.svelte`](../src/lib/components/pre-production/compare-versions/VersionStack.svelte) | Filters saved snapshots and selects baseline and candidate versions for comparison. |
| [`Workspace.svelte`](../src/lib/components/pre-production/compare-versions/Workspace.svelte) | Coordinates comparison projects, blind review, change filters and ledger ordering. |

| `docs/` | Purpose |
| --- | --- |
| [`compare-versions-v5.md`](./compare-versions-v5.md) | Explains snapshot comparison, meaning changes, conflict review and selective adoption. |

| `verification/` | Purpose |
| --- | --- |
| [`compare-versions-browser-results.json`](../verification/compare-versions-browser-results.json) | Records 39 browser checks for split views, unified differences and branch switching. |
| [`compare-versions-browser-smoke.mjs`](../verification/compare-versions-browser-smoke.mjs) | Exercises split views, unified differences and branch switching in the browser. |
| [`compare-versions-state.test.ts`](../verification/compare-versions-state.test.ts) | Tests snapshot immutability, revision compatibility and independent adoption decisions. |

## Script

**20 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/script/+page.svelte`](../src/routes/pre-production/script/+page.svelte) | Opens the script editor and its contextual review tools. |

| `src/lib/script/` | Purpose |
| --- | --- |
| [`editing.ts`](../src/lib/script/editing.ts) | Reorders and splits script blocks, handles rewrite proposals and prepares handoffs. |
| [`fixtures.ts`](../src/lib/script/fixtures.ts) | Builds sample scripts and suggests rewrites for selected editorial goals. |
| [`integrity.ts`](../src/lib/script/integrity.ts) | Estimates reading time, checks meaning and updates source anchors after edits. |
| [`models.ts`](../src/lib/script/models.ts) | Defines script blocks, production cues, review states and revision snapshot helpers. |
| [`workspace.css`](../src/lib/script/workspace.css) | Styles the writing canvas, cue controls, review warnings and context inspector. |
| [`workspace.svelte.ts`](../src/lib/script/workspace.svelte.ts) | Manages script selection, edits, rewrite requests, saved revisions and project switching. |

| `src/lib/components/pre-production/script/` | Purpose |
| --- | --- |
| [`AuthoringForm.svelte`](../src/lib/components/pre-production/script/AuthoringForm.svelte) | Edits script sections, block types, speakers, split points and draft revisions. |
| [`Canvas.svelte`](../src/lib/components/pre-production/script/Canvas.svelte) | Supports block-based script editing, passage selection, keyboard navigation and undo. |
| [`Dialog.svelte`](../src/lib/components/pre-production/script/Dialog.svelte) | Routes script dialogs to authoring, editorial, production or inspection controls. |
| [`EditorialForm.svelte`](../src/lib/components/pre-production/script/EditorialForm.svelte) | Reviews proposed rewrites, evidence anchors, editorial decisions and comments. |
| [`Inspector.svelte`](../src/lib/components/pre-production/script/Inspector.svelte) | Shows block context, linked claims, narrative beats, review status and delivery estimates. |
| [`Navigator.svelte`](../src/lib/components/pre-production/script/Navigator.svelte) | Navigates expandable script sections and blocks with timing and document metadata. |
| [`Panels.svelte`](../src/lib/components/pre-production/script/Panels.svelte) | Summarizes delivery targets, proposed rewrites, production cues and writing preferences. |
| [`ProductionForm.svelte`](../src/lib/components/pre-production/script/ProductionForm.svelte) | Configures narration timing, pronunciation, production cues and destination-specific script exports. |
| [`Workspace.svelte`](../src/lib/components/pre-production/script/Workspace.svelte) | Manages script projects, series context, text search and keyboard shortcuts. |

| `docs/` | Purpose |
| --- | --- |
| [`script-intelligence-v5.md`](./script-intelligence-v5.md) | Describes block editing, evidence links, rewrite review and production cues. |

| `verification/` | Purpose |
| --- | --- |
| [`script-browser-results.json`](../verification/script-browser-results.json) | Records 41 browser checks for passage editing, reordered blocks and revision-specific handoffs. |
| [`script-browser-smoke.mjs`](../verification/script-browser-smoke.mjs) | Exercises passage editing, reordered blocks and revision-specific handoffs in the browser. |
| [`script-state.test.ts`](../verification/script-state.test.ts) | Tests bilingual documents, frozen revisions, rewrite handling and writing skill references. |

## Storyboard

**21 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/storyboard/+page.svelte`](../src/routes/pre-production/storyboard/+page.svelte) | Opens the visual sequence and storyboard panel editor. |

| `src/lib/storyboard/` | Purpose |
| --- | --- |
| [`fixtures.ts`](../src/lib/storyboard/fixtures.ts) | Supplies sample storyboard projects, panel sequences and visual planning skills. |
| [`models.ts`](../src/lib/storyboard/models.ts) | Defines visual treatments, review states, transitions and panel lookup helpers. |
| [`planning.ts`](../src/lib/storyboard/planning.ts) | Calculates timeline coverage, checks continuity and prepares reviewed storyboard handoffs. |
| [`workspace.css`](../src/lib/storyboard/workspace.css) | Styles storyboard views, panel references, sketches and the asset ledger. |
| [`workspace.svelte.ts`](../src/lib/storyboard/workspace.svelte.ts) | Coordinates panel selection, sequence edits, source changes, snapshots and file imports. |

| `src/lib/components/pre-production/storyboard/` | Purpose |
| --- | --- |
| [`Canvas.svelte`](../src/lib/components/pre-production/storyboard/Canvas.svelte) | Displays sequence panels with adjustable sizing, frame navigation and drag reordering. |
| [`Dialog.svelte`](../src/lib/components/pre-production/storyboard/Dialog.svelte) | Opens storyboard editing, sketching, inspection, review and handoff forms. |
| [`EditForm.svelte`](../src/lib/components/pre-production/storyboard/EditForm.svelte) | Edits sequences, camera intent, panel timing, visual references and script anchors. |
| [`Frame.svelte`](../src/lib/components/pre-production/storyboard/Frame.svelte) | Renders reference photos, imported images and illustrative graphics inside storyboard panels. |
| [`Inspector.svelte`](../src/lib/components/pre-production/storyboard/Inspector.svelte) | Shows the selected panel’s composition, motion, script links and production requirements. |
| [`Navigator.svelte`](../src/lib/components/pre-production/storyboard/Navigator.svelte) | Lists sequences with preview images, frame counts, durations and unresolved warnings. |
| [`ProductionForm.svelte`](../src/lib/components/pre-production/storyboard/ProductionForm.svelte) | Compares visual alternatives, manages snapshots and prepares storyboard handoff manifests. |
| [`ReviewForm.svelte`](../src/lib/components/pre-production/storyboard/ReviewForm.svelte) | Reviews visual claims, rights, continuity, script changes and material readiness. |
| [`Sketch.svelte`](../src/lib/components/pre-production/storyboard/Sketch.svelte) | Provides composition guides and tools for placing and undoing sketch annotations. |
| [`Strip.svelte`](../src/lib/components/pre-production/storyboard/Strip.svelte) | Previews the timed storyboard sequence with playback speed and marker navigation. |
| [`Workspace.svelte`](../src/lib/components/pre-production/storyboard/Workspace.svelte) | Coordinates storyboard projects, frame selection, modality filters and editing history. |

| `docs/` | Purpose |
| --- | --- |
| [`storyboard-intelligence-v5.md`](./storyboard-intelligence-v5.md) | Describes panel planning, continuity, visual coverage and downstream handoffs. |

| `verification/` | Purpose |
| --- | --- |
| [`storyboard-browser-results.json`](../verification/storyboard-browser-results.json) | Records 50 browser checks for animatic scrubbing, frame selection and brief changes. |
| [`storyboard-browser-smoke.mjs`](../verification/storyboard-browser-smoke.mjs) | Exercises animatic scrubbing, frame selection and brief changes in the browser. |
| [`storyboard-state.test.ts`](../verification/storyboard-state.test.ts) | Tests panel identity, evidence updates and storyboard skill mappings. |

## Shot List

**23 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/shot-list/+page.svelte`](../src/routes/pre-production/shot-list/+page.svelte) | Opens the shot planning, coverage and execution workspace. |

| `src/lib/shot-list/` | Purpose |
| --- | --- |
| [`adapters.ts`](../src/lib/shot-list/adapters.ts) | Matches planning skills to shot suggestions and handles incoming visual references. |
| [`commands.ts`](../src/lib/shot-list/commands.ts) | Creates, duplicates, reorders and bulk edits shots while tracking execution receipts. |
| [`fixtures.ts`](../src/lib/shot-list/fixtures.ts) | Creates example shot specifications, setup assignments and alternative execution methods. |
| [`models.ts`](../src/lib/shot-list/models.ts) | Defines shot methods, requirements, setup fields and revision snapshot helpers. |
| [`production.ts`](../src/lib/shot-list/production.ts) | Tracks source changes and production decisions and prepares shot handoffs for export. |
| [`validation.ts`](../src/lib/shot-list/validation.ts) | Checks shot dependencies, measures coverage and proposes setup groups and execution order. |
| [`workspace.css`](../src/lib/shot-list/workspace.css) | Styles the shot table, grouped views, editing forms and inspector. |
| [`workspace.svelte.ts`](../src/lib/shot-list/workspace.svelte.ts) | Manages shot imports, selection, reordering, revision checkpoints and restoration. |

| `src/lib/components/pre-production/shot-list/` | Purpose |
| --- | --- |
| [`Dialog.svelte`](../src/lib/components/pre-production/shot-list/Dialog.svelte) | Displays shot planning forms with the active draft number and validation feedback. |
| [`EditForm.svelte`](../src/lib/components/pre-production/shot-list/EditForm.svelte) | Creates and bulk-edits shots, production requirements, source links and coverage assignments. |
| [`ExecutionTable.svelte`](../src/lib/components/pre-production/shot-list/ExecutionTable.svelte) | Sorts shot records and supports inline changes, selection, duplication and reordering. |
| [`Handoff.svelte`](../src/lib/components/pre-production/shot-list/Handoff.svelte) | Compares shot plan snapshots and prepares handoffs in the selected export format. |
| [`Inspector.svelte`](../src/lib/components/pre-production/shot-list/Inspector.svelte) | Displays visual intent, execution method, setup, source references and technical requirements. |
| [`Lens.svelte`](../src/lib/components/pre-production/shot-list/Lens.svelte) | Groups shots by setup and shows coverage and execution readiness. |
| [`Navigator.svelte`](../src/lib/components/pre-production/shot-list/Navigator.svelte) | Filters scenes and summarizes their shot counts, planned durations and blockers. |
| [`Planning.svelte`](../src/lib/components/pre-production/shot-list/Planning.svelte) | Plans setup order, compares execution alternatives and imports Storyboard handoffs. |
| [`Review.svelte`](../src/lib/components/pre-production/shot-list/Review.svelte) | Reviews coverage requirements, source changes, editorial decisions and execution outcomes. |
| [`Workspace.svelte`](../src/lib/components/pre-production/shot-list/Workspace.svelte) | Coordinates shot projects, filters, planning views, keyboard shortcuts and editing history. |

| `docs/` | Purpose |
| --- | --- |
| [`shot-list-intelligence-v5.md`](./shot-list-intelligence-v5.md) | Documents shot specifications, coverage checks, setup groups and production handoffs. |

| `verification/` | Purpose |
| --- | --- |
| [`shot-list-browser-results.json`](../verification/shot-list-browser-results.json) | Records 41 browser checks for shot selection, editorial approval and planning assistance. |
| [`shot-list-browser-smoke.mjs`](../verification/shot-list-browser-smoke.mjs) | Exercises shot selection, editorial approval and planning assistance in the browser. |
| [`shot-list-state.test.ts`](../verification/shot-list-state.test.ts) | Tests shot counts, source references, route changes and execution effort. |

## Blueprint

**22 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/production-plan/blueprint/+page.svelte`](../src/routes/pre-production/production-plan/blueprint/+page.svelte) | Opens the production requirements and deliverable contract workspace. |

| `src/lib/blueprint/` | Purpose |
| --- | --- |
| [`analysis.ts`](../src/lib/blueprint/analysis.ts) | Finds requirement cycles, source changes, conflicts and downstream impacts in a production plan. |
| [`compiler.ts`](../src/lib/blueprint/compiler.ts) | Compiles production requirements into deliverable manifests for export and handoff. |
| [`fixtures.ts`](../src/lib/blueprint/fixtures.ts) | Builds a sample production blueprint using linked shot list data. |
| [`handoff.ts`](../src/lib/blueprint/handoff.ts) | Parses incoming shot handoffs and checks that they match the current plan. |
| [`models.ts`](../src/lib/blueprint/models.ts) | Defines production requirements, deliverables, relationships and helpers for navigating a blueprint. |
| [`repository.ts`](../src/lib/blueprint/repository.ts) | Manages plan edits, source links, acceptance criteria, assumptions and review decisions. |
| [`skills.ts`](../src/lib/blueprint/skills.ts) | Maps registered skills to blueprint advice and sample deliverable proposals. |
| [`workspace.css`](../src/lib/blueprint/workspace.css) | Styles blueprint navigation, requirement panels, editing forms and dialogs. |
| [`workspace.svelte.ts`](../src/lib/blueprint/workspace.svelte.ts) | Manages blueprint filtering, selection, project switching, synchronization and undo. |

| `src/lib/components/pre-production/blueprint/` | Purpose |
| --- | --- |
| [`Canvas.svelte`](../src/lib/components/pre-production/blueprint/Canvas.svelte) | Draws the production traceability graph with selectable records, zoom and reset controls. |
| [`Contract.svelte`](../src/lib/components/pre-production/blueprint/Contract.svelte) | Compiles work packages, previews destination contracts and downloads handoff manifests. |
| [`Diagnostics.svelte`](../src/lib/components/pre-production/blueprint/Diagnostics.svelte) | Tracks assumptions, compares blueprint snapshots and reviews the impact of changed sources. |
| [`Dialog.svelte`](../src/lib/components/pre-production/blueprint/Dialog.svelte) | Wraps blueprint forms with the active revision, validation errors and close controls. |
| [`Editor.svelte`](../src/lib/components/pre-production/blueprint/Editor.svelte) | Edits requirements, packages, deliverables, relationships and acceptance criteria. |
| [`Inspector.svelte`](../src/lib/components/pre-production/blueprint/Inspector.svelte) | Shows a selected record’s purpose, source revisions and related production obligations. |
| [`Matrix.svelte`](../src/lib/components/pre-production/blueprint/Matrix.svelte) | Sorts blueprint records and supports column selection, bulk marking and inline title edits. |
| [`Workspace.svelte`](../src/lib/components/pre-production/blueprint/Workspace.svelte) | Coordinates project selection, search, record collections, editing history and blueprint views. |

| `docs/` | Purpose |
| --- | --- |
| [`production-blueprint-v6.md`](./production-blueprint-v6.md) | Explains production requirements, work packages, deliverable contracts and coverage checks. |

| `verification/` | Purpose |
| --- | --- |
| [`blueprint-browser-results.json`](../verification/blueprint-browser-results.json) | Records 33 browser checks for requirement editing, source imports and package compilation. |
| [`blueprint-browser-smoke.mjs`](../verification/blueprint-browser-smoke.mjs) | Exercises requirement editing, source imports and package compilation in the browser. |
| [`blueprint-state.test.ts`](../verification/blueprint-state.test.ts) | Tests requirement identity, contract coverage and package dependency cycles. |

## Runway

**21 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/production-plan/resources/+page.ts`](../src/routes/pre-production/production-plan/resources/+page.ts) | Forwards the old Resources route to the Runway scheduler. |
| [`pre-production/production-plan/runway/+page.svelte`](../src/routes/pre-production/production-plan/runway/+page.svelte) | Opens the production schedule and scenario planning workspace. |

| `src/lib/runway/` | Purpose |
| --- | --- |
| [`analysis.ts`](../src/lib/runway/analysis.ts) | Estimates production capacity, compares schedule forecasts and suggests recovery options. |
| [`calendar.ts`](../src/lib/runway/calendar.ts) | Converts local times and calculates shifts within defined working calendars. |
| [`contracts.ts`](../src/lib/runway/contracts.ts) | Checks incoming production contracts and identifies changes that affect the schedule. |
| [`engine.ts`](../src/lib/runway/engine.ts) | Builds the dependency network and calculates scheduled task timings. |
| [`fixtures.ts`](../src/lib/runway/fixtures.ts) | Creates sample resources, working days and production tasks from contracts. |
| [`models.ts`](../src/lib/runway/models.ts) | Defines scheduling lanes, dependency types, scenario presets and time conversion helpers. |
| [`repository.ts`](../src/lib/runway/repository.ts) | Tracks schedule revisions, approved baselines, recovery decisions and exported manifests. |
| [`workspace.css`](../src/lib/runway/workspace.css) | Styles the scheduling workspace, task panels, metrics and editing dialogs. |
| [`workspace.svelte.ts`](../src/lib/runway/workspace.svelte.ts) | Coordinates task selection, contract loading, schedule edits and movement previews. |

| `src/lib/components/pre-production/runway/` | Purpose |
| --- | --- |
| [`Dialog.svelte`](../src/lib/components/pre-production/runway/Dialog.svelte) | Reviews schedule scenarios, capacity imports, recovery options, baseline approvals and exports. |
| [`Dock.svelte`](../src/lib/components/pre-production/runway/Dock.svelte) | Summarizes critical paths, resource conflicts, baseline changes and recovery decisions. |
| [`Edit.svelte`](../src/lib/components/pre-production/runway/Edit.svelte) | Edits task estimates, calendars, dependencies and milestones with schedule impact confirmation. |
| [`Gantt.svelte`](../src/lib/components/pre-production/runway/Gantt.svelte) | Plots production tasks in a zoomable UTC schedule with pointer and keyboard navigation. |
| [`Inspector.svelte`](../src/lib/components/pre-production/runway/Inspector.svelte) | Details task dates, effort, calendar constraints and available scheduling slack. |
| [`Workspace.svelte`](../src/lib/components/pre-production/runway/Workspace.svelte) | Coordinates schedule datasets, scenario selection, package filters, revision history and undo. |

| `docs/` | Purpose |
| --- | --- |
| [`production-runway-v6.md`](./production-runway-v6.md) | Outlines scheduling constraints, dependency analysis, scenario comparisons and recovery options. |

| `verification/` | Purpose |
| --- | --- |
| [`runway-browser-results.json`](../verification/runway-browser-results.json) | Records 32 browser checks for schedule editing, undo and dependency cycle recovery. |
| [`runway-browser-smoke.mjs`](../verification/runway-browser-smoke.mjs) | Exercises schedule editing, undo and dependency cycle recovery in the browser. |
| [`runway-state.test.ts`](../verification/runway-state.test.ts) | Tests working calendars, time zone transitions, scheduling and contingency handling. |

## Readiness

**19 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`pre-production/production-plan/readiness/+page.svelte`](../src/routes/pre-production/production-plan/readiness/+page.svelte) | Opens the production gate and authorization workspace. |

| `src/lib/readiness/` | Purpose |
| --- | --- |
| [`advisors.ts`](../src/lib/readiness/advisors.ts) | Links readiness checks to registered skills and relevant advisor guidance. |
| [`catalog.ts`](../src/lib/readiness/catalog.ts) | Defines sample production targets, policy rules, Studio requirements and evidence scenarios. |
| [`engine.ts`](../src/lib/readiness/engine.ts) | Evaluates readiness gates, validates waivers and detects policy or evidence changes. |
| [`intake.ts`](../src/lib/readiness/intake.ts) | Imports production packages and connects their evidence to readiness rules. |
| [`models.ts`](../src/lib/readiness/models.ts) | Defines readiness records and helpers for evidence identity, evaluation time and reviewers. |
| [`repository.ts`](../src/lib/readiness/repository.ts) | Tracks gate evaluations, decision drafts, signatures, waivers and policy updates. |
| [`workspace.css`](../src/lib/readiness/workspace.css) | Styles gate navigation, decision details, blocker actions and review dialogs. |
| [`workspace.svelte.ts`](../src/lib/readiness/workspace.svelte.ts) | Coordinates gate selection, package imports, evidence inspection and decision exports. |

| `src/lib/components/pre-production/readiness/` | Purpose |
| --- | --- |
| [`Badge.svelte`](../src/lib/components/pre-production/readiness/Badge.svelte) | Pairs readiness states with consistent colors and status icons. |
| [`Dialog.svelte`](../src/lib/components/pre-production/readiness/Dialog.svelte) | Captures gate approvals, scope reviews, exceptions and evidence-change decisions. |
| [`Inspector.svelte`](../src/lib/components/pre-production/readiness/Inspector.svelte) | Explains the selected readiness verdict, its reasons and prohibited actions. |
| [`Lower.svelte`](../src/lib/components/pre-production/readiness/Lower.svelte) | Groups evidence receipts, local authorizations, material changes and the decision history. |
| [`Navigator.svelte`](../src/lib/components/pre-production/readiness/Navigator.svelte) | Lists production gates, unresolved requirements and the selected authorization’s policy details. |
| [`Workspace.svelte`](../src/lib/components/pre-production/readiness/Workspace.svelte) | Combines target selection, requirement filtering, gate decisions and readiness evidence. |

| `docs/` | Purpose |
| --- | --- |
| [`production-readiness-v7.md`](./production-readiness-v7.md) | Describes authorization gates, evidence receipts, blockers and conditional permissions. |

| `verification/` | Purpose |
| --- | --- |
| [`readiness-browser-results.json`](../verification/readiness-browser-results.json) | Records 32 browser checks for gate navigation, scoped sign-off and empty search results. |
| [`readiness-browser-smoke.mjs`](../verification/readiness-browser-smoke.mjs) | Exercises gate navigation, scoped sign-off and empty search results in the browser. |
| [`readiness-state.test.ts`](../verification/readiness-state.test.ts) | Tests technical eligibility, conditional scope and authorization decisions. |

## Library

**31 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`library/+page.svelte`](../src/routes/library/+page.svelte) | Opens the Library workspace for managing media assets. |

| `src/lib/library/` | Purpose |
| --- | --- |
| [`dependencies.ts`](../src/lib/library/dependencies.ts) | Traces asset usage and estimates how changes affect dependent items. |
| [`duplicates.ts`](../src/lib/library/duplicates.ts) | Classifies duplicate media and resolves relationships while retaining asset metadata. |
| [`fixtures.ts`](../src/lib/library/fixtures.ts) | Creates sample library assets, file copies, storage locations and usage records. |
| [`ingest.ts`](../src/lib/library/ingest.ts) | Builds media import plans from selected sources and placement options. |
| [`models.ts`](../src/lib/library/models.ts) | Defines assets, file versions, storage records, licenses and library operation receipts. |
| [`portability.ts`](../src/lib/library/portability.ts) | Collects project files and renditions into a portability manifest. |
| [`relink.ts`](../src/lib/library/relink.ts) | Rates possible replacement files and explains how closely each matches missing media. |
| [`rights.ts`](../src/lib/library/rights.ts) | Evaluates license and provenance records against a proposed asset use. |
| [`skills.ts`](../src/lib/library/skills.ts) | Resolves library skill adapters and prepares advisor insights and handoff previews. |
| [`storage.ts`](../src/lib/library/storage.ts) | Summarizes storage health, derives asset availability and checks transfer plans. |
| [`validators.ts`](../src/lib/library/validators.ts) | Validates asset records, version histories, file references and archive proposals. |
| [`workspace.css`](../src/lib/library/workspace.css) | Styles library browsing, side panels, the activity dock and dialogs. |
| [`workspace.svelte.ts`](../src/lib/library/workspace.svelte.ts) | Manages library filters, rights settings, bulk operations, transfer manifests and handoff previews. |

| `src/lib/components/library/` | Purpose |
| --- | --- |
| [`AssetBrowser.svelte`](../src/lib/components/library/AssetBrowser.svelte) | Browses library assets with rights filters, status indicators, and keyboard controls. |
| [`AssetExplorer.svelte`](../src/lib/components/library/AssetExplorer.svelte) | Navigates projects and organizes assets into editable manual collections. |
| [`AssetInspector.svelte`](../src/lib/components/library/AssetInspector.svelte) | Edits asset metadata and inspects version history and provenance. |
| [`AssetOperationsDock.svelte`](../src/lib/components/library/AssetOperationsDock.svelte) | Tracks simulated asset jobs, storage resilience, and downstream usage. |
| [`BulkOperationsModal.svelte`](../src/lib/components/library/BulkOperationsModal.svelte) | Applies tags, notes, and collection membership changes to multiple assets. |
| [`DuplicateInspector.svelte`](../src/lib/components/library/DuplicateInspector.svelte) | Compares potential duplicate assets for review in the library. |
| [`HandoffPreviewModal.svelte`](../src/lib/components/library/HandoffPreviewModal.svelte) | Previews and copies a library asset handoff for another workspace. |
| [`IngestWizard.svelte`](../src/lib/components/library/IngestWizard.svelte) | Guides simulated asset imports through storage, licensing, and tagging choices. |
| [`LibraryAdvisorDrawer.svelte`](../src/lib/components/library/LibraryAdvisorDrawer.svelte) | Highlights asset lifecycle issues and offers relevant skill actions. |
| [`LibraryHeader.svelte`](../src/lib/components/library/LibraryHeader.svelte) | Searches assets by category within the selected library workspace. |
| [`LibraryWorkspace.svelte`](../src/lib/components/library/LibraryWorkspace.svelte) | Coordinates asset browsing, inspection, responsive drawers, and keyboard shortcuts. |
| [`PortabilityManifestModal.svelte`](../src/lib/components/library/PortabilityManifestModal.svelte) | Previews, copies, or downloads a project’s portable JSON asset manifest. |
| [`RelinkResolver.svelte`](../src/lib/components/library/RelinkResolver.svelte) | Reviews replacement sources and classifies matches for missing media. |

| `docs/` | Purpose |
| --- | --- |
| [`library-v7.md`](./library-v7.md) | Documents asset identity, media versions, usage references and safe archival. |

| `verification/` | Purpose |
| --- | --- |
| [`library-browser-results.json`](../verification/library-browser-results.json) | Records 21 browser checks for offline originals, last-copy protection and bulk tag edits. |
| [`library-browser-smoke.mjs`](../verification/library-browser-smoke.mjs) | Exercises offline originals, last-copy protection and bulk tag edits in the browser. |
| [`library-state.test.ts`](../verification/library-state.test.ts) | Tests asset identity, version ancestry, pinned references and archival safeguards. |

## Media Intelligence

**35 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`media-intelligence/+page.ts`](../src/routes/media-intelligence/+page.ts) | Redirects Media Intelligence to Semantic Search. |
| [`media-intelligence/semantic-search/+page.svelte`](../src/routes/media-intelligence/semantic-search/+page.svelte) | Opens the media discovery workspace in semantic search mode. |
| [`media-intelligence/smart-collections/+page.svelte`](../src/routes/media-intelligence/smart-collections/+page.svelte) | Opens the media discovery workspace in smart collections mode. |

| `src/lib/media-intelligence/` | Purpose |
| --- | --- |
| [`collections.ts`](../src/lib/media-intelligence/collections.ts) | Evaluates smart collections and compares current results with saved snapshots. |
| [`filters.ts`](../src/lib/media-intelligence/filters.ts) | Evaluates nested media filter conditions and counts active search constraints. |
| [`fixtures.ts`](../src/lib/media-intelligence/fixtures.ts) | Builds sample media assets, indexed observations and discovery workspace data. |
| [`handoffs.ts`](../src/lib/media-intelligence/handoffs.ts) | Determines eligible destinations and prepares previews for selected media handoffs. |
| [`indexHealth.ts`](../src/lib/media-intelligence/indexHealth.ts) | Checks indexing coverage and freshness and explains empty search results. |
| [`models.ts`](../src/lib/media-intelligence/models.ts) | Defines search hits, media observations, smart collections and discovery handoffs. |
| [`search.ts`](../src/lib/media-intelligence/search.ts) | Normalizes search terms, matches indexed observations and sorts media results. |
| [`skills.ts`](../src/lib/media-intelligence/skills.ts) | Resolves media discovery skills and prepares recommendations for the advisory panel. |
| [`temporal.ts`](../src/lib/media-intelligence/temporal.ts) | Computes timeline tracks, time labels, match positions and surrounding context. |
| [`validators.ts`](../src/lib/media-intelligence/validators.ts) | Checks media segments, nested filter expressions and discovery handoff records. |
| [`workspace.css`](../src/lib/media-intelligence/workspace.css) | Styles media search results, navigation panels, tabs and detail dialogs. |
| [`workspace.svelte.ts`](../src/lib/media-intelligence/workspace.svelte.ts) | Coordinates queries, collection snapshots, simulated index repairs and handoff reviews. |

| `src/lib/components/media-intelligence/discovery/` | Purpose |
| --- | --- |
| [`ContextCapsule.svelte`](../src/lib/components/media-intelligence/discovery/ContextCapsule.svelte) | Navigates surrounding media observations and copies contextual source references. |
| [`DiscoveryAdvisor.svelte`](../src/lib/components/media-intelligence/discovery/DiscoveryAdvisor.svelte) | Presents simulated discovery recommendations and search adapter details. |
| [`DiscoveryCanvas.svelte`](../src/lib/components/media-intelligence/discovery/DiscoveryCanvas.svelte) | Combines media previews, result navigation, and the interactive timeline. |
| [`DiscoveryCommandBar.svelte`](../src/lib/components/media-intelligence/discovery/DiscoveryCommandBar.svelte) | Sets discovery queries, search modalities, and active collections. |
| [`DiscoveryScopes.svelte`](../src/lib/components/media-intelligence/discovery/DiscoveryScopes.svelte) | Narrows discovery by project, language, duration, and source state. |
| [`ExplainableRetrieval.svelte`](../src/lib/components/media-intelligence/discovery/ExplainableRetrieval.svelte) | Explains the signals behind a selected media search match. |
| [`HandoffPreview.svelte`](../src/lib/components/media-intelligence/discovery/HandoffPreview.svelte) | Previews and copies a selected media result for downstream use. |
| [`IndexHealth.svelte`](../src/lib/components/media-intelligence/discovery/IndexHealth.svelte) | Reports media index coverage, freshness, and indexing gaps. |
| [`MediaDetail.svelte`](../src/lib/components/media-intelligence/discovery/MediaDetail.svelte) | Inspects media details, transcript corrections, and contextual overlays. |
| [`MediaIntelligenceWorkspace.svelte`](../src/lib/components/media-intelligence/discovery/MediaIntelligenceWorkspace.svelte) | Coordinates media search, smart collections, timeline inspection, and responsive drawers. |
| [`MediaSourceViewer.svelte`](../src/lib/components/media-intelligence/discovery/MediaSourceViewer.svelte) | Simulates source playback and seeking for the selected media result. |
| [`RetrievalPassport.svelte`](../src/lib/components/media-intelligence/discovery/RetrievalPassport.svelte) | Identifies the source asset, revision, and time range behind a match. |
| [`SearchResultList.svelte`](../src/lib/components/media-intelligence/discovery/SearchResultList.svelte) | Sorts and presents media search results in list or grid layouts. |
| [`SemanticTemporalSpine.svelte`](../src/lib/components/media-intelligence/discovery/SemanticTemporalSpine.svelte) | Zooms the media timeline and selects time markers for inspection. |
| [`SmartCollections.svelte`](../src/lib/components/media-intelligence/discovery/SmartCollections.svelte) | Saves and edits smart collections using search queries and filter rules. |
| [`TemporalInspector.svelte`](../src/lib/components/media-intelligence/discovery/TemporalInspector.svelte) | Combines source context, match explanations, and destination eligibility for a media interval. |

| `docs/` | Purpose |
| --- | --- |
| [`media-intelligence-v7.md`](./media-intelligence-v7.md) | Explains multimodal search, smart collections and the boundary with Library ownership. |

| `verification/` | Purpose |
| --- | --- |
| [`media-intelligence-browser-results.json`](../verification/media-intelligence-browser-results.json) | Records 28 browser checks for semantic search, saved collections and discovery tools. |
| [`media-intelligence-browser-smoke.mjs`](../verification/media-intelligence-browser-smoke.mjs) | Exercises semantic search, saved collections and discovery tools in the browser. |
| [`media-intelligence-state.test.ts`](../verification/media-intelligence-state.test.ts) | Tests multilingual matching, time ranges, playback bounds and media handoffs. |

## Templates

**27 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`templates/+page.svelte`](../src/routes/templates/+page.svelte) | Opens the template browsing and management workspace. |

| `src/lib/templates/` | Purpose |
| --- | --- |
| [`compatibility.ts`](../src/lib/templates/compatibility.ts) | Checks template versions, branding, rights and runtime requirements before use. |
| [`dependencies.ts`](../src/lib/templates/dependencies.ts) | Resolves nested template dependencies and detects cycles in version references. |
| [`fixtures.ts`](../src/lib/templates/fixtures.ts) | Builds sample template versions, variants, dependencies and workspace records. |
| [`governance.ts`](../src/lib/templates/governance.ts) | Validates template imports and prepares portable manifests, Studio previews and advisor recommendations. |
| [`inputs.ts`](../src/lib/templates/inputs.ts) | Checks input schemas and resolves template defaults, variants and user overrides. |
| [`migration.ts`](../src/lib/templates/migration.ts) | Compares template schemas, validates migration plans and estimates effects on existing instances. |
| [`models.ts`](../src/lib/templates/models.ts) | Defines template versions, dependencies, input overrides, migration records and handoff formats. |
| [`workspace.css`](../src/lib/templates/workspace.css) | Styles template navigation, pagination, inspector panels and import dialogs. |
| [`workspace.svelte.ts`](../src/lib/templates/workspace.svelte.ts) | Coordinates template selection, compatibility results, asset choices and workspace actions. |

| `src/lib/components/templates/` | Purpose |
| --- | --- |
| [`CreateTemplateModal.svelte`](../src/lib/components/templates/CreateTemplateModal.svelte) | Turns a Studio composition into a proposed reusable template. |
| [`MigrationLabModal.svelte`](../src/lib/components/templates/MigrationLabModal.svelte) | Compares template schemas and maps input values across revisions. |
| [`PackageImportModal.svelte`](../src/lib/components/templates/PackageImportModal.svelte) | Checks template packages imported from sample data or JSON. |
| [`PortableManifestModal.svelte`](../src/lib/components/templates/PortableManifestModal.svelte) | Previews, copies, and downloads a template manifest with packaging policies. |
| [`StudioHandoffModal.svelte`](../src/lib/components/templates/StudioHandoffModal.svelte) | Previews and copies a template instance for handoff to Studio. |
| [`TemplateAdvisorModal.svelte`](../src/lib/components/templates/TemplateAdvisorModal.svelte) | Shows template advisor roles and the skills mapped to each. |
| [`TemplateExplorer.svelte`](../src/lib/components/templates/TemplateExplorer.svelte) | Filters template collections by category, source, and rendering engine. |
| [`TemplateGallery.svelte`](../src/lib/components/templates/TemplateGallery.svelte) | Displays template previews with compatibility and lifecycle status indicators. |
| [`TemplateHeader.svelte`](../src/lib/components/templates/TemplateHeader.svelte) | Searches templates by workspace, project, brand policy, lifecycle, and aspect ratio. |
| [`TemplateHealthDock.svelte`](../src/lib/components/templates/TemplateHealthDock.svelte) | Reports template health and the effects of changes on existing instances. |
| [`TemplateInspector.svelte`](../src/lib/components/templates/TemplateInspector.svelte) | Reviews template parameter overrides, visual differences, dependencies, and rights. |
| [`TemplatePosterPreview.svelte`](../src/lib/components/templates/TemplatePosterPreview.svelte) | Renders sample titles and lower thirds with safe area guides. |
| [`TemplatesWorkspace.svelte`](../src/lib/components/templates/TemplatesWorkspace.svelte) | Coordinates template browsing, inspection, dialogs, drawers, and keyboard navigation. |

| `docs/` | Purpose |
| --- | --- |
| [`templates-v7.md`](./templates-v7.md) | Describes template definitions, versioning, instance creation and validation. |

| `verification/` | Purpose |
| --- | --- |
| [`templates-browser-results.json`](../verification/templates-browser-results.json) | Records 23 browser checks for template browsing, restricted exports and Studio previews. |
| [`templates-browser-smoke.mjs`](../verification/templates-browser-smoke.mjs) | Exercises template browsing, restricted exports and Studio previews in the browser. |
| [`templates-state.test.ts`](../verification/templates-state.test.ts) | Tests template schemas, version integrity and isolation of existing instances. |

## Studio

**32 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`studio/[view]/+page.svelte`](../src/routes/studio/%5Bview%5D/+page.svelte) | Renders the Studio shell and sets the selected view’s page title. |
| [`studio/[view]/+page.ts`](../src/routes/studio/%5Bview%5D/+page.ts) | Generates Studio paths and validates requested views against the registry. |
| [`studio/+page.ts`](../src/routes/studio/+page.ts) | Redirects the Studio root to the execution hub. |

| `src/lib/studio/` | Purpose |
| --- | --- |
| [`capabilities-routing.ts`](../src/lib/studio/capabilities-routing.ts) | Checks document scope, provider capabilities, timing references and format compatibility. |
| [`domain.ts`](../src/lib/studio/domain.ts) | Defines Studio providers, document references, creative commands and execution records. |
| [`fixtures.ts`](../src/lib/studio/fixtures.ts) | Builds sample Studio workspaces, provider capabilities, specialists and coaching topics. |
| [`navigation.ts`](../src/lib/studio/navigation.ts) | Maps Studio pages to routes and resolves the active workspace. |
| [`proposals-commands.ts`](../src/lib/studio/proposals-commands.ts) | Checks operation risks, ownership, revision constraints and authorization before preparing creative commands. |
| [`review-delivery.ts`](../src/lib/studio/review-delivery.ts) | Compares revisions, evaluates delivery quality and builds registration proposals and handoff manifests. |
| [`services.ts`](../src/lib/studio/services.ts) | Re-exports Studio routing, command, session reconciliation and delivery services. |
| [`sessions-reconciliation.ts`](../src/lib/studio/sessions-reconciliation.ts) | Processes session and job events, verifies receipts and checks whether retries are safe. |
| [`skills-adapters.ts`](../src/lib/studio/skills-adapters.ts) | Connects Studio skills to registry metadata and supplies a deterministic mock provider. |
| [`workspace.css`](../src/lib/studio/workspace.css) | Styles the Studio preview, status indicators, dock and mobile drawers. |
| [`workspace.svelte.ts`](../src/lib/studio/workspace.svelte.ts) | Manages Studio drafts, candidate approvals, simulated registrations and handoff imports and exports. |

| `src/lib/components/studio/` | Purpose |
| --- | --- |
| [`CommandAuthorizationModal.svelte`](../src/lib/components/studio/CommandAuthorizationModal.svelte) | Requests human authorization before a proposed Studio command proceeds. |
| [`CreativeApplicationsView.svelte`](../src/lib/components/studio/CreativeApplicationsView.svelte) | Lists creative application capabilities, providers, and bound documents. |
| [`ExecutionHubView.svelte`](../src/lib/components/studio/ExecutionHubView.svelte) | Summarizes scene execution options and routes work to compatible applications. |
| [`HandoffManifestModal.svelte`](../src/lib/components/studio/HandoffManifestModal.svelte) | Validates and exports a Studio handoff manifest for downstream use. |
| [`OperationsView.svelte`](../src/lib/components/studio/OperationsView.svelte) | Reviews Studio sessions, command receipts, unresolved operations, and recovery options. |
| [`ReviewCompareView.svelte`](../src/lib/components/studio/ReviewCompareView.svelte) | Compares artifact revisions and highlights differences affecting visual continuity. |
| [`SceneContextRail.svelte`](../src/lib/components/studio/SceneContextRail.svelte) | Displays the active scene’s duration, production context, and linked references. |
| [`StudioBottomDock.svelte`](../src/lib/components/studio/StudioBottomDock.svelte) | Surfaces semantic mappings, format compatibility, and Studio diagnostic information. |
| [`StudioCommandPaletteModal.svelte`](../src/lib/components/studio/StudioCommandPaletteModal.svelte) | Finds available Studio commands and displays their keyboard shortcuts. |
| [`StudioHeader.svelte`](../src/lib/components/studio/StudioHeader.svelte) | Switches Studio scenes, bound documents, and demo scenarios with history controls. |
| [`StudioPreview.svelte`](../src/lib/components/studio/StudioPreview.svelte) | Previews available media or displays offline frame diagnostics and timecode. |
| [`StudioRightInspector.svelte`](../src/lib/components/studio/StudioRightInspector.svelte) | Combines AI editing suggestions, guided practice, and Studio review tools. |
| [`StudioShell.svelte`](../src/lib/components/studio/StudioShell.svelte) | Coordinates Studio views, shared workspace state, dialogs, and notices. |
| [`StudioStatusStrip.svelte`](../src/lib/components/studio/StudioStatusStrip.svelte) | Summarizes synchronization, revision ownership, and the active Studio session. |

| `docs/` | Purpose |
| --- | --- |
| [`studio-v13.md`](./studio-v13.md) | Explains Studio’s execution hub, scene context, capability checks and simulated operations. |

| `verification/` | Purpose |
| --- | --- |
| [`studio-browser-results.json`](../verification/studio-browser-results.json) | Records 21 browser checks for Studio authorization, offline media and delivery review. |
| [`studio-browser-smoke.mjs`](../verification/studio-browser-smoke.mjs) | Exercises Studio authorization, offline media and delivery review in the browser. |
| [`studio-state.test.ts`](../verification/studio-state.test.ts) | Tests execution routes, capability limits and simulated production scenarios. |

## Analyze

**87 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`analyze/[view]/+page.svelte`](../src/routes/analyze/%5Bview%5D/+page.svelte) | Loads the analytics shell for the selected view and sets the page title. |
| [`analyze/[view]/+page.ts`](../src/routes/analyze/%5Bview%5D/+page.ts) | Generates Analyze routes and checks each view against the navigation registry. |
| [`analyze/+page.ts`](../src/routes/analyze/+page.ts) | Redirects Analyze to its overview. |

| `src/lib/analyze/` | Purpose |
| --- | --- |
| [`audience-v17-domain.ts`](../src/lib/analyze/audience-v17-domain.ts) | Defines audience cohorts, evidence, expectations, contradictions, findings and review proposals. |
| [`audience-v17-engine.ts`](../src/lib/analyze/audience-v17-engine.ts) | Checks audience scope and alignment, flags blind spots and tracks definition changes. |
| [`audience-v17-fixtures.ts`](../src/lib/analyze/audience-v17-fixtures.ts) | Supplies five deterministic audience datasets and 23 edge cases for review. |
| [`domain.ts`](../src/lib/analyze/domain.ts) | Defines shared analytics metrics, observations, experiments, learning records and specialist profiles. |
| [`engines.ts`](../src/lib/analyze/engines.ts) | Re-exports baseline, retention, evidence and experiment analysis functions from one module. |
| [`experiment-learning-engine.ts`](../src/lib/analyze/experiment-learning-engine.ts) | Validates experiment designs, estimates effects and checks whether lessons still apply. |
| [`experiments-v18-domain.ts`](../src/lib/analyze/experiments-v18-domain.ts) | Models hypotheses, study designs, experiments, decision receipts and learning candidates. |
| [`experiments-v18-engine.ts`](../src/lib/analyze/experiments-v18-engine.ts) | Checks hypotheses, calculates statistical results and flags conflicting or outdated experiment decisions. |
| [`experiments-v18-fixtures.ts`](../src/lib/analyze/experiments-v18-fixtures.ts) | Provides reproducible experiment scenarios across study designs, including edge cases. |
| [`fixtures.ts`](../src/lib/analyze/fixtures.ts) | Builds sample analytics workspaces with a fixed clock and metric definitions. |
| [`learning-v19-domain.ts`](../src/lib/analyze/learning-v19-domain.ts) | Defines learning candidates, playbooks, sharing permissions, applications and knowledge health records. |
| [`learning-v19-engine.ts`](../src/lib/analyze/learning-v19-engine.ts) | Validates learning evidence, detects duplicates and measures application outcomes and maintenance needs. |
| [`learning-v19-fixtures.ts`](../src/lib/analyze/learning-v19-fixtures.ts) | Supplies repeatable scenarios for testing how lessons are reviewed, shared and applied. |
| [`metric-baseline-engine.ts`](../src/lib/analyze/metric-baseline-engine.ts) | Deduplicates observations, computes metric changes and constructs comparable performance baselines. |
| [`navigation.ts`](../src/lib/analyze/navigation.ts) | Maps Analyze pages to routes and resolves the current workspace from its path. |
| [`opportunities-v16-domain.ts`](../src/lib/analyze/opportunities-v16-domain.ts) | Defines opportunity signals, evidence, assumptions, lifecycle states and decision records. |
| [`opportunities-v16-engine.ts`](../src/lib/analyze/opportunities-v16-engine.ts) | Checks signal quality, detects conflicting opportunities and validates decisions before handoff. |
| [`opportunities-v16-fixtures.ts`](../src/lib/analyze/opportunities-v16-fixtures.ts) | Provides sample opportunity scenarios and edge cases across analytical domains. |
| [`retention-evidence-engine.ts`](../src/lib/analyze/retention-evidence-engine.ts) | Aligns retention curves with published content and checks evidence supporting findings. |
| [`retention-v15-domain.ts`](../src/lib/analyze/retention-v15-domain.ts) | Models retention samples, diagnostic events, cohort curves, bookmarks and integrity issues. |
| [`retention-v15-engine.ts`](../src/lib/analyze/retention-v15-engine.ts) | Checks retention data, compares findings across revisions and assesses prediction accuracy. |
| [`retention-v15-fixtures.ts`](../src/lib/analyze/retention-v15-fixtures.ts) | Builds sample retention curves and diagnostic cases around a timed reference video. |
| [`skills-platforms.ts`](../src/lib/analyze/skills-platforms.ts) | Maps analytics skills to platform capabilities, specialist roles and known coverage gaps. |
| [`workspace.css`](../src/lib/analyze/workspace.css) | Styles analytics filters, metrics, side panels, dialogs and mobile navigation. |
| [`workspace.svelte.ts`](../src/lib/analyze/workspace.svelte.ts) | Coordinates analytics workspaces, draft history, experiments, playbook updates and simulated knowledge sharing. |

| `src/lib/components/analyze/` | Purpose |
| --- | --- |
| [`ActionHandoffModal.svelte`](../src/lib/components/analyze/ActionHandoffModal.svelte) | Previews an analytics recommendation and its destination before handoff. |
| [`AnalyzeContextHeader.svelte`](../src/lib/components/analyze/AnalyzeContextHeader.svelte) | Controls workspace, platform, publication format, and date filters with reset and undo. |
| [`AnalyzeRightInspector.svelte`](../src/lib/components/analyze/AnalyzeRightInspector.svelte) | Chooses the evidence or methodology inspector for the active analysis view. |
| [`AnalyzeShell.svelte`](../src/lib/components/analyze/AnalyzeShell.svelte) | Coordinates analysis pages, responsive drawers, and workspace notices. |
| [`AudienceView.svelte`](../src/lib/components/analyze/AudienceView.svelte) | Combines audience exploration panels and handles missing audience data. |
| [`ContentRetentionView.svelte`](../src/lib/components/analyze/ContentRetentionView.svelte) | Synchronizes retention analysis with the content timeline and evidence inspector. |
| [`ExperimentsView.svelte`](../src/lib/components/analyze/ExperimentsView.svelte) | Combines the experiment register, working stage, and methodological review. |
| [`LearningView.svelte`](../src/lib/components/analyze/LearningView.svelte) | Coordinates lesson review and knowledge management views, including empty states. |
| [`OpportunitiesView.svelte`](../src/lib/components/analyze/OpportunitiesView.svelte) | Connects publication performance and competitor benchmarks to potential investment decisions. |
| [`OverviewView.svelte`](../src/lib/components/analyze/OverviewView.svelte) | Summarizes performance trends and previews audience retention across published content. |

| `src/lib/components/analyze/audience/` | Purpose |
| --- | --- |
| [`AudienceCohortAtlasPanel.svelte`](../src/lib/components/analyze/audience/AudienceCohortAtlasPanel.svelte) | Charts shifts in audience composition across new, casual, and regular viewers. |
| [`AudienceComparativeAlignmentPanel.svelte`](../src/lib/components/analyze/audience/AudienceComparativeAlignmentPanel.svelte) | Compares engagement per thousand views with returning audience share across aggregate journeys. |
| [`AudienceEvidenceInspector.svelte`](../src/lib/components/analyze/audience/AudienceEvidenceInspector.svelte) | Shows audience evidence samples and records review decisions and scoped handoffs. |
| [`AudienceVoiceNeedsPanel.svelte`](../src/lib/components/analyze/audience/AudienceVoiceNeedsPanel.svelte) | Groups redacted comments by language, theme, and expressed viewer needs. |
| [`AudienceWorkbenchToolbar.svelte`](../src/lib/components/analyze/audience/AudienceWorkbenchToolbar.svelte) | Switches audience analysis modes, snapshots, cohorts, and comparison baselines. |

| `src/lib/components/analyze/experiments/` | Purpose |
| --- | --- |
| [`ExperimentAnalysisAndDecisionStage.svelte`](../src/lib/components/analyze/experiments/ExperimentAnalysisAndDecisionStage.svelte) | Plots experiment effects and confidence intervals for evaluation and decision making. |
| [`ExperimentBottomDock.svelte`](../src/lib/components/analyze/experiments/ExperimentBottomDock.svelte) | Tracks replications, protocol deviations, negative results, collisions, and experiment audit history. |
| [`ExperimentDesignAndMonitoringStage.svelte`](../src/lib/components/analyze/experiments/ExperimentDesignAndMonitoringStage.svelte) | Guides hypothesis design, sampling plans, protocol checks, and experiment monitoring. |
| [`ExperimentMethodologyInspector.svelte`](../src/lib/components/analyze/experiments/ExperimentMethodologyInspector.svelte) | Surfaces confounders, feasibility limits, and guardrails affecting experiment validity. |
| [`ExperimentRegisterRail.svelte`](../src/lib/components/analyze/experiments/ExperimentRegisterRail.svelte) | Searches and filters experiment records and starts new hypothesis drafts. |
| [`ExperimentWorkbenchHeader.svelte`](../src/lib/components/analyze/experiments/ExperimentWorkbenchHeader.svelte) | Switches between experiment design, monitoring, analysis, and decision stages. |

| `src/lib/components/analyze/learning/` | Purpose |
| --- | --- |
| [`LearningBottomDock.svelte`](../src/lib/components/analyze/learning/LearningBottomDock.svelte) | Explores contradictions, compares lesson revisions, and simulates where knowledge applies. |
| [`LearningEvolutionPlaybookImpactStage.svelte`](../src/lib/components/analyze/learning/LearningEvolutionPlaybookImpactStage.svelte) | Traces lesson revisions, revalidation needs, and downstream effects on playbooks. |
| [`LearningInboxAndExplorerRail.svelte`](../src/lib/components/analyze/learning/LearningInboxAndExplorerRail.svelte) | Collects candidate lessons and browses related families of knowledge. |
| [`LearningKnowledgeInspector.svelte`](../src/lib/components/analyze/learning/LearningKnowledgeInspector.svelte) | Checks independent evidence, applicability limits, exclusions, and outcomes before lesson review. |
| [`LearningRegistryAndGraphStage.svelte`](../src/lib/components/analyze/learning/LearningRegistryAndGraphStage.svelte) | Promotes reviewed lessons into the registry and visualizes their relationships. |
| [`LearningWorkbenchHeader.svelte`](../src/lib/components/analyze/learning/LearningWorkbenchHeader.svelte) | Filters learning records and displays knowledge maintenance alerts. |

| `src/lib/components/analyze/opportunities/` | Purpose |
| --- | --- |
| [`OpportunityAnalyticalDock.svelte`](../src/lib/components/analyze/opportunities/OpportunityAnalyticalDock.svelte) | Explores overlooked content, reviews outliers, and simulates potential opportunity value. |
| [`OpportunityDecisionInspector.svelte`](../src/lib/components/analyze/opportunities/OpportunityDecisionInspector.svelte) | Weighs supporting and opposing evidence before recording an opportunity decision. |
| [`OpportunityFrontierAndPortfolio.svelte`](../src/lib/components/analyze/opportunities/OpportunityFrontierAndPortfolio.svelte) | Plots value against effort and highlights the portfolio’s Pareto frontier. |
| [`OpportunityWorkbenchToolbar.svelte`](../src/lib/components/analyze/opportunities/OpportunityWorkbenchToolbar.svelte) | Switches among six ways to examine and prioritize opportunities. |

| `src/lib/components/analyze/retention/` | Purpose |
| --- | --- |
| [`RetentionEvidenceInspector.svelte`](../src/lib/components/analyze/retention/RetentionEvidenceInspector.svelte) | Compares retention points and intervals while reviewing alternative explanations. |
| [`RetentionSecondaryPanels.svelte`](../src/lib/components/analyze/retention/RetentionSecondaryPanels.svelte) | Links retention events and draft findings to published revision checks. |
| [`RetentionWorkbenchToolbar.svelte`](../src/lib/components/analyze/retention/RetentionWorkbenchToolbar.svelte) | Selects retention snapshots, baselines, alignment methods, and visible time ranges. |
| [`SemanticRetentionCanvas.svelte`](../src/lib/components/analyze/retention/SemanticRetentionCanvas.svelte) | Aligns retention curves and timeline markers with a synchronized content preview. |

| `docs/` | Purpose |
| --- | --- |
| [`analyze-v14.md`](./analyze-v14.md) | Explains how Analyze organizes metrics, evidence and learning across its views. |
| [`audience-v17.md`](./audience-v17.md) | Documents audience segmentation, composition changes and limits on interpreting the data. |
| [`content-retention-v15.md`](./content-retention-v15.md) | Documents retention signals, sample validation and how metrics map to published revisions. |
| [`experiments-v18.md`](./experiments-v18.md) | Explains experimental design, stopping rules and how to interpret results. |
| [`learning-v19.md`](./learning-v19.md) | Explains when findings qualify as reusable learning and how workspace scope limits reuse. |
| [`opportunities-v16.md`](./opportunities-v16.md) | Explains opportunity selection using economic estimates, constraints and portfolio overlap. |

| `verification/` | Purpose |
| --- | --- |
| [`analyze-browser-results.json`](../verification/analyze-browser-results.json) | Records 22 browser checks for analytics navigation, contextual inspection and responsive layouts. |
| [`analyze-browser-smoke.mjs`](../verification/analyze-browser-smoke.mjs) | Exercises analytics navigation, contextual inspection and responsive layouts in the browser. |
| [`analyze-state.test.ts`](../verification/analyze-state.test.ts) | Tests metric definitions, missing values, duplication and learning drift. |
| [`audience-v17-browser-results.json`](../verification/audience-v17-browser-results.json) | Records 20 browser checks for audience analysis, multilingual excerpts and data restrictions. |
| [`audience-v17-browser-smoke.mjs`](../verification/audience-v17-browser-smoke.mjs) | Exercises audience analysis, multilingual excerpts and data restrictions in the browser. |
| [`audience-v17.test.ts`](../verification/audience-v17.test.ts) | Tests audience partitions, changes in composition and limits on inference. |
| [`content-retention-v15-browser-results.json`](../verification/content-retention-v15-browser-results.json) | Records 21 browser checks for retention charts, linked moments and contextual evidence. |
| [`content-retention-v15-browser-smoke.mjs`](../verification/content-retention-v15-browser-smoke.mjs) | Exercises retention charts, linked moments and contextual evidence in the browser. |
| [`content-retention-v15.test.ts`](../verification/content-retention-v15.test.ts) | Tests retention samples, watch ratios and published revision references. |
| [`experiments-v18-browser-results.json`](../verification/experiments-v18-browser-results.json) | Records 17 browser checks for experiment design, sample size planning and inspection. |
| [`experiments-v18-browser-smoke.mjs`](../verification/experiments-v18-browser-smoke.mjs) | Exercises experiment design, sample size planning and inspection in the browser. |
| [`experiments-v18.test.ts`](../verification/experiments-v18.test.ts) | Tests experiment calculations, stopping rules and scientific decision criteria. |
| [`learning-v19-browser-results.json`](../verification/learning-v19-browser-results.json) | Records 17 browser checks for learning records, lineage diagrams and accessible tables. |
| [`learning-v19-browser-smoke.mjs`](../verification/learning-v19-browser-smoke.mjs) | Exercises learning records, lineage diagrams and accessible tables in the browser. |
| [`learning-v19.test.ts`](../verification/learning-v19.test.ts) | Tests learning promotion, evidence quality, sharing limits and scoped retrieval. |
| [`opportunities-v16-browser-results.json`](../verification/opportunities-v16-browser-results.json) | Records 17 browser checks for opportunity estimates, costs and decision inspection. |
| [`opportunities-v16-browser-smoke.mjs`](../verification/opportunities-v16-browser-smoke.mjs) | Exercises opportunity estimates, costs and decision inspection in the browser. |
| [`opportunities-v16.test.ts`](../verification/opportunities-v16.test.ts) | Tests net value, prioritization, overlapping opportunities and portfolio constraints. |

## Channels

**24 files** · [Back to index](#file-index)

| `src/routes/` | Purpose |
| --- | --- |
| [`channels/[view]/+page.svelte`](../src/routes/channels/%5Bview%5D/+page.svelte) | Renders the selected channel operations workspace and page title. |
| [`channels/[view]/+page.ts`](../src/routes/channels/%5Bview%5D/+page.ts) | Enumerates valid Channels pages and rejects unknown view names. |
| [`channels/+page.ts`](../src/routes/channels/+page.ts) | Redirects Channels to its overview. |

| `src/lib/channels/` | Purpose |
| --- | --- |
| [`domain.ts`](../src/lib/channels/domain.ts) | Defines channel destinations, publication capabilities, interaction records and cross-module handoffs. |
| [`engine.ts`](../src/lib/channels/engine.ts) | Checks destination readiness, metric comparability, required approvals and community routing. |
| [`fixtures.ts`](../src/lib/channels/fixtures.ts) | Builds a reproducible publication scenario spanning seven destinations with a fixed evaluation time. |
| [`navigation.ts`](../src/lib/channels/navigation.ts) | Maps channel pages to URLs and resolves the active page. |
| [`workspace.css`](../src/lib/channels/workspace.css) | Styles channel cards, status badges, tables and the side inspector. |
| [`workspace.svelte.ts`](../src/lib/channels/workspace.svelte.ts) | Tracks channel scenarios, publication retries, reconciliation drafts, community replies and handoff previews. |

| `src/lib/components/channels/` | Purpose |
| --- | --- |
| [`ChannelsAudienceView.svelte`](../src/lib/components/channels/ChannelsAudienceView.svelte) | Compares platform audience metrics and queues community questions for draft replies. |
| [`ChannelsBottomDock.svelte`](../src/lib/components/channels/ChannelsBottomDock.svelte) | Lists mock channel adapters, execution limits, and the skills catalog snapshot. |
| [`ChannelsContextHeader.svelte`](../src/lib/components/channels/ChannelsContextHeader.svelte) | Sets channel workspace, destination, release search, and demo scenario. |
| [`ChannelsOperationsView.svelte`](../src/lib/components/channels/ChannelsOperationsView.svelte) | Reviews channel incidents and reconciles uncertain delivery outcomes before retries. |
| [`ChannelsOverviewView.svelte`](../src/lib/components/channels/ChannelsOverviewView.svelte) | Summarizes channel distribution readiness and the upcoming publication queue. |
| [`ChannelsRightInspector.svelte`](../src/lib/components/channels/ChannelsRightInspector.svelte) | Inspects publication gates, dependencies, recovery options, and destination handoffs. |
| [`ChannelsShell.svelte`](../src/lib/components/channels/ChannelsShell.svelte) | Coordinates channel views, responsive panels, and empty registry states. |
| [`CompetitorsView.svelte`](../src/lib/components/channels/CompetitorsView.svelte) | Organizes competitor profiles, dated public observations, and positioning comparisons. |
| [`ConnectedChannelsView.svelte`](../src/lib/components/channels/ConnectedChannelsView.svelte) | Shows simulated account connections and each channel’s supported capabilities. |
| [`DistributionView.svelte`](../src/lib/components/channels/DistributionView.svelte) | Manages platform variants and flags changes to their upstream material. |
| [`PublishingView.svelte`](../src/lib/components/channels/PublishingView.svelte) | Prepares captions and authorizations for simulated publishing queues. |

| `docs/` | Purpose |
| --- | --- |
| [`channels-v27.md`](./channels-v27.md) | Describes channel connections, platform capabilities, release planning and distribution operations. |

| `verification/` | Purpose |
| --- | --- |
| [`channels-v27-browser-results.json`](../verification/channels-v27-browser-results.json) | Records 13 browser checks for channel switching, simulated publishing and competitor data limits. |
| [`channels-v27-browser-smoke.mjs`](../verification/channels-v27-browser-smoke.mjs) | Exercises channel switching, simulated publishing and competitor data limits in the browser. |
| [`channels-v27.test.ts`](../verification/channels-v27.test.ts) | Tests platform coverage, account permissions, publishing restrictions and native metrics. |

## Static assets

**20 files** · [Back to index](#file-index)

| `static/` | Purpose |
| --- | --- |
| [`favicon.svg`](../static/favicon.svg) | Provides the browser tab icon for the VAS application. |

| `static/images/` | Purpose |
| --- | --- |
| [`moment-reference.png`](../static/images/moment-reference.png) | Provides the image sheet for Key Moments stills and sample Studio posters. |
| [`reference-0.png`](../static/images/reference-0.png) | Shows a single grayscale head scan with a video preview overlay. |
| [`reference-1.png`](../static/images/reference-1.png) | Shows a pink anatomical brain illustration with red vessels. |
| [`reference-2.png`](../static/images/reference-2.png) | Pairs two scan views with colored markers. |
| [`reference-3.png`](../static/images/reference-3.png) | Pairs two scan thumbnails around a central play button. |
| [`reference-4.png`](../static/images/reference-4.png) | Shows a close-up of a pink brain illustration. |
| [`reference-5.png`](../static/images/reference-5.png) | Shows a blue cranial diagram with a red curved arrow. |
| [`reference-6.png`](../static/images/reference-6.png) | Shows a grayscale scan above the acute SDH signs caption. |
| [`reference-7.png`](../static/images/reference-7.png) | Shows a grayscale scan with a teal high-impact label. |
| [`reference-8.png`](../static/images/reference-8.png) | Pairs an axial scan with a pink brain model. |
| [`reference-9.png`](../static/images/reference-9.png) | Places a small grayscale scan beside a cropped article headline. |
| [`reference-10.png`](../static/images/reference-10.png) | Shows a multicolored anatomical brain against a dark blue background. |
| [`reference-11.png`](../static/images/reference-11.png) | Shows a tall grayscale scan inside a green-bordered card. |
| [`reference-12.png`](../static/images/reference-12.png) | Shows a learning points card with a purple border and cropped scan. |
| [`reference-13.png`](../static/images/reference-13.png) | Shows an enlarged grayscale scan centered in the frame. |
| [`reference-14.png`](../static/images/reference-14.png) | Shows a teal card fragment with a count and a right-aligned scan. |
| [`reference-15.png`](../static/images/reference-15.png) | Shows a gold-bordered card fragment with a grayscale scan. |
| [`reference-16.png`](../static/images/reference-16.png) | Shows a burgundy card with a comment indicator and scan. |
| [`reference-17.png`](../static/images/reference-17.png) | Shows a purple-bordered card with a scan on the right. |

## Verification tools

**5 files** · [Back to index](#file-index)

The files below support multiple workspaces. Each feature’s own tests and saved browser reports appear alongside that feature.

| `verification/` | Purpose |
| --- | --- |
| [`import-skills-map.mjs`](../verification/import-skills-map.mjs) | Parses Skills Map metadata, hashes the source and generates the TypeScript registry. |
| [`README.md`](../verification/README.md) | Lists verification commands, test scenarios and browser coverage by workspace. |
| [`routes-smoke.mjs`](../verification/routes-smoke.mjs) | Checks HTTP responses and redirects for workspace routes against a running server. |
| [`run-routes-smoke.mjs`](../verification/run-routes-smoke.mjs) | Starts a temporary local server, runs route checks and shuts it down. |
| [`workspace-browser-harness.mjs`](../verification/workspace-browser-harness.mjs) | Provides isolated headless Chrome sessions and result collection for workspace tests. |
