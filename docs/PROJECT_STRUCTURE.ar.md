# هيكل مشروع VAS

**22 ديسمبر 2026** · **1,017 ملفاً** · [شجرة المجلدات](#directory-tree) · [مساحات العمل والمشاريع](#workspace-lifecycle) · [الاستراتيجية](#strategy) · [نظام الذكاء الاصطناعي](#ai-system) · [إعداد المشروع](#project-setup)

> بدأ هذا الدليل بوصفه ترجمة عربية لملف [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md)، ويعكس الآن حالة المستودع الحالية. بقيت أسماء الملفات والمسارات والروابط الأصلية دون ترجمة.

يستخدم Video Agent Studio إطار SvelteKit وSvelte 5 وTypeScript للتطبيق، وخدمة Python محلية لتفريغ الكلام باستخدام Whisper. تعرض شجرة المجلدات وملخصات الملفات المسارات والمنطق والواجهات والتوثيق والاختبارات.

اكتمل تكامل الواجهة الأمامية WPI-01 عبر البوابة ومساحات العمل والمشاريع ومراحل الإنتاج والقنوات وAnalyze وStrategy ونظام الذكاء الاصطناعي. تربط جلسة الإنتاج السجلات الأصلية بمراجع النطاق والمراجعة، وتمنع تسرب العينات بين المشاريع الجديدة. تعرض الوحدات حالات البيانات الفارغة، وتفرض قيود دورة الحياة والمراجعة البشرية والتفويض وإبطال الموافقات عند تغيّر الأدلة. تُحاكى عمليات النشر والتنفيذ والتسليم محلياً.

يسجّل [BUILD_LEDGER.md](./BUILD_LEDGER.md) في 22 ديسمبر 2026 نجاح بوابة التكامل WPI-01 مع 712 اختباراً آلياً، و91 فحص مسار HTTP، و1,473 فحصاً ضمن 45 مجموعة اختبارات متصفح. تشمل الحدود المؤجلة التخزين الدائم والخدمات الخلفية وواجهات المنصات الحية وTauri IPC. يشرح [تقرير بوابة التكامل](./pre-production-integration-gate.md) مراحلها ونتائجها.

<a id="file-index"></a>
## فهرس الملفات (File index)

| المجال | الانتقال إلى ملخصات الملفات |
| --- | --- |
| الذكاء الاصطناعي وسير العمل | [نظام الذكاء الاصطناعي](#ai-system) · [سير العمل الإبداعي](#creative-workflows) |
| التطبيق | [إعداد المشروع](#project-setup) · [التنقل المشترك](#shared-navigation) · [تكامل الإنتاج](#production-integration) |
| مساحات العمل والمشاريع | [بوابة Home ودورة حياة المشروع والتقويم](#workspace-lifecycle) |
| الأفكار والبحث | [مختبر الأفكار](#ideas-lab) · [مختبر البحث](#research-lab) · [استوديو السلاسل](#series-studio) · [النص المفرّغ](#transcript) |
| ذكاء القصة | [البنية السردية](#narrative-structure) · [اللحظات المهمة](#key-moments) · [المشاهد والمواضيع](#scenes-and-topics) · [التسلسل التعليمي](#teaching-flow) · [تشخيص القصة](#story-diagnostics) · [مقارنة النسخ](#compare-versions) |
| الكتابة والتخطيط البصري | [السيناريو](#script) · [لوحة القصة المصوّرة](#storyboard) · [قائمة اللقطات](#shot-list) |
| خطة الإنتاج | [المخطط](#blueprint) · [الجدولة](#runway) · [الجاهزية](#readiness) |
| الوسائط والتنفيذ | [المكتبة](#library) · [ذكاء الوسائط](#media-intelligence) · [القوالب](#templates) · [الاستوديو](#studio) |
| التحليل والتوزيع | [التحليل](#analyze) · [القنوات](#channels) |
| الاستراتيجية | [العقيدة والتموضع وفرص النمو وخطط التدخل وتحقيق الدخل والاقتصاديات](#strategy) |
| ملفات مساندة | [الملفات الثابتة](#static-assets) · [أدوات التحقق](#verification-tools) |

يذكر عنوان كل جدول المجلد نسبةً إلى `vas/`. اختر اسم ملف لفتحه. ملفات نتائج المتصفح تسجّل تشغيلات سابقة، وسكربتات الفحص السريع المقابلة لها تختبر تلك الواجهات.

<a id="directory-tree"></a>
## شجرة المجلدات (Directory tree)

```text
vas/
├── docs/                 تقارير التنفيذ وملاحظات التكامل وهذا الدليل
├── services/
│   └── transcript/       إعداد Whisper المحلي وخادم التفريغ النصي
├── src/
│   ├── lib/
│   │   ├── ai-system/    سياسات الذكاء الاصطناعي والسيناريوهات وسجل المهارات والحالة
│   │   ├── analyze/      المقاييس والأدلة والتجارب والتعلّم
│   │   ├── channels/     الاتصالات والتوزيع والنشر والجمهور والمنافسون والعمليات
│   │   ├── components/   عناصر التحكم المشتركة وواجهات الميزات
│   │   ├── data/         بيانات التنقل ومختبر الأفكار
│   │   ├── integration/  الجلسات المشتركة وروابط النسخ والتسليمات
│   │   ├── shared/       خدمات مشتركة تشمل حسابات الاقتصاديات المالية
│   │   ├── strategy/     عقيدة القناة وتخصيص النمو والتدخلات والاقتصاديات
│   │   ├── types/        تعريفات مشتركة للأفكار والإنتاج
│   │   └── workspaces/   سجل مساحات العمل والمشاريع والتقويم
│   ├── routes/           صفحات SvelteKit والتخطيطات والمحمّلات وإعادة التوجيه
│   ├── app.css           الأنماط العامة
│   └── app.html          هيكل مستند HTML
├── static/               أيقونة المتصفح والصور المرجعية
└── verification/         الاختبارات وفحوص المتصفح والنتائج المحفوظة والسكربتات المساعدة
```

تعرض هذه النظرة العامة المجلدات الرئيسية فقط. أما الشجرة الموسّعة فتشمل كل ملف في المشروع يدرجه Git، بما في ذلك الإضافات المحلية وهذا الدليل. ولا تشمل بيانات Git الوصفية، ولا الاعتماديات المثبّتة، ولا ملفات البناء المولّدة، ولا النماذج المحلية، ولا الذاكرات المؤقتة، ولا لقطات الشاشة المتجاهَلة.

<details>
<summary>عرض الشجرة الكاملة (1,017 ملفاً في 137 مجلداً فرعياً)</summary>

```text
vas/
├── docs/
│   ├── agents-v21.md
│   ├── ai-system-v20.md
│   ├── analyze-v14.md
│   ├── audience-v17.md
│   ├── audience-v31.md
│   ├── BUILD_LEDGER.md
│   ├── channels-v27.md
│   ├── compare-versions-v5.md
│   ├── competitors-v32.md
│   ├── connected-channels-v28.md
│   ├── content-retention-v15.md
│   ├── context-memory-v24.md
│   ├── creative-workflows-v12.md
│   ├── distribution-v29.md
│   ├── evolution-lab-v26.md
│   ├── experiments-v18.md
│   ├── growth-opportunities-v5.md
│   ├── growth-playbooks-v5.md
│   ├── ideas-lab-v3.md
│   ├── key-moments-v7.md
│   ├── learning-v19.md
│   ├── library-v7.md
│   ├── media-intelligence-v7.md
│   ├── monetization-v5.md
│   ├── narrative-structure-v4.md
│   ├── operations-v33.md
│   ├── opportunities-v16.md
│   ├── pre-production-integration-gate.md
│   ├── production-blueprint-v6.md
│   ├── production-readiness-v7.md
│   ├── production-runway-v6.md
│   ├── PROJECT_STRUCTURE.ar.md
│   ├── PROJECT_STRUCTURE.md
│   ├── publishing-v30.md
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
│   ├── strategy-v5.md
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
│   │   │   ├── scoped-context.ts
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
│   │   │   ├── growth-opportunities.ts
│   │   │   ├── intervention-references.ts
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
│   │   │   ├── scoped-release-evidence.ts
│   │   │   ├── skills-platforms.ts
│   │   │   ├── strategy-references.ts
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
│   │   │   ├── audience/
│   │   │   │   ├── context.ts
│   │   │   │   ├── domain.ts
│   │   │   │   ├── feedback.ts
│   │   │   │   ├── fixtures.ts
│   │   │   │   ├── registry.ts
│   │   │   │   ├── response.ts
│   │   │   │   ├── view.ts
│   │   │   │   └── workspace.css
│   │   │   ├── competitors/
│   │   │   │   ├── benchmark.ts
│   │   │   │   ├── domain.ts
│   │   │   │   ├── fixtures.ts
│   │   │   │   ├── registry.ts
│   │   │   │   ├── selectors.ts
│   │   │   │   ├── transfer.ts
│   │   │   │   └── workspace.css
│   │   │   ├── operations/
│   │   │   │   ├── actions.ts
│   │   │   │   ├── domain.ts
│   │   │   │   ├── fixtures.ts
│   │   │   │   ├── impact.ts
│   │   │   │   ├── review.ts
│   │   │   │   ├── safety.ts
│   │   │   │   ├── selectors.ts
│   │   │   │   └── workspace.css
│   │   │   ├── publishing/
│   │   │   │   ├── checks.ts
│   │   │   │   ├── contract.ts
│   │   │   │   ├── evidence.ts
│   │   │   │   ├── fixtures.ts
│   │   │   │   └── repository.ts
│   │   │   ├── connected-channels-v28-domain.ts
│   │   │   ├── connected-channels-v28-engine.ts
│   │   │   ├── connected-channels-v28-fixtures.ts
│   │   │   ├── distribution-v29-domain.ts
│   │   │   ├── distribution-v29-engine.ts
│   │   │   ├── distribution-v29-fixtures.ts
│   │   │   ├── domain.ts
│   │   │   ├── engine.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── navigation.ts
│   │   │   ├── scoped-bridge.ts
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
│   │   │   │   ├── audience/
│   │   │   │   │   ├── Bridge.svelte
│   │   │   │   │   ├── Conversation.svelte
│   │   │   │   │   ├── Lens.svelte
│   │   │   │   │   ├── Safety.svelte
│   │   │   │   │   └── Signals.svelte
│   │   │   │   ├── competitors/
│   │   │   │   │   ├── Benchmarks.svelte
│   │   │   │   │   ├── Evidence.svelte
│   │   │   │   │   ├── Gallery.svelte
│   │   │   │   │   ├── Intelligence.svelte
│   │   │   │   │   ├── Landscape.svelte
│   │   │   │   │   ├── Registry.svelte
│   │   │   │   │   └── Transfer.svelte
│   │   │   │   ├── connected-channels/
│   │   │   │   │   ├── ConnectedChannelsDriftImpactAndWizard.svelte
│   │   │   │   │   ├── ConnectedChannelsLeftRegistry.svelte
│   │   │   │   │   ├── ConnectedChannelsPermissionAndHealth.svelte
│   │   │   │   │   ├── ConnectedChannelsRightInspector.svelte
│   │   │   │   │   └── ConnectedChannelsTopologyAndMatrix.svelte
│   │   │   │   ├── distribution/
│   │   │   │   │   ├── DistributionAtlasAndMatrixModes.svelte
│   │   │   │   │   ├── DistributionContextualBottomDock.svelte
│   │   │   │   │   ├── DistributionLeftPortfolioAndFamily.svelte
│   │   │   │   │   ├── DistributionRightInspector.svelte
│   │   │   │   │   ├── DistributionScenariosLifecycleAndHandoffModes.svelte
│   │   │   │   │   └── DistributionWavesCoverageAndJourneyModes.svelte
│   │   │   │   ├── operations/
│   │   │   │   │   ├── Dependencies.svelte
│   │   │   │   │   ├── Evidence.svelte
│   │   │   │   │   ├── Incidents.svelte
│   │   │   │   │   ├── Postmortem.svelte
│   │   │   │   │   ├── Reconciliation.svelte
│   │   │   │   │   ├── Recovery.svelte
│   │   │   │   │   └── Reliability.svelte
│   │   │   │   ├── publishing/
│   │   │   │   │   ├── Artwork.svelte
│   │   │   │   │   ├── Board.svelte
│   │   │   │   │   ├── Details.svelte
│   │   │   │   │   └── workbench.css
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
│   │   │   │   ├── PublishingV27View.svelte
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
│   │   │   │   │   ├── EpisodePlanOptionsPanel.svelte
│   │   │   │   │   ├── SeriesBible.svelte
│   │   │   │   │   ├── SeriesBuilder.svelte
│   │   │   │   │   ├── SeriesChangePreviewDialog.svelte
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
│   │   │   │   ├── ScopeSupportBanner.svelte
│   │   │   │   ├── Sidebar.svelte
│   │   │   │   ├── Topbar.svelte
│   │   │   │   └── WorkspacePlaceholder.svelte
│   │   │   ├── strategy/
│   │   │   │   ├── Allocation.svelte
│   │   │   │   ├── AllocationHistory.svelte
│   │   │   │   ├── AllocationInbox.svelte
│   │   │   │   ├── AllocationInspector.svelte
│   │   │   │   ├── AllocationReview.svelte
│   │   │   │   ├── Command.svelte
│   │   │   │   ├── Commercial.svelte
│   │   │   │   ├── CommercialEditor.svelte
│   │   │   │   ├── CommercialLab.svelte
│   │   │   │   ├── CommercialReview.svelte
│   │   │   │   ├── CommercialRisk.svelte
│   │   │   │   ├── CommercialValue.svelte
│   │   │   │   ├── CommitmentDetails.svelte
│   │   │   │   ├── Composer.svelte
│   │   │   │   ├── Doctrine.svelte
│   │   │   │   ├── Economics.svelte
│   │   │   │   ├── Editor.svelte
│   │   │   │   ├── Growth.svelte
│   │   │   │   ├── Handoffs.svelte
│   │   │   │   ├── InterventionEditor.svelte
│   │   │   │   ├── InterventionMap.svelte
│   │   │   │   ├── InterventionOutcome.svelte
│   │   │   │   ├── InterventionPackets.svelte
│   │   │   │   ├── Landscape.svelte
│   │   │   │   ├── Playbooks.svelte
│   │   │   │   ├── Positioning.svelte
│   │   │   │   ├── Reassessment.svelte
│   │   │   │   ├── Skills.svelte
│   │   │   │   ├── ThesisEditor.svelte
│   │   │   │   └── Workspace.svelte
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
│   │   │   ├── workspaces/
│   │   │   │   ├── AgendaList.svelte
│   │   │   │   ├── portal.css
│   │   │   │   ├── Portal.svelte
│   │   │   │   ├── PortalDialog.svelte
│   │   │   │   ├── ProjectScript.svelte
│   │   │   │   └── WorkspaceBadge.svelte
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
│   │   │   ├── ideas.scoped.ts
│   │   │   ├── ideas.state.ts
│   │   │   ├── mutations.mock.ts
│   │   │   ├── navigation.ts
│   │   │   ├── series-navigation.ts
│   │   │   ├── skills.adapter.ts
│   │   │   └── story-navigation.ts
│   │   ├── integration/
│   │   │   ├── graph.ts
│   │   │   ├── ideas-spaces.svelte.ts
│   │   │   ├── lifetime.svelte.ts
│   │   │   ├── links.ts
│   │   │   ├── media-studio-spaces.svelte.ts
│   │   │   ├── owners.svelte.ts
│   │   │   ├── packages.ts
│   │   │   ├── planning.svelte.ts
│   │   │   ├── production-spaces.svelte.ts
│   │   │   ├── project-scope.ts
│   │   │   ├── research-spaces.svelte.ts
│   │   │   ├── review.ts
│   │   │   ├── series-spaces.svelte.ts
│   │   │   ├── session.ts
│   │   │   └── story-spaces.svelte.ts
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
│   │   ├── shared/
│   │   │   └── economics/
│   │   │       ├── money.ts
│   │   │       ├── scenarios.ts
│   │   │       └── validation.ts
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
│   │   ├── strategy/
│   │   │   ├── allocation-draft.ts
│   │   │   ├── allocation-handoffs.ts
│   │   │   ├── allocation-rules.ts
│   │   │   ├── allocation-seed.ts
│   │   │   ├── allocation-workflow.ts
│   │   │   ├── allocation.css
│   │   │   ├── allocation.ts
│   │   │   ├── assessment.ts
│   │   │   ├── capacity.ts
│   │   │   ├── commercial-analysis.ts
│   │   │   ├── commercial-costs.ts
│   │   │   ├── commercial-evidence.ts
│   │   │   ├── commercial-review.ts
│   │   │   ├── commercial-revisions.ts
│   │   │   ├── commercial-seed.ts
│   │   │   ├── commercial-selectors.ts
│   │   │   ├── commercial.css
│   │   │   ├── commercial.ts
│   │   │   ├── decisions.ts
│   │   │   ├── doctrine.ts
│   │   │   ├── domain.ts
│   │   │   ├── economics.ts
│   │   │   ├── fixtures.ts
│   │   │   ├── handoffs.ts
│   │   │   ├── intervention-delivery.ts
│   │   │   ├── intervention-insights.ts
│   │   │   ├── intervention-outcome.ts
│   │   │   ├── intervention-review.ts
│   │   │   ├── intervention-rules.ts
│   │   │   ├── intervention-source.ts
│   │   │   ├── intervention.css
│   │   │   ├── intervention.ts
│   │   │   ├── landscape.ts
│   │   │   ├── styles.css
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
│   │   ├── types/
│   │   │   ├── ideas.ts
│   │   │   └── production.ts
│   │   └── workspaces/
│   │       ├── bundle.ts
│   │       ├── catalog.ts
│   │       ├── inbox.ts
│   │       ├── navigation.ts
│   │       ├── registry.svelte.ts
│   │       └── runway-calendar.ts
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
│   │   ├── calendar/
│   │   │   └── +page.svelte
│   │   ├── channels/
│   │   │   ├── [view]/
│   │   │   │   ├── +page.svelte
│   │   │   │   └── +page.ts
│   │   │   └── +page.ts
│   │   ├── home/
│   │   │   └── +page.svelte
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
│   │   ├── strategy/
│   │   │   ├── doctrine-positioning/
│   │   │   │   └── +page.svelte
│   │   │   ├── growth-monetization/
│   │   │   │   └── +page.svelte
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
│   │   ├── reference-10.png
│   │   ├── reference-11.png
│   │   ├── reference-12.png
│   │   ├── reference-13.png
│   │   ├── reference-14.png
│   │   ├── reference-15.png
│   │   ├── reference-16.png
│   │   ├── reference-17.png
│   │   ├── reference-2.png
│   │   ├── reference-3.png
│   │   ├── reference-4.png
│   │   ├── reference-5.png
│   │   ├── reference-6.png
│   │   ├── reference-7.png
│   │   ├── reference-8.png
│   │   └── reference-9.png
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
│   ├── audience-v31-browser-results.json
│   ├── audience-v31-browser-smoke.mjs
│   ├── audience-v31.test.ts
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
│   ├── competitors-v32-browser-results.json
│   ├── competitors-v32-browser-smoke.mjs
│   ├── competitors-v32.test.ts
│   ├── connected-channels-v28-browser-results.json
│   ├── connected-channels-v28-browser-smoke.mjs
│   ├── connected-channels-v28.test.ts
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
│   ├── distribution-v29-browser-results.json
│   ├── distribution-v29-browser-smoke.mjs
│   ├── distribution-v29.test.ts
│   ├── evolution-lab-v26-browser-results.json
│   ├── evolution-lab-v26-browser-smoke.mjs
│   ├── evolution-lab-v26.test.ts
│   ├── experiments-v18-browser-results.json
│   ├── experiments-v18-browser-smoke.mjs
│   ├── experiments-v18.test.ts
│   ├── growth-opportunities-v5-browser-results.json
│   ├── growth-opportunities-v5-browser-smoke.mjs
│   ├── growth-opportunities-v5.test.ts
│   ├── growth-playbooks-v5-browser-results.json
│   ├── growth-playbooks-v5-browser-smoke.mjs
│   ├── growth-playbooks-v5.test.ts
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
│   ├── monetization-v5-browser-results.json
│   ├── monetization-v5-browser-smoke.mjs
│   ├── monetization-v5.test.ts
│   ├── narrative-browser-results.json
│   ├── narrative-browser-smoke.mjs
│   ├── narrative-state.test.ts
│   ├── operations-v33-browser-results.json
│   ├── operations-v33-browser-smoke.mjs
│   ├── operations-v33.test.ts
│   ├── opportunities-v16-browser-results.json
│   ├── opportunities-v16-browser-smoke.mjs
│   ├── opportunities-v16.test.ts
│   ├── production-integration-browser-results.json
│   ├── production-integration-browser-smoke.mjs
│   ├── production-integration.test.ts
│   ├── publishing-v30-browser-results.json
│   ├── publishing-v30-browser-smoke.mjs
│   ├── publishing-v30.test.ts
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
│   ├── strategy-v5-browser-results.json
│   ├── strategy-v5-browser-smoke.mjs
│   ├── strategy-v5.test.ts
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
│   ├── workspace-lifecycle-browser-results.json
│   ├── workspace-lifecycle-browser-smoke.mjs
│   ├── workspace-lifecycle.test.ts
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

<a id="ai-system"></a>
## نظام الذكاء الاصطناعي (AI System)

**98 ملفاً** · [العودة إلى الفهرس](#file-index)

يفتح المسار `/ai-system` واجهة Command Center. يتحقق مُحمّل `[view]` من الصفحة المطلوبة مقابل `navigation.ts`، ثم يعرض `AiSystemShell.svelte` العرض المطابق. لمتابعة طلب مشهد مُحاكى، تتبّع المسار `CommandCenterView.svelte` → `workspace.svelte.ts` → `scene-operation.ts` لترى كيف يتحقق التطبيق من المراجعة المستهدفة والسياسة.

| `src/routes/` | الغرض |
| --- | --- |
| [`ai-system/[view]/+page.svelte`](../src/routes/ai-system/%5Bview%5D/+page.svelte) | يعرض غلاف نظام الذكاء الاصطناعي للعرض الذي تم التحقق من صحته. |
| [`ai-system/[view]/+page.ts`](../src/routes/ai-system/%5Bview%5D/+page.ts) | يسرد صفحات نظام الذكاء الاصطناعي للتصيير المسبق ويرفض معرّفات العرض غير المعروفة. |
| [`ai-system/+page.ts`](../src/routes/ai-system/+page.ts) | يُعيد توجيه الرابط الرئيسي لنظام الذكاء الاصطناعي إلى Command Center. |

| `src/lib/ai-system/` | الغرض |
| --- | --- |
| [`agents-councils-engine.ts`](../src/lib/ai-system/agents-councils-engine.ts) | يتحقق من أهلية الوكلاء، وأنماط تشكيل المجالس، وحدود التفويض، وقواعد التوقف. |
| [`agents-v21-domain.ts`](../src/lib/ai-system/agents-v21-domain.ts) | يعرّف مهام الوكلاء، والصلاحيات، وروابط القدرات، وحالات دورة الحياة، وعقود المراجعة. |
| [`agents-v21-engine.ts`](../src/lib/ai-system/agents-v21-engine.ts) | يتحقق من صحة إعدادات الوكلاء، ويختار أعضاء المجالس، ويقيّم التغييرات قبل الترحيل أو الإيقاف النهائي. |
| [`agents-v21-fixtures.ts`](../src/lib/ai-system/agents-v21-fixtures.ts) | يوفّر نماذج للوكلاء، والعقود، والمراجعات، وسيناريوهات المجالس لمنصة عمل Agents. |
| [`capabilities-routing-engine.ts`](../src/lib/ai-system/capabilities-routing-engine.ts) | يطابق القدرات ويرتّب مسارات النماذج المؤهلة حسب الخصوصية والسعة والتكلفة. |
| [`context-governance-budget-engine.ts`](../src/lib/ai-system/context-governance-budget-engine.ts) | يقيّم سياسات السياق وإمكانية مشاركة المصادر وحدود الميزانية والنطاق وعزل المشروع، ويفحص مقتضيات التفويض. |
| [`context-memory-v24-domain.ts`](../src/lib/ai-system/context-memory-v24-domain.ts) | يعرّف طلبات السياق محددة النطاق، وسجلات الاسترجاع، ومراجعات الذاكرة، وسياسات الاحتفاظ. |
| [`context-memory-v24-engine.ts`](../src/lib/ai-system/context-memory-v24-engine.ts) | يصفّي المصادر، ويخصّص ميزانيات الرموز (tokens)، ويجمّع اللقطات، ويتحقق من تعارضات الذاكرة وحداثتها. |
| [`context-memory-v24-fixtures.ts`](../src/lib/ai-system/context-memory-v24-fixtures.ts) | يوفّر نماذج للمصادر، وسجلات الذاكرة، وسيناريوهات لاختبار قرارات السياق. |
| [`domain.ts`](../src/lib/ai-system/domain.ts) | يعرّف الأنواع المشتركة للوكلاء، والقدرات، وتوجيه النماذج، والموافقات، والميزانيات، وعمليات التشغيل. |
| [`engines.ts`](../src/lib/ai-system/engines.ts) | يعيد تصدير دوال اتخاذ القرار في نظام الذكاء الاصطناعي عبر وحدة مشتركة واحدة. |
| [`evolution-lab-v26-domain.ts`](../src/lib/ai-system/evolution-lab-v26-domain.ts) | يعرّف بروتوكولات التقييم، وحالات الاختبار المرجعية، ومقارنات النماذج، وأدلة الإصدار. |
| [`evolution-lab-v26-engine.ts`](../src/lib/ai-system/evolution-lab-v26-engine.ts) | يقيّم التجارب المقترنة، ويكشف التراجعات، ويتحقق مما إذا كانت المرشحات مؤهلة للإصدار. |
| [`evolution-lab-v26-fixtures.ts`](../src/lib/ai-system/evolution-lab-v26-fixtures.ts) | يوفّر نماذج للحملات، وحالات الاختبار، وأحكام المقيّمين، وسيناريوهات الإصدار. |
| [`fixtures.ts`](../src/lib/ai-system/fixtures.ts) | يوفّر المزوّدين، والوكلاء، والسياسات، وسجلات التشغيل المُحاكاة للوحة التحكم الأصلية. |
| [`navigation.ts`](../src/lib/ai-system/navigation.ts) | يسجّل العروض التسعة لنظام الذكاء الاصطناعي، وروابطها، وعناوين التنقل الخاصة بها. |
| [`registry.generated.ts`](../src/lib/ai-system/registry.generated.ts) | يخزّن البيانات الوصفية المستوردة لـ Skills Map لتصفّح الدليل دون تنفيذ السكربتات المدرجة. |
| [`runs-evolution-engine.ts`](../src/lib/ai-system/runs-evolution-engine.ts) | يتحقق من انتقالات التشغيل، وإعادة التشغيل، والإلغاء، وموافقات الإصدار، وأهلية التراجع. |
| [`scene-operation.ts`](../src/lib/ai-system/scene-operation.ts) | يربط عمليات المشهد المُحاكاة بالهدف المعتمد، والمراجعة، وبصمة العملية. |
| [`skills-tools-v22-domain.ts`](../src/lib/ai-system/skills-tools-v22-domain.ts) | يصف بيانات تعريف المهارات (manifests)، وآثار الأدوات، والاعتماديات المثبّتة، وسجلات الاعتماد. |
| [`skills-tools-v22-engine.ts`](../src/lib/ai-system/skills-tools-v22-engine.ts) | يتحقق من صحة القدرات المستوردة، ويفحص الاعتماديات، ويرتّب المهارات المؤهلة للمهام. |
| [`skills-tools-v22-fixtures.ts`](../src/lib/ai-system/skills-tools-v22-fixtures.ts) | يوفّر مراجعات القدرات، وأمثلة الأدوات، والشهادات، وسيناريوهات الحل والمطابقة. |
| [`workspace.css`](../src/lib/ai-system/workspace.css) | ينسّق لوحات نظام الذكاء الاصطناعي، ومؤشرات الحالة، وعناصر التحكم، وتخطيطات منصات العمل المتجاوبة. |
| [`workspace.svelte.ts`](../src/lib/ai-system/workspace.svelte.ts) | يدير حالة AI System والقدرات وحزم السياق والذاكرة ومقترحات التنفيذ والتفويضات المرتبطة بالمشروع، مع قيود دورة الحياة والاستهلاك لمرة واحدة. |
| [`scoped-context.ts`](../src/lib/ai-system/scoped-context.ts) | يجمع عناصر سياق المشروع من المراجع الأصلية، ويتحقق من عزل السياق ويُنشئ مرشحات الذاكرة ومقترحات التنفيذ الخاضعة للمراجعة. |

| `src/lib/components/ai-system/` | الغرض |
| --- | --- |
| [`AgentsView.svelte`](../src/lib/components/ai-system/AgentsView.svelte) | ينسّق عروض Agents، والسجل، وفاحص الصلاحيات، وحوارات الإنشاء. |
| [`AiSystemContextHeader.svelte`](../src/lib/components/ai-system/AiSystemContextHeader.svelte) | يعرض محددات سياق AI System والنطاق النشط وسيناريوهات العرض وقيود المشروع. |
| [`AiSystemRightInspector.svelte`](../src/lib/components/ai-system/AiSystemRightInspector.svelte) | يعرض تفاصيل عنصر لوحة التحكم المحدد في فاحص مشترك. |
| [`AiSystemShell.svelte`](../src/lib/components/ai-system/AiSystemShell.svelte) | ينسّق عروض AI System وسجل القدرات العام وسياق مساحات العمل والمشاريع وعروض المراجعة المحلية. |
| [`BudgetGovernorStrip.svelte`](../src/lib/components/ai-system/BudgetGovernorStrip.svelte) | يعرض سعة الإنفاق المتاحة، والحجوزات، وتحذيرات الميزانية. |
| [`CommandCenterView.svelte`](../src/lib/components/ai-system/CommandCenterView.svelte) | يلخّص العمليات ويحاكي انتقال مشهد معتمد من Storyboard إلى Library. |
| [`ContextMemoryView.svelte`](../src/lib/components/ai-system/ContextMemoryView.svelte) | يجمع بين تكوين السياق، والاسترجاع، ومراجعة الذاكرة مع لوحات جانبية سياقية. |
| [`EvolutionLabView.svelte`](../src/lib/components/ai-system/EvolutionLabView.svelte) | ينسّق حملات التقييم، ومقارنات المرشحين، ومراجعة أدلة الإصدار. |
| [`GovernanceView.svelte`](../src/lib/components/ai-system/GovernanceView.svelte) | يحاكي قرارات الصلاحيات لعملية معينة، ومساحة عمل مستهدفة، ومراجعة متوقعة. |
| [`ModelsView.svelte`](../src/lib/components/ai-system/ModelsView.svelte) | يقارن قدرات النماذج ويعاين المسارات وفق قيود التكلفة والخصوصية والرموز (tokens). |
| [`ProvidersView.svelte`](../src/lib/components/ai-system/ProvidersView.svelte) | يسرد بيئات تشغيل المزوّدين ويميّز بين القدرات المعلنة ونتائج التحقق المُحاكاة. |
| [`RunsObservabilityView.svelte`](../src/lib/components/ai-system/RunsObservabilityView.svelte) | يستعرض عمليات التشغيل المسجّلة، وسجلات القرارات، وتوقيت التتبّع، وإعادة التشغيل المُحاكاة. |
| [`SkillsToolsView.svelte`](../src/lib/components/ai-system/SkillsToolsView.svelte) | يجمع بين دليل القدرات، والأدوات الهندسية، ومُحلّل الاختيار، وفاحص الثقة. |

| `src/lib/components/ai-system/agents/` | الغرض |
| --- | --- |
| [`AgentsArchitectMode.svelte`](../src/lib/components/ai-system/agents/AgentsArchitectMode.svelte) | يفحص هوية مراجعة الوكيل، ومهمته، وتعليماته، وقدراته، وقيود التشغيل الخاصة به. |
| [`AgentsAuthorityInspector.svelte`](../src/lib/components/ai-system/agents/AgentsAuthorityInspector.svelte) | يعرض الصلاحيات الفعلية، والفحوصات الإلزامية، ومراجع السياسات للوكيل المحدد. |
| [`AgentsBottomDock.svelte`](../src/lib/components/ai-system/agents/AgentsBottomDock.svelte) | يتتبّع دورة حياة مراجعة الوكيل المُحاكاة وإجراءات المراجعة المرتبطة بها. |
| [`AgentsCompareMode.svelte`](../src/lib/components/ai-system/agents/AgentsCompareMode.svelte) | يقارن مراجعتين لوكيل واحد، وأدلة الجاهزية، والآثار على المستهلكين المعتمدين عليه. |
| [`AgentsCouncilMode.svelte`](../src/lib/components/ai-system/agents/AgentsCouncilMode.svelte) | يشكّل مجلساً لمهمة ما ويشرح أسباب الاستبعاد وفحوصات تسليم المهام. |
| [`AgentsModals.svelte`](../src/lib/components/ai-system/agents/AgentsModals.svelte) | يعرض حوارات إنشاء الوكلاء، واختيار المخططات، وإعداد المسودات المُحاكاة. |
| [`AgentsRegistryMode.svelte`](../src/lib/components/ai-system/agents/AgentsRegistryMode.svelte) | يصفّي سجل الوكلاء حسب العائلة، وحالة المراجعة، والتوافر. |
| [`AgentsRegistryRail.svelte`](../src/lib/components/ai-system/agents/AgentsRegistryRail.svelte) | يوفّر شريطاً جانبياً قابلاً للبحث لاختيار وكيل. |
| [`AgentsRelationshipMode.svelte`](../src/lib/components/ai-system/agents/AgentsRelationshipMode.svelte) | يوضح العلاقات المحيطة بالوكيل المحدد في مخطط وقائمة متاحة للوصول. |
| [`AgentsSummaryHeader.svelte`](../src/lib/components/ai-system/agents/AgentsSummaryHeader.svelte) | يبدّل بين أوضاع الوكلاء، وأدوار المشغّلين المُحاكاة، وسيناريوهات الأمثلة. |

| `src/lib/components/ai-system/context-memory/` | الغرض |
| --- | --- |
| [`ContextComposerAndRetrievalModes.svelte`](../src/lib/components/ai-system/context-memory/ContextComposerAndRetrievalModes.svelte) | يكوّن حزم السياق ويشرح خيارات استرجاع المصادر وتوزيع الرموز (tokens). |
| [`ContextIntegrityAndContinuityModes.svelte`](../src/lib/components/ai-system/context-memory/ContextIntegrityAndContinuityModes.svelte) | يعرض السياق الخاص بكل دور، والتعليمات غير الموثوقة، وفحوصات الإبطال، والتحقق من استيراد بيانات الاختبار. |
| [`ContextMemoryAndLifecycleModes.svelte`](../src/lib/components/ai-system/context-memory/ContextMemoryAndLifecycleModes.svelte) | يتصفّح سجلات الذاكرة ويعاين قرارات الترقية، والتعارض، والاحتفاظ. |
| [`ContextMemoryBottomDock.svelte`](../src/lib/components/ai-system/context-memory/ContextMemoryBottomDock.svelte) | يتنقّل عبر خطوات نموذج طلب سياق ويعرض فحوصات السياسات. |
| [`ContextMemoryLeftRail.svelte`](../src/lib/components/ai-system/context-memory/ContextMemoryLeftRail.svelte) | يتنقّل بين نطاقات الذاكرة، ومالكي المصادر، وإشارات المكتبة. |
| [`ContextMemoryRightInspector.svelte`](../src/lib/components/ai-system/context-memory/ContextMemoryRightInspector.svelte) | يوضّح مصادر السياق، وقيود الوصول، والتغطية، وأهلية ترقية الذاكرة. |
| [`ContextMemorySummaryHeader.svelte`](../src/lib/components/ai-system/context-memory/ContextMemorySummaryHeader.svelte) | يبدّل بين أوضاع Context & Memory ويحمّل سيناريوهات حتمية. |
| [`ContextTemporalAndOptimizationModes.svelte`](../src/lib/components/ai-system/context-memory/ContextTemporalAndOptimizationModes.svelte) | يعيد بناء السياق عند وقت محدد ويقارن آثار التحسين. |

| `src/lib/components/ai-system/evolution-lab/` | الغرض |
| --- | --- |
| [`EvolutionArenaMode.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionArenaMode.svelte) | يقارن نتائج النموذج الأساسي والمنافس عبر حالات مقترنة واختبارات إحصائية. |
| [`EvolutionCampaignsAndBenchmarksModes.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionCampaignsAndBenchmarksModes.svelte) | يحرّر فرضيات الحملات ويفحص بروتوكولات التقييم المقفلة ومجموعات البيانات المرجعية. |
| [`EvolutionEvaluatorsAndMutationsModes.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionEvaluatorsAndMutationsModes.svelte) | يراجع معايرة المقيّمين، والأحكام المتعارضة، والتغييرات المقترحة على المرشحين. |
| [`EvolutionLabBottomDock.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionLabBottomDock.svelte) | يتنقّل عبر أمثلة التقييم، وسجلات الحجر، وفحوصات التراجع. |
| [`EvolutionLabLeftRail.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionLabLeftRail.svelte) | يتنقّل بين الحملات، ومجموعات البيانات المرجعية، وفجوات التقييم، ونتائج تدقيق Skills Map. |
| [`EvolutionLabRightInspector.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionLabRightInspector.svelte) | يوضّح نتائج الحالة المحددة، وصلاحية المقيّم، وأهلية الإصدار. |
| [`EvolutionLabSummaryHeader.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionLabSummaryHeader.svelte) | يختار مراجعات المرشحين، وأوضاع التقييم، وحملات الأمثلة. |
| [`EvolutionRegressionLineageReleaseModes.svelte`](../src/lib/components/ai-system/evolution-lab/EvolutionRegressionLineageReleaseModes.svelte) | يتتبّع التراجعات، ويحوّل الحوادث إلى اختبارات، ويراجع قرارات الإصدار. |

| `src/lib/components/ai-system/skills-tools/` | الغرض |
| --- | --- |
| [`SkillsToolsAtlasAndRegistryModes.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsAtlasAndRegistryModes.svelte) | يتصفّح مدخلات الدليل حسب نوع القدرة، وطريقة التنفيذ، والاعتماد، والتوافر. |
| [`SkillsToolsBottomDock.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsBottomDock.svelte) | يستعرض مراجعة الوسائط المُولّدة، والفروق بين القدرات، وحزم المراجع المقترحة. |
| [`SkillsToolsCreationModal.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsCreationModal.svelte) | يعاين المهارات الجديدة ويتحقق من صحة بيانات التعريف (manifests) المستوردة غير الموثوقة قبل قبولها. |
| [`SkillsToolsDepAndMaintModes.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsDepAndMaintModes.svelte) | يعرض الاعتماديات المثبّتة، ويحدد الحلقات الدائرية، ويبرز نتائج صيانة الدليل. |
| [`SkillsToolsEngineeringMode.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsEngineeringMode.svelte) | يفحص مراجعات القدرات ويحرّر مسودات المواصفات والعقود. |
| [`SkillsToolsLeftRail.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsLeftRail.svelte) | يبحث في سجل القدرات باستخدام المعرّف، أو الاسم، أو المالك، أو مرحلة دورة الحياة. |
| [`SkillsToolsResolutionMode.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsResolutionMode.svelte) | يشرح اختيار القدرة لمهمة ما في ظل قيود الوسيط، والخصوصية، والإصدار. |
| [`SkillsToolsRightInspector.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsRightInspector.svelte) | يلخّص المصدر، والآثار الجانبية المعلنة، وأدلة الاعتماد، والعوائق. |
| [`SkillsToolsSummaryHeader.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsSummaryHeader.svelte) | يعرض إحصاءات الدليل ويبدّل بين الأوضاع والسيناريوهات المُحاكاة. |
| [`SkillsToolsToolAndCertModes.svelte`](../src/lib/components/ai-system/skills-tools/SkillsToolsToolAndCertModes.svelte) | يراجع آثار الأدوات، وسلامة إعادة المحاولة، ومعالجة الأخطاء، ونطاق الاعتماد. |

| `docs/` | الغرض |
| --- | --- |
| [`agents-v21.md`](./agents-v21.md) | يصف إعداد الوكلاء، واختيار المجالس، والصلاحيات، وإدارة المراجعات. |
| [`ai-system-v20.md`](./ai-system-v20.md) | يقدّم لوحة تحكم الذكاء الاصطناعي، ومساحات العمل التسع الخاصة بها، وحدود التنفيذ المُحاكى. |
| [`context-memory-v24.md`](./context-memory-v24.md) | يغطّي الاسترجاع محدد النطاق، وتخصيص الرموز (tokens)، ومصدر الذاكرة، وضوابط دورة الحياة. |
| [`evolution-lab-v26.md`](./evolution-lab-v26.md) | يصف بروتوكولات الاختبار المرجعي، ومعايرة المقيّمين، وفحوصات التراجع، وقرارات الإصدار. |
| [`skills-tools-v22.md`](./skills-tools-v22.md) | يشرح بيانات تعريف المهارات والأدوات (manifests)، والاعتماد، ومراجعة الاعتماديات، ومطابقة المهام. |

| `verification/` | الغرض |
| --- | --- |
| [`agents-v21-browser-results.json`](../verification/agents-v21-browser-results.json) | يوثّق 10 فحوصات في المتصفح لإنشاء الوكلاء، واختيار المجالس، ومقارنة المراجعات. |
| [`agents-v21-browser-smoke.mjs`](../verification/agents-v21-browser-smoke.mjs) | يختبر إنشاء الوكلاء، واختيار المجالس، ومقارنة المراجعات في المتصفح. |
| [`agents-v21.test.ts`](../verification/agents-v21.test.ts) | يختبر أهلية الوكلاء، والإصدارات غير القابلة للتغيير، وحدود الأدوار، والتحقق من صحة بيانات التعريف (manifests). |
| [`ai-system-browser-results.json`](../verification/ai-system-browser-results.json) | يسجّل جولة الفحص المنفصلة المكوّنة من 26 فحصاً التي تغطّي سيناريوهات Command Center والتخطيطات المدمجة. |
| [`ai-system-v20-browser-results.json`](../verification/ai-system-v20-browser-results.json) | يوثّق 15 فحصاً في المتصفح للتنقل في الذكاء الاصطناعي، وتفريع الوكلاء، وميزانيات السياق، وبوابات الإصدار. |
| [`ai-system-v20-browser-smoke.mjs`](../verification/ai-system-v20-browser-smoke.mjs) | يختبر التنقل في الذكاء الاصطناعي، وتفريع الوكلاء، وميزانيات السياق، وبوابات الإصدار في المتصفح. |
| [`ai-system-v20.test.ts`](../verification/ai-system-v20.test.ts) | يختبر حوكمة الوكلاء، والتوجيه، والميزانيات، وانتقالات التشغيل، وضوابط الإصدار. |
| [`context-memory-v24-browser-results.json`](../verification/context-memory-v24-browser-results.json) | يوثّق 10 فحوصات في المتصفح لتجميع السياق، وتعارضات الذاكرة، واستعادة نقاط الحفظ. |
| [`context-memory-v24-browser-smoke.mjs`](../verification/context-memory-v24-browser-smoke.mjs) | يختبر تجميع السياق، وتعارضات الذاكرة، واستعادة نقاط الحفظ في المتصفح. |
| [`context-memory-v24.test.ts`](../verification/context-memory-v24.test.ts) | يختبر محاسبة الرموز (tokens)، والوصول إلى المصادر، والصلاحية الزمنية، وعزل الذاكرة. |
| [`evolution-lab-v26-browser-results.json`](../verification/evolution-lab-v26-browser-results.json) | يوثّق 10 فحوصات في المتصفح لمقارنات المرشحين، ومعايرة المقيّمين، ومراجعات الإصدار. |
| [`evolution-lab-v26-browser-smoke.mjs`](../verification/evolution-lab-v26-browser-smoke.mjs) | يختبر مقارنات المرشحين، ومعايرة المقيّمين، ومراجعات الإصدار في المتصفح. |
| [`evolution-lab-v26.test.ts`](../verification/evolution-lab-v26.test.ts) | يختبر البروتوكولات المقفلة، واستقلالية بيانات التحقق، والنتائج المقترنة، وبوابات التراجع. |
| [`skills-tools-v22-browser-results.json`](../verification/skills-tools-v22-browser-results.json) | يوثّق 10 فحوصات في المتصفح لصيانة القدرات، والاعتماد، وفحص الثقة. |
| [`skills-tools-v22-browser-smoke.mjs`](../verification/skills-tools-v22-browser-smoke.mjs) | يختبر صيانة القدرات، والاعتماد، وفحص الثقة في المتصفح. |
| [`skills-tools-v22.test.ts`](../verification/skills-tools-v22.test.ts) | يختبر تطبيع بيانات التعريف (manifests)، وفحوصات التعليمات، والتحقق من الاعتماديات، واختيار المهارات. |

<a id="project-setup"></a>
## إعداد المشروع (Project setup)

**15 ملفاً** · [العودة إلى الفهرس](#file-index)

يسرد ملف `package.json` أوامر التطوير والبناء والاختبار. يوجد التخطيط المشترك ومعالجة المسارات ضمن قسم [التنقل المشترك](#shared-navigation).

| Repository root | الغرض |
| --- | --- |
| [`.gitignore`](../.gitignore) | يستثني الاعتماديات المحلية، والملفات المبنية المولّدة، وذاكرات التخزين المؤقت، وبيانات التشغيل الخاصة من Git. |
| [`.prettierignore`](../.prettierignore) | يتخطّى الملفات المولّدة، والأصول الثابتة، وملفات مصدر محددة أثناء التنسيق. |
| [`.prettierrc.json`](../.prettierrc.json) | يضبط قواعد التنسيق ويفعّل محلّل Svelte لملفات المكوّنات. |
| [`eslint.config.js`](../eslint.config.js) | يعرّف فحوصات ESLint لملفات JavaScript وTypeScript وSvelte. |
| [`package-lock.json`](../package-lock.json) | يثبّت إصدارات اعتماديات npm وبصمات السلامة لتثبيت قابل للتكرار. |
| [`package.json`](../package.json) | يعرّف الاعتماديات وأوامر التطوير والبناء والتحقق والاختبار. |
| [`README.md`](../README.md) | يقدّم مساحات عمل VAS، والإعداد المحلي، والتفاعلات المدعومة، وحدود التنفيذ. |
| [`svelte.config.js`](../svelte.config.js) | يهيّئ البناء الثابت في SvelteKit والصفحة الاحتياطية لمسارات العميل. |
| [`tsconfig.json`](../tsconfig.json) | يوسّع الإعدادات الافتراضية لـ SvelteKit مع تدقيق صارم للأنواع وتحليل وحدات bundler. |
| [`vite.config.ts`](../vite.config.ts) | يحمّل إضافتَي Tailwind CSS وSvelteKit داخل Vite. |

| `src/` | الغرض |
| --- | --- |
| [`app.css`](../src/app.css) | يحمّل Tailwind ويضبط لوحة الألوان الداكنة المشتركة، والخطوط، وقواعد التخطيط. |
| [`app.html`](../src/app.html) | يوفّر هيكل مستند HTML الذي يدرج فيه SvelteKit محتوى الرأس والجسم. |

| `docs/` | الغرض |
| --- | --- |
| [`BUILD_LEDGER.md`](./BUILD_LEDGER.md) | يتتبّع معالم الواجهة الأمامية وإصدارات الوحدات وشرائح WPI-01 ونتائج التحقق والقيود المعروفة. |
| [`PROJECT_STRUCTURE.md`](./PROJECT_STRUCTURE.md) | يقدّم الدليل الإنجليزي السابق لشجرة المستودع وملخصات الملفات. |
| [`PROJECT_STRUCTURE.ar.md`](./PROJECT_STRUCTURE.ar.md) | الدليل العربي المحدث لشجرة المشروع وملخصات الملفات وروابطها. |

<a id="shared-navigation"></a>
## التنقل المشترك (Shared navigation)

**27 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`[...section]/+page.svelte`](../src/routes/%5B...section%5D/+page.svelte) | يحل روابط القصة والسلاسل القديمة أو يعرض عنصر نائب لمساحة العمل. |
| [`[...section]/+page.ts`](../src/routes/%5B...section%5D/+page.ts) | يعطّل التصيير المسبق للمسار الشامل (catch-all). |
| [`+layout.svelte`](../src/routes/+layout.svelte) | يوفّر جلسة الإنتاج المشتركة وهيكل التنقل، ويحل نطاق Home أو مساحة العمل أو المشروع وحالة الوصول والمراجعة قبل عرض الوحدة. |
| [`+layout.ts`](../src/routes/+layout.ts) | يفعّل التصيير على الخادم والتصيير المسبق افتراضياً عبر التطبيق. |
| [`+page.ts`](../src/routes/+page.ts) | يعيد توجيه جذر التطبيق إلى بوابة Home (`/home`). |
| [`pre-production/story/[view]/+page.svelte`](../src/routes/pre-production/story/%5Bview%5D/+page.svelte) | يوفّر مكوّناً بديلاً لمسار القصة الاحتياطي. |
| [`pre-production/story/[view]/+page.ts`](../src/routes/pre-production/story/%5Bview%5D/+page.ts) | يعيد الخطأ 404 لمسارات القصة خارج العروض الستة المخصّصة. |

| `src/lib/data/` | الغرض |
| --- | --- |
| [`navigation.ts`](../src/lib/data/navigation.ts) | يعرّف شجرة التنقل المشتركة بحسب نطاق Home ومساحة العمل والمشروع، ويمرّر هوية السياق في الروابط ويضبط الوجهات ومسارات التنقل ولوحة الأوامر. |
| [`series-navigation.ts`](../src/lib/data/series-navigation.ts) | يربط عروض Series Studio ويحوّل الروابط القديمة إلى وجهاتها الحالية. |
| [`story-navigation.ts`](../src/lib/data/story-navigation.ts) | يربط صفحات Story Intelligence ويعيد توجيه مسارات القصة القديمة. |

| `src/lib/components/` | الغرض |
| --- | --- |
| [`Icon.svelte`](../src/lib/components/Icon.svelte) | يربط أسماء الأيقونات المشتركة بمكوّنات Lucide مع حجم وسمك خط قابلين للتخصيص. |

| `src/lib/components/shared/` | الغرض |
| --- | --- |
| [`modal.ts`](../src/lib/components/shared/modal.ts) | يفتح مربعات الحوار المنبثقة الأصلية ويعيد التركيز إلى عنصر التحكم الأصلي. |
| [`WorkspacePanel.svelte`](../src/lib/components/shared/WorkspacePanel.svelte) | يعرض لوحات مساحة العمل المشتركة مع إجراءات اختيارية وعناوين قابلة للطي. |

| `src/lib/components/shell/` | الغرض |
| --- | --- |
| [`LegacySeriesRedirect.svelte`](../src/lib/components/shell/LegacySeriesRedirect.svelte) | يعيد توجيه مسارات Series Studio القديمة مع الحفاظ على معاملات الاستعلام والأجزاء (fragments). |
| [`LegacyStoryRedirect.svelte`](../src/lib/components/shell/LegacyStoryRedirect.svelte) | يعيد توجيه مسارات Story Intelligence القديمة مع الحفاظ على معاملات الاستعلام والأجزاء (fragments). |
| [`Sidebar.svelte`](../src/lib/components/shell/Sidebar.svelte) | يعرض شجرة التنقل الموحّدة بحسب السياق النشط، مع التوسيع والمسارات النشطة وعناصر التحكم في العرض الضيق. |
| [`Topbar.svelte`](../src/lib/components/shell/Topbar.svelte) | يعرض مسارات التنقل ومحدد السياق وروابط المشروع والحلقة والبحث الشامل والإشعارات. |
| [`WorkspacePlaceholder.svelte`](../src/lib/components/shell/WorkspacePlaceholder.svelte) | يعرض حالة مساحة العمل أو المسار غير المكتمل بما يتوافق مع النطاق النشط. |
| [`ScopeSupportBanner.svelte`](../src/lib/components/shell/ScopeSupportBanner.svelte) | يوضح حالات المسار أو النطاق غير الصالح أو غير المدعوم، ويعرض روابط استعادة السياق الآمن. |

| `docs/` | الغرض |
| --- | --- |
| [`story-intelligence-navigation-v4.md`](./story-intelligence-navigation-v4.md) | يوثّق توحيد تنقل Story Intelligence ودعم الروابط القديمة. |
| [`workspace-navigation-v7.md`](./workspace-navigation-v7.md) | يصف التسلسل الهرمي لتنقل مساحات العمل، ومسارات التنقل التفصيلية المشتركة، وترحيلات المسارات. |

| `verification/` | الغرض |
| --- | --- |
| [`story-navigation-browser-results.json`](../verification/story-navigation-browser-results.json) | يوثّق 55 فحصاً في المتصفح لموضع القصة في الشريط الجانبي، والصفحات الأساسية، والروابط القديمة. |
| [`story-navigation-browser-smoke.mjs`](../verification/story-navigation-browser-smoke.mjs) | يختبر موضع القصة في الشريط الجانبي، والصفحات الأساسية، والروابط القديمة في المتصفح. |
| [`story-navigation.test.ts`](../verification/story-navigation.test.ts) | يختبر ترتيب صفحات القصة، وتفرّد الوجهات، وحل الروابط القديمة. |
| [`workspace-navigation-v7-browser-results.json`](../verification/workspace-navigation-v7-browser-results.json) | يوثّق 25 فحصاً في المتصفح لتجميع الشريط الجانبي، ومسارات تنقل الوسائط، والتبديل بين مساحات العمل. |
| [`workspace-navigation-v7-browser-smoke.mjs`](../verification/workspace-navigation-v7-browser-smoke.mjs) | يختبر تجميع الشريط الجانبي والتنقل الموحّد وروابط السياق في المتصفح. |
| [`workspace-navigation-v7.test.ts`](../verification/workspace-navigation-v7.test.ts) | يختبر التسلسل الهرمي لمساحات العمل، وهوية المسارات، وعزل السياق. |

<a id="workspace-lifecycle"></a>
## مساحات العمل والمشاريع (Workspace lifecycle)

**17 ملفاً** · [العودة إلى الفهرس](#file-index)

تفتح بوابة Home سجل مساحات العمل والمشاريع وصندوق الإشارات والأرشيف. يحدد المشروع النشط المراجع والقدرات المتاحة للوحدات. يمكن ربط المشروع بحلقة من Series Studio وتصدير حزم محلية واستيرادها بعد فحص التعارضات. يعرض Calendar المعالم وإسقاط جدول Runway المرتبط بالمشروع.

| `src/lib/workspaces/` | الغرض |
| --- | --- |
| [`bundle.ts`](../src/lib/workspaces/bundle.ts) | يصدر حزمة المشروع ويحلّلها ويعاين تعارضات الاستيراد ويطبّق خيارات حلها. |
| [`catalog.ts`](../src/lib/workspaces/catalog.ts) | يعرّف مساحة العمل والمشروع ودورة حالتهما والمعالم والروابط بالحلقات وأوامر التعديل. |
| [`inbox.ts`](../src/lib/workspaces/inbox.ts) | يدير صندوق إشارات مساحة العمل وترقيتها إلى مشاريع وإعداد موجز بحث المشروع. |
| [`navigation.ts`](../src/lib/workspaces/navigation.ts) | يحل روابط البوابة والحلقات ونطاقات الوحدات ويتحقق من صلاحية الوصول والمراجعة. |
| [`registry.svelte.ts`](../src/lib/workspaces/registry.svelte.ts) | يملك سجل مساحات العمل والمشاريع في الجلسة وينسّق أوامره وصندوق الإشارات والحزم وإسقاط الجدول الزمني. |
| [`runway-calendar.ts`](../src/lib/workspaces/runway-calendar.ts) | يحوّل جداول Runway مرتبطة بالمشروع إلى عناصر قراءة في التقويم ويحافظ على المراجع. |

| `src/lib/components/workspaces/` | الغرض |
| --- | --- |
| [`AgendaList.svelte`](../src/lib/components/workspaces/AgendaList.svelte) | يعرض معالم المشاريع ومواعيد التقويم وإشارات الجدولة. |
| [`portal.css`](../src/lib/components/workspaces/portal.css) | ينسّق بوابة مساحات العمل وبطاقات المشاريع والتقويم ومربعات الحوار. |
| [`Portal.svelte`](../src/lib/components/workspaces/Portal.svelte) | يعرض بوابة Home ومساحات العمل والمشاريع والأخبار والتقويم والأرشيف ويربط الإجراءات بالسجل. |
| [`PortalDialog.svelte`](../src/lib/components/workspaces/PortalDialog.svelte) | يعرض نماذج إنشاء وتعديل مساحات العمل والمشاريع وإجراءات البوابة. |
| [`ProjectScript.svelte`](../src/lib/components/workspaces/ProjectScript.svelte) | يعرض سيناريو المشروع المرتبط بالسجل الأصلي ومراجعاته وحالة السماح بالتحرير. |
| [`WorkspaceBadge.svelte`](../src/lib/components/workspaces/WorkspaceBadge.svelte) | يعرض هوية مساحة العمل أو المشروع وألوان السياق في البوابة. |

| `src/routes/` | الغرض |
| --- | --- |
| [`calendar/+page.svelte`](../src/routes/calendar/+page.svelte) | يفتح بوابة مساحات العمل في عرض التقويم والمواعيد. |
| [`home/+page.svelte`](../src/routes/home/+page.svelte) | يفتح بوابة Home لاختيار مساحة العمل وإدارة المشاريع. |

| `verification/` | الغرض |
| --- | --- |
| [`workspace-lifecycle-browser-results.json`](../verification/workspace-lifecycle-browser-results.json) | يوثّق 217 فحصاً في المتصفح حول بوابة Home ونطاقات التنقل ودورة حياة المشروع وعزل الوحدات والتسليمات المتكاملة. |
| [`workspace-lifecycle-browser-smoke.mjs`](../verification/workspace-lifecycle-browser-smoke.mjs) | يختبر في المتصفح بوابة Home ونطاقات التنقل ودورة حياة المشروع وعزل الوحدات والتسليمات المتكاملة. |
| [`workspace-lifecycle.test.ts`](../verification/workspace-lifecycle.test.ts) | يختبر سجل مساحات العمل والمشاريع والحزم والتقويم وعزل النطاق والمراجعات وتكامل الوحدات WPI-01. |

<a id="production-integration"></a>
## تكامل الإنتاج (Production integration)

**24 ملفاً** · [العودة إلى الفهرس](#file-index)

تحتفظ جلسة الإنتاج بالمخازن الأصلية حسب مساحة العمل والمشروع أثناء الانتقال بين الصفحات. تربط مراجع المراجعة المواد المصدرية بالسجلات اللاحقة، وتتتبّع قوائم المراجعة عمليات التسليم والإبطال عند تغيّر المصادر. تتكامل Ideas Lab وResearch Lab وSeries Studio وStory Intelligence والتخطيط والوسائط والاستوديو مع السجل المشترك.

| `src/lib/integration/` | الغرض |
| --- | --- |
| [`graph.ts`](../src/lib/integration/graph.ts) | يبني رسم الاعتماديات محددة النطاق ويربط مراجعات البحث والقصة والسيناريو ومراحل الإنتاج اللاحقة. |
| [`lifetime.svelte.ts`](../src/lib/integration/lifetime.svelte.ts) | يحافظ على الحالة المشتركة نشطة عبر تغيّرات العروض ويدير تسميات مساحات العمل. |
| [`links.ts`](../src/lib/integration/links.ts) | يرمّز ويقرأ الروابط العميقة المؤدية إلى سجلات ومراجعات إنتاج محددة. |
| [`owners.svelte.ts`](../src/lib/integration/owners.svelte.ts) | يربط المخازن الأصلية لمراحل الإنتاج، ويتتبّع تغيّر المراجعات داخل المشروع وآثاره على وحدات الإنتاج التابعة. |
| [`packages.ts`](../src/lib/integration/packages.ts) | يتحقق من حزمة Blueprint المُجمّعة مقابل نطاقها الحالي، ومحتوياتها، ومراجعها. |
| [`planning.svelte.ts`](../src/lib/integration/planning.svelte.ts) | ينسّق مراجعة حزم Blueprint وRunway وReadiness وإبطال الجاهزية عند تغيّر المصادر. |
| [`research-spaces.svelte.ts`](../src/lib/integration/research-spaces.svelte.ts) | يدير مخازن البحث المعزولة لمساحات العمل والمشاريع، ويربط الأفكار وموجزات المشروع والمواد البحثية بنطاقها الصحيح. |
| [`review.ts`](../src/lib/integration/review.ts) | يحل مراجع المراجعة، ويتتبّع السجلات المتأثرة، ويُدرج عمليات التسليم في قائمة انتظار المراجعة. |
| [`series-spaces.svelte.ts`](../src/lib/integration/series-spaces.svelte.ts) | يدير مخازن Series Studio المعزولة لكل مساحة عمل، بما فيها المساحات المنشأة داخل الجلسة. |
| [`session.ts`](../src/lib/integration/session.ts) | يحتفظ بالمخازن المشتركة وقوائم المراجعة وعمليات التنظيف طوال جلسة الإنتاج الواحدة. |
| [`ideas-spaces.svelte.ts`](../src/lib/integration/ideas-spaces.svelte.ts) | يحتفظ بمخازن Ideas Lab المنفصلة لكل مساحة عمل ويربط ترقيات الأفكار بالمشاريع الأصلية. |
| [`media-studio-spaces.svelte.ts`](../src/lib/integration/media-studio-spaces.svelte.ts) | يحتفظ بمخازن Library وMedia Intelligence وTemplates وCreative Workflows وStudio المرتبطة بنطاق المشروع. |
| [`production-spaces.svelte.ts`](../src/lib/integration/production-spaces.svelte.ts) | يدير مخازن Storyboard وShot List وBlueprint وRunway وReadiness لكل مشروع مع ربط المراجعات. |
| [`project-scope.ts`](../src/lib/integration/project-scope.ts) | يحل سياق المشروع ومساحة العمل، وحالة النطاق، وروابط الانتقال المحددة للمراجعة. |
| [`story-spaces.svelte.ts`](../src/lib/integration/story-spaces.svelte.ts) | يربط مخازن Transcript وStory Intelligence الأصلية بالمشروع ويحافظ على العزل وحالة المراجعات. |

| `src/lib/types/` | الغرض |
| --- | --- |
| [`production.ts`](../src/lib/types/production.ts) | يعرّف مالكي الإنتاج، والهويات محددة النطاق، ومراجع المراجعة، وبيانات تعريف (manifests) التسليم. |

| `src/lib/components/shared/` | الغرض |
| --- | --- |
| [`PackageTransfer.svelte`](../src/lib/components/shared/PackageTransfer.svelte) | يراجع حزم الإنتاج الواردة ويعالج الموافقة، أو الرفض، أو الإلغاء. |
| [`ProductionLinks.svelte`](../src/lib/components/shared/ProductionLinks.svelte) | يحمّل فاحص مراجع الإنتاج عند فتح قسم العرض القابل للطي. |
| [`ProductionReview.svelte`](../src/lib/components/shared/ProductionReview.svelte) | يعاين مصادر الإنتاج المرتبطة ويسجّل قرارات مراجعة التسليم. |
| [`ReferenceTarget.svelte`](../src/lib/components/shared/ReferenceTarget.svelte) | يحل روابط المراجع الواردة بعد التنقل ويحدد سجل مساحة العمل المالك لها. |

| `docs/` | الغرض |
| --- | --- |
| [`pre-production-integration-gate.md`](./pre-production-integration-gate.md) | يوثّق بوابات تكامل الإنتاج ومسار WPI-01 بكامل مراحله، وملكية البيانات، وعزل النطاق، ومراجعات التسليم، ونتائج الاختبارات. |

| `verification/` | الغرض |
| --- | --- |
| [`production-integration-browser-results.json`](../verification/production-integration-browser-results.json) | يوثّق 24 فحصاً في المتصفح للروابط العميقة للبحث، والحزم المقبولة، وسيناريوهات Runway. |
| [`production-integration-browser-smoke.mjs`](../verification/production-integration-browser-smoke.mjs) | يختبر الروابط العميقة للبحث، والحزم المقبولة، وسيناريوهات Runway في المتصفح. |
| [`production-integration.test.ts`](../verification/production-integration.test.ts) | يختبر عمليات التسليم بين الوحدات، وملكية المراجعات، وعزل مساحات العمل. |

<a id="ideas-lab"></a>
## مختبر الأفكار (Ideas Lab)

**23 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/ideas/+page.svelte`](../src/routes/pre-production/ideas/+page.svelte) | يربط عروض Ideas Lab بالأفكار المحفوظة ومقترحات المهارات والترقية إلى المشروع بحسب نطاق مساحة العمل. |

| `src/lib/data/` | الغرض |
| --- | --- |
| [`ideas.handoff.ts`](../src/lib/data/ideas.handoff.ts) | يجهّز الأفكار المحددة لتسليمها كملخصات بحثية أو مقترحات سلاسل. |
| [`ideas.mock.ts`](../src/lib/data/ideas.mock.ts) | يبذر لوحة الأفكار والمصادر والمجموعات والخط الزمني والتوصيات ببيانات أولية. |
| [`ideas.state.ts`](../src/lib/data/ideas.state.ts) | يتحقق من صحة الأفكار المحفوظة، ويزامن المجموعات، ويطبّق مقترحات المهارات المعتمدة. |
| [`mutations.mock.ts`](../src/lib/data/mutations.mock.ts) | يحاكي تنويعات لفكرة بذرية عبر الأبعاد الإبداعية المختلفة. |
| [`skills.adapter.ts`](../src/lib/data/skills.adapter.ts) | يعرض قدرات مهارات Ideas Lab ويحاكي طلبات المقترحات المدعومة. |
| [`ideas.scoped.ts`](../src/lib/data/ideas.scoped.ts) | يعرّف بيانات الأفكار محددة النطاق ويُنشئ السجلات ويرقّيها إلى مشاريع مع منع التكرار. |

| `src/lib/types/` | الغرض |
| --- | --- |
| [`ideas.ts`](../src/lib/types/ideas.ts) | يعرّف أنواع الفكرة والمصدر والمجموعة والتحوّر والتسليم بالإضافة إلى أدوات مساعدة لمسارات الصور. |

| `src/lib/components/pre-production/ideas/` | الغرض |
| --- | --- |
| [`IdeaAgentPanel.svelte`](../src/lib/components/pre-production/ideas/IdeaAgentPanel.svelte) | يعرض المتخصصين في الأفكار والمجموعات المحددة والتنويعات المقترحة للمراجعة التحريرية. |
| [`IdeaBriefDialog.svelte`](../src/lib/components/pre-production/ideas/IdeaBriefDialog.svelte) | يجهّز ملخصات بحثية أو ملخصات سلاسل قابلة للمراجعة من الأفكار المحددة ومراجع المصادر. |
| [`IdeaCard.svelte`](../src/lib/components/pre-production/ideas/IdeaCard.svelte) | يعرض أولوية الفكرة ووسومها وعدد مصادرها وحالتها التحريرية وإجراء الحفظ. |
| [`IdeaDialog.svelte`](../src/lib/components/pre-production/ideas/IdeaDialog.svelte) | يجمع العنوان والمجموعة والجمهور والأولوية ومرحلة اللوحة للأفكار الجديدة أو المعدّلة. |
| [`IdeaInbox.svelte`](../src/lib/components/pre-production/ideas/IdeaInbox.svelte) | يعرض الإشارات والأفكار الواردة ويتيح تنظيمها وترقيتها وفق نطاق مساحة العمل. |
| [`IdeaInspector.svelte`](../src/lib/components/pre-production/ideas/IdeaInspector.svelte) | يعرض الجمهور والزاوية التحريرية ومخرجات التعلم والأفكار ذات الصلة والمصادر المرفقة. |
| [`IdeaMutationCanvas.svelte`](../src/lib/components/pre-production/ideas/IdeaMutationCanvas.svelte) | يستكشف تنويعات لفكرة بذرية ويقارن التغييرات الإبداعية المقترحة. |
| [`IdeasBoard.svelte`](../src/lib/components/pre-production/ideas/IdeasBoard.svelte) | يجمّع الأفكار حسب المرحلة ويدفع المرشّحات نحو الجاهزية البحثية. |
| [`IdeasClusters.svelte`](../src/lib/components/pre-production/ideas/IdeasClusters.svelte) | يقارن المجموعات الموضوعية ويدعم إعادة التسمية والدمج والتقسيم وتعديل العضوية. |
| [`IdeasHeader.svelte`](../src/lib/components/pre-production/ideas/IdeasHeader.svelte) | يلخّص مشروع Ideas Lab النشط وتقدّمه في مرحلة ما قبل الإنتاج. |
| [`IdeasTimeline.svelte`](../src/lib/components/pre-production/ideas/IdeasTimeline.svelte) | يعرض مراحل التطوير ويتتبّع المهام على طول الخط الزمني للفكرة. |
| [`IdeaVault.svelte`](../src/lib/components/pre-production/ideas/IdeaVault.svelte) | يتصفّح الأفكار المحفوظة بتخطيطَي الشبكة والقائمة القابلَين للتبديل. |

| `docs/` | الغرض |
| --- | --- |
| [`ideas-lab-v3.md`](./ideas-lab-v3.md) | يلخّص طرق عرض Ideas Lab وتكامل المهارات الإبداعية وتسليم المقترحات. |

| `verification/` | الغرض |
| --- | --- |
| [`browser-results.json`](../verification/browser-results.json) | يوثّق 55 فحصاً في المتصفح لـ Ideas Lab تشمل التنقل والخط الزمني والخزينة وضمانات المقترحات. |
| [`ideas-state.test.ts`](../verification/ideas-state.test.ts) | يفحص ترحيل الأفكار والتحقق من صحة البيانات المخزّنة وتحديثات المجموعات والمقترحات الموجهة للمراحل اللاحقة. |

<a id="research-lab"></a>
## مختبر البحث (Research Lab)

**30 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/research/[view]/+page.svelte`](../src/routes/pre-production/research/%5Bview%5D/+page.svelte) | يختار طريقة عرض البحث المطلوبة ويزوّدها بحالة مساحة العمل الخاصة بها. |
| [`pre-production/research/[view]/+page.ts`](../src/routes/pre-production/research/%5Bview%5D/+page.ts) | يعطّل التصيير المسبق لطرق عرض البحث الديناميكية. |
| [`pre-production/research/+layout.svelte`](../src/routes/pre-production/research/+layout.svelte) | يوفّر مخازن بحث محدّدة النطاق لصفحات Research Lab. |
| [`pre-production/research/+page.svelte`](../src/routes/pre-production/research/+page.svelte) | يعرض النظرة العامة للبحث في مساحة العمل الحالية. |

| `src/lib/research/` | الغرض |
| --- | --- |
| [`domain.ts`](../src/lib/research/domain.ts) | يتتبّع مصادر الأدلة ويراجع الادعاءات ويتحقق من سلامة البحث قبل تسليمه للإنتاج. |
| [`events.ts`](../src/lib/research/events.ts) | يتحقق من صحة أحداث البحث، ويُقدّم مراحل التشغيل، ويعيد تشغيل سجلات التنفيذ. |
| [`fixtures.ts`](../src/lib/research/fixtures.ts) | ينشئ مشاريع بحث نموذجية وملفات تعريف للوكلاء ونطاقاً مشتركاً مع Ideas Lab. |
| [`idea-intake.ts`](../src/lib/research/idea-intake.ts) | يستورد الأسئلة من ملخص Ideas Lab إلى مساحة عمل البحث المطابقة. |
| [`models.ts`](../src/lib/research/models.ts) | يعرّف مشاريع البحث والأدلة والادعاءات وأحداث التشغيل وواجهات الخدمات. |
| [`registry.generated.ts`](../src/lib/research/registry.generated.ts) | يعيد تصدير سجل مهارات الذكاء الاصطناعي المشترك لاستيرادات البحث والتخطيط القائمة. |
| [`research.css`](../src/lib/research/research.css) | ينسّق عناصر تحكم Research Lab وجداول المراجعة وتفاصيل المصدر والإشعارات. |
| [`research.state.svelte.ts`](../src/lib/research/research.state.svelte.ts) | يدير التنقل بين المشاريع ومراجعات البحث والمجموعات المحفوظة والملفات والحالة المحلية. |
| [`routes.ts`](../src/lib/research/routes.ts) | يربط طرق عرض Research Lab بتسميات التنقل والأيقونات والمسارات. |
| [`services.ts`](../src/lib/research/services.ts) | يوفّر خدمات البحث والتشغيل البحثي مع دعم الإلغاء والاستئناف وإعادة التشغيل. |

| `src/lib/components/pre-production/research/` | الغرض |
| --- | --- |
| [`ResearchCouncil.svelte`](../src/lib/components/pre-production/research/ResearchCouncil.svelte) | ينسّق المتخصصين في البحث وتعيينات المهارات ونشاط التشغيل والمراجعات التحريرية المعلّقة. |
| [`ResearchDiscovery.svelte`](../src/lib/components/pre-production/research/ResearchDiscovery.svelte) | يبحث في المصادر المرشّحة ويرشّحها ويقارن المواد البحثية المحددة. |
| [`ResearchEvidence.svelte`](../src/lib/components/pre-production/research/ResearchEvidence.svelte) | يفحص مراجعات المصادر ويستخرج مقاطع الأدلة ويربطها بالادعاءات. |
| [`ResearchHandoffDialog.svelte`](../src/lib/components/pre-production/research/ResearchHandoffDialog.svelte) | يراجع النتائج والمصادر الداعمة والقيود قبل تصدير تسليمات البحث. |
| [`ResearchOverview.svelte`](../src/lib/components/pre-production/research/ResearchOverview.svelte) | يلخّص أسئلة المشروع وفجوات الأدلة والنشاط الأخير والعناصر التي تنتظر المراجعة. |
| [`ResearchRuns.svelte`](../src/lib/components/pre-production/research/ResearchRuns.svelte) | يضبط عمليات تشغيل بحث محاكاة ويعرض المراحل والتعيينات والتحذيرات وسجل الأحداث. |
| [`ResearchScenePreview.svelte`](../src/lib/components/pre-production/research/ResearchScenePreview.svelte) | يحوّل النتيجة البحثية إلى مفهوم مشهد مع الحفاظ على سلسلة نسب أدلتها. |
| [`ResearchShell.svelte`](../src/lib/components/pre-production/research/ResearchShell.svelte) | يدير التبديل بين مشاريع البحث والاستمرارية المحلية وكثافة العرض والوصول إلى Council. |
| [`ResearchSkills.svelte`](../src/lib/components/pre-production/research/ResearchSkills.svelte) | يبحث في قدرات البحث ويدير المهارات المحددة وتكوينات المسودات. |
| [`ResearchSynthesis.svelte`](../src/lib/components/pre-production/research/ResearchSynthesis.svelte) | يجمع النتائج والرؤى والقيود في ملفات بحثية وتوجهات إبداعية وتسليمات للإنتاج. |
| [`ResearchVaults.svelte`](../src/lib/components/pre-production/research/ResearchVaults.svelte) | يتصفّح مجموعات البحث ويتتبّع إصدارات المصادر وروابط استخدامها في الإنتاج. |

| `docs/` | الغرض |
| --- | --- |
| [`research-integration-blueprint.md`](./research-integration-blueprint.md) | يوضّح ملكية Research Lab وحدود التكامل الحالية والارتباطات المستهدفة. |
| [`research-lab-v3.1.md`](./research-lab-v3.1.md) | يوثّق سير عمل البحث من اكتشاف المصادر حتى مراجعة الأدلة والتركيب. |

| `verification/` | الغرض |
| --- | --- |
| [`research-browser-results.json`](../verification/research-browser-results.json) | يوثّق 34 فحصاً في المتصفح لعمليات تشغيل البحث والتفضيلات المحفوظة والوصول إلى المجلس عبر لوحة المفاتيح. |
| [`research-registry.test.mjs`](../verification/research-registry.test.mjs) | يتحقق من استيرادات Skills Map وعدادات الفهرس والمعرّفات الفريدة ورفض البيانات غير المكتملة. |
| [`research-state.test.ts`](../verification/research-state.test.ts) | يفحص عزل المشاريع ومراجعات المصادر غير القابلة للتعديل وسلامة سلسلة نسب الأدلة. |

<a id="series-studio"></a>
## استوديو السلاسل (Series Studio)

**33 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/series-studio/[view]/+page.svelte`](../src/routes/pre-production/series-studio/%5Bview%5D/+page.svelte) | يوجّه روابط طرق عرض السلاسل القديمة إلى صفحات Series Studio الحالية. |
| [`pre-production/series-studio/[view]/+page.ts`](../src/routes/pre-production/series-studio/%5Bview%5D/+page.ts) | يستثني عمليات إعادة التوجيه الديناميكية القديمة للسلاسل من التصيير المسبق. |
| [`pre-production/series-studio/+page.svelte`](../src/routes/pre-production/series-studio/+page.svelte) | يعيد توجيه صفحة Series Studio القديمة في مرحلة ما قبل الإنتاج إلى Series Builder. |
| [`series-studio/[view]/+page.svelte`](../src/routes/series-studio/%5Bview%5D/+page.svelte) | يختار طريقة عرض مساحة عمل السلسلة ويربطها بسياق السلسلة النشط. |
| [`series-studio/[view]/+page.ts`](../src/routes/series-studio/%5Bview%5D/+page.ts) | يعطّل التصيير المسبق لطرق عرض Series Studio الديناميكية. |
| [`series-studio/+layout.svelte`](../src/routes/series-studio/+layout.svelte) | يشارك حالة Series Studio المدعومة بالجلسة عبر صفحاتها الفرعية. |
| [`series-studio/+page.ts`](../src/routes/series-studio/+page.ts) | يعيد توجيه جذر Series Studio إلى Series Builder. |

| `src/lib/series/` | الغرض |
| --- | --- |
| [`context.ts`](../src/lib/series/context.ts) | يحدّد سياق مشروع الحلقة ويبني الروابط بين Series Studio وScript. |
| [`domain.ts`](../src/lib/series/domain.ts) | يعرض معاينة لتأثير التغييرات ويطبّق المقترحات المعتمدة ويدير انتقالات الحلقات وتسليماتها. |
| [`fixtures.ts`](../src/lib/series/fixtures.ts) | يبني سلاسل نموذجية وخطط حلقات وسيناريوهات استمرارية لـ Series Studio. |
| [`models.ts`](../src/lib/series/models.ts) | يعرّف مخططات السلاسل والمرجع الأساسي واعتمادات الحلقات والأقواس السردية وواجهات الخدمات. |
| [`routes.ts`](../src/lib/series/routes.ts) | يحوّل إدخالات تنقل السلاسل المشتركة إلى تعريفات طرق عرض مساحة العمل. |
| [`series.css`](../src/lib/series/series.css) | ينسّق علامات تبويب Series Studio ومؤشرات الحالة والجداول والحوارات والإشعارات. |
| [`series.state.svelte.ts`](../src/lib/series/series.state.svelte.ts) | ينسّق التنقل داخل السلسلة ومراجعات الأدلة وتوصيات المجلس والتسليمات والاستمرارية. |
| [`services.ts`](../src/lib/series/services.ts) | يوفّر وصولاً محاكى إلى البحث والبحث عن مهارات السجل ودعم التراجع في السلسلة. |
| [`validators.ts`](../src/lib/series/validators.ts) | يتحقق من صحة مراجع البحث واعتمادات الحلقات والاستمرارية وجاهزية الإنتاج. |

| `src/lib/components/pre-production/series/` | الغرض |
| --- | --- |
| [`ArcTimeline.svelte`](../src/lib/components/pre-production/series/ArcTimeline.svelte) | يربط الخيوط السردية عبر الحلقات ويصل النبضات بالأدلة والنتائج. |
| [`EpisodePlanner.svelte`](../src/lib/components/pre-production/series/EpisodePlanner.svelte) | يعرض تخطيط الحلقات وخيارات الخطة والاعتماديات والجاهزية وروابط إنشاء أو فتح المشاريع المرتبطة بالحلقات. |
| [`SeriesBible.svelte`](../src/lib/components/pre-production/series/SeriesBible.svelte) | ينظّم المرجع الأساسي للسلسلة وقواعد الجمهور والمعايير التحريرية والإرشادات البصرية. |
| [`SeriesBuilder.svelte`](../src/lib/components/pre-production/series/SeriesBuilder.svelte) | يعرّف فرضية السلسلة والجمهور والنطاق وأهداف الموسم وينشئ الحلقات. |
| [`SeriesCouncil.svelte`](../src/lib/components/pre-production/series/SeriesCouncil.svelte) | يعرض فحوص الاستمرارية والتوصيات التحريرية وسجل التقييمات المحلية. |
| [`SeriesEditDialog.svelte`](../src/lib/components/pre-production/series/SeriesEditDialog.svelte) | يجمع التعديلات المقترحة على سجلات السلسلة لمراجعتها لاحقاً. |
| [`SeriesHandoffDialog.svelte`](../src/lib/components/pre-production/series/SeriesHandoffDialog.svelte) | يراجع مخططات الحلقات والسياق المحفوظ قبل تصدير تسليم السلسلة. |
| [`SeriesImpactDialog.svelte`](../src/lib/components/pre-production/series/SeriesImpactDialog.svelte) | يحدّد الحلقات والخيوط السردية المتأثرة بتغيير مقترح في السلسلة. |
| [`SeriesResearchDialog.svelte`](../src/lib/components/pre-production/series/SeriesResearchDialog.svelte) | يراجع مراجع البحث المحفوظة ويحدّث معلومات مصادرها الداعمة. |
| [`SeriesReviewDialog.svelte`](../src/lib/components/pre-production/series/SeriesReviewDialog.svelte) | يقارن التغييرات المقترحة بتأثيرها ويطبّق التعديلات المعتمدة. |
| [`SeriesShell.svelte`](../src/lib/components/pre-production/series/SeriesShell.svelte) | ينسّق عروض Series Studio وسياق مساحة العمل النشطة وحالات البداية الفارغة للمساحات الجديدة. |
| [`EpisodePlanOptionsPanel.svelte`](../src/lib/components/pre-production/series/EpisodePlanOptionsPanel.svelte) | يقارن الخطة الحالية للحلقة بخيار بديل ويعرض فروق الهدف والوعد والأمثلة ومعيار النجاح وأثر التغيير. |
| [`SeriesChangePreviewDialog.svelte`](../src/lib/components/pre-production/series/SeriesChangePreviewDialog.svelte) | يقدّم معاينة لتغييرات السلسلة وآثارها قبل اعتمادها. |

| `docs/` | الغرض |
| --- | --- |
| [`series-studio-v3.1.md`](./series-studio-v3.1.md) | يغطي تخطيط السلاسل وإدارة المرجع الأساسي واعتمادات الحلقات والأقواس السردية. |

| `verification/` | الغرض |
| --- | --- |
| [`series-browser-results.json`](../verification/series-browser-results.json) | يوثّق 59 فحصاً في المتصفح للتنقل بين السلاسل وتعديلات القواعد التحريرية وإنشاء الحلقات. |
| [`series-browser-smoke.mjs`](../verification/series-browser-smoke.mjs) | يختبر التنقل بين السلاسل وتعديلات القواعد التحريرية وإنشاء الحلقات في المتصفح. |
| [`series-state.test.ts`](../verification/series-state.test.ts) | يختبر عزل السلاسل والمواسم وروابط الحلقات وتحديثات المحوّلات للقراءة فقط. |

<a id="creative-workflows"></a>
## سير العمل الإبداعي (Creative Workflows)

**31 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/creative-workflows/[view]/+page.svelte`](../src/routes/pre-production/creative-workflows/%5Bview%5D/+page.svelte) | يحمّل غلاف سير العمل الإبداعي لطريقة العرض المطلوبة. |
| [`pre-production/creative-workflows/[view]/+page.ts`](../src/routes/pre-production/creative-workflows/%5Bview%5D/+page.ts) | يعدد وجهات سير العمل ويتحقق من صحة الصفحة المطلوبة. |
| [`pre-production/creative-workflows/+page.ts`](../src/routes/pre-production/creative-workflows/+page.ts) | يعيد توجيه Creative Workflows إلى مكتبة سير العمل الخاصة به. |

| `src/lib/creative-workflows/` | الغرض |
| --- | --- |
| [`domain.ts`](../src/lib/creative-workflows/domain.ts) | يعرّف عُقد سير العمل والمنافذ المحدّدة الأنواع والمخرجات والفروع وسجلات تسليم الإنتاج. |
| [`execution.ts`](../src/lib/creative-workflows/execution.ts) | يجهّز خطط التنفيذ ويحاكي المخرجات ويتعامل مع الموافقات والإلغاءات وإعادة المحاولة. |
| [`fixtures.ts`](../src/lib/creative-workflows/fixtures.ts) | يوفّر عُقد سير العمل والرسوم البيانية الفرعية القابلة لإعادة الاستخدام وأمثلة الإنتاج وتوليد رسوم القياس المرجعي. |
| [`graph-validation.ts`](../src/lib/creative-workflows/graph-validation.ts) | يفحص إعدادات العُقد وتوافق المنافذ والدورات والاعتمادات عبر مسارات العمل المتداخلة. |
| [`navigation.ts`](../src/lib/creative-workflows/navigation.ts) | يربط صفحات سير العمل الإبداعي بالمسارات ويحدّد الصفحة النشطة. |
| [`patch-council.ts`](../src/lib/creative-workflows/patch-council.ts) | يعرض معاينة لتعديلات الرسم البياني ويطبّقها وفق سياسات الوكلاء والميزانيات المحاكاة. |
| [`services.ts`](../src/lib/creative-workflows/services.ts) | يعيد تصدير خدمات التحقق من الرسم البياني والتنفيذ والتصحيح والمخرجات. |
| [`skills-adapters.ts`](../src/lib/creative-workflows/skills-adapters.ts) | يربط المهارات الإبداعية المرشّحة بالبيانات الوصفية للسجل وقدرات وقت التشغيل ومتخصصي المجلس. |
| [`temporal-artifacts.ts`](../src/lib/creative-workflows/temporal-artifacts.ts) | يتتبّع التوقيت وسلسلة نسب المخرجات والاعتمادات القديمة عبر عمليات الاستيراد والتصدير والتسليم. |
| [`workspace.css`](../src/lib/creative-workflows/workspace.css) | ينسّق مساحة عمل الرسم البياني وشريط الأوامر ومكتبة العُقد واللوحة السفلية والأدراج على الجوال. |
| [`workspace.svelte.ts`](../src/lib/creative-workflows/workspace.svelte.ts) | يدير اختيار سير العمل وتعديلات الرسم البياني والسجل ونقل ملفات manifest والسيناريوهات النموذجية. |

| `src/lib/components/pre-production/creative-workflows/` | الغرض |
| --- | --- |
| [`BottomDock.svelte`](../src/lib/components/pre-production/creative-workflows/BottomDock.svelte) | يجمع تشخيصات الرسم البياني وقرارات المرشّحات وعناصر تحكم إعادة التشغيل وتفاصيل الميزانية المحاكاة. |
| [`ContextualInspector.svelte`](../src/lib/components/pre-production/creative-workflows/ContextualInspector.svelte) | يفحص إعدادات العُقد ومقترحات الرسم البياني والتشخيصات وسلسلة نسب المخرجات وتسليمات Studio. |
| [`CreativeWorkflowsShell.svelte`](../src/lib/components/pre-production/creative-workflows/CreativeWorkflowsShell.svelte) | ينسّق مكتبة الرسوم الإبداعية والمحرّر والسجل ضمن نطاق المشروع، مع إظهار قيود التنفيذ وآثار تغيّر المراجعات. |
| [`ExecutionHistoryView.svelte`](../src/lib/components/pre-production/creative-workflows/ExecutionHistoryView.svelte) | يربط عمليات التشغيل المحاكاة بالمحاولات والمرشّحات مع دعم الإلغاء وإعادة المحاولة وإعادة تشغيل الأحداث. |
| [`ExecutionPlanModal.svelte`](../src/lib/components/pre-production/creative-workflows/ExecutionPlanModal.svelte) | يراجع نطاق التنفيذ والاعتمادات والميزانية المقدّرة قبل اعتماد المحاكاة. |
| [`GraphCanvas.svelte`](../src/lib/components/pre-production/creative-workflows/GraphCanvas.svelte) | يعرض عُقداً قابلة للسحب وروابط محدّدة الأنواع وعناصر تحكم التكبير وخريطة مصغّرة قابلة للتنقل. |
| [`GraphCommandBar.svelte`](../src/lib/components/pre-production/creative-workflows/GraphCommandBar.svelte) | يبدّل بين مساحات العمل وطرق العرض ويحفظ المسودات ويعرض عناصر تحكم سجل الرسم البياني. |
| [`GraphEditorView.svelte`](../src/lib/components/pre-production/creative-workflows/GraphEditorView.svelte) | يرتّب لوحة الرسم البياني ومكتبة العُقد والمفتّش السياقي ولوحة التشخيصات القابلة للطي. |
| [`GraphLeftRail.svelte`](../src/lib/components/pre-production/creative-workflows/GraphLeftRail.svelte) | يبحث في تعريفات العُقد والوصفات ويوفر تنقّلاً داخل الرسم البياني يدعم لوحة المفاتيح. |
| [`ManifestImportExportModal.svelte`](../src/lib/components/pre-production/creative-workflows/ManifestImportExportModal.svelte) | يصدّر ملفات JSON لسير العمل ويتحقق من صحة ملفات manifest المستوردة قبل تحميلها. |
| [`SkillMapInsightsDrawer.svelte`](../src/lib/components/pre-production/creative-workflows/SkillMapInsightsDrawer.svelte) | يشرح فهرس المهارات وتكامل NodeTool المقترح وقرارات معمارية سير العمل. |
| [`WorkflowLibraryView.svelte`](../src/lib/components/pre-production/creative-workflows/WorkflowLibraryView.svelte) | ينشئ مسارات العمل ويبحث فيها ويستنسخها ويؤرشفها ويحفظ الوصفات القابلة لإعادة الاستخدام. |

| `docs/` | الغرض |
| --- | --- |
| [`creative-workflows-v12.md`](./creative-workflows-v12.md) | يوثّق تصميم محرر الرسم البياني لسير العمل وقواعد التحقق والتنفيذ المحاكى. |

| `verification/` | الغرض |
| --- | --- |
| [`creative-workflows-benchmark.mjs`](../verification/creative-workflows-benchmark.mjs) | يقيس الزمن الذي يستغرقه التحقق من صحة الرسوم البيانية على رسوم سير عمل مولّدة. |
| [`creative-workflows-browser-results.json`](../verification/creative-workflows-browser-results.json) | يوثّق 24 فحصاً في المتصفح لتحرير سير العمل والروابط المرفوضة وتسليمات Studio. |
| [`creative-workflows-browser-smoke.mjs`](../verification/creative-workflows-browser-smoke.mjs) | يختبر تحرير سير العمل والروابط المرفوضة وتسليمات Studio في المتصفح. |
| [`creative-workflows-state.test.ts`](../verification/creative-workflows-state.test.ts) | يختبر سلامة الرسم البياني وهوية خطة التنفيذ والتحقق من الاستيراد وسجل المرشّحات. |

<a id="transcript"></a>
## النص المفرّغ (Transcript)

**27 ملفاً** · [العودة إلى الفهرس](#file-index)

تعالج مساحة عمل المتصفح مراجعة النص المفرّغ. أما خدمة Python المنفصلة ضمن `services/transcript/` فتتولى التسجيلات المحلية ومهام Whisper.

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/transcript/+page.svelte`](../src/routes/pre-production/transcript/+page.svelte) | يفتح مساحة عمل مراجعة النص المفرّغ وعناصر تحكم الوسائط الخاصة بها. |

| `src/lib/transcript/` | الغرض |
| --- | --- |
| [`domain.ts`](../src/lib/transcript/domain.ts) | ينسّق نص التفريغ ويتحقق من النطاقات الزمنية ويدير مقترحات التعديل والتسليمات. |
| [`fixtures.ts`](../src/lib/transcript/fixtures.ts) | يبني مقاطع نص مفرّغ نموذجية وتوصيات لجلسة مراجعة تحريرية. |
| [`models.ts`](../src/lib/transcript/models.ts) | يعرّف مقاطع النص المفرّغ والتعليقات التوضيحية والترجمات ومقترحات التعديل ومعاينات تسليم الإنتاج. |
| [`scene-reference-fixtures.ts`](../src/lib/transcript/scene-reference-fixtures.ts) | ينشئ نسخة مصدر أطول تتضمن النص المفرّغ والملاحظات البصرية والنص المتعرّف عليه. |
| [`transcript.css`](../src/lib/transcript/transcript.css) | ينسّق مقاطع النص المفرّغ وعناصر تحكم الوسائط والترجمات والمقتطفات وحوارات التفاصيل. |
| [`transcript.state.svelte.ts`](../src/lib/transcript/transcript.state.svelte.ts) | ينسّق اختيار المقاطع والقرارات التحريرية ومراجعات البحث ومعاينات تسليم الإنتاج. |

| `src/lib/components/pre-production/transcript/` | الغرض |
| --- | --- |
| [`AIEditorialCouncil.svelte`](../src/lib/components/pre-production/transcript/AIEditorialCouncil.svelte) | يعرض توصيات المتخصصين ويسجّل القرارات التحريرية على اقتراحات النص المفرّغ. |
| [`ClaimEvidencePanel.svelte`](../src/lib/components/pre-production/transcript/ClaimEvidencePanel.svelte) | يربط ادعاءات النص المفرّغ بالأدلة الداعمة ويفتح طلبات المراجعة. |
| [`ContextualActionBar.svelte`](../src/lib/components/pre-production/transcript/ContextualActionBar.svelte) | يتيح إجراءات التعليق التوضيحي والاقتراح والتسليم للتحديد الحالي في النص المفرّغ. |
| [`ContextualInspector.svelte`](../src/lib/components/pre-production/transcript/ContextualInspector.svelte) | يفحص الكلام الأصلي والتصحيحات والترجمات والمفاهيم والاقتباسات المحفوظة وسجل المراجعات. |
| [`EditProposalPanel.svelte`](../src/lib/components/pre-production/transcript/EditProposalPanel.svelte) | يرتّب المقتطفات المحددة في مقترح تعديل مع الاحتفاظ بنطاقاتها المصدرية. |
| [`MediaPreview.svelte`](../src/lib/components/pre-production/transcript/MediaPreview.svelte) | يزامن تشغيل الوسائط المصدرية والتنقل الزمني وإطارات المرجع مع تحديد النص المفرّغ. |
| [`TranscriptDialogs.svelte`](../src/lib/components/pre-production/transcript/TranscriptDialogs.svelte) | يجمع تصحيحات النص المفرّغ والتعليقات وطلبات المراجعة وموافقات التسليم. |
| [`TranscriptEditor.svelte`](../src/lib/components/pre-production/transcript/TranscriptEditor.svelte) | يعرض مقاطع النص المفرّغ مع التنقل عبر لوحة المفاتيح وتغذية التصفية الراجعة وعناصر تحكم التحديد. |
| [`TranscriptHeader.svelte`](../src/lib/components/pre-production/transcript/TranscriptHeader.svelte) | يبدّل بين مشاريع ومستندات ولغات النص المفرّغ ويتيح إجراءات التحرير. |
| [`TranscriptInsights.svelte`](../src/lib/components/pre-production/transcript/TranscriptInsights.svelte) | يلخّص نتائج النص المفرّغ وتقدّم مراجعة المقاطع. |
| [`TranscriptSearch.svelte`](../src/lib/components/pre-production/transcript/TranscriptSearch.svelte) | يبحث في النص المفرّغ والملاحظات حسب الفئة والمتحدث والنطاق الزمني. |
| [`TranscriptSegmentRow.svelte`](../src/lib/components/pre-production/transcript/TranscriptSegmentRow.svelte) | يعرض مقطع نص مفرّغ مؤقّتاً ويدعم تحديد الكلمات الفردية. |
| [`TranscriptWorkspace.svelte`](../src/lib/components/pre-production/transcript/TranscriptWorkspace.svelte) | ينسّق تحرير النص المفرّغ ومعاينة الوسائط والفحص السياقي واختصارات لوحة المفاتيح. |

| `services/transcript/` | الغرض |
| --- | --- |
| [`download_model.py`](../services/transcript/download_model.py) | ينزّل نموذج Whisper base متعدد اللغات إلى تخزين النماذج المحلي. |
| [`requirements.txt`](../services/transcript/requirements.txt) | يثبّت إصدار الاعتمادية faster-whisper للتعرف المحلي على الكلام. |
| [`server.py`](../services/transcript/server.py) | يخدم طلبات الوسائط والنص المفرّغ المحلية، ويخزّن السجلات في SQLite، ويدير مهام التفريغ. |

| `docs/` | الغرض |
| --- | --- |
| [`transcript-intelligence-v3.md`](./transcript-intelligence-v3.md) | يشرح مراجعة النص المفرّغ والبحث المؤقّت وروابط المصادر والاقتراحات التحريرية. |

| `verification/` | الغرض |
| --- | --- |
| [`transcript-browser-results.json`](../verification/transcript-browser-results.json) | يوثّق 41 فحصاً في المتصفح للتنقل في النص المفرّغ والمقتطفات المقتبسة ومراجعة التوصيات. |
| [`transcript-browser-smoke.mjs`](../verification/transcript-browser-smoke.mjs) | يختبر التنقل في النص المفرّغ والمقتطفات المقتبسة ومراجعة التوصيات في المتصفح. |
| [`transcript-state.test.ts`](../verification/transcript-state.test.ts) | يختبر البحث عن العبارات المحاذية وروابط النص المفرّغ والطوابع الزمنية للتسجيلات الطويلة. |

<a id="narrative-structure"></a>
## البنية السردية (Narrative Structure)

**18 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/story/narrative-structure/+page.svelte`](../src/routes/pre-production/story/narrative-structure/+page.svelte) | يفتح مساحة عمل المخطط السردي وتبعيات النبضات السردية. |

| `src/lib/narrative/` | الغرض |
| --- | --- |
| [`catalog.ts`](../src/lib/narrative/catalog.ts) | يطابق مراسي مصادر القصة ويسرد أدوار المجلس والمهارات والإرشادات السردية. |
| [`domain.ts`](../src/lib/narrative/domain.ts) | يتحقق من تبعيات النبضات السردية، ويعاين المقترحات التحريرية، ويسجل التغييرات القابلة للتراجع في القصة. |
| [`fixtures.ts`](../src/lib/narrative/fixtures.ts) | ينشئ نماذج سردية تتضمن مراسي مصادر وروابط بين النبضات السردية. |
| [`models.ts`](../src/lib/narrative/models.ts) | يعرّف النبضات السردية ومراسي المصادر والتبعيات والمقترحات التحريرية وسجل التعديلات. |
| [`narrative.css`](../src/lib/narrative/narrative.css) | ينسّق لوحات السرد وعروض المقارنة وإرشادات أُطُر العمل وفاحص النبضات السردية. |
| [`narrative.state.svelte.ts`](../src/lib/narrative/narrative.state.svelte.ts) | ينسّق اختيار النبضات السردية وتعديلات القصة وفحص المصادر والمقترحات ومربعات حوار التسليم. |

| `src/lib/components/pre-production/narrative/` | الغرض |
| --- | --- |
| [`BeatInspector.svelte`](../src/lib/components/pre-production/narrative/BeatInspector.svelte) | يشرح مصادر النبضة السردية المحددة وخيوطها وعلاقاتها وخيارات تسليمها للمراحل اللاحقة. |
| [`DigitalTwin.svelte`](../src/lib/components/pre-production/narrative/DigitalTwin.svelte) | يقارن ترتيب المصدر بالترتيب السردي عبر مسارات قابلة للتنقل وروابط التمهيد والنتيجة. |
| [`NarrativeDialogs.svelte`](../src/lib/components/pre-production/narrative/NarrativeDialogs.svelte) | يتعامل مع تعديلات النبضات السردية وإرفاق المصادر وتغييرات التبعيات والوعود ومراجعات المقترحات. |
| [`NarrativeWorkspace.svelte`](../src/lib/components/pre-production/narrative/NarrativeWorkspace.svelte) | ينسّق أُطُر العمل السردية واختيار المشروع وطرق عرض مساحة العمل وسجل التحرير. |
| [`Relationships.svelte`](../src/lib/components/pre-production/narrative/Relationships.svelte) | يعرض بصرياً تبعيات النبضات السردية وعلاقات التمهيد والنتيجة ومنحنيات توضيحية للتوتر والوضوح. |
| [`StoryCouncil.svelte`](../src/lib/components/pre-production/narrative/StoryCouncil.svelte) | يعرض توصيات المختصين في القصة ويفتح المقترحات للمراجعة أو التسليم. |
| [`StoryOutline.svelte`](../src/lib/components/pre-production/narrative/StoryOutline.svelte) | يبحث عن النبضات السردية ويحددها ضمن مخطط القصة ويضيف مسودات. |

| `docs/` | الغرض |
| --- | --- |
| [`narrative-structure-v4.md`](./narrative-structure-v4.md) | يصف الترتيب السردي وتبعيات النبضات السردية والأدلة الداعمة والتغييرات المقترحة. |

| `verification/` | الغرض |
| --- | --- |
| [`narrative-browser-results.json`](../verification/narrative-browser-results.json) | يوثّق 53 فحصاً في المتصفح للتنقل بين النبضات السردية والمراجع المفقودة ومراجعة الجاهزية. |
| [`narrative-browser-smoke.mjs`](../verification/narrative-browser-smoke.mjs) | يختبر التنقل بين النبضات السردية والمراجع المفقودة ومراجعة الجاهزية في المتصفح. |
| [`narrative-state.test.ts`](../verification/narrative-state.test.ts) | يختبر ترتيب النبضات السردية ومراجع الادعاءات والتحقق من مخططات القصص الأكبر حجماً. |

<a id="key-moments"></a>
## اللحظات المهمة (Key Moments)

**21 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/story/key-moments/+page.svelte`](../src/routes/pre-production/story/key-moments/+page.svelte) | يفتح Key Moments لمراجعة اللحظات المصدرية واختيارها. |

| `src/lib/key-moments/` | الغرض |
| --- | --- |
| [`domain.ts`](../src/lib/key-moments/domain.ts) | يتحقق من نطاقات المصدر وقرارات المراجعة، ويقارن اللحظات، ويرتّب مسارات الخط الزمني. |
| [`fixtures.ts`](../src/lib/key-moments/fixtures.ts) | ينشئ مجموعات لحظات نموذجية تتضمن مقاطع مرشحة وسيناريوهات ومراجع مهارات. |
| [`models.ts`](../src/lib/key-moments/models.ts) | يعرّف أدوار اللحظات وحالات المراجعة والعلاقات ومساعدي عرض الوقت. |
| [`workspace.css`](../src/lib/key-moments/workspace.css) | ينسّق مكتبة اللحظات وعوامل تصفية الأدوار وبطاقة التعريف والمحفظة ولوحات المقارنة. |
| [`workspace.svelte.ts`](../src/lib/key-moments/workspace.svelte.ts) | ينسّق اختيار اللحظات والانتقال في التشغيل والتعديلات والسجل والتبديل بين المشاريع. |

| `src/lib/components/pre-production/key-moments/` | الغرض |
| --- | --- |
| [`Atlas.svelte`](../src/lib/components/pre-production/key-moments/Atlas.svelte) | يسقط اللحظات على زمن المصدر عبر مسارات قابلة للتكبير وعناصر تحكم للانتقال الزمني. |
| [`CandidateImport.svelte`](../src/lib/components/pre-production/key-moments/CandidateImport.svelte) | ينشئ لحظات مرشحة من استيرادات محاكاة أو علامات يدوية أو مقاطع محددة من النص المفرّغ. |
| [`Compare.svelte`](../src/lib/components/pre-production/key-moments/Compare.svelte) | يقارن اللحظات المرشحة حسب الاستخدام المقصود ويسجل التفضيل التحريري. |
| [`CutSandbox.svelte`](../src/lib/components/pre-production/key-moments/CutSandbox.svelte) | يختبر حدود قص بديلة ويسجل تبعات حذف لحظة معينة. |
| [`EditorialReview.svelte`](../src/lib/components/pre-production/key-moments/EditorialReview.svelte) | يجمع قرارات المراجعين وشروطهم ومبرراتهم استناداً إلى نسخ مصدر محددة. |
| [`Handoff.svelte`](../src/lib/components/pre-production/key-moments/Handoff.svelte) | يجهّز عمليات تسليم لحظات مخصصة لكل وجهة مع الملاحظات وسلسلة المصدر. |
| [`Inspector.svelte`](../src/lib/components/pre-production/key-moments/Inspector.svelte) | يعرض توصيات المختصين والمقاطع المرجعية والتغطية التحريرية عبر اللحظات. |
| [`MomentsWorkspace.svelte`](../src/lib/components/pre-production/key-moments/MomentsWorkspace.svelte) | ينسّق البحث عن اللحظات وفرزها وتحريك مؤشر التشغيل والاختيار ولوحات المراجعة. |
| [`Overview.svelte`](../src/lib/components/pre-production/key-moments/Overview.svelte) | يعرض المقاطع المحيطة والعلاقات السردية والأدلة الخاصة باللحظة المحددة. |
| [`Passport.svelte`](../src/lib/components/pre-production/key-moments/Passport.svelte) | يلخص نطاق مصدر اللحظة ودورها التحريري وحداثتها وقيود إعادة استخدامها. |
| [`Still.svelte`](../src/lib/components/pre-production/key-moments/Still.svelte) | يعرض لقطة ثابتة مرجعية مقصوصة أو بديلاً يعتمد على النص المفرّغ فقط. |

| `docs/` | الغرض |
| --- | --- |
| [`key-moments-v7.md`](./key-moments-v7.md) | يوثق اختيار اللحظات وسياق المصدر والقرارات التحريرية ومراجعة المقترحات. |

| `verification/` | الغرض |
| --- | --- |
| [`key-moments-browser-results.json`](../verification/key-moments-browser-results.json) | يوثّق 32 فحصاً في المتصفح لمعاينات اللحظات وسجل الموافقات واختيار المحفظة. |
| [`key-moments-browser-smoke.mjs`](../verification/key-moments-browser-smoke.mjs) | يختبر معاينات اللحظات وسجل الموافقات واختيار المحفظة في المتصفح. |
| [`key-moments-state.test.ts`](../verification/key-moments-state.test.ts) | يختبر حدود زمن المصدر وثبات هويات اللحظات وسلوك التراجع. |

<a id="scenes-and-topics"></a>
## المشاهد والمواضيع (Scenes and Topics)

**22 ملفاً** · [العودة إلى الفهرس](#file-index)

تقع الصفحة الحالية ضمن Story Intelligence. ولا تزال مكوناتها موجودة في مجلد Media Intelligence، بينما يعيد المسار القديم التوجيه إلى الصفحة الحالية.

| `src/routes/` | الغرض |
| --- | --- |
| [`media-intelligence/story/scenes-topics/+page.svelte`](../src/routes/media-intelligence/story/scenes-topics/+page.svelte) | يحوّل رابط Scenes & Topics القديم إلى Story Intelligence. |
| [`pre-production/story/scenes-topics/+page.svelte`](../src/routes/pre-production/story/scenes-topics/+page.svelte) | يعرض استكشاف المشاهد والمواضيع ضمن Story Intelligence. |

| `src/lib/scenes-topics/` | الغرض |
| --- | --- |
| [`catalog.ts`](../src/lib/scenes-topics/catalog.ts) | يسرد عناوين المشاهد وحدود الوسائط وإصدارات المصدر ومهارات التحليل المتاحة. |
| [`domain.ts`](../src/lib/scenes-topics/domain.ts) | يتحقق من فترات المشاهد، ويراجع روابط المواضيع، ويجهّز الفرص التحريرية للتسليم. |
| [`fixtures.ts`](../src/lib/scenes-topics/fixtures.ts) | ينشئ مشاهد نموذجية وعلاقات مواضيع مرتبطة بإصدارات مصدر معروفة. |
| [`models.ts`](../src/lib/scenes-topics/models.ts) | يعرّف فترات المشاهد واللقطات وارتباطات المواضيع والتعديلات وعمليات التسليم التحريرية. |
| [`scenes.css`](../src/lib/scenes-topics/scenes.css) | ينسّق مستكشفات المشاهد وعناصر تحكم المواضيع وصفوف السياق ومربعات حوار المستشار. |
| [`scenes.state.svelte.ts`](../src/lib/scenes-topics/scenes.state.svelte.ts) | ينسّق اختيار المشاهد والمواضيع وتعديلات الفرص والتوصيات واعتماد التسليم. |

| `src/lib/components/media-intelligence/scenes-topics/` | الغرض |
| --- | --- |
| [`OpportunityPanel.svelte`](../src/lib/components/media-intelligence/scenes-topics/OpportunityPanel.svelte) | يبني مقترحات فرص محتوى مصنّفة انطلاقاً من المشهد المحدد. |
| [`ReferenceList.svelte`](../src/lib/components/media-intelligence/scenes-topics/ReferenceList.svelte) | يزيل تكرار مراجع المشاهد ويضع علامات على المصادر غير المتاحة للمراجعة. |
| [`SceneExplorer.svelte`](../src/lib/components/media-intelligence/scenes-topics/SceneExplorer.svelte) | يبحث عن المشاهد ويفرزها ويصفيها حسب الموضوع. |
| [`SceneInspector.svelte`](../src/lib/components/media-intelligence/scenes-topics/SceneInspector.svelte) | يعرض ملاحظات المشهد المحدد ومواضع ورود المواضيع والمراجع المرتبطة. |
| [`ScenesAdvisor.svelte`](../src/lib/components/media-intelligence/scenes-topics/ScenesAdvisor.svelte) | يعرض توصيات المشاهد جنباً إلى جنب مع سياق المصدر وعناصر المراجعة. |
| [`ScenesDialogs.svelte`](../src/lib/components/media-intelligence/scenes-topics/ScenesDialogs.svelte) | يتعامل مع تعديلات حدود المشاهد ومراجعات التغييرات المقترحة وتوجيه الفرص. |
| [`ScenesTopicsWorkspace.svelte`](../src/lib/components/media-intelligence/scenes-topics/ScenesTopicsWorkspace.svelte) | يزامن مستكشفات المشاهد والمواضيع واختيار الخط الزمني والتنقل عبر لوحة المفاتيح. |
| [`SceneTopicMatrix.svelte`](../src/lib/components/media-intelligence/scenes-topics/SceneTopicMatrix.svelte) | يدعم التنقل عبر لوحة المفاتيح بين تقاطعات المشاهد والمواضيع. |
| [`SceneTopicTimeline.svelte`](../src/lib/components/media-intelligence/scenes-topics/SceneTopicTimeline.svelte) | يعرض حدود مشاهد قابلة للتكبير ومواضع ورود المواضيع وموجة صوتية نموذجية. |
| [`TopicExplorer.svelte`](../src/lib/components/media-intelligence/scenes-topics/TopicExplorer.svelte) | يعثر على المواضيع بالاسم أو الاسم البديل ويصفيها حسب الفئة. |

| `docs/` | الغرض |
| --- | --- |
| [`scenes-topics-v3.1.md`](./scenes-topics-v3.1.md) | يشرح المشاهد والمواضيع المترابطة وتغطية النص المفرّغ والمقترحات التحريرية. |

| `verification/` | الغرض |
| --- | --- |
| [`scenes-browser-results.json`](../verification/scenes-browser-results.json) | يوثّق 52 فحصاً في المتصفح لاختيار المشاهد وتكبير الخط الزمني وتوصيات المستشار. |
| [`scenes-browser-smoke.mjs`](../verification/scenes-browser-smoke.mjs) | يختبر اختيار المشاهد وتكبير الخط الزمني وتوصيات المستشار في المتصفح. |
| [`scenes-state.test.ts`](../verification/scenes-state.test.ts) | يختبر هويات المشاهد وتداخل الفترات والمشاريع الفارغة ومصفوفات المواضيع الكبيرة. |

<a id="teaching-flow"></a>
## التسلسل التعليمي (Teaching Flow)

**22 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/story/teaching-flow/+page.svelte`](../src/routes/pre-production/story/teaching-flow/+page.svelte) | ينسّق أهداف التعلم وخرائط المتطلبات المسبقة وفحوصات الفهم وعمليات التسليم التعليمية. |

| `src/lib/teaching-flow/` | الغرض |
| --- | --- |
| [`domain.ts`](../src/lib/teaching-flow/domain.ts) | يرتّب الوحدات التعليمية، ويتحقق من عوائق التعلم، ويراجع المقترحات وعمليات التسليم. |
| [`editors.ts`](../src/lib/teaching-flow/editors.ts) | يستخلص الوحدات التعليمية والأهداف والتبعيات والفحوصات القابلة للتحرير من مسودة. |
| [`fixtures.ts`](../src/lib/teaching-flow/fixtures.ts) | ينشئ مسارات تعليمية نموذجية ومراجع مهارات وقرارات وأمثلة تسليم. |
| [`models.ts`](../src/lib/teaching-flow/models.ts) | يعرّف الوحدات التعليمية وأهداف التعلم والمتطلبات المسبقة والتقييمات وحالات المراجعة. |
| [`workspace.css`](../src/lib/teaching-flow/workspace.css) | ينسّق لوحات المسار التعليمي ونماذج التحرير وعناصر التحكم في المراجعة والفحص على الجوال. |
| [`workspace.svelte.ts`](../src/lib/teaching-flow/workspace.svelte.ts) | يحفظ تعديلات المسودة وسجل التراجع بشكل منفصل لكل جلسة تعليمية. |

| `src/lib/components/pre-production/teaching-flow/` | الغرض |
| --- | --- |
| [`Choices.svelte`](../src/lib/components/pre-production/teaching-flow/Choices.svelte) | يعرض عنصر اختيار مُسمّى لربط السجلات التعليمية. |
| [`CompareLab.svelte`](../src/lib/components/pre-production/teaching-flow/CompareLab.svelte) | يقارن التسلسلات التعليمية البديلة ويسجل الترتيب المفضل للمنتِج. |
| [`Editor.svelte`](../src/lib/components/pre-production/teaching-flow/Editor.svelte) | يحرّر الوحدات التعليمية والأهداف والشروحات المرئية ومراسي المصادر وأنشطة التعلم. |
| [`Inspector.svelte`](../src/lib/components/pre-production/teaching-flow/Inspector.svelte) | يلخص أهداف الوحدة التعليمية والمفاهيم المسبقة والتوقيت وحالة المراجعة. |
| [`Journey.svelte`](../src/lib/components/pre-production/teaching-flow/Journey.svelte) | يرتّب الوحدات التعليمية حسب وقت التقديم المخطط ويبرز المتطلبات المسبقة المفقودة. |
| [`Knowledge.svelte`](../src/lib/components/pre-production/teaching-flow/Knowledge.svelte) | يعرض بصرياً علاقات المتطلبات المسبقة ويقارن كثافة المعلومات عبر الوحدات التعليمية. |
| [`Objectives.svelte`](../src/lib/components/pre-production/teaching-flow/Objectives.svelte) | يربط مخرجات التعلم بالوحدات والفحوصات ويدعم إعادة ترتيب الأهداف. |
| [`Panel.svelte`](../src/lib/components/pre-production/teaching-flow/Panel.svelte) | يوفّر تخطيط اللوحة القابل لإعادة الاستخدام لأقسام منصة العمل التعليمية وعناصر تحكمها. |
| [`Planning.svelte`](../src/lib/components/pre-production/teaching-flow/Planning.svelte) | ينظّم تعليقات المفاهيم الخاطئة وفحوصات الفهم وأنشطة نقل المعرفة للمراجعة. |
| [`ReviewControls.svelte`](../src/lib/components/pre-production/teaching-flow/ReviewControls.svelte) | يجمع مبررات المراجعة ويفرض فحوصات الاعتماد ويعيد التحقق من مراجع المصدر. |
| [`ReviewDesk.svelte`](../src/lib/components/pre-production/teaching-flow/ReviewDesk.svelte) | يراجع المقترحات التعليمية ويوجه التغييرات المعتمدة إلى مساحات عملها المقصودة. |

| `docs/` | الغرض |
| --- | --- |
| [`teaching-flow-v4.md`](./teaching-flow-v4.md) | يوثق أهداف التعلم والمتطلبات المسبقة للمفاهيم والإيقاع وفحوصات الفهم. |

| `verification/` | الغرض |
| --- | --- |
| [`teaching-flow-browser-results.json`](../verification/teaching-flow-browser-results.json) | يوثّق 39 فحصاً في المتصفح لمراجعة المتطلبات المسبقة وإعادة الترتيب عبر لوحة المفاتيح وتفاصيل المهارات. |
| [`teaching-flow-browser-smoke.mjs`](../verification/teaching-flow-browser-smoke.mjs) | يختبر مراجعة المتطلبات المسبقة وإعادة الترتيب عبر لوحة المفاتيح وتفاصيل المهارات في المتصفح. |
| [`teaching-flow-state.test.ts`](../verification/teaching-flow-state.test.ts) | يختبر مدة المراحل وتغطية أهداف التعلم والعناصر المرئية غير المتاحة. |

<a id="story-diagnostics"></a>
## تشخيص القصة (Story Diagnostics)

**19 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/story/story-diagnostics/+page.svelte`](../src/routes/pre-production/story/story-diagnostics/+page.svelte) | يفتح مساحة عمل التشخيص التحريري ومراجعة الإصلاحات. |

| `src/lib/story-diagnostics/` | الغرض |
| --- | --- |
| [`adapters.ts`](../src/lib/story-diagnostics/adapters.ts) | يطابق مهارات التشخيص، ويستورد النتائج المرشحة، ويصدّر تقارير مراجعة الجودة. |
| [`domain.ts`](../src/lib/story-diagnostics/domain.ts) | يدير النتائج التشخيصية ومحاكاة الإصلاحات ولقطات المراجعة وعمليات التسليم التحريرية. |
| [`fixtures.ts`](../src/lib/story-diagnostics/fixtures.ts) | ينشئ نتائج نموذجية وخيارات إصلاح للنصوص المكررة والروابط السببية المفقودة. |
| [`models.ts`](../src/lib/story-diagnostics/models.ts) | يعرّف فئات المشكلات ومستويات الخطورة وقرارات المراجعة واستراتيجيات الإصلاح. |
| [`rules.ts`](../src/lib/story-diagnostics/rules.ts) | يطبق قواعد التشخيص على لقطات القصة ويتحقق من مقترحات الإصلاح بحثاً عن المراجع القديمة. |
| [`workspace.css`](../src/lib/story-diagnostics/workspace.css) | ينسّق قائمة انتظار النتائج ومقارنات الإصلاح والإيصالات والفاحص. |
| [`workspace.svelte.ts`](../src/lib/story-diagnostics/workspace.svelte.ts) | يدير اختيار النتائج والتبديل بين المشاريع ومسودات الإصلاح وسجل المراجعة. |

| `src/lib/components/pre-production/story-diagnostics/` | الغرض |
| --- | --- |
| [`Analysis.svelte`](../src/lib/components/pre-production/story-diagnostics/Analysis.svelte) | يقارن الأسباب المحتملة والأدلة الداعمة والتأثيرات اللاحقة واستراتيجيات الإصلاح. |
| [`Dialog.svelte`](../src/lib/components/pre-production/story-diagnostics/Dialog.svelte) | يجمع القرارات التشخيصية ومقترحات الإصلاح وعمليات البيئة التجريبية وتفاصيل التسليم. |
| [`Evidence.svelte`](../src/lib/components/pre-production/story-diagnostics/Evidence.svelte) | يعرض المقطع المصدري المُعلَّم والسياق المحيط والفرضية التشخيصية. |
| [`Inspector.svelte`](../src/lib/components/pre-production/story-diagnostics/Inspector.svelte) | يعرض مستوى الخطورة والحداثة ومسؤولية المراجعة والإجراءات التحريرية لنتيجة معينة. |
| [`Queue.svelte`](../src/lib/components/pre-production/story-diagnostics/Queue.svelte) | يرتّب النتائج التشخيصية ويدعم التنقل ضمن قائمة انتظار المراجعة. |
| [`Records.svelte`](../src/lib/components/pre-production/story-diagnostics/Records.svelte) | يتتبع التراجعات والمشكلات المؤجلة والتحقق من الإصلاحات ومراجع مهارات التشخيص. |
| [`Workspace.svelte`](../src/lib/components/pre-production/story-diagnostics/Workspace.svelte) | ينسّق مشاريع التشخيص وتعديلات المصدر وعوامل التصفية والنتيجة المحددة. |

| `docs/` | الغرض |
| --- | --- |
| [`story-diagnostics-v6.md`](./story-diagnostics-v6.md) | يوثق النتائج التحريرية والأسباب الجذرية والإصلاحات المقترحة وسجلات التحقق. |

| `verification/` | الغرض |
| --- | --- |
| [`story-diagnostics-browser-results.json`](../verification/story-diagnostics-browser-results.json) | يوثّق 41 فحصاً في المتصفح للتنقل بين النتائج ومقترحات الإصلاح وعمليات التسليم غير المرسلة. |
| [`story-diagnostics-browser-smoke.mjs`](../verification/story-diagnostics-browser-smoke.mjs) | يختبر التنقل بين النتائج ومقترحات الإصلاح وعمليات التسليم غير المرسلة في المتصفح. |
| [`story-diagnostics-state.test.ts`](../verification/story-diagnostics-state.test.ts) | يختبر التوصيات المخصصة لكل نتيجة واستقلالية سجل المراجعة ومحتوى تصدير التشخيص. |

<a id="compare-versions"></a>
## مقارنة النسخ (Compare Versions)

**18 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/story/compare-versions/+page.svelte`](../src/routes/pre-production/story/compare-versions/+page.svelte) | يفتح مساحة عمل مقارنة التعديلات السردية. |

| `src/lib/compare-versions/` | الغرض |
| --- | --- |
| [`compare.ts`](../src/lib/compare-versions/compare.ts) | يحاذي تعديلات القصة ويكتشف التغييرات في النص والمعنى والوعود السردية. |
| [`fixtures.ts`](../src/lib/compare-versions/fixtures.ts) | يوفّر تعديلات نموذجية وسجلات مصدر ومهارات مقارنة ومستشارين تحريريين. |
| [`merge.ts`](../src/lib/compare-versions/merge.ts) | يتتبع السلف المشترك للتعديلات ويقارن التغييرات المقترحة لرصد تعارضات الدمج. |
| [`models.ts`](../src/lib/compare-versions/models.ts) | يعرّف طبقات المقارنة وأدوات مساعدة لالتقاط اللقطات والتحقق من أزواج التعديلات. |
| [`review.ts`](../src/lib/compare-versions/review.ts) | يسجل قرارات المراجعة ويعالج التعارضات ويجهّز إيصالات الاعتماد. |
| [`workspace.css`](../src/lib/compare-versions/workspace.css) | ينسّق مكدس النسخ وعرض المقارنة المنقسم والفاحص ومربعات الحوار. |
| [`workspace.svelte.ts`](../src/lib/compare-versions/workspace.svelte.ts) | ينسّق اختيار التعديلات واللقطات ومراجعات الدمج والسجل وعمليات التسليم. |

| `src/lib/components/pre-production/compare-versions/` | الغرض |
| --- | --- |
| [`Canvas.svelte`](../src/lib/components/pre-production/compare-versions/Canvas.svelte) | يحاذي النسخ السردية ويتنقل بين التغييرات عبر شريط مقارنة مجمّع. |
| [`Dialog.svelte`](../src/lib/components/pre-production/compare-versions/Dialog.svelte) | يجمع أحكام المراجعة ومواءمة الكيانات وحلول الدمج واللقطات وطلبات التسليم. |
| [`Inspector.svelte`](../src/lib/components/pre-production/compare-versions/Inspector.svelte) | يشرح محاذاة التغيير المحدد والمخاطر الدلالية والمراجع الداعمة والقرار. |
| [`ReviewPanels.svelte`](../src/lib/components/pre-production/compare-versions/ReviewPanels.svelte) | يسرد قرارات التغييرات والتحولات المحتملة في المعنى والمراجع اللاحقة المتأثرة. |
| [`VersionStack.svelte`](../src/lib/components/pre-production/compare-versions/VersionStack.svelte) | يصفي اللقطات المحفوظة ويختار النسخة الأساسية والنسخة المرشحة للمقارنة. |
| [`Workspace.svelte`](../src/lib/components/pre-production/compare-versions/Workspace.svelte) | ينسّق مشاريع المقارنة والمراجعة المعمّاة وعوامل تصفية التغييرات وترتيب السجل. |

| `docs/` | الغرض |
| --- | --- |
| [`compare-versions-v5.md`](./compare-versions-v5.md) | يشرح مقارنة اللقطات وتغييرات المعنى ومراجعة التعارضات والاعتماد الانتقائي. |

| `verification/` | الغرض |
| --- | --- |
| [`compare-versions-browser-results.json`](../verification/compare-versions-browser-results.json) | يوثّق 39 فحصاً في المتصفح للعروض المنقسمة والفروقات الموحدة والتبديل بين الفروع. |
| [`compare-versions-browser-smoke.mjs`](../verification/compare-versions-browser-smoke.mjs) | يختبر العروض المنقسمة والفروقات الموحدة والتبديل بين الفروع في المتصفح. |
| [`compare-versions-state.test.ts`](../verification/compare-versions-state.test.ts) | يختبر ثبات اللقطات وتوافق التعديلات واستقلالية قرارات الاعتماد. |

<a id="script"></a>
## السيناريو (Script)

**20 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/script/+page.svelte`](../src/routes/pre-production/script/+page.svelte) | يفتح محرر السيناريو وأدوات المراجعة السياقية التابعة له. |

| `src/lib/script/` | الغرض |
| --- | --- |
| [`editing.ts`](../src/lib/script/editing.ts) | يعيد ترتيب كتل السيناريو ويقسّمها، ويعالج مقترحات إعادة الصياغة ويجهّز عمليات التسليم. |
| [`fixtures.ts`](../src/lib/script/fixtures.ts) | يبني نصوص سيناريو نموذجية ويقترح إعادة صياغات لأهداف تحريرية محددة. |
| [`integrity.ts`](../src/lib/script/integrity.ts) | يقدّر وقت القراءة، ويتحقق من المعنى ويحدّث مراسي المصادر بعد التعديلات. |
| [`models.ts`](../src/lib/script/models.ts) | يعرّف كتل السيناريو وإشارات الإنتاج وحالات المراجعة ومساعدات لقطات المراجعة. |
| [`workspace.css`](../src/lib/script/workspace.css) | ينسّق مساحة الكتابة وعناصر التحكم بالإشارات وتحذيرات المراجعة وفاحص السياق. |
| [`workspace.svelte.ts`](../src/lib/script/workspace.svelte.ts) | يدير تحديد السيناريو والتعديلات وطلبات إعادة الصياغة والمراجعات المحفوظة والتبديل بين المشاريع. |

| `src/lib/components/pre-production/script/` | الغرض |
| --- | --- |
| [`AuthoringForm.svelte`](../src/lib/components/pre-production/script/AuthoringForm.svelte) | يحرّر أقسام السيناريو وأنواع الكتل والمتحدثين ونقاط التقسيم ومسودات المراجعة. |
| [`Canvas.svelte`](../src/lib/components/pre-production/script/Canvas.svelte) | يدعم تحرير السيناريو المعتمد على الكتل وتحديد المقاطع والتنقل بلوحة المفاتيح والتراجع. |
| [`Dialog.svelte`](../src/lib/components/pre-production/script/Dialog.svelte) | يوجّه حوارات السيناريو إلى عناصر التحكم بالتأليف أو التحرير أو الإنتاج أو الفحص. |
| [`EditorialForm.svelte`](../src/lib/components/pre-production/script/EditorialForm.svelte) | يراجع إعادة الصياغات المقترحة ومراسي الأدلة والقرارات التحريرية والتعليقات. |
| [`Inspector.svelte`](../src/lib/components/pre-production/script/Inspector.svelte) | يعرض سياق الكتلة والادعاءات المرتبطة والنبضات السردية وحالة المراجعة وتقديرات التسليم. |
| [`Navigator.svelte`](../src/lib/components/pre-production/script/Navigator.svelte) | يتنقل بين أقسام السيناريو القابلة للتوسيع والكتل مع التوقيت والبيانات الوصفية للمستند. |
| [`Panels.svelte`](../src/lib/components/pre-production/script/Panels.svelte) | يلخّص أهداف التسليم وإعادة الصياغات المقترحة وإشارات الإنتاج وتفضيلات الكتابة. |
| [`ProductionForm.svelte`](../src/lib/components/pre-production/script/ProductionForm.svelte) | يضبط توقيت السرد الصوتي والنطق وإشارات الإنتاج وتصديرات السيناريو المخصصة لكل وجهة. |
| [`Workspace.svelte`](../src/lib/components/pre-production/script/Workspace.svelte) | يدير مشاريع السيناريو وسياق السلسلة والبحث النصي واختصارات لوحة المفاتيح. |

| `docs/` | الغرض |
| --- | --- |
| [`script-intelligence-v5.md`](./script-intelligence-v5.md) | يصف تحرير الكتل وروابط الأدلة ومراجعة إعادة الصياغة وإشارات الإنتاج. |

| `verification/` | الغرض |
| --- | --- |
| [`script-browser-results.json`](../verification/script-browser-results.json) | يسجّل 41 فحصاً للمتصفح خاصة بتحرير المقاطع والكتل المعاد ترتيبها وعمليات التسليم الخاصة بكل مراجعة. |
| [`script-browser-smoke.mjs`](../verification/script-browser-smoke.mjs) | يختبر تحرير المقاطع والكتل المعاد ترتيبها وعمليات التسليم الخاصة بكل مراجعة في المتصفح. |
| [`script-state.test.ts`](../verification/script-state.test.ts) | يختبر المستندات ثنائية اللغة والمراجعات المجمّدة ومعالجة إعادة الصياغة ومراجع مهارات الكتابة. |

<a id="storyboard"></a>
## لوحة القصة المصوّرة (Storyboard)

**21 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/storyboard/+page.svelte`](../src/routes/pre-production/storyboard/+page.svelte) | يفتح محرر التسلسل البصري ولوحات Storyboard. |

| `src/lib/storyboard/` | الغرض |
| --- | --- |
| [`fixtures.ts`](../src/lib/storyboard/fixtures.ts) | يوفّر مشاريع Storyboard نموذجية وتسلسلات لوحات ومهارات تخطيط بصري. |
| [`models.ts`](../src/lib/storyboard/models.ts) | يعرّف المعالجات البصرية وحالات المراجعة والانتقالات ومساعدات البحث عن اللوحات. |
| [`planning.ts`](../src/lib/storyboard/planning.ts) | يحسب تغطية الخط الزمني ويتحقق من الاستمرارية ويجهّز عمليات تسليم Storyboard المراجَعة. |
| [`workspace.css`](../src/lib/storyboard/workspace.css) | ينسّق طرق عرض Storyboard ومراجع اللوحات والرسومات التخطيطية وسجل الأصول. |
| [`workspace.svelte.ts`](../src/lib/storyboard/workspace.svelte.ts) | ينسّق تحديد اللوحات وتعديلات التسلسل وتغييرات المصادر واللقطات المرجعية واستيراد الملفات. |

| `src/lib/components/pre-production/storyboard/` | الغرض |
| --- | --- |
| [`Canvas.svelte`](../src/lib/components/pre-production/storyboard/Canvas.svelte) | يعرض لوحات التسلسل مع إمكانية تعديل الحجم والتنقل بين الإطارات وإعادة الترتيب بالسحب. |
| [`Dialog.svelte`](../src/lib/components/pre-production/storyboard/Dialog.svelte) | يفتح نماذج تحرير Storyboard والرسم التخطيطي والفحص والمراجعة والتسليم. |
| [`EditForm.svelte`](../src/lib/components/pre-production/storyboard/EditForm.svelte) | يحرّر التسلسلات وهدف الكاميرا وتوقيت اللوحات والمراجع البصرية ومراسي السيناريو. |
| [`Frame.svelte`](../src/lib/components/pre-production/storyboard/Frame.svelte) | يعرض الصور المرجعية والصور المستوردة والرسومات التوضيحية داخل لوحات Storyboard. |
| [`Inspector.svelte`](../src/lib/components/pre-production/storyboard/Inspector.svelte) | يعرض تكوين اللوحة المحددة وحركتها وروابط السيناريو ومتطلبات الإنتاج. |
| [`Navigator.svelte`](../src/lib/components/pre-production/storyboard/Navigator.svelte) | يسرد التسلسلات مع صور المعاينة وعدد الإطارات والمدد الزمنية والتحذيرات غير المحلولة. |
| [`ProductionForm.svelte`](../src/lib/components/pre-production/storyboard/ProductionForm.svelte) | يقارن البدائل البصرية ويدير اللقطات المرجعية ويجهّز بيانات تسليم Storyboard. |
| [`ReviewForm.svelte`](../src/lib/components/pre-production/storyboard/ReviewForm.svelte) | يراجع الادعاءات البصرية والحقوق والاستمرارية وتغييرات السيناريو وجاهزية المواد. |
| [`Sketch.svelte`](../src/lib/components/pre-production/storyboard/Sketch.svelte) | يوفّر أدلة التكوين وأدوات وضع التعليقات التوضيحية للرسم التخطيطي والتراجع عنها. |
| [`Strip.svelte`](../src/lib/components/pre-production/storyboard/Strip.svelte) | يعاين تسلسل Storyboard الموقّت مع التحكم بسرعة التشغيل والتنقل بين العلامات. |
| [`Workspace.svelte`](../src/lib/components/pre-production/storyboard/Workspace.svelte) | ينسّق مشاريع Storyboard وتحديد الإطارات ومرشّحات الوسائط وسجل التحرير. |

| `docs/` | الغرض |
| --- | --- |
| [`storyboard-intelligence-v5.md`](./storyboard-intelligence-v5.md) | يصف تخطيط اللوحات والاستمرارية والتغطية البصرية وعمليات التسليم للمراحل اللاحقة. |

| `verification/` | الغرض |
| --- | --- |
| [`storyboard-browser-results.json`](../verification/storyboard-browser-results.json) | يسجّل 50 فحصاً للمتصفح خاصة بالتمرير الزمني للأنيماتيك وتحديد الإطارات وتغييرات الموجز. |
| [`storyboard-browser-smoke.mjs`](../verification/storyboard-browser-smoke.mjs) | يختبر التمرير الزمني للأنيماتيك وتحديد الإطارات وتغييرات الموجز في المتصفح. |
| [`storyboard-state.test.ts`](../verification/storyboard-state.test.ts) | يختبر هوية اللوحات وتحديثات الأدلة وربط مهارات Storyboard. |

<a id="shot-list"></a>
## قائمة اللقطات (Shot List)

**23 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/shot-list/+page.svelte`](../src/routes/pre-production/shot-list/+page.svelte) | يفتح مساحة عمل تخطيط اللقطات والتغطية والتنفيذ. |

| `src/lib/shot-list/` | الغرض |
| --- | --- |
| [`adapters.ts`](../src/lib/shot-list/adapters.ts) | يطابق مهارات التخطيط مع مقترحات اللقطات ويعالج المراجع البصرية الواردة. |
| [`commands.ts`](../src/lib/shot-list/commands.ts) | ينشئ اللقطات وينسخها ويعيد ترتيبها ويعدّلها جماعياً مع تتبّع إيصالات التنفيذ. |
| [`fixtures.ts`](../src/lib/shot-list/fixtures.ts) | ينشئ أمثلة لمواصفات اللقطات وتعيينات الإعداد وأساليب التنفيذ البديلة. |
| [`models.ts`](../src/lib/shot-list/models.ts) | يعرّف أساليب التصوير والمتطلبات وحقول الإعداد ومساعدات لقطات المراجعة. |
| [`production.ts`](../src/lib/shot-list/production.ts) | يتتبّع تغييرات المصادر وقرارات الإنتاج ويجهّز عمليات تسليم اللقطات للتصدير. |
| [`validation.ts`](../src/lib/shot-list/validation.ts) | يتحقق من اعتماديات اللقطات ويقيس التغطية ويقترح مجموعات الإعداد وترتيب التنفيذ. |
| [`workspace.css`](../src/lib/shot-list/workspace.css) | ينسّق جدول اللقطات وطرق العرض المجمّعة ونماذج التحرير والفاحص. |
| [`workspace.svelte.ts`](../src/lib/shot-list/workspace.svelte.ts) | يدير استيراد اللقطات وتحديدها وإعادة ترتيبها ونقاط حفظ المراجعات واستعادتها. |

| `src/lib/components/pre-production/shot-list/` | الغرض |
| --- | --- |
| [`Dialog.svelte`](../src/lib/components/pre-production/shot-list/Dialog.svelte) | يعرض نماذج تخطيط اللقطات مع رقم المسودة النشطة وملاحظات التحقق. |
| [`EditForm.svelte`](../src/lib/components/pre-production/shot-list/EditForm.svelte) | ينشئ اللقطات ومتطلبات الإنتاج وروابط المصادر وتعيينات التغطية ويعدّلها جماعياً. |
| [`ExecutionTable.svelte`](../src/lib/components/pre-production/shot-list/ExecutionTable.svelte) | يفرز سجلات اللقطات ويدعم التعديلات المضمّنة والتحديد والنسخ وإعادة الترتيب. |
| [`Handoff.svelte`](../src/lib/components/pre-production/shot-list/Handoff.svelte) | يقارن لقطات خطة التصوير ويجهّز عمليات التسليم بصيغة التصدير المحددة. |
| [`Inspector.svelte`](../src/lib/components/pre-production/shot-list/Inspector.svelte) | يعرض الهدف البصري وأسلوب التنفيذ والإعداد ومراجع المصادر والمتطلبات التقنية. |
| [`Lens.svelte`](../src/lib/components/pre-production/shot-list/Lens.svelte) | يجمّع اللقطات حسب الإعداد ويعرض التغطية وجاهزية التنفيذ. |
| [`Navigator.svelte`](../src/lib/components/pre-production/shot-list/Navigator.svelte) | يصفّي المشاهد ويلخّص عدد لقطاتها ومددها المخطط لها والعوائق. |
| [`Planning.svelte`](../src/lib/components/pre-production/shot-list/Planning.svelte) | يخطّط ترتيب الإعدادات ويقارن بدائل التنفيذ ويستورد عمليات تسليم Storyboard. |
| [`Review.svelte`](../src/lib/components/pre-production/shot-list/Review.svelte) | يراجع متطلبات التغطية وتغييرات المصادر والقرارات التحريرية ونتائج التنفيذ. |
| [`Workspace.svelte`](../src/lib/components/pre-production/shot-list/Workspace.svelte) | ينسّق مشاريع اللقطات والمرشّحات وطرق عرض التخطيط واختصارات لوحة المفاتيح وسجل التحرير. |

| `docs/` | الغرض |
| --- | --- |
| [`shot-list-intelligence-v5.md`](./shot-list-intelligence-v5.md) | يوثّق مواصفات اللقطات وفحوصات التغطية ومجموعات الإعداد وعمليات تسليم الإنتاج. |

| `verification/` | الغرض |
| --- | --- |
| [`shot-list-browser-results.json`](../verification/shot-list-browser-results.json) | يسجّل 41 فحصاً للمتصفح خاصة بتحديد اللقطات والموافقة التحريرية ومساعدة التخطيط. |
| [`shot-list-browser-smoke.mjs`](../verification/shot-list-browser-smoke.mjs) | يختبر تحديد اللقطات والموافقة التحريرية ومساعدة التخطيط في المتصفح. |
| [`shot-list-state.test.ts`](../verification/shot-list-state.test.ts) | يختبر أعداد اللقطات ومراجع المصادر وتغييرات المسار وجهد التنفيذ. |

<a id="blueprint"></a>
## المخطط (Blueprint)

**22 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/production-plan/blueprint/+page.svelte`](../src/routes/pre-production/production-plan/blueprint/+page.svelte) | يفتح مساحة عمل متطلبات الإنتاج وعقود التسليمات. |

| `src/lib/blueprint/` | الغرض |
| --- | --- |
| [`analysis.ts`](../src/lib/blueprint/analysis.ts) | يكتشف حلقات اعتماد المتطلبات وتغييرات المصادر والتعارضات والتأثيرات اللاحقة في خطة الإنتاج. |
| [`compiler.ts`](../src/lib/blueprint/compiler.ts) | يجمّع متطلبات الإنتاج في بيانات تسليمات جاهزة للتصدير والتسليم. |
| [`fixtures.ts`](../src/lib/blueprint/fixtures.ts) | يبني مخطط إنتاج نموذجياً باستخدام بيانات قائمة اللقطات المرتبطة. |
| [`handoff.ts`](../src/lib/blueprint/handoff.ts) | يحلّل عمليات تسليم اللقطات الواردة ويتحقق من مطابقتها للخطة الحالية. |
| [`models.ts`](../src/lib/blueprint/models.ts) | يعرّف متطلبات الإنتاج والتسليمات والعلاقات ومساعدات التنقل داخل المخطط. |
| [`repository.ts`](../src/lib/blueprint/repository.ts) | يدير تعديلات الخطة وروابط المصادر ومعايير القبول والافتراضات وقرارات المراجعة. |
| [`skills.ts`](../src/lib/blueprint/skills.ts) | يربط المهارات المسجّلة بنصائح المخطط ومقترحات التسليمات النموذجية. |
| [`workspace.css`](../src/lib/blueprint/workspace.css) | ينسّق التنقل في المخطط ولوحات المتطلبات ونماذج التحرير والحوارات. |
| [`workspace.svelte.ts`](../src/lib/blueprint/workspace.svelte.ts) | يدير تصفية المخطط والتحديد والتبديل بين المشاريع والمزامنة والتراجع. |

| `src/lib/components/pre-production/blueprint/` | الغرض |
| --- | --- |
| [`Canvas.svelte`](../src/lib/components/pre-production/blueprint/Canvas.svelte) | يرسم مخطط تتبّع الإنتاج مع سجلات قابلة للتحديد وعناصر تحكم بالتكبير وإعادة الضبط. |
| [`Contract.svelte`](../src/lib/components/pre-production/blueprint/Contract.svelte) | يجمّع حزم العمل ويعاين عقود الوجهات وينزّل بيانات التسليم. |
| [`Diagnostics.svelte`](../src/lib/components/pre-production/blueprint/Diagnostics.svelte) | يتتبّع الافتراضات ويقارن لقطات المخطط ويراجع تأثير المصادر المتغيرة. |
| [`Dialog.svelte`](../src/lib/components/pre-production/blueprint/Dialog.svelte) | يحيط نماذج المخطط برقم المراجعة النشطة وأخطاء التحقق وعناصر الإغلاق. |
| [`Editor.svelte`](../src/lib/components/pre-production/blueprint/Editor.svelte) | يحرّر المتطلبات والحزم والتسليمات والعلاقات ومعايير القبول. |
| [`Inspector.svelte`](../src/lib/components/pre-production/blueprint/Inspector.svelte) | يعرض غرض السجل المحدد ومراجعات المصادر والتزامات الإنتاج المرتبطة به. |
| [`Matrix.svelte`](../src/lib/components/pre-production/blueprint/Matrix.svelte) | يفرز سجلات المخطط ويدعم تحديد الأعمدة والوسم الجماعي وتحرير العناوين مضمّناً. |
| [`Workspace.svelte`](../src/lib/components/pre-production/blueprint/Workspace.svelte) | ينسّق تحديد المشروع والبحث ومجموعات السجلات وسجل التحرير وطرق عرض المخطط. |

| `docs/` | الغرض |
| --- | --- |
| [`production-blueprint-v6.md`](./production-blueprint-v6.md) | يوضح متطلبات الإنتاج وحزم العمل وعقود التسليمات وفحوصات التغطية. |

| `verification/` | الغرض |
| --- | --- |
| [`blueprint-browser-results.json`](../verification/blueprint-browser-results.json) | يسجّل 33 فحصاً للمتصفح خاصة بتحرير المتطلبات واستيراد المصادر وتجميع الحزم. |
| [`blueprint-browser-smoke.mjs`](../verification/blueprint-browser-smoke.mjs) | يختبر تحرير المتطلبات واستيراد المصادر وتجميع الحزم في المتصفح. |
| [`blueprint-state.test.ts`](../verification/blueprint-state.test.ts) | يختبر هوية المتطلبات وتغطية العقود وحلقات اعتماد الحزم. |

<a id="runway"></a>
## الجدولة (Runway)

**21 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/production-plan/resources/+page.ts`](../src/routes/pre-production/production-plan/resources/+page.ts) | يحوّل مسار Resources القديم إلى مجدول Runway. |
| [`pre-production/production-plan/runway/+page.svelte`](../src/routes/pre-production/production-plan/runway/+page.svelte) | يفتح مساحة عمل جدول الإنتاج وتخطيط السيناريوهات. |

| `src/lib/runway/` | الغرض |
| --- | --- |
| [`analysis.ts`](../src/lib/runway/analysis.ts) | يقدّر الطاقة الاستيعابية للإنتاج ويقارن توقعات الجدول الزمني ويقترح خيارات التعافي. |
| [`calendar.ts`](../src/lib/runway/calendar.ts) | يحوّل الأوقات المحلية ويحسب المناوبات ضمن تقاويم العمل المحددة. |
| [`contracts.ts`](../src/lib/runway/contracts.ts) | يتحقق من عقود الإنتاج الواردة ويحدد التغييرات التي تؤثر على الجدول الزمني. |
| [`engine.ts`](../src/lib/runway/engine.ts) | يبني شبكة الاعتماديات ويحسب توقيتات المهام المجدولة. |
| [`fixtures.ts`](../src/lib/runway/fixtures.ts) | ينشئ موارد نموذجية وأيام عمل ومهام إنتاج من العقود. |
| [`models.ts`](../src/lib/runway/models.ts) | يعرّف مسارات الجدولة وأنواع الاعتماديات وإعدادات السيناريوهات المسبقة ومساعدات تحويل الوقت. |
| [`repository.ts`](../src/lib/runway/repository.ts) | يتتبّع مراجعات الجدول الزمني وخطوط الأساس المعتمدة وقرارات التعافي والبيانات المصدَّرة. |
| [`workspace.css`](../src/lib/runway/workspace.css) | ينسّق مساحة عمل الجدولة ولوحات المهام والمقاييس وحوارات التحرير. |
| [`workspace.svelte.ts`](../src/lib/runway/workspace.svelte.ts) | يدير جدولة المشروع والمهام والسيناريوهات والمراجعات ويربطها بمراجع Blueprint والجاهزية. |

| `src/lib/components/pre-production/runway/` | الغرض |
| --- | --- |
| [`Dialog.svelte`](../src/lib/components/pre-production/runway/Dialog.svelte) | يراجع سيناريوهات الجدول الزمني واستيراد السعة وخيارات التعافي واعتماد خطوط الأساس والتصديرات. |
| [`Dock.svelte`](../src/lib/components/pre-production/runway/Dock.svelte) | يلخّص المسارات الحرجة وتعارضات الموارد وتغييرات خط الأساس وقرارات التعافي. |
| [`Edit.svelte`](../src/lib/components/pre-production/runway/Edit.svelte) | يحرّر تقديرات المهام والتقاويم والاعتماديات والمعالم مع تأكيد التأثير على الجدول الزمني. |
| [`Gantt.svelte`](../src/lib/components/pre-production/runway/Gantt.svelte) | يعرض مهام الإنتاج في جدول UTC قابل للتكبير مع التنقل بالمؤشر ولوحة المفاتيح. |
| [`Inspector.svelte`](../src/lib/components/pre-production/runway/Inspector.svelte) | يعرض تفاصيل تواريخ المهام والجهد وقيود التقويم وهامش المرونة المتاح في الجدولة. |
| [`Workspace.svelte`](../src/lib/components/pre-production/runway/Workspace.svelte) | يعرض تخطيط وجدولة المشروع ومفتّش المهام والسيناريوهات ويُسقط الجدول المرتبط على التقويم. |

| `docs/` | الغرض |
| --- | --- |
| [`production-runway-v6.md`](./production-runway-v6.md) | يوجز قيود الجدولة وتحليل الاعتماديات ومقارنات السيناريوهات وخيارات التعافي. |

| `verification/` | الغرض |
| --- | --- |
| [`runway-browser-results.json`](../verification/runway-browser-results.json) | يسجّل 32 فحصاً للمتصفح خاصة بتحرير الجدول الزمني والتراجع والتعافي من حلقات الاعتماد. |
| [`runway-browser-smoke.mjs`](../verification/runway-browser-smoke.mjs) | يختبر تحرير الجدول الزمني والتراجع والتعافي من حلقات الاعتماد في المتصفح. |
| [`runway-state.test.ts`](../verification/runway-state.test.ts) | يختبر تقاويم العمل وانتقالات المناطق الزمنية والجدولة ومعالجة الطوارئ. |

<a id="readiness"></a>
## الجاهزية (Readiness)

**19 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`pre-production/production-plan/readiness/+page.svelte`](../src/routes/pre-production/production-plan/readiness/+page.svelte) | يفتح مساحة عمل بوابات الإنتاج والتفويض. |

| `src/lib/readiness/` | الغرض |
| --- | --- |
| [`advisors.ts`](../src/lib/readiness/advisors.ts) | يربط فحوصات الجاهزية بالمهارات المسجّلة وإرشادات المستشارين ذات الصلة. |
| [`catalog.ts`](../src/lib/readiness/catalog.ts) | يعرّف أهداف الإنتاج النموذجية وقواعد السياسات ومتطلبات Studio وسيناريوهات الأدلة. |
| [`engine.ts`](../src/lib/readiness/engine.ts) | يقيّم بوابات الجاهزية ويتحقق من الإعفاءات ويكتشف تغييرات السياسات أو الأدلة. |
| [`intake.ts`](../src/lib/readiness/intake.ts) | يستورد حزم الإنتاج ويربط أدلتها بقواعد الجاهزية. |
| [`models.ts`](../src/lib/readiness/models.ts) | يعرّف سجلات الجاهزية ومساعدات هوية الأدلة ووقت التقييم والمراجعين. |
| [`repository.ts`](../src/lib/readiness/repository.ts) | يتتبّع تقييمات البوابات ومسودات القرارات والتوقيعات والإعفاءات وتحديثات السياسات. |
| [`workspace.css`](../src/lib/readiness/workspace.css) | ينسّق التنقل بين البوابات وتفاصيل القرارات وإجراءات العوائق وحوارات المراجعة. |
| [`workspace.svelte.ts`](../src/lib/readiness/workspace.svelte.ts) | يدير قرارات الجاهزية للسياق النشط ومراجعات الأدلة ونطاقات التصريح والإبطال عند تغيّر المصادر. |

| `src/lib/components/pre-production/readiness/` | الغرض |
| --- | --- |
| [`Badge.svelte`](../src/lib/components/pre-production/readiness/Badge.svelte) | يربط حالات الجاهزية بألوان متسقة وأيقونات حالة. |
| [`Dialog.svelte`](../src/lib/components/pre-production/readiness/Dialog.svelte) | يسجّل موافقات البوابات ومراجعات النطاق والاستثناءات وقرارات تغيير الأدلة. |
| [`Inspector.svelte`](../src/lib/components/pre-production/readiness/Inspector.svelte) | يشرح حكم الجاهزية المحدد وأسبابه والإجراءات المحظورة. |
| [`Lower.svelte`](../src/lib/components/pre-production/readiness/Lower.svelte) | يجمّع إيصالات الأدلة والتفويضات المحلية والتغييرات الجوهرية وسجل القرارات. |
| [`Navigator.svelte`](../src/lib/components/pre-production/readiness/Navigator.svelte) | يسرد بوابات الإنتاج والمتطلبات غير المحلولة وتفاصيل سياسة التفويض المحدد. |
| [`Workspace.svelte`](../src/lib/components/pre-production/readiness/Workspace.svelte) | يعرض بوابات جاهزية المشروع والأدلة والموافقات وحدود التصريح وحالات التقادم الناتجة عن تغيّر المصادر. |

| `docs/` | الغرض |
| --- | --- |
| [`production-readiness-v7.md`](./production-readiness-v7.md) | يصف بوابات التفويض وإيصالات الأدلة والعوائق والأذونات المشروطة. |

| `verification/` | الغرض |
| --- | --- |
| [`readiness-browser-results.json`](../verification/readiness-browser-results.json) | يسجّل 32 فحصاً للمتصفح خاصة بالتنقل بين البوابات والاعتماد المحدّد النطاق ونتائج البحث الفارغة. |
| [`readiness-browser-smoke.mjs`](../verification/readiness-browser-smoke.mjs) | يختبر التنقل بين البوابات والاعتماد المحدّد النطاق ونتائج البحث الفارغة في المتصفح. |
| [`readiness-state.test.ts`](../verification/readiness-state.test.ts) | يختبر الأهلية التقنية والنطاق المشروط وقرارات التفويض. |

<a id="library"></a>
## المكتبة (Library)

**31 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`library/+page.svelte`](../src/routes/library/+page.svelte) | يفتح مساحة عمل Library لإدارة أصول الوسائط. |

| `src/lib/library/` | الغرض |
| --- | --- |
| [`dependencies.ts`](../src/lib/library/dependencies.ts) | يتتبع استخدام الأصول ويقدّر كيف تؤثر التغييرات في العناصر المعتمدة عليها. |
| [`duplicates.ts`](../src/lib/library/duplicates.ts) | يصنّف الوسائط المكررة ويحسم العلاقات فيما بينها مع الاحتفاظ بالبيانات الوصفية للأصول. |
| [`fixtures.ts`](../src/lib/library/fixtures.ts) | ينشئ أصول مكتبة تجريبية ونسخ ملفات ومواقع تخزين وسجلات استخدام. |
| [`ingest.ts`](../src/lib/library/ingest.ts) | يبني خطط استيراد للوسائط انطلاقاً من المصادر المحددة وخيارات الإيداع والتخزين. |
| [`models.ts`](../src/lib/library/models.ts) | يعرّف الأصول وإصدارات الملفات وسجلات التخزين والتراخيص وإيصالات عمليات المكتبة. |
| [`portability.ts`](../src/lib/library/portability.ts) | يجمع ملفات المشروع والنسخ المُعالَجة في بيان قابلية النقل. |
| [`relink.ts`](../src/lib/library/relink.ts) | يقيّم الملفات البديلة المحتملة ويشرح مدى تطابق كل منها مع الوسائط المفقودة. |
| [`rights.ts`](../src/lib/library/rights.ts) | يقيّم سجلات التراخيص والمصدر مقابل الاستخدام المقترح للأصل. |
| [`skills.ts`](../src/lib/library/skills.ts) | يحسم محوّلات مهارات المكتبة ويُعدّ رؤى المستشار ومعاينات التسليم بين مساحات العمل. |
| [`storage.ts`](../src/lib/library/storage.ts) | يلخّص سلامة التخزين ويستخلص مدى توفر الأصول ويتحقق من خطط النقل. |
| [`validators.ts`](../src/lib/library/validators.ts) | يتحقق من صحة سجلات الأصول وسجلّات الإصدارات ومراجع الملفات ومقترحات الأرشفة. |
| [`workspace.css`](../src/lib/library/workspace.css) | ينسّق واجهة تصفّح المكتبة واللوحات الجانبية وشريط الأنشطة ومربعات الحوار. |
| [`workspace.svelte.ts`](../src/lib/library/workspace.svelte.ts) | يدير عوامل تصفية المكتبة وإعدادات الحقوق والعمليات الجماعية وبيانات النقل ومعاينات التسليم. |

| `src/lib/components/library/` | الغرض |
| --- | --- |
| [`AssetBrowser.svelte`](../src/lib/components/library/AssetBrowser.svelte) | يتصفّح أصول المكتبة مع عوامل تصفية الحقوق ومؤشرات الحالة وعناصر التحكم عبر لوحة المفاتيح. |
| [`AssetExplorer.svelte`](../src/lib/components/library/AssetExplorer.svelte) | يتنقّل بين المشاريع وينظّم الأصول ضمن مجموعات يدوية قابلة للتعديل. |
| [`AssetInspector.svelte`](../src/lib/components/library/AssetInspector.svelte) | يعدّل البيانات الوصفية للأصل ويفحص سجل الإصدارات والمصدر. |
| [`AssetOperationsDock.svelte`](../src/lib/components/library/AssetOperationsDock.svelte) | يتتبع مهام الأصول المحاكاة ومرونة التخزين والاستخدام في المراحل اللاحقة. |
| [`BulkOperationsModal.svelte`](../src/lib/components/library/BulkOperationsModal.svelte) | يطبّق تغييرات الوسوم والملاحظات والعضوية في المجموعات على عدة أصول دفعةً واحدة. |
| [`DuplicateInspector.svelte`](../src/lib/components/library/DuplicateInspector.svelte) | يقارن الأصول التي يُحتمل تكرارها لمراجعتها داخل المكتبة. |
| [`HandoffPreviewModal.svelte`](../src/lib/components/library/HandoffPreviewModal.svelte) | يعاين وينسخ تسليم أصل من المكتبة لنقله إلى مساحة عمل أخرى. |
| [`IngestWizard.svelte`](../src/lib/components/library/IngestWizard.svelte) | يرشد عمليات استيراد الأصول المحاكاة عبر خيارات التخزين والترخيص وإضافة الوسوم. |
| [`LibraryAdvisorDrawer.svelte`](../src/lib/components/library/LibraryAdvisorDrawer.svelte) | يبرز مشكلات دورة حياة الأصول ويعرض إجراءات المهارات ذات الصلة. |
| [`LibraryHeader.svelte`](../src/lib/components/library/LibraryHeader.svelte) | يبحث في الأصول حسب الفئة ضمن مساحة عمل المكتبة المحددة. |
| [`LibraryWorkspace.svelte`](../src/lib/components/library/LibraryWorkspace.svelte) | يعرض مكتبة الأصول وسجل الحقوق والتصفية والفحص بحسب مساحة العمل والمشروع وحالة السماح بالتحرير. |
| [`PortabilityManifestModal.svelte`](../src/lib/components/library/PortabilityManifestModal.svelte) | يعاين أو ينسخ أو ينزّل بيان أصول المشروع القابل للنقل بصيغة JSON. |
| [`RelinkResolver.svelte`](../src/lib/components/library/RelinkResolver.svelte) | يراجع المصادر البديلة ويصنّف التطابقات للوسائط المفقودة. |

| `docs/` | الغرض |
| --- | --- |
| [`library-v7.md`](./library-v7.md) | يوثّق هوية الأصول وإصدارات الوسائط ومراجع الاستخدام وآليات الأرشفة الآمنة. |

| `verification/` | الغرض |
| --- | --- |
| [`library-browser-results.json`](../verification/library-browser-results.json) | يوثّق 21 فحصاً في المتصفح للملفات الأصلية غير المتصلة وحماية النسخة الأخيرة والتعديلات الجماعية على الوسوم. |
| [`library-browser-smoke.mjs`](../verification/library-browser-smoke.mjs) | يختبر الملفات الأصلية غير المتصلة وحماية النسخة الأخيرة والتعديلات الجماعية على الوسوم في المتصفح. |
| [`library-state.test.ts`](../verification/library-state.test.ts) | يختبر هوية الأصول وتسلسل الإصدارات والمراجع المثبّتة وضوابط الأرشفة. |

<a id="media-intelligence"></a>
## ذكاء الوسائط (Media Intelligence)

**35 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`media-intelligence/+page.ts`](../src/routes/media-intelligence/+page.ts) | يوجّه Media Intelligence إلى Semantic Search. |
| [`media-intelligence/semantic-search/+page.svelte`](../src/routes/media-intelligence/semantic-search/+page.svelte) | يفتح مساحة عمل اكتشاف الوسائط في وضع البحث الدلالي. |
| [`media-intelligence/smart-collections/+page.svelte`](../src/routes/media-intelligence/smart-collections/+page.svelte) | يفتح مساحة عمل اكتشاف الوسائط في وضع المجموعات الذكية. |

| `src/lib/media-intelligence/` | الغرض |
| --- | --- |
| [`collections.ts`](../src/lib/media-intelligence/collections.ts) | يقيّم المجموعات الذكية ويقارن النتائج الحالية باللقطات المحفوظة. |
| [`filters.ts`](../src/lib/media-intelligence/filters.ts) | يقيّم شروط تصفية الوسائط المتداخلة ويحصي قيود البحث النشطة. |
| [`fixtures.ts`](../src/lib/media-intelligence/fixtures.ts) | يبني أصول وسائط تجريبية وملاحظات مفهرسة وبيانات مساحة عمل الاكتشاف. |
| [`handoffs.ts`](../src/lib/media-intelligence/handoffs.ts) | يحدّد الوجهات المؤهلة ويُعدّ معاينات لتسليمات الوسائط المحددة. |
| [`indexHealth.ts`](../src/lib/media-intelligence/indexHealth.ts) | يتحقق من تغطية الفهرسة وحداثتها ويشرح سبب نتائج البحث الفارغة. |
| [`models.ts`](../src/lib/media-intelligence/models.ts) | يعرّف نتائج البحث وملاحظات الوسائط والمجموعات الذكية وتسليمات الاكتشاف. |
| [`search.ts`](../src/lib/media-intelligence/search.ts) | يوحّد صيغة مصطلحات البحث ويطابق الملاحظات المفهرسة ويرتّب نتائج الوسائط. |
| [`skills.ts`](../src/lib/media-intelligence/skills.ts) | يحسم مهارات اكتشاف الوسائط ويُعدّ التوصيات للوحة الاستشارية. |
| [`temporal.ts`](../src/lib/media-intelligence/temporal.ts) | يحسب مسارات الخط الزمني وتسميات الوقت ومواضع التطابق والسياق المحيط. |
| [`validators.ts`](../src/lib/media-intelligence/validators.ts) | يتحقق من مقاطع الوسائط وتعبيرات التصفية المتداخلة وسجلات تسليم الاكتشاف. |
| [`workspace.css`](../src/lib/media-intelligence/workspace.css) | ينسّق نتائج بحث الوسائط ولوحات التنقل وعلامات التبويب ومربعات الحوار التفصيلية. |
| [`workspace.svelte.ts`](../src/lib/media-intelligence/workspace.svelte.ts) | ينسّق الاستعلامات ولقطات المجموعات وعمليات إصلاح الفهرس المحاكاة ومراجعات التسليم. |

| `src/lib/components/media-intelligence/discovery/` | الغرض |
| --- | --- |
| [`ContextCapsule.svelte`](../src/lib/components/media-intelligence/discovery/ContextCapsule.svelte) | يتنقّل بين ملاحظات الوسائط المحيطة وينسخ مراجع المصدر المرتبطة بالسياق. |
| [`DiscoveryAdvisor.svelte`](../src/lib/components/media-intelligence/discovery/DiscoveryAdvisor.svelte) | يعرض توصيات اكتشاف محاكاة وتفاصيل محوّلات البحث. |
| [`DiscoveryCanvas.svelte`](../src/lib/components/media-intelligence/discovery/DiscoveryCanvas.svelte) | يجمع بين معاينات الوسائط والتنقل بين النتائج والخط الزمني التفاعلي. |
| [`DiscoveryCommandBar.svelte`](../src/lib/components/media-intelligence/discovery/DiscoveryCommandBar.svelte) | يضبط استعلامات الاكتشاف وأنماط البحث والمجموعات النشطة. |
| [`DiscoveryScopes.svelte`](../src/lib/components/media-intelligence/discovery/DiscoveryScopes.svelte) | يضيّق نطاق الاكتشاف حسب المشروع واللغة والمدة وحالة المصدر. |
| [`ExplainableRetrieval.svelte`](../src/lib/components/media-intelligence/discovery/ExplainableRetrieval.svelte) | يوضّح الإشارات والعوامل الكامنة وراء تطابق بحث وسائط محدد. |
| [`HandoffPreview.svelte`](../src/lib/components/media-intelligence/discovery/HandoffPreview.svelte) | يعاين وينسخ نتيجة وسائط محددة لاستخدامها في مراحل لاحقة. |
| [`IndexHealth.svelte`](../src/lib/components/media-intelligence/discovery/IndexHealth.svelte) | يرفع تقارير عن تغطية فهرس الوسائط وحداثته وفجوات الفهرسة. |
| [`MediaDetail.svelte`](../src/lib/components/media-intelligence/discovery/MediaDetail.svelte) | يفحص تفاصيل الوسائط وتصحيحات النص المفرّغ والطبقات السياقية. |
| [`MediaIntelligenceWorkspace.svelte`](../src/lib/components/media-intelligence/discovery/MediaIntelligenceWorkspace.svelte) | ينسّق البحث الدلالي والمجموعات الذكية مع مراجع أصول Library الأصلية وحقوقها ومراجعاتها. |
| [`MediaSourceViewer.svelte`](../src/lib/components/media-intelligence/discovery/MediaSourceViewer.svelte) | يحاكي تشغيل المصدر والانتقال الزمني داخله لنتيجة الوسائط المحددة. |
| [`RetrievalPassport.svelte`](../src/lib/components/media-intelligence/discovery/RetrievalPassport.svelte) | يحدّد الأصل المصدر والمراجعة والنطاق الزمني الكامن وراء التطابق. |
| [`SearchResultList.svelte`](../src/lib/components/media-intelligence/discovery/SearchResultList.svelte) | يرتّب نتائج بحث الوسائط ويعرضها بتخطيط القائمة أو الشبكة. |
| [`SemanticTemporalSpine.svelte`](../src/lib/components/media-intelligence/discovery/SemanticTemporalSpine.svelte) | يتيح تكبير الخط الزمني للوسائط وتحديد العلامات الزمنية لفحصها. |
| [`SmartCollections.svelte`](../src/lib/components/media-intelligence/discovery/SmartCollections.svelte) | يحفظ المجموعات الذكية ويعدّلها باستخدام استعلامات البحث وقواعد التصفية. |
| [`TemporalInspector.svelte`](../src/lib/components/media-intelligence/discovery/TemporalInspector.svelte) | يجمع بين سياق المصدر وتفسيرات التطابق وأهلية الوجهات لفترة زمنية من الوسائط. |

| `docs/` | الغرض |
| --- | --- |
| [`media-intelligence-v7.md`](./media-intelligence-v7.md) | يشرح البحث متعدد الوسائط والمجموعات الذكية والحدود الفاصلة مع ملكية Library. |

| `verification/` | الغرض |
| --- | --- |
| [`media-intelligence-browser-results.json`](../verification/media-intelligence-browser-results.json) | يوثّق 28 فحصاً في المتصفح للبحث الدلالي والمجموعات المحفوظة وأدوات الاكتشاف. |
| [`media-intelligence-browser-smoke.mjs`](../verification/media-intelligence-browser-smoke.mjs) | يختبر البحث الدلالي والمجموعات المحفوظة وأدوات الاكتشاف في المتصفح. |
| [`media-intelligence-state.test.ts`](../verification/media-intelligence-state.test.ts) | يختبر المطابقة متعددة اللغات والنطاقات الزمنية وحدود التشغيل وتسليمات الوسائط. |

<a id="templates"></a>
## القوالب (Templates)

**27 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`templates/+page.svelte`](../src/routes/templates/+page.svelte) | يفتح مساحة عمل تصفّح القوالب وإدارتها. |

| `src/lib/templates/` | الغرض |
| --- | --- |
| [`compatibility.ts`](../src/lib/templates/compatibility.ts) | يتحقق من إصدارات القوالب والهوية البصرية والحقوق ومتطلبات وقت التشغيل قبل الاستخدام. |
| [`dependencies.ts`](../src/lib/templates/dependencies.ts) | يحسم اعتماديات القوالب المتداخلة ويكتشف الحلقات الدائرية في مراجع الإصدارات. |
| [`fixtures.ts`](../src/lib/templates/fixtures.ts) | يبني إصدارات قوالب تجريبية ومتغيرات واعتماديات وسجلات مساحة العمل. |
| [`governance.ts`](../src/lib/templates/governance.ts) | يتحقق من عمليات استيراد القوالب ويُعدّ البيانات القابلة للنقل ومعاينات Studio وتوصيات المستشار. |
| [`inputs.ts`](../src/lib/templates/inputs.ts) | يتحقق من مخططات المدخلات ويحسم القيم الافتراضية للقالب والمتغيرات وتجاوزات المستخدم. |
| [`migration.ts`](../src/lib/templates/migration.ts) | يقارن مخططات القوالب ويتحقق من خطط الترحيل ويقدّر آثارها على النسخ الحالية. |
| [`models.ts`](../src/lib/templates/models.ts) | يعرّف إصدارات القوالب والاعتماديات وتجاوزات المدخلات وسجلات الترحيل وصيغ التسليم. |
| [`workspace.css`](../src/lib/templates/workspace.css) | ينسّق التنقل بين القوالب وترقيم الصفحات ولوحات الفحص ومربعات حوار الاستيراد. |
| [`workspace.svelte.ts`](../src/lib/templates/workspace.svelte.ts) | ينسّق اختيار القوالب ونتائج التوافق وخيارات الأصول وإجراءات مساحة العمل. |

| `src/lib/components/templates/` | الغرض |
| --- | --- |
| [`CreateTemplateModal.svelte`](../src/lib/components/templates/CreateTemplateModal.svelte) | يحوّل تركيبة في Studio إلى قالب مقترح قابل لإعادة الاستخدام. |
| [`MigrationLabModal.svelte`](../src/lib/components/templates/MigrationLabModal.svelte) | يقارن مخططات القوالب ويربط قيم المدخلات بين المراجعات. |
| [`PackageImportModal.svelte`](../src/lib/components/templates/PackageImportModal.svelte) | يتحقق من حزم القوالب المستوردة من البيانات التجريبية أو JSON. |
| [`PortableManifestModal.svelte`](../src/lib/components/templates/PortableManifestModal.svelte) | يعاين بيان القالب مع سياسات التحزيم وينسخه وينزّله. |
| [`StudioHandoffModal.svelte`](../src/lib/components/templates/StudioHandoffModal.svelte) | يعاين وينسخ نسخة قالب لتسليمها إلى Studio. |
| [`TemplateAdvisorModal.svelte`](../src/lib/components/templates/TemplateAdvisorModal.svelte) | يعرض أدوار مستشار القوالب والمهارات المرتبطة بكل دور. |
| [`TemplateExplorer.svelte`](../src/lib/components/templates/TemplateExplorer.svelte) | يصفّي مجموعات القوالب حسب الفئة والمصدر ومحرك العرض. |
| [`TemplateGallery.svelte`](../src/lib/components/templates/TemplateGallery.svelte) | يعرض معاينات القوالب مع مؤشرات التوافق وحالة دورة الحياة. |
| [`TemplateHeader.svelte`](../src/lib/components/templates/TemplateHeader.svelte) | يبحث في القوالب حسب مساحة العمل والمشروع وسياسة العلامة التجارية ودورة الحياة ونسبة العرض إلى الارتفاع. |
| [`TemplateHealthDock.svelte`](../src/lib/components/templates/TemplateHealthDock.svelte) | يعرض حالة سلامة القوالب وتأثيرات التغييرات في النسخ الحالية. |
| [`TemplateInspector.svelte`](../src/lib/components/templates/TemplateInspector.svelte) | يراجع تجاوزات معاملات القالب والفروقات البصرية والاعتماديات والحقوق. |
| [`TemplatePosterPreview.svelte`](../src/lib/components/templates/TemplatePosterPreview.svelte) | يعرض عناوين تجريبية وأشرطة تعريف سفلية (lower thirds) مع أدلة المناطق الآمنة. |
| [`TemplatesWorkspace.svelte`](../src/lib/components/templates/TemplatesWorkspace.svelte) | يعرض القوالب ضمن النطاق النشط ويراجع توافقها مع الأصول والمشروع قبل استخدامها. |

| `docs/` | الغرض |
| --- | --- |
| [`templates-v7.md`](./templates-v7.md) | يصف تعريفات القوالب وإدارة إصداراتها وإنشاء النسخ منها والتحقق من صحتها. |

| `verification/` | الغرض |
| --- | --- |
| [`templates-browser-results.json`](../verification/templates-browser-results.json) | يوثّق 23 فحصاً في المتصفح لتصفّح القوالب والتصديرات المقيّدة ومعاينات Studio. |
| [`templates-browser-smoke.mjs`](../verification/templates-browser-smoke.mjs) | يختبر تصفّح القوالب والتصديرات المقيّدة ومعاينات Studio في المتصفح. |
| [`templates-state.test.ts`](../verification/templates-state.test.ts) | يختبر مخططات القوالب وسلامة الإصدارات وعزل النسخ الحالية. |

<a id="studio"></a>
## الاستوديو (Studio)

**32 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`studio/[view]/+page.svelte`](../src/routes/studio/%5Bview%5D/+page.svelte) | يعرض هيكل Studio ويضبط عنوان الصفحة للعرض المحدد. |
| [`studio/[view]/+page.ts`](../src/routes/studio/%5Bview%5D/+page.ts) | يولّد مسارات Studio ويتحقق من العروض المطلوبة مقابل السجل. |
| [`studio/+page.ts`](../src/routes/studio/+page.ts) | يوجّه جذر Studio إلى مركز التنفيذ. |

| `src/lib/studio/` | الغرض |
| --- | --- |
| [`capabilities-routing.ts`](../src/lib/studio/capabilities-routing.ts) | يتحقق من نطاق المستندات وقدرات المزوّدين ومراجع التوقيت وتوافق الصيغ. |
| [`domain.ts`](../src/lib/studio/domain.ts) | يعرّف مزوّدي Studio ومراجع المستندات والأوامر الإبداعية وسجلات التنفيذ. |
| [`fixtures.ts`](../src/lib/studio/fixtures.ts) | يبني مساحات عمل Studio تجريبية وقدرات مزوّدين ومتخصصين وموضوعات توجيه وتدريب. |
| [`navigation.ts`](../src/lib/studio/navigation.ts) | يربط صفحات Studio بالمسارات ويحسم مساحة العمل النشطة. |
| [`proposals-commands.ts`](../src/lib/studio/proposals-commands.ts) | يتحقق من مخاطر العمليات والملكية وقيود المراجعة والتفويض قبل إعداد الأوامر الإبداعية. |
| [`review-delivery.ts`](../src/lib/studio/review-delivery.ts) | يقارن المراجعات ويقيّم جودة التسليم ويبني مقترحات التسجيل وبيانات التسليم. |
| [`services.ts`](../src/lib/studio/services.ts) | يعيد تصدير خدمات التوجيه والأوامر ومطابقة الجلسات والتسليم في Studio. |
| [`sessions-reconciliation.ts`](../src/lib/studio/sessions-reconciliation.ts) | يعالج أحداث الجلسات والمهام ويتحقق من الإيصالات ويفحص ما إذا كانت إعادة المحاولة آمنة. |
| [`skills-adapters.ts`](../src/lib/studio/skills-adapters.ts) | يربط مهارات Studio بالبيانات الوصفية في السجل ويزوّد مزوّداً وهمياً حتمياً للاختبار. |
| [`workspace.css`](../src/lib/studio/workspace.css) | ينسّق معاينة Studio ومؤشرات الحالة والشريط السفلي والأدراج على الأجهزة المحمولة. |
| [`workspace.svelte.ts`](../src/lib/studio/workspace.svelte.ts) | يدير حالة Studio محددة النطاق وحزم التنفيذ المقترحة والموافقات والمحاكاة والمراجعة والتسليم، ويربط جاهزية المشروع والمراجعات المصدرية. |

| `src/lib/components/studio/` | الغرض |
| --- | --- |
| [`CommandAuthorizationModal.svelte`](../src/lib/components/studio/CommandAuthorizationModal.svelte) | يطلب تفويضاً بشرياً قبل المضي في تنفيذ أمر Studio مقترح. |
| [`CreativeApplicationsView.svelte`](../src/lib/components/studio/CreativeApplicationsView.svelte) | يسرد قدرات التطبيقات الإبداعية والمزوّدين والمستندات المرتبطة. |
| [`ExecutionHubView.svelte`](../src/lib/components/studio/ExecutionHubView.svelte) | يلخّص خيارات تنفيذ المشهد ويوجه العمل إلى التطبيقات المتوافقة. |
| [`HandoffManifestModal.svelte`](../src/lib/components/studio/HandoffManifestModal.svelte) | يتحقق من بيان تسليم Studio ويصدّره للاستخدام في مراحل لاحقة. |
| [`OperationsView.svelte`](../src/lib/components/studio/OperationsView.svelte) | يراجع جلسات Studio وإيصالات الأوامر والعمليات غير المحسومة وخيارات الاسترداد. |
| [`ReviewCompareView.svelte`](../src/lib/components/studio/ReviewCompareView.svelte) | يقارن مراجعات المخرجات ويبرز الفروقات المؤثرة في الاستمرارية البصرية. |
| [`SceneContextRail.svelte`](../src/lib/components/studio/SceneContextRail.svelte) | يعرض مدة المشهد النشط وسياق الإنتاج والمراجع المرتبطة. |
| [`StudioBottomDock.svelte`](../src/lib/components/studio/StudioBottomDock.svelte) | يُظهر الارتباطات الدلالية وتوافق الصيغ ومعلومات التشخيص في Studio. |
| [`StudioCommandPaletteModal.svelte`](../src/lib/components/studio/StudioCommandPaletteModal.svelte) | يبحث في أوامر Studio المتاحة ويعرض اختصارات لوحة المفاتيح الخاصة بها. |
| [`StudioHeader.svelte`](../src/lib/components/studio/StudioHeader.svelte) | يبدّل مشاهد Studio والمستندات المرتبطة والسيناريوهات التجريبية مع عناصر التحكم في السجل. |
| [`StudioPreview.svelte`](../src/lib/components/studio/StudioPreview.svelte) | يعاين الوسائط المتاحة أو يعرض تشخيصات الإطارات غير المتصلة ورمز التوقيت (timecode). |
| [`StudioRightInspector.svelte`](../src/lib/components/studio/StudioRightInspector.svelte) | يجمع بين اقتراحات التحرير بالذكاء الاصطناعي والتطبيق الموجّه وأدوات المراجعة في Studio. |
| [`StudioShell.svelte`](../src/lib/components/studio/StudioShell.svelte) | ينسّق عروض Studio ومخزن المشروع وقيود دورة حياته وحالات جاهزية التنفيذ والمراجعة. |
| [`StudioStatusStrip.svelte`](../src/lib/components/studio/StudioStatusStrip.svelte) | يلخّص المزامنة وملكية المراجعة وجلسة Studio النشطة. |

| `docs/` | الغرض |
| --- | --- |
| [`studio-v13.md`](./studio-v13.md) | يشرح مركز التنفيذ في Studio وسياق المشهد وفحوصات القدرات والعمليات المحاكاة. |

| `verification/` | الغرض |
| --- | --- |
| [`studio-browser-results.json`](../verification/studio-browser-results.json) | يوثّق 21 فحصاً في المتصفح لتفويض Studio والوسائط غير المتصلة ومراجعة التسليم. |
| [`studio-browser-smoke.mjs`](../verification/studio-browser-smoke.mjs) | يختبر تفويض Studio والوسائط غير المتصلة ومراجعة التسليم في المتصفح. |
| [`studio-state.test.ts`](../verification/studio-state.test.ts) | يختبر مسارات التنفيذ وحدود القدرات وسيناريوهات الإنتاج المحاكاة. |

<a id="analyze"></a>
## التحليل (Analyze)

**91 ملفاً** · [العودة إلى الفهرس](#file-index)

| `src/routes/` | الغرض |
| --- | --- |
| [`analyze/[view]/+page.svelte`](../src/routes/analyze/%5Bview%5D/+page.svelte) | يحمّل هيكل التحليلات للعرض المحدد ويعيّن عنوان الصفحة. |
| [`analyze/[view]/+page.ts`](../src/routes/analyze/%5Bview%5D/+page.ts) | يولّد مسارات Analyze ويتحقق من كل عرض مقابل سجل التنقل. |
| [`analyze/+page.ts`](../src/routes/analyze/+page.ts) | يعيد توجيه Analyze إلى النظرة العامة الخاصة به. |

| `src/lib/analyze/` | الغرض |
| --- | --- |
| [`audience-v17-domain.ts`](../src/lib/analyze/audience-v17-domain.ts) | يعرّف شرائح الجمهور والأدلة والتوقعات والتناقضات والنتائج ومقترحات المراجعة. |
| [`audience-v17-engine.ts`](../src/lib/analyze/audience-v17-engine.ts) | يتحقق من نطاق الجمهور ومواءمته، ويُبرز نقاط العمى، ويتتبع تغيّرات التعريفات. |
| [`audience-v17-fixtures.ts`](../src/lib/analyze/audience-v17-fixtures.ts) | يوفّر خمس مجموعات بيانات حتمية للجمهور و23 حالة حدّية للمراجعة. |
| [`domain.ts`](../src/lib/analyze/domain.ts) | يعرّف مقاييس التحليلات المشتركة والمشاهدات والتجارب وسجلات التعلّم وملفات المتخصصين. |
| [`engines.ts`](../src/lib/analyze/engines.ts) | يعيد تصدير دوال تحليل خط الأساس والاستبقاء والأدلة والتجارب من وحدة واحدة. |
| [`experiment-learning-engine.ts`](../src/lib/analyze/experiment-learning-engine.ts) | يتحقق من صحة تصاميم التجارب ويقدّر التأثيرات ويفحص ما إذا كانت الدروس لا تزال سارية. |
| [`experiments-v18-domain.ts`](../src/lib/analyze/experiments-v18-domain.ts) | ينمذج الفرضيات وتصاميم الدراسات والتجارب وإيصالات القرارات والدروس المرشحة. |
| [`experiments-v18-engine.ts`](../src/lib/analyze/experiments-v18-engine.ts) | يفحص الفرضيات ويحسب النتائج الإحصائية ويُبرز قرارات التجارب المتعارضة أو المتقادمة. |
| [`experiments-v18-fixtures.ts`](../src/lib/analyze/experiments-v18-fixtures.ts) | يقدّم سيناريوهات تجارب قابلة لإعادة الإنتاج عبر تصاميم الدراسات، بما في ذلك الحالات الحدّية. |
| [`fixtures.ts`](../src/lib/analyze/fixtures.ts) | يبني مساحات عمل تحليلية نموذجية بساعة ثابتة وتعريفات مقاييس محددة. |
| [`learning-v19-domain.ts`](../src/lib/analyze/learning-v19-domain.ts) | يعرّف الدروس المرشحة وأدلة العمل وأذونات المشاركة والتطبيقات وسجلات سلامة المعرفة. |
| [`learning-v19-engine.ts`](../src/lib/analyze/learning-v19-engine.ts) | يتحقق من أدلة التعلّم ويكشف التكرارات ويقيس نتائج التطبيق واحتياجات الصيانة. |
| [`learning-v19-fixtures.ts`](../src/lib/analyze/learning-v19-fixtures.ts) | يوفّر سيناريوهات قابلة للتكرار لاختبار كيفية مراجعة الدروس ومشاركتها وتطبيقها. |
| [`metric-baseline-engine.ts`](../src/lib/analyze/metric-baseline-engine.ts) | يزيل المشاهدات المكررة ويحسب تغيّرات المقاييس وينشئ خطوط أساس أداء قابلة للمقارنة. |
| [`navigation.ts`](../src/lib/analyze/navigation.ts) | يربط صفحات Analyze بالمسارات ويحدد مساحة العمل الحالية من مسارها. |
| [`opportunities-v16-domain.ts`](../src/lib/analyze/opportunities-v16-domain.ts) | يعرّف إشارات الفرص والأدلة والافتراضات وحالات دورة الحياة وسجلات القرارات. |
| [`opportunities-v16-engine.ts`](../src/lib/analyze/opportunities-v16-engine.ts) | يقيّم فرص الأداء والأدلة وقابلية التنفيذ ويحسب العائد ونقطة التعادل باستخدام الحسابات النقدية المشتركة مع Strategy. |
| [`opportunities-v16-fixtures.ts`](../src/lib/analyze/opportunities-v16-fixtures.ts) | يوفّر سيناريوهات فرص نموذجية وحالات حدّية عبر المجالات التحليلية. |
| [`retention-evidence-engine.ts`](../src/lib/analyze/retention-evidence-engine.ts) | يوائم منحنيات الاستبقاء مع المحتوى المنشور ويتحقق من الأدلة الداعمة للنتائج. |
| [`retention-v15-domain.ts`](../src/lib/analyze/retention-v15-domain.ts) | ينمذج عينات الاستبقاء وأحداث التشخيص ومنحنيات الشرائح والإشارات المرجعية ومشكلات سلامة البيانات. |
| [`retention-v15-engine.ts`](../src/lib/analyze/retention-v15-engine.ts) | يفحص بيانات الاستبقاء ويقارن النتائج عبر المراجعات ويقيّم دقة التوقعات. |
| [`retention-v15-fixtures.ts`](../src/lib/analyze/retention-v15-fixtures.ts) | يبني منحنيات استبقاء وحالات تشخيصية نموذجية حول فيديو مرجعي مؤقّت. |
| [`skills-platforms.ts`](../src/lib/analyze/skills-platforms.ts) | يربط مهارات التحليل بقدرات المنصات وأدوار المتخصصين وفجوات التغطية المعروفة. |
| [`workspace.css`](../src/lib/analyze/workspace.css) | ينسّق فلاتر التحليلات والمقاييس واللوحات الجانبية ومربعات الحوار والتنقل على الهواتف. |
| [`workspace.svelte.ts`](../src/lib/analyze/workspace.svelte.ts) | يدير عروض Analyze وبياناتها المرتبطة بالمشروع، ويستهلك مراجع أدلة النشر من Channels ويعزل المقاييس وفرضيات التجارب ومرشحات التعلّم. |
| [`growth-opportunities.ts`](../src/lib/analyze/growth-opportunities.ts) | يعرض مراجع فرص Analyze المثبتة على مراجعات محددة لتخصيص موارد النمو في Strategy. |
| [`intervention-references.ts`](../src/lib/analyze/intervention-references.ts) | يقدّم مراجع التعلّم والمقاييس التجريبية لأنواع تدخلات النمو، مع روابط الفحص محددة النطاق. |
| [`scoped-release-evidence.ts`](../src/lib/analyze/scoped-release-evidence.ts) | يحوّل أدلة النشر المرتبطة بالمشروع إلى مراجع للتحليل وفرضيات التجارب ومرشحات التعلّم وقرارات Strategy. |
| [`strategy-references.ts`](../src/lib/analyze/strategy-references.ts) | يتيح دروس Analyze ونتائج التجارب المراجعة بحسب نطاق القناة لدعم قرارات Strategy. |

| `src/lib/components/analyze/` | الغرض |
| --- | --- |
| [`ActionHandoffModal.svelte`](../src/lib/components/analyze/ActionHandoffModal.svelte) | يعاين توصية تحليلية ووجهتها قبل التسليم. |
| [`AnalyzeContextHeader.svelte`](../src/lib/components/analyze/AnalyzeContextHeader.svelte) | يعرض سياق مساحة العمل والمشروع والإصدار المنشور والمرشحات وحالة توفر بيانات القياس. |
| [`AnalyzeRightInspector.svelte`](../src/lib/components/analyze/AnalyzeRightInspector.svelte) | يختار مفتّش الأدلة أو المنهجية للعرض التحليلي النشط. |
| [`AnalyzeShell.svelte`](../src/lib/components/analyze/AnalyzeShell.svelte) | ينسّق عروض Analyze مع أدلة النشر المرجعية وحالات القياس الفارغ وقيود النطاق والمراجعة. |
| [`AudienceView.svelte`](../src/lib/components/analyze/AudienceView.svelte) | يجمع لوحات استكشاف الجمهور ويعالج حالات نقص بيانات الجمهور. |
| [`ContentRetentionView.svelte`](../src/lib/components/analyze/ContentRetentionView.svelte) | يزامن تحليل الاستبقاء مع الخط الزمني للمحتوى ومفتّش الأدلة. |
| [`ExperimentsView.svelte`](../src/lib/components/analyze/ExperimentsView.svelte) | يجمع سجل التجارب ومنصة العمل والمراجعة المنهجية. |
| [`LearningView.svelte`](../src/lib/components/analyze/LearningView.svelte) | ينسّق طرق عرض مراجعة الدروس وإدارة المعرفة، بما في ذلك الحالات الفارغة. |
| [`OpportunitiesView.svelte`](../src/lib/components/analyze/OpportunitiesView.svelte) | يربط أداء المنشورات ومعايير المنافسين بقرارات الاستثمار المحتملة. |
| [`OverviewView.svelte`](../src/lib/components/analyze/OverviewView.svelte) | يلخّص اتجاهات الأداء ويعاين استبقاء الجمهور عبر المحتوى المنشور. |

| `src/lib/components/analyze/audience/` | الغرض |
| --- | --- |
| [`AudienceCohortAtlasPanel.svelte`](../src/lib/components/analyze/audience/AudienceCohortAtlasPanel.svelte) | يعرض رسومياً التحوّلات في تركيبة الجمهور بين المشاهدين الجدد والعابرين والدائمين. |
| [`AudienceComparativeAlignmentPanel.svelte`](../src/lib/components/analyze/audience/AudienceComparativeAlignmentPanel.svelte) | يقارن التفاعل لكل ألف مشاهدة بنسبة الجمهور العائد عبر الرحلات التراكمية. |
| [`AudienceEvidenceInspector.svelte`](../src/lib/components/analyze/audience/AudienceEvidenceInspector.svelte) | يعرض عينات أدلة الجمهور ويسجّل قرارات المراجعة وعمليات التسليم المحددة النطاق. |
| [`AudienceVoiceNeedsPanel.svelte`](../src/lib/components/analyze/audience/AudienceVoiceNeedsPanel.svelte) | يجمّع التعليقات المنقّحة حسب اللغة والموضوع واحتياجات المشاهدين المعبَّر عنها. |
| [`AudienceWorkbenchToolbar.svelte`](../src/lib/components/analyze/audience/AudienceWorkbenchToolbar.svelte) | يبدّل بين أوضاع تحليل الجمهور واللقطات المرجعية والشرائح وخطوط الأساس للمقارنة. |

| `src/lib/components/analyze/experiments/` | الغرض |
| --- | --- |
| [`ExperimentAnalysisAndDecisionStage.svelte`](../src/lib/components/analyze/experiments/ExperimentAnalysisAndDecisionStage.svelte) | يرسم تأثيرات التجارب وفترات الثقة للتقييم واتخاذ القرار. |
| [`ExperimentBottomDock.svelte`](../src/lib/components/analyze/experiments/ExperimentBottomDock.svelte) | يتتبع عمليات التكرار وانحرافات البروتوكول والنتائج السلبية والتعارضات وسجل تدقيق التجارب. |
| [`ExperimentDesignAndMonitoringStage.svelte`](../src/lib/components/analyze/experiments/ExperimentDesignAndMonitoringStage.svelte) | يوجّه تصميم الفرضيات وخطط العينات وفحوص البروتوكول ومراقبة التجارب. |
| [`ExperimentMethodologyInspector.svelte`](../src/lib/components/analyze/experiments/ExperimentMethodologyInspector.svelte) | يُظهر العوامل المربكة وقيود الجدوى وضوابط الحماية المؤثرة في صلاحية التجربة. |
| [`ExperimentRegisterRail.svelte`](../src/lib/components/analyze/experiments/ExperimentRegisterRail.svelte) | يبحث في سجلات التجارب ويصفّيها ويبدأ مسودات فرضيات جديدة. |
| [`ExperimentWorkbenchHeader.svelte`](../src/lib/components/analyze/experiments/ExperimentWorkbenchHeader.svelte) | يبدّل بين مراحل تصميم التجربة ومراقبتها وتحليلها واتخاذ القرار بشأنها. |

| `src/lib/components/analyze/learning/` | الغرض |
| --- | --- |
| [`LearningBottomDock.svelte`](../src/lib/components/analyze/learning/LearningBottomDock.svelte) | يستكشف التناقضات ويقارن مراجعات الدروس ويحاكي مواضع تطبيق المعرفة. |
| [`LearningEvolutionPlaybookImpactStage.svelte`](../src/lib/components/analyze/learning/LearningEvolutionPlaybookImpactStage.svelte) | يتتبع مراجعات الدروس واحتياجات إعادة التحقق والتأثيرات اللاحقة على أدلة العمل. |
| [`LearningInboxAndExplorerRail.svelte`](../src/lib/components/analyze/learning/LearningInboxAndExplorerRail.svelte) | يجمع الدروس المرشحة ويتصفح عائلات المعرفة المرتبطة. |
| [`LearningKnowledgeInspector.svelte`](../src/lib/components/analyze/learning/LearningKnowledgeInspector.svelte) | يتحقق من الأدلة المستقلة وحدود التطبيق والاستثناءات والنتائج قبل مراجعة الدرس. |
| [`LearningRegistryAndGraphStage.svelte`](../src/lib/components/analyze/learning/LearningRegistryAndGraphStage.svelte) | يرقّي الدروس المراجَعة إلى السجل ويعرض علاقاتها بصرياً. |
| [`LearningWorkbenchHeader.svelte`](../src/lib/components/analyze/learning/LearningWorkbenchHeader.svelte) | يصفّي سجلات التعلّم ويعرض تنبيهات صيانة المعرفة. |

| `src/lib/components/analyze/opportunities/` | الغرض |
| --- | --- |
| [`OpportunityAnalyticalDock.svelte`](../src/lib/components/analyze/opportunities/OpportunityAnalyticalDock.svelte) | يستكشف المحتوى المُغفَل ويراجع القيم الشاذة ويحاكي القيمة المحتملة للفرصة. |
| [`OpportunityDecisionInspector.svelte`](../src/lib/components/analyze/opportunities/OpportunityDecisionInspector.svelte) | يوازن بين الأدلة الداعمة والمعارضة قبل تسجيل قرار بشأن فرصة. |
| [`OpportunityFrontierAndPortfolio.svelte`](../src/lib/components/analyze/opportunities/OpportunityFrontierAndPortfolio.svelte) | يرسم القيمة مقابل الجهد ويُبرز حدّ باريتو (Pareto frontier) للمحفظة. |
| [`OpportunityWorkbenchToolbar.svelte`](../src/lib/components/analyze/opportunities/OpportunityWorkbenchToolbar.svelte) | يبدّل بين ست طرق لفحص الفرص وترتيب أولوياتها. |

| `src/lib/components/analyze/retention/` | الغرض |
| --- | --- |
| [`RetentionEvidenceInspector.svelte`](../src/lib/components/analyze/retention/RetentionEvidenceInspector.svelte) | يقارن نقاط الاستبقاء وفتراته مع مراجعة التفسيرات البديلة. |
| [`RetentionSecondaryPanels.svelte`](../src/lib/components/analyze/retention/RetentionSecondaryPanels.svelte) | يربط أحداث الاستبقاء ومسودات النتائج بفحوص المراجعات المنشورة. |
| [`RetentionWorkbenchToolbar.svelte`](../src/lib/components/analyze/retention/RetentionWorkbenchToolbar.svelte) | يختار لقطات الاستبقاء وخطوط الأساس وطرق المحاذاة والنطاقات الزمنية المرئية. |
| [`SemanticRetentionCanvas.svelte`](../src/lib/components/analyze/retention/SemanticRetentionCanvas.svelte) | يوائم منحنيات الاستبقاء وعلامات الخط الزمني مع معاينة متزامنة للمحتوى. |

| `docs/` | الغرض |
| --- | --- |
| [`analyze-v14.md`](./analyze-v14.md) | يوضح كيف ينظّم Analyze المقاييس والأدلة والتعلّم عبر طرق عرضه. |
| [`audience-v17.md`](./audience-v17.md) | يوثّق تقسيم الجمهور وتغيّرات التركيبة وقيود تفسير البيانات. |
| [`content-retention-v15.md`](./content-retention-v15.md) | يوثّق إشارات الاستبقاء والتحقق من العينات وكيفية ربط المقاييس بالمراجعات المنشورة. |
| [`experiments-v18.md`](./experiments-v18.md) | يوضح تصميم التجارب وقواعد الإيقاف وكيفية تفسير النتائج. |
| [`learning-v19.md`](./learning-v19.md) | يوضح متى تُعدّ النتائج معرفة قابلة لإعادة الاستخدام وكيف يحدّ نطاق مساحة العمل من إعادة الاستخدام. |
| [`opportunities-v16.md`](./opportunities-v16.md) | يوضح اختيار الفرص باستخدام التقديرات الاقتصادية والقيود وتداخل المحفظة. |

| `verification/` | الغرض |
| --- | --- |
| [`analyze-browser-results.json`](../verification/analyze-browser-results.json) | يوثّق 22 فحصاً في المتصفح لتنقل التحليلات والفحص السياقي والتخطيطات المتجاوبة. |
| [`analyze-browser-smoke.mjs`](../verification/analyze-browser-smoke.mjs) | يختبر تنقل التحليلات والفحص السياقي والتخطيطات المتجاوبة في المتصفح. |
| [`analyze-state.test.ts`](../verification/analyze-state.test.ts) | يختبر تعريفات المقاييس والقيم المفقودة والتكرار وانحراف التعلّم. |
| [`audience-v17-browser-results.json`](../verification/audience-v17-browser-results.json) | يوثّق 20 فحصاً في المتصفح لتحليل الجمهور والمقتطفات متعددة اللغات وقيود البيانات. |
| [`audience-v17-browser-smoke.mjs`](../verification/audience-v17-browser-smoke.mjs) | يختبر تحليل الجمهور والمقتطفات متعددة اللغات وقيود البيانات في المتصفح. |
| [`audience-v17.test.ts`](../verification/audience-v17.test.ts) | يختبر تقسيمات الجمهور والتغيّرات في التركيبة وقيود الاستدلال. |
| [`content-retention-v15-browser-results.json`](../verification/content-retention-v15-browser-results.json) | يوثّق 21 فحصاً في المتصفح لمخططات الاستبقاء واللحظات المرتبطة والأدلة السياقية. |
| [`content-retention-v15-browser-smoke.mjs`](../verification/content-retention-v15-browser-smoke.mjs) | يختبر مخططات الاستبقاء واللحظات المرتبطة والأدلة السياقية في المتصفح. |
| [`content-retention-v15.test.ts`](../verification/content-retention-v15.test.ts) | يختبر عينات الاستبقاء ونسب المشاهدة ومراجع المراجعات المنشورة. |
| [`experiments-v18-browser-results.json`](../verification/experiments-v18-browser-results.json) | يوثّق 17 فحصاً في المتصفح لتصميم التجارب وتخطيط حجم العينة والفحص. |
| [`experiments-v18-browser-smoke.mjs`](../verification/experiments-v18-browser-smoke.mjs) | يختبر تصميم التجارب وتخطيط حجم العينة والفحص في المتصفح. |
| [`experiments-v18.test.ts`](../verification/experiments-v18.test.ts) | يختبر حسابات التجارب وقواعد الإيقاف ومعايير القرار العلمي. |
| [`learning-v19-browser-results.json`](../verification/learning-v19-browser-results.json) | يوثّق 17 فحصاً في المتصفح لسجلات التعلّم ومخططات النسب والجداول المتاحة للوصول. |
| [`learning-v19-browser-smoke.mjs`](../verification/learning-v19-browser-smoke.mjs) | يختبر سجلات التعلّم ومخططات النسب والجداول المتاحة للوصول في المتصفح. |
| [`learning-v19.test.ts`](../verification/learning-v19.test.ts) | يختبر ترقية الدروس وجودة الأدلة وحدود المشاركة والاسترجاع المحدد النطاق. |
| [`opportunities-v16-browser-results.json`](../verification/opportunities-v16-browser-results.json) | يوثّق 17 فحصاً في المتصفح لتقديرات الفرص والتكاليف وفحص القرارات. |
| [`opportunities-v16-browser-smoke.mjs`](../verification/opportunities-v16-browser-smoke.mjs) | يختبر تقديرات الفرص والتكاليف وفحص القرارات في المتصفح. |
| [`opportunities-v16.test.ts`](../verification/opportunities-v16.test.ts) | يختبر القيمة الصافية وترتيب الأولويات والفرص المتداخلة وقيود المحفظة. |

<a id="channels"></a>
## القنوات (Channels)

**118 ملفاً** · [العودة إلى الفهرس](#file-index)

تجمع Channels سبع وجهات مترابطة، تشمل النظرة العامة V27، واتصالات القنوات V28، والتوزيع V29، والنشر V30، والجمهور V31، والمنافسين V32، والعمليات V33. تتصل مخرجات الاستوديو وحالة الحقوق والجاهزية بحزم الإصدارات المثبتة على مراجعات، وتبقى الموافقات ونتائج النشر المحاكى وأدلتها ضمن سياق المشروع.

| `src/routes/` | الغرض |
| --- | --- |
| [`channels/[view]/+page.svelte`](../src/routes/channels/%5Bview%5D/+page.svelte) | يعرض مساحة عمل عمليات القناة المحددة وعنوان الصفحة. |
| [`channels/[view]/+page.ts`](../src/routes/channels/%5Bview%5D/+page.ts) | يحصر صفحات Channels الصالحة ويرفض أسماء العروض غير المعروفة. |
| [`channels/+page.ts`](../src/routes/channels/+page.ts) | يعيد توجيه Channels إلى النظرة العامة الخاصة به. |

| `src/lib/channels/` | الغرض |
| --- | --- |
| [`domain.ts`](../src/lib/channels/domain.ts) | يعرّف وجهات القنوات والقدرات والأذونات وعقود الإصدار والتوزيع والنشر وسجلات التفاعل والتسليم. |
| [`engine.ts`](../src/lib/channels/engine.ts) | يتحقق من جاهزية الوجهة وقابلية مقارنة المقاييس والموافقات وسلامة عمليات التوزيع والنشر وتوجيه المجتمع. |
| [`fixtures.ts`](../src/lib/channels/fixtures.ts) | يبني سيناريو نشر قابلاً لإعادة الإنتاج عبر سبع وجهات بوقت تقييم ثابت. |
| [`navigation.ts`](../src/lib/channels/navigation.ts) | يربط صفحات القنوات بروابط URL ويحدد الصفحة النشطة. |
| [`workspace.css`](../src/lib/channels/workspace.css) | ينسّق بطاقات القنوات وشارات الحالة والجداول والمفتّش الجانبي. |
| [`workspace.svelte.ts`](../src/lib/channels/workspace.svelte.ts) | يدير حالة Channels عبر مساحات العمل والمشاريع، واتصالات الحسابات ونوايا التوزيع والإصدارات وعمليات النشر المحاكاة والمراجعات، ويطبّق قيود دورة حياة المشروع. |
| [`connected-channels-v28-domain.ts`](../src/lib/channels/connected-channels-v28-domain.ts) | يعرّف هويات الحسابات والاتصالات والقدرات والأذونات وحالات موثوقية الاتصال في V28. |
| [`connected-channels-v28-engine.ts`](../src/lib/channels/connected-channels-v28-engine.ts) | يحسب توافق القدرات وصحة الاتصالات وانحراف الأذونات وآثار إعادة الربط والترحيل. |
| [`connected-channels-v28-fixtures.ts`](../src/lib/channels/connected-channels-v28-fixtures.ts) | يهيّئ حسابات واتصالات تجريبية وسيناريوهات محلية لاختبار القدرات والأذونات. |
| [`distribution-v29-domain.ts`](../src/lib/channels/distribution-v29-domain.ts) | يعرّف عائلات المحتوى ونسخ المنصات وموجات التوزيع والتغطية ونوايا الإصدارات. |
| [`distribution-v29-engine.ts`](../src/lib/channels/distribution-v29-engine.ts) | يحسب سلامة الرسالة والتغطية والتبعيات ويقارن سيناريوهات التوزيع ويثبت نوايا التسليم. |
| [`distribution-v29-fixtures.ts`](../src/lib/channels/distribution-v29-fixtures.ts) | يهيّئ مواد المصدر والنسخ وموجات التوزيع والحالات التجريبية لواجهة V29. |
| [`scoped-bridge.ts`](../src/lib/channels/scoped-bridge.ts) | يربط مخرجات Studio المعتمدة والحقوق وبوابات Readiness بحزم النشر، ويبطل الإصدارات المتأثرة ويعرض أدلة النشر المرتبطة بالمشروع. |

| `src/lib/components/channels/` | الغرض |
| --- | --- |
| [`ChannelsAudienceView.svelte`](../src/lib/components/channels/ChannelsAudienceView.svelte) | ينسّق واجهة الجمهور V31 والمحادثات والإشارات الأصلية وحزم الملاحظات والمراجعة المحلية. |
| [`ChannelsBottomDock.svelte`](../src/lib/components/channels/ChannelsBottomDock.svelte) | يعرض محوّلات القنوات التجريبية وحدود التنفيذ ولقطة فهرس المهارات. |
| [`ChannelsContextHeader.svelte`](../src/lib/components/channels/ChannelsContextHeader.svelte) | يضبط سياق مساحة العمل والقناة والمشروع والمراجعات ومرشحات الواجهة وسيناريوهات العرض. |
| [`ChannelsOperationsView.svelte`](../src/lib/components/channels/ChannelsOperationsView.svelte) | ينسّق حالات الحوادث وصحة القدرات ومطابقة النتائج والاسترداد المحلي ومراجعة ما بعد الحادث. |
| [`ChannelsOverviewView.svelte`](../src/lib/components/channels/ChannelsOverviewView.svelte) | يلخّص جاهزية توزيع القنوات وقائمة النشر القادمة. |
| [`ChannelsRightInspector.svelte`](../src/lib/components/channels/ChannelsRightInspector.svelte) | يفحص بوابات النشر والتبعيات وخيارات الاسترداد وعمليات التسليم إلى الوجهات. |
| [`ChannelsShell.svelte`](../src/lib/components/channels/ChannelsShell.svelte) | يربط عروض Channels بالمخازن الأصلية في الجلسة، ويدير سياق المشروع والقيود وحالات البداية الفارغة. |
| [`CompetitorsView.svelte`](../src/lib/components/channels/CompetitorsView.svelte) | ينسّق سجل المنافسين وخرائط التموضع ومقارنات الأداء والأدلة والأنماط وحزم الاستفادة. |
| [`ConnectedChannelsView.svelte`](../src/lib/components/channels/ConnectedChannelsView.svelte) | ينسّق سجل الاتصالات V28 وطوبولوجيا الحسابات ومصفوفات القدرات والأذونات وإدارة الانحراف. |
| [`DistributionView.svelte`](../src/lib/components/channels/DistributionView.svelte) | ينسّق أوضاع التوزيع V29 وعائلات النسخ والتغطية والسيناريوهات ونوايا التسليم المثبتة. |
| [`PublishingView.svelte`](../src/lib/components/channels/PublishingView.svelte) | ينسّق لوحة حزم النشر V30 والبوابات والموافقات والإرسال المحاكى وإثبات النشر والتسليم اليدوي. |
| [`PublishingV27View.svelte`](../src/lib/components/channels/PublishingV27View.svelte) | يعرض واجهة النشر التجريبية الأصلية V27 داخل مسار النشر الحالي. |

| `src/lib/channels/audience/` | الغرض |
| --- | --- |
| [`context.ts`](../src/lib/channels/audience/context.ts) | يربط تفاعلات الجمهور بالإصدارات المنشورة ومقاطع التوقيت وسياق المحتوى. |
| [`domain.ts`](../src/lib/channels/audience/domain.ts) | يعرّف تفاعلات الجمهور وسلاسل المحادثات والمسودات وحزم الملاحظات وحالات المراجعة. |
| [`feedback.ts`](../src/lib/channels/audience/feedback.ts) | يُنشئ حزم ملاحظات الجمهور المبنية على الأدلة ويتتبّع توجيهها وقبولها ومعالجتها. |
| [`fixtures.ts`](../src/lib/channels/audience/fixtures.ts) | يهيّئ محادثات وتفاعلات وحالات تغطية تجريبية لواجهة الجمهور V31. |
| [`registry.ts`](../src/lib/channels/audience/registry.ts) | يدير سجلات التفاعلات وأدلة مصدرها بحسب نطاق القناة وحالات التكرار والمراجعة. |
| [`response.ts`](../src/lib/channels/audience/response.ts) | يدير مسودات الردود ومراجعتها، ويتحقق من الأهلية والأذونات قبل التصاريح والمحاكاة. |
| [`view.ts`](../src/lib/channels/audience/view.ts) | يشتق قوائم الانتباه والتصفية وملخصات التفاعلات ومؤشرات تغطية البيانات. |
| [`workspace.css`](../src/lib/channels/audience/workspace.css) | ينسّق واجهة محادثات الجمهور ومسارات المراجعة ومؤشرات السلامة. |

| `src/lib/channels/competitors/` | الغرض |
| --- | --- |
| [`benchmark.ts`](../src/lib/channels/competitors/benchmark.ts) | يختبر قابلية مقارنة العينات ويحسب الأداء النسبي والقيم الشاذة ويثبت مجموعات المقارنة. |
| [`domain.ts`](../src/lib/channels/competitors/domain.ts) | يعرّف ملفات المنافسين والملاحظات والأدلة والمناهج والأنماط وحزم التسليم. |
| [`fixtures.ts`](../src/lib/channels/competitors/fixtures.ts) | يهيّئ ملفات منافسين وملاحظات عامة ونتائج مقارنة اصطناعية داخل مساحة العمل التجريبية. |
| [`registry.ts`](../src/lib/channels/competitors/registry.ts) | يتحقق من هويات المنافسين وتفرّدها ومراجعات الملفات وسياسات المصادر والتصفية. |
| [`selectors.ts`](../src/lib/channels/competitors/selectors.ts) | يستخلص أدلة الأنماط وتغيّرات الملاحظات وفجوات تغطية الموضوعات والصيغ. |
| [`transfer.ts`](../src/lib/channels/competitors/transfer.ts) | يجهّز مقترحات استفادة أصلية من أدلة المنافسين وتسليمات محددة النطاق بعد المراجعة. |
| [`workspace.css`](../src/lib/channels/competitors/workspace.css) | ينسّق سجل المنافسين والخرائط ومقارنات الأداء ولوحات الأدلة. |

| `src/lib/channels/operations/` | الغرض |
| --- | --- |
| [`actions.ts`](../src/lib/channels/operations/actions.ts) | يدير انتقالات الحوادث والمراجعة البشرية وخطوات الاسترداد والمطابقة والإغلاق وتحديث إجراءات التشغيل. |
| [`domain.ts`](../src/lib/channels/operations/domain.ts) | يعرّف الحوادث والقدرات ومراحل الاسترداد ومستويات الخطورة والإيصالات ونطاق العمليات. |
| [`fixtures.ts`](../src/lib/channels/operations/fixtures.ts) | يهيّئ حالات الحوادث والتصعيد ونتائج إجراءات الاسترداد التجريبية. |
| [`impact.ts`](../src/lib/channels/operations/impact.ts) | يفحص صحة القدرات واعتماديات الإصدارات ومدى التأثير على الاستمرارية والمواعيد. |
| [`review.ts`](../src/lib/channels/operations/review.ts) | يبني مقترحات مراجعة ما بعد الحادث واختبارات الانحدار وإجراءات المتابعة. |
| [`safety.ts`](../src/lib/channels/operations/safety.ts) | يتحقق من أذونات الاسترداد وسلامة إعادة المحاولة ونتائج المطابقة ومتطلبات إغلاق الحادث. |
| [`selectors.ts`](../src/lib/channels/operations/selectors.ts) | يشتق قائمة الحوادث والملخصات ومؤشرات الموثوقية والتغطية من السجلات. |
| [`workspace.css`](../src/lib/channels/operations/workspace.css) | ينسّق لوحة الحوادث ومسارات الاسترداد ومصفوفة الصحة والمفتّش. |

| `src/lib/channels/publishing/` | الغرض |
| --- | --- |
| [`checks.ts`](../src/lib/channels/publishing/checks.ts) | يفحص متطلبات النشر والأدلة والصلاحيات والحقوق وسلامة حزمة الإصدار قبل الإرسال. |
| [`contract.ts`](../src/lib/channels/publishing/contract.ts) | يعرّف عقود حزم النشر ويحسب البصمات والفروق ويجمّد المراجعات ويربطها بنوايا التوزيع. |
| [`evidence.ts`](../src/lib/channels/publishing/evidence.ts) | يطابق نتائج النشر المتوقعة والملاحظة ويشتق حالة العمليات ومراجع إثبات النشر والحوادث. |
| [`fixtures.ts`](../src/lib/channels/publishing/fixtures.ts) | يهيّئ حزم النشر التجريبية وسجل محاولاتها وإيصالاتها. |
| [`repository.ts`](../src/lib/channels/publishing/repository.ts) | يدير مسودات الإصدارات ومراجعاتها وموافقاتها ومحاكاة الإرسال والتحقق والتسليم اليدوي. |

| `src/lib/components/channels/audience/` | الغرض |
| --- | --- |
| [`Bridge.svelte`](../src/lib/components/channels/audience/Bridge.svelte) | يعرض حزم ملاحظات الجمهور ومسارات توجيهها إلى الوحدات الإبداعية والتحليلية. |
| [`Conversation.svelte`](../src/lib/components/channels/audience/Conversation.svelte) | يعرض المحادثة والتفاعلات المرتبطة ويتيح إعداد مسودة رد ومراجعتها. |
| [`Lens.svelte`](../src/lib/components/channels/audience/Lens.svelte) | يفحص الإصدار ومقطع المحتوى والمصادر المرتبطة بالتفاعل المحدد. |
| [`Safety.svelte`](../src/lib/components/channels/audience/Safety.svelte) | يعرض أهلية الرد وأذونات الخصوصية والمراجعة ومخاطر تكرار الردود. |
| [`Signals.svelte`](../src/lib/components/channels/audience/Signals.svelte) | يعرض المقاييس الأصلية للمنصات وإشارات الجمهور والتغطية وحدود البيانات. |

| `src/lib/components/channels/competitors/` | الغرض |
| --- | --- |
| [`Benchmarks.svelte`](../src/lib/components/channels/competitors/Benchmarks.svelte) | يعرض نتائج مجموعات المقارنة ومعايير قابلية المقارنة والأداء النسبي. |
| [`Evidence.svelte`](../src/lib/components/channels/competitors/Evidence.svelte) | يفحص أدلة الملاحظات والمصدر وسياسة الاستخدام وحدود الاستدلال. |
| [`Gallery.svelte`](../src/lib/components/channels/competitors/Gallery.svelte) | يعرض نماذج المحتوى والملاحظات والأداء الشاذ للمنافسين. |
| [`Intelligence.svelte`](../src/lib/components/channels/competitors/Intelligence.svelte) | يعرض الأنماط المتكررة والتغيّرات وفجوات تغطية الموضوعات والصيغ. |
| [`Landscape.svelte`](../src/lib/components/channels/competitors/Landscape.svelte) | يعرض خريطة التموضع النوعي والمقارنة بين المنافسين. |
| [`Registry.svelte`](../src/lib/components/channels/competitors/Registry.svelte) | يعرض قائمة المنافسين ويتيح تحرير ملفاتهم ومراجعاتهم وتصفية الملاحظات. |
| [`Transfer.svelte`](../src/lib/components/channels/competitors/Transfer.svelte) | يتيح إعداد حزمة استفادة أصلية من الأدلة ومراجعة وجهتها قبل التسليم. |

| `src/lib/components/channels/connected-channels/` | الغرض |
| --- | --- |
| [`ConnectedChannelsDriftImpactAndWizard.svelte`](../src/lib/components/channels/connected-channels/ConnectedChannelsDriftImpactAndWizard.svelte) | يعرض انحراف الاتصالات وآثاره ومعالج إضافة الحساب المحلي واختبار الاتصال. |
| [`ConnectedChannelsLeftRegistry.svelte`](../src/lib/components/channels/connected-channels/ConnectedChannelsLeftRegistry.svelte) | يعرض سجل القنوات والحسابات ويسمح بتحديد الاتصال وتصفيته. |
| [`ConnectedChannelsPermissionAndHealth.svelte`](../src/lib/components/channels/connected-channels/ConnectedChannelsPermissionAndHealth.svelte) | يعرض أذونات الحساب وصحة القدرات ونتائج فحوص الاتصال. |
| [`ConnectedChannelsRightInspector.svelte`](../src/lib/components/channels/connected-channels/ConnectedChannelsRightInspector.svelte) | يفحص تفاصيل الاتصال والقدرات والمخاطر والإجراءات المتاحة. |
| [`ConnectedChannelsTopologyAndMatrix.svelte`](../src/lib/components/channels/connected-channels/ConnectedChannelsTopologyAndMatrix.svelte) | يعرض علاقات الحسابات والوجهات ومصفوفة قدرات المنصات. |

| `src/lib/components/channels/distribution/` | الغرض |
| --- | --- |
| [`DistributionAtlasAndMatrixModes.svelte`](../src/lib/components/channels/distribution/DistributionAtlasAndMatrixModes.svelte) | يعرض خريطة التوزيع ومصفوفة ربط المحتوى بنسخ المنصات. |
| [`DistributionContextualBottomDock.svelte`](../src/lib/components/channels/distribution/DistributionContextualBottomDock.svelte) | يعرض ملخص الأدلة والتغطية وإجراءات التوزيع بحسب الوضع النشط. |
| [`DistributionLeftPortfolioAndFamily.svelte`](../src/lib/components/channels/distribution/DistributionLeftPortfolioAndFamily.svelte) | يعرض محفظة المواد المصدرية وعائلات المحتوى ويتيح اختيارها. |
| [`DistributionRightInspector.svelte`](../src/lib/components/channels/distribution/DistributionRightInspector.svelte) | يفحص النسخة والتبعيات وسلامة الرسالة وشروط جاهزية الوجهة. |
| [`DistributionScenariosLifecycleAndHandoffModes.svelte`](../src/lib/components/channels/distribution/DistributionScenariosLifecycleAndHandoffModes.svelte) | يعرض بدائل السيناريو ومراحل التوزيع ومراجعة نوايا التسليم. |
| [`DistributionWavesCoverageAndJourneyModes.svelte`](../src/lib/components/channels/distribution/DistributionWavesCoverageAndJourneyModes.svelte) | يعرض موجات النشر وتغطية المحتوى ورحلة الجمهور بين النسخ. |

| `src/lib/components/channels/operations/` | الغرض |
| --- | --- |
| [`Dependencies.svelte`](../src/lib/components/channels/operations/Dependencies.svelte) | يعرض علاقات الحادث والقدرات والإصدارات المتأثرة وخيارات الاستمرارية. |
| [`Evidence.svelte`](../src/lib/components/channels/operations/Evidence.svelte) | يعرض تسلسل أدلة الحادث ومراجع الإيصالات والفحوص. |
| [`Incidents.svelte`](../src/lib/components/channels/operations/Incidents.svelte) | يعرض قائمة الحوادث وحالاتها وخطورتها وأولوية المراجعة. |
| [`Postmortem.svelte`](../src/lib/components/channels/operations/Postmortem.svelte) | يعرض مراجعة أسباب الحوادث ومقترحات المتابعة واختبارات الانحدار. |
| [`Reconciliation.svelte`](../src/lib/components/channels/operations/Reconciliation.svelte) | يعرض مطابقة العملية ونتائج النشر غير المؤكدة قبل إعادة المحاولة. |
| [`Recovery.svelte`](../src/lib/components/channels/operations/Recovery.svelte) | يعرض خطوات الاسترداد والموافقات وشروط التحقق منها. |
| [`Reliability.svelte`](../src/lib/components/channels/operations/Reliability.svelte) | يعرض ملخص موثوقية القنوات وتغطية القدرات والحالات المفتوحة. |

| `src/lib/components/channels/publishing/` | الغرض |
| --- | --- |
| [`Artwork.svelte`](../src/lib/components/channels/publishing/Artwork.svelte) | يعرض معاينات مواد النشر وأغلفة الحزم. |
| [`Board.svelte`](../src/lib/components/channels/publishing/Board.svelte) | يعرض مراحل حزم النشر وقائمة الإصدارات ويسمح بتحديد الحزمة. |
| [`Details.svelte`](../src/lib/components/channels/publishing/Details.svelte) | يعرض تفاصيل الحزمة وبصمتها والموافقات والإرسال وإثبات النشر. |
| [`workbench.css`](../src/lib/components/channels/publishing/workbench.css) | ينسّق لوحة النشر وبطاقات الإصدارات ومفتّش التسليم والتحقق. |

| `docs/` | الغرض |
| --- | --- |
| [`channels-v27.md`](./channels-v27.md) | يصف اتصالات القنوات وقدرات المنصات وتخطيط الإصدارات وعمليات التوزيع. |
| [`audience-v31.md`](./audience-v31.md) | يوثّق واجهة محادثات الجمهور ومراجعة الردود وحزم الملاحظات المرتبطة بالمصادر. |
| [`competitors-v32.md`](./competitors-v32.md) | يوثّق سجل المنافسين ومجموعات المقارنة والأنماط الإبداعية والفجوات وسياسات الأدلة. |
| [`connected-channels-v28.md`](./connected-channels-v28.md) | يوثّق سجل اتصالات الحسابات وقدرات المنصات والأذونات وصحة الاتصال. |
| [`distribution-v29.md`](./distribution-v29.md) | يوثّق هندسة توزيع المحتوى وعائلات النسخ والتغطية وموجات النشر ونوايا التسليم. |
| [`operations-v33.md`](./operations-v33.md) | يوثّق إدارة الحوادث والاستمرارية ومطابقة النتائج والاسترداد المحاكى والتحقق. |
| [`publishing-v30.md`](./publishing-v30.md) | يوثّق حزم الإصدارات وبصماتها والموافقات والإرسال التجريبي وإثبات النشر والتسليم اليدوي. |

| `verification/` | الغرض |
| --- | --- |
| [`channels-v27-browser-results.json`](../verification/channels-v27-browser-results.json) | يوثّق 13 فحصاً في المتصفح للتبديل بين القنوات والنشر المحاكى وحدود بيانات المنافسين. |
| [`channels-v27-browser-smoke.mjs`](../verification/channels-v27-browser-smoke.mjs) | يختبر التبديل بين القنوات والنشر المحاكى وحدود بيانات المنافسين في المتصفح. |
| [`channels-v27.test.ts`](../verification/channels-v27.test.ts) | يختبر تغطية المنصات وأذونات الحسابات وقيود النشر والمقاييس الأصلية. |
| [`audience-v31-browser-results.json`](../verification/audience-v31-browser-results.json) | يوثّق 28 فحصاً في المتصفح حول تفاعلات الجمهور ومراجعة الردود والخصوصية وحزم الملاحظات. |
| [`audience-v31-browser-smoke.mjs`](../verification/audience-v31-browser-smoke.mjs) | يختبر في المتصفح تفاعلات الجمهور ومراجعة الردود والخصوصية وحزم الملاحظات. |
| [`audience-v31.test.ts`](../verification/audience-v31.test.ts) | يختبر عزل التفاعلات وربطها بالمصادر وشروط الرد والمراجعة وتوجيه الملاحظات. |
| [`competitors-v32-browser-results.json`](../verification/competitors-v32-browser-results.json) | يوثّق 40 فحصاً في المتصفح حول سجل المنافسين ومقارنات الأداء والأدلة وحزم الاستفادة. |
| [`competitors-v32-browser-smoke.mjs`](../verification/competitors-v32-browser-smoke.mjs) | يختبر في المتصفح سجل المنافسين ومقارنات الأداء والأدلة وحزم الاستفادة. |
| [`competitors-v32.test.ts`](../verification/competitors-v32.test.ts) | يختبر هويات المنافسين وسياسات المصادر وقابلية المقارنة والأنماط والتسليم. |
| [`connected-channels-v28-browser-results.json`](../verification/connected-channels-v28-browser-results.json) | يوثّق 8 فحوصات في المتصفح حول سجل الاتصالات وقدرات المنصات وانحراف الأذونات وصحتها. |
| [`connected-channels-v28-browser-smoke.mjs`](../verification/connected-channels-v28-browser-smoke.mjs) | يختبر في المتصفح سجل الاتصالات وقدرات المنصات وانحراف الأذونات وصحتها. |
| [`connected-channels-v28.test.ts`](../verification/connected-channels-v28.test.ts) | يختبر هويات الحسابات والأذونات والقدرات وصحة الاتصالات والتبعيات. |
| [`distribution-v29-browser-results.json`](../verification/distribution-v29-browser-results.json) | يوثّق 7 فحوصات في المتصفح حول مصفوفة التوزيع والموجات والتغطية والسيناريوهات ونوايا التسليم. |
| [`distribution-v29-browser-smoke.mjs`](../verification/distribution-v29-browser-smoke.mjs) | يختبر في المتصفح مصفوفة التوزيع والموجات والتغطية والسيناريوهات ونوايا التسليم. |
| [`distribution-v29.test.ts`](../verification/distribution-v29.test.ts) | يختبر سلامة الرسالة والتغطية ومنع تكرار المواد ودورات التبعية ونوايا الإصدار. |
| [`operations-v33-browser-results.json`](../verification/operations-v33-browser-results.json) | يوثّق 30 فحصاً في المتصفح حول مراجعة الحوادث والمطابقة والاسترداد والموثوقية. |
| [`operations-v33-browser-smoke.mjs`](../verification/operations-v33-browser-smoke.mjs) | يختبر في المتصفح مراجعة الحوادث والمطابقة والاسترداد والموثوقية. |
| [`operations-v33.test.ts`](../verification/operations-v33.test.ts) | يختبر انتقالات الحوادث وشروط الاسترداد وسلامة إعادة المحاولة ومطابقة نتائج النشر. |
| [`publishing-v30-browser-results.json`](../verification/publishing-v30-browser-results.json) | يوثّق 31 فحصاً في المتصفح حول حزم الإصدارات والبوابات والموافقات والتسليم والتحقق. |
| [`publishing-v30-browser-smoke.mjs`](../verification/publishing-v30-browser-smoke.mjs) | يختبر في المتصفح حزم الإصدارات والبوابات والموافقات والتسليم والتحقق. |
| [`publishing-v30.test.ts`](../verification/publishing-v30.test.ts) | يختبر تثبيت مراجعات الإصدار وبصماته والموافقات ومنع تكرار الإرسال وأدلة النشر. |

<a id="strategy"></a>
## الاستراتيجية (Strategy)

**87 ملفاً** · [العودة إلى الفهرس](#file-index)

يوفّر المساران `/strategy/doctrine-positioning` و`/strategy/growth-monetization` العقيدة والتموضع ومركز قيادة النمو وفرص النمو وخطط التدخل وتحقيق الدخل والاقتصاديات. تربط المراجعة البشرية المقترحات بالأدلة والأهداف والميزانيات ومراجع القدرات، وتستهلك Strategy أدلة نشر المشروع من Analyze وChannels. تحسب الخدمات المالية المشتركة السيناريوهات ونقاط التعادل والتكاليف دون معاملات مالية فعلية.

| `src/routes/` | الغرض |
| --- | --- |
| [`strategy/+page.ts`](../src/routes/strategy/+page.ts) | يعيد توجيه جذر Strategy إلى صفحة Doctrine & Positioning. |
| [`strategy/doctrine-positioning/+page.svelte`](../src/routes/strategy/doctrine-positioning/+page.svelte) | يعرض مساحة هوية القناة والعقيدة والتموضع الاستراتيجي. |
| [`strategy/growth-monetization/+page.svelte`](../src/routes/strategy/growth-monetization/+page.svelte) | يعرض مساحة النمو وتحقيق الدخل بأوضاعها الأربعة. |

| `src/lib/components/strategy/` | الغرض |
| --- | --- |
| [`Allocation.svelte`](../src/lib/components/strategy/Allocation.svelte) | يعرض لوحة تخصيص ساعات النمو والاحتياطي والأطروحات والفرص. |
| [`AllocationHistory.svelte`](../src/lib/components/strategy/AllocationHistory.svelte) | يعرض مراجعات تخصيص الموارد وسجل الالتزامات وفروق الخطط. |
| [`AllocationInbox.svelte`](../src/lib/components/strategy/AllocationInbox.svelte) | يعرض حزم الالتزامات الواردة للاستفادة منها في Growth Playbooks. |
| [`AllocationInspector.svelte`](../src/lib/components/strategy/AllocationInspector.svelte) | يفحص فرصة النمو والقدرة والأدلة والالتزامات المرتبطة بها. |
| [`AllocationReview.svelte`](../src/lib/components/strategy/AllocationReview.svelte) | يعرض مقترحات التخصيص والمراجعة البشرية والقرار الاستراتيجي. |
| [`Command.svelte`](../src/lib/components/strategy/Command.svelte) | يعرض مركز قيادة النمو وتقييمات الأداء والفرص وقائمة القرارات. |
| [`Commercial.svelte`](../src/lib/components/strategy/Commercial.svelte) | يعرض المحفظة الشهرية ونماذج الدخل والجاهزية ومفتّش المقترح الاقتصادي. |
| [`CommercialEditor.svelte`](../src/lib/components/strategy/CommercialEditor.svelte) | يحرّر الافتراضات المالية ومسودات السيناريو والمقترح مع حفظ المراجعات. |
| [`CommercialLab.svelte`](../src/lib/components/strategy/CommercialLab.svelte) | يعرض مقارنة السيناريوهات المالية وتغيّرات الافتراضات ونقطة التعادل المرتبطة. |
| [`CommercialReview.svelte`](../src/lib/components/strategy/CommercialReview.svelte) | يعرض مراجعة المقترح الاقتصادي في مركز قيادة النمو ويسجّل مبررات القرار البشري. |
| [`CommercialRisk.svelte`](../src/lib/components/strategy/CommercialRisk.svelte) | يعرض تكاليف الذكاء الاصطناعي وجودة الإيرادات والتسرب واختبارات الحساسية والضغوط. |
| [`CommercialValue.svelte`](../src/lib/components/strategy/CommercialValue.svelte) | يعرض سلسلة قيمة الجمهور والمحتوى المجاني وفجوة القيمة والعرض المدفوع ومتطلبات الثقة. |
| [`CommitmentDetails.svelte`](../src/lib/components/strategy/CommitmentDetails.svelte) | يفحص الالتزام الاستراتيجي وحدود الموارد والأدلة والمراجعات. |
| [`Composer.svelte`](../src/lib/components/strategy/Composer.svelte) | يعرض تركيب خطة التدخل ومراحلها وقياسها ومراجعتها. |
| [`Doctrine.svelte`](../src/lib/components/strategy/Doctrine.svelte) | يعرض العقيدة الاستراتيجية وأهداف القناة وسجل اعتمادها. |
| [`Economics.svelte`](../src/lib/components/strategy/Economics.svelte) | يعرض حاسبة اقتصاديات الحلقة والإيرادات والتكاليف ووقت الإنتاج. |
| [`Editor.svelte`](../src/lib/components/strategy/Editor.svelte) | يحرّر مسودات العقيدة والأهداف وخطط النمو والقرارات ضمن سياق المراجعة. |
| [`Growth.svelte`](../src/lib/components/strategy/Growth.svelte) | ينسّق التنقل بين مركز القيادة وفرص النمو وخطط التدخل والاقتصاديات. |
| [`Handoffs.svelte`](../src/lib/components/strategy/Handoffs.svelte) | يعرض معاينة حزم النمو وتسليماتها ونتائج المراجعة المحلية. |
| [`InterventionEditor.svelte`](../src/lib/components/strategy/InterventionEditor.svelte) | يحرّر مراحل خطة التدخل وشروط القياس والإيقاف. |
| [`InterventionMap.svelte`](../src/lib/components/strategy/InterventionMap.svelte) | يُظهر العلاقات والتبعيات وترتيب مراحل التدخل. |
| [`InterventionOutcome.svelte`](../src/lib/components/strategy/InterventionOutcome.svelte) | يعرض مراجعة نتائج التدخل ومقترحات التعلّم والمتابعة. |
| [`InterventionPackets.svelte`](../src/lib/components/strategy/InterventionPackets.svelte) | يعرض حزم تسليم التدخل وحالاتها واستجابات الجهات المستقبلة. |
| [`Landscape.svelte`](../src/lib/components/strategy/Landscape.svelte) | يعرض تغطية أهداف النمو وعلاقات الفرص والتخصيص الاستراتيجي. |
| [`Playbooks.svelte`](../src/lib/components/strategy/Playbooks.svelte) | يعرض خطط النمو وتجميع التدخلات ومسارات الانتقال إلى محرّر التدخل أو الحاسبة. |
| [`Positioning.svelte`](../src/lib/components/strategy/Positioning.svelte) | يعرض تموضع القناة والجمهور وعرض القيمة ومحاور المحتوى. |
| [`Reassessment.svelte`](../src/lib/components/strategy/Reassessment.svelte) | يعرض أسباب إعادة التقييم عند تغيّر الأدلة أو الظروف أو المراجعات. |
| [`Skills.svelte`](../src/lib/components/strategy/Skills.svelte) | يعرض مراجع المهارات المطلوبة وحالات توافرها وتوافقها وأذوناتها. |
| [`ThesisEditor.svelte`](../src/lib/components/strategy/ThesisEditor.svelte) | يحرّر أطروحات النمو وربط الفرص والأهداف والموارد. |
| [`Workspace.svelte`](../src/lib/components/strategy/Workspace.svelte) | يمتلك واجهة Strategy المشتركة لاختيار النطاق وعرض العقيدة أو النمو وسجل القرارات. |

| `src/lib/strategy/` | الغرض |
| --- | --- |
| [`allocation-draft.ts`](../src/lib/strategy/allocation-draft.ts) | يدير مسودات تخصيص النمو وتعديل الحصص والأطروحات والتراجع والإعادة. |
| [`allocation-handoffs.ts`](../src/lib/strategy/allocation-handoffs.ts) | يبني حزم الالتزام المثبتة على المراجعات ويمنع التكرار ويربطها بخطط التدخل والنتائج. |
| [`allocation-rules.ts`](../src/lib/strategy/allocation-rules.ts) | يتحقق من مراجع الفرص والالتزامات والقيود وصلاحية القرارات والتسليمات. |
| [`allocation-seed.ts`](../src/lib/strategy/allocation-seed.ts) | يهيّئ الأطروحات والقدرة الاستراتيجية والفرص والالتزامات التجريبية. |
| [`allocation-workflow.ts`](../src/lib/strategy/allocation-workflow.ts) | ينسّق تقديم التخصيص للمراجعة البشرية واعتماد الالتزامات وإعادة تقييمها. |
| [`allocation.css`](../src/lib/strategy/allocation.css) | ينسّق لوحة فرص النمو وتخصيص القدرة والاحتياطي والمفتّش. |
| [`allocation.ts`](../src/lib/strategy/allocation.ts) | يعرّف أنواع أطروحات النمو وخطط تخصيص القدرة والحصص والمقترحات والالتزامات. |
| [`assessment.ts`](../src/lib/strategy/assessment.ts) | يقيّم أبعاد النمو والأدلة والقيود والبيانات الوصفية ويحل مراجع المهارات. |
| [`capacity.ts`](../src/lib/strategy/capacity.ts) | يحسب الدقائق والحصص والاحتياطي المحمي والقدرة المتاحة ويتحقق من حدود التخصيص. |
| [`commercial-analysis.ts`](../src/lib/strategy/commercial-analysis.ts) | يشتق مقارنات المراجعات والسيناريوهات واختبارات الضغط على مكونات الإيرادات والتكاليف. |
| [`commercial-costs.ts`](../src/lib/strategy/commercial-costs.ts) | يربط تقديرات تكلفة الذكاء الاصطناعي وتفاصيل الرسوم والاستردادات بالإيرادات والتكاليف. |
| [`commercial-evidence.ts`](../src/lib/strategy/commercial-evidence.ts) | يقدّم حزم أدلة جاهزية نموذج الدخل التجريبية محددة النطاق والمراجعة والصلاحية الزمنية. |
| [`commercial-review.ts`](../src/lib/strategy/commercial-review.ts) | يُقيّم جاهزية مقترح تحقيق الدخل ويثبت المراجعة البشرية والتسليم المحاكى ضمن نطاق القرار. |
| [`commercial-revisions.ts`](../src/lib/strategy/commercial-revisions.ts) | يدير نماذج الدخل ومسودات الافتراضات ونسخ السيناريو والمقترحات وسجل المراجعات. |
| [`commercial-seed.ts`](../src/lib/strategy/commercial-seed.ts) | يهيّئ المحفظة الشهرية والسيناريوهات البديلة ومثال الحزمة التعليمية المدفوعة. |
| [`commercial-selectors.ts`](../src/lib/strategy/commercial-selectors.ts) | يحسب قائمة الإيرادات والتكاليف ونقطة التعادل وتخصيص اقتصاديات الوحدات والالتزام. |
| [`commercial.css`](../src/lib/strategy/commercial.css) | ينسّق واجهة الاقتصاديات الشهرية والرسوم والمفتّش والجداول المتجاوبة. |
| [`commercial.ts`](../src/lib/strategy/commercial.ts) | يعرّف نماذج الإيرادات والافتراضات والسيناريوهات والمقترحات الاقتصادية وإيصالات المراجعة. |
| [`decisions.ts`](../src/lib/strategy/decisions.ts) | يبني فرضيات النمو ويختبر الأدلة ويقدّم القرارات للمراجعة ويسجّل الاعتماد ويتحقق من صلاحيته. |
| [`doctrine.ts`](../src/lib/strategy/doctrine.ts) | يفحص عقيدة القناة وتعارض الأهداف والاتساق الاستراتيجي ويعتمد المراجعات. |
| [`domain.ts`](../src/lib/strategy/domain.ts) | يعرّف عقود الاستراتيجية وإصدارات العقيدة والأهداف والقرارات وسجلات التسليم وحالة مساحة العمل. |
| [`economics.ts`](../src/lib/strategy/economics.ts) | يحسب اقتصاديات الحلقة ونقطة التعادل ومقارنة التكلفة والعائد والحساسية باستخدام الخدمات المالية المشتركة. |
| [`fixtures.ts`](../src/lib/strategy/fixtures.ts) | يهيّئ بيانات Strategy التجريبية ويُنشئ مساحة عمل وقناة فعلية فارغة من المقاييس غير المتوفرة. |
| [`handoffs.ts`](../src/lib/strategy/handoffs.ts) | يُنشئ معاينات تسليم النمو والإنتاج والتجارب ويعالج النتائج والاستجابات المحاكاة. |
| [`intervention-delivery.ts`](../src/lib/strategy/intervention-delivery.ts) | يبني حزم التدخل ويختبر نطاقها وصلاحيتها وتكرارها ويدير حالة الاستلام والإلغاء. |
| [`intervention-insights.ts`](../src/lib/strategy/intervention-insights.ts) | يقارن مراجعات التدخل ويحسب تغيّرات القياس ويفحص شروط الإيقاف ويبني مقترحات التعلّم. |
| [`intervention-outcome.ts`](../src/lib/strategy/intervention-outcome.ts) | يحمّل نتائج التجارب المراجعة ويسجّل قرار المتابعة لحزمة التدخل. |
| [`intervention-review.ts`](../src/lib/strategy/intervention-review.ts) | يدير إنشاء الخطط ومسوداتها وتعديلات المراجعة والتراجع وإثباتات الجاهزية والقرار البشري. |
| [`intervention-rules.ts`](../src/lib/strategy/intervention-rules.ts) | يتحقق من نسخة الخطة والقدرة والأدلة والأذونات وصلاحية حزم التدخل. |
| [`intervention-source.ts`](../src/lib/strategy/intervention-source.ts) | يحل الالتزامات ومراجع التعلّم والمهارات ويؤلف مراحل الخطة وشروط الإيقاف. |
| [`intervention.css`](../src/lib/strategy/intervention.css) | ينسّق واجهة Growth Playbooks ومحرّر التدخل وحزم التسليم والتقييم. |
| [`intervention.ts`](../src/lib/strategy/intervention.ts) | يعرّف عقود خطط التدخل والمراحل والأدلة والموافقات والحزم والنتائج. |
| [`landscape.ts`](../src/lib/strategy/landscape.ts) | يشتق تغطية أهداف النمو وعلاقات الفرص والمخاطر ومقارنات التخصيص. |
| [`styles.css`](../src/lib/strategy/styles.css) | يوفّر التصميم المشترك لواجهات Strategy والعقيدة والنمو والمربعات الحوارية. |
| [`workspace.svelte.ts`](../src/lib/strategy/workspace.svelte.ts) | يحتفظ بمخازن Strategy حسب مساحة العمل والقناة ويحل سياق المشروع وأدلة النشر المرتبطة وحالة القراءة فقط. |

| `src/lib/shared/economics/` | الغرض |
| --- | --- |
| [`money.ts`](../src/lib/shared/economics/money.ts) | يطبق حسابات الوحدات النقدية الصغرى بدقة صحيحة ويدقق العملات والفترات ونقاط التعادل. |
| [`scenarios.ts`](../src/lib/shared/economics/scenarios.ts) | يقارن السيناريوهات المالية ويحسب تركّز الإيرادات وتأثير الضغوط المستقلة. |
| [`validation.ts`](../src/lib/shared/economics/validation.ts) | يتحقق من نطاق السجلات وعدم تكرار الإيرادات والتكاليف والتخصيص، ويحسب الفائض الاقتصادي وحدود الاستثمار. |

| `docs/` | الغرض |
| --- | --- |
| [`growth-opportunities-v5.md`](./growth-opportunities-v5.md) | يوثّق أطروحات النمو وتخصيص القدرة ومراجعة الالتزامات وحزم التسليم والاختبارات. |
| [`growth-playbooks-v5.md`](./growth-playbooks-v5.md) | يوثّق تركيب التدخلات وخطط القياس والمراجعة البشرية وحزم التسليم ونتائج التعلّم. |
| [`monetization-v5.md`](./monetization-v5.md) | يوثّق نماذج الإيرادات والسيناريوهات واقتصاديات الوحدات واختبارات الضغط والمقترحات الاقتصادية والاختبارات. |
| [`strategy-v5.md`](./strategy-v5.md) | يوثّق عقيدة القناة والتموضع ومركز قيادة النمو وقيود الأدلة والقرارات الاستراتيجية. |

| `verification/` | الغرض |
| --- | --- |
| [`growth-opportunities-v5-browser-results.json`](../verification/growth-opportunities-v5-browser-results.json) | يوثّق 27 فحصاً في المتصفح حول لوحة تخصيص الموارد والاحتياطي ومراجعة الالتزامات والتسليم. |
| [`growth-opportunities-v5-browser-smoke.mjs`](../verification/growth-opportunities-v5-browser-smoke.mjs) | يختبر في المتصفح لوحة تخصيص الموارد والاحتياطي ومراجعة الالتزامات والتسليم. |
| [`growth-opportunities-v5.test.ts`](../verification/growth-opportunities-v5.test.ts) | يختبر نطاق الفرص وتخصيص القدرة والاحتياطي وحالات المقترحات وقيود التسليم. |
| [`growth-playbooks-v5-browser-results.json`](../verification/growth-playbooks-v5-browser-results.json) | يوثّق 30 فحصاً في المتصفح حول تركيب التدخلات ومراجعتها وحزم التسليم وتقييم النتائج. |
| [`growth-playbooks-v5-browser-smoke.mjs`](../verification/growth-playbooks-v5-browser-smoke.mjs) | يختبر في المتصفح تركيب التدخلات ومراجعتها وحزم التسليم وتقييم النتائج. |
| [`growth-playbooks-v5.test.ts`](../verification/growth-playbooks-v5.test.ts) | يختبر إصدارات الخطط والأدلة وحدود القدرة والمراجعة البشرية وحالات الحزم والنتائج. |
| [`monetization-v5-browser-results.json`](../verification/monetization-v5-browser-results.json) | يوثّق 33 فحصاً في المتصفح حول سيناريوهات الاقتصاديات والافتراضات والجاهزية والمقترحات الاقتصادية. |
| [`monetization-v5-browser-smoke.mjs`](../verification/monetization-v5-browser-smoke.mjs) | يختبر في المتصفح سيناريوهات الاقتصاديات والافتراضات والجاهزية والمقترحات الاقتصادية. |
| [`monetization-v5.test.ts`](../verification/monetization-v5.test.ts) | يختبر دقة الحسابات المالية ومنع التكرار والتخصيص والضغط المالي والمراجعة وعزل النطاق. |
| [`strategy-v5-browser-results.json`](../verification/strategy-v5-browser-results.json) | يوثّق 34 فحصاً في المتصفح حول عقيدة القناة والتموضع وتقييمات النمو والقرارات والاقتصاديات. |
| [`strategy-v5-browser-smoke.mjs`](../verification/strategy-v5-browser-smoke.mjs) | يختبر في المتصفح عقيدة القناة والتموضع وتقييمات النمو والقرارات والاقتصاديات. |
| [`strategy-v5.test.ts`](../verification/strategy-v5.test.ts) | يختبر الأدلة والأهداف والمراجعة البشرية وحدود القرار والتسليم والاقتصاديات. |

<a id="static-assets"></a>
## الملفات الثابتة (Static assets)

**20 ملفاً** · [العودة إلى الفهرس](#file-index)

| `static/` | الغرض |
| --- | --- |
| [`favicon.svg`](../static/favicon.svg) | يوفّر أيقونة علامة تبويب المتصفح لتطبيق VAS. |

| `static/images/` | الغرض |
| --- | --- |
| [`moment-reference.png`](../static/images/moment-reference.png) | يوفّر لوحة الصور للقطات الثابتة في Key Moments وملصقات Studio النموذجية. |
| [`reference-0.png`](../static/images/reference-0.png) | يعرض صورة فحص رأس مفردة بتدرج رمادي مع طبقة معاينة فيديو. |
| [`reference-1.png`](../static/images/reference-1.png) | يعرض رسماً تشريحياً وردياً للدماغ مع أوعية دموية حمراء. |
| [`reference-2.png`](../static/images/reference-2.png) | يزاوج صورتَي فحص مع علامات ملوّنة. |
| [`reference-3.png`](../static/images/reference-3.png) | يزاوج صورتَين مصغرتَين لفحصين حول زر تشغيل مركزي. |
| [`reference-4.png`](../static/images/reference-4.png) | يعرض لقطة مقربة لرسم تشريحي وردي للدماغ. |
| [`reference-5.png`](../static/images/reference-5.png) | يعرض مخططاً أزرق للجمجمة مع سهم أحمر منحني. |
| [`reference-6.png`](../static/images/reference-6.png) | يعرض صورة فحص بتدرج رمادي فوق تسمية علامات النزف تحت الجافية الحاد (acute SDH). |
| [`reference-7.png`](../static/images/reference-7.png) | يعرض صورة فحص بتدرج رمادي مع شارة عالية التأثير باللون الأخضر المزرق. |
| [`reference-8.png`](../static/images/reference-8.png) | يزاوج صورة فحص محورية مع نموذج وردي للدماغ. |
| [`reference-9.png`](../static/images/reference-9.png) | يضع صورة فحص صغيرة بتدرج رمادي بجانب عنوان مقال مقتطع. |
| [`reference-10.png`](../static/images/reference-10.png) | يعرض دماغاً تشريحياً متعدد الألوان على خلفية زرقاء داكنة. |
| [`reference-11.png`](../static/images/reference-11.png) | يعرض صورة فحص طويلة بتدرج رمادي داخل بطاقة بإطار أخضر. |
| [`reference-12.png`](../static/images/reference-12.png) | يعرض بطاقة نقاط تعلّم بإطار أرجواني وصورة فحص مقتطعة. |
| [`reference-13.png`](../static/images/reference-13.png) | يعرض صورة فحص مكبّرة بتدرج رمادي متمركزة في الإطار. |
| [`reference-14.png`](../static/images/reference-14.png) | يعرض جزءاً من بطاقة باللون الأخضر المزرق مع عدّاد وصورة فحص محاذاة لليمين. |
| [`reference-15.png`](../static/images/reference-15.png) | يعرض جزءاً من بطاقة بإطار ذهبي مع صورة فحص بتدرج رمادي. |
| [`reference-16.png`](../static/images/reference-16.png) | يعرض بطاقة عنابية مع مؤشر تعليق وصورة فحص. |
| [`reference-17.png`](../static/images/reference-17.png) | يعرض بطاقة بإطار أرجواني مع صورة فحص على اليمين. |

<a id="verification-tools"></a>
## أدوات التحقق (Verification tools)

**5 ملفات** · [العودة إلى الفهرس](#file-index)

تدعم الملفات أدناه عدة مساحات عمل. وتظهر الاختبارات الخاصة بكل ميزة وتقارير المتصفح المحفوظة بجانب تلك الميزة.

| `verification/` | الغرض |
| --- | --- |
| [`import-skills-map.mjs`](../verification/import-skills-map.mjs) | يحلّل بيانات Skills Map الوصفية ويحسب تجزئة (hash) المصدر ويولّد سجل TypeScript. |
| [`README.md`](../verification/README.md) | يسرد أوامر التحقق وفحوص المسارات والاختبارات وحالات المتصفح الخاصة بالوحدات وتكامل WPI-01. |
| [`routes-smoke.mjs`](../verification/routes-smoke.mjs) | يتحقق من استجابات HTTP وإعادة التوجيه للمسارات الأساسية والقديمة ونقاط دخول نطاقات مساحات العمل مقابل خادم قيد التشغيل. |
| [`run-routes-smoke.mjs`](../verification/run-routes-smoke.mjs) | يشغّل خادماً محلياً مؤقتاً، وينفّذ فحوص المسارات، ثم يوقفه. |
| [`workspace-browser-harness.mjs`](../verification/workspace-browser-harness.mjs) | يوفّر جلسات Chrome معزولة بدون واجهة رسومية (headless) ويجمع النتائج لاختبارات مساحات العمل. |
