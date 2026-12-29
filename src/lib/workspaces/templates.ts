import { isCalendarDay } from '../calendar/time.ts';
import type { ContractDraft, ContractIsolation, MilestoneKind, WorkspaceTone } from './catalog.ts';

export type TemplateCategory = 'educational' | 'medical' | 'tech' | 'history' | 'general';

export interface TemplateCategoryInfo {
  readonly id: TemplateCategory | 'all';
  readonly labelAr: string;
  readonly labelEn: string;
}

export const templateCategories: readonly TemplateCategoryInfo[] = [
  { id: 'all', labelAr: 'الكل', labelEn: 'All' },
  { id: 'educational', labelAr: 'تعليمي', labelEn: 'Educational' },
  { id: 'medical', labelAr: 'طبي', labelEn: 'Medical' },
  { id: 'tech', labelAr: 'تقني', labelEn: 'Tech' },
  { id: 'history', labelAr: 'تاريخي', labelEn: 'History' },
  { id: 'general', labelAr: 'عام', labelEn: 'General' },
] as const;

export interface TemplateMilestone {
  readonly kind: MilestoneKind;
  readonly offsetDays: number;
  readonly note: string;
}

export interface TemplateProject {
  readonly title: string;
  readonly brief: string;
  readonly milestones?: readonly TemplateMilestone[];
}

export interface TemplateGovernancePreset {
  /** Proposal-only role placeholder (never an authoritative assigned person). */
  readonly ownerRole: string;
  readonly isolation: ContractIsolation;
  readonly maxProjects: number;
  readonly maxActiveProjects: number;
  readonly allowedChannels: readonly string[];
  readonly allowedAgentFamilies: readonly string[];
  readonly storageQuotaMb: number;
  readonly approvalMaxHours: number;
  readonly reviewCadenceDays: number;
  readonly noteAr: string;
  readonly noteEn: string;
}

export interface WorkspaceTemplate {
  readonly templateId: string;
  readonly version: string;
  readonly category: TemplateCategory;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly descriptionAr: string;
  readonly descriptionEn: string;
  readonly defaultNiche: string;
  readonly defaultNicheEn: string;
  readonly defaultTone: WorkspaceTone;
  readonly tags: readonly string[];
  readonly outputKinds: readonly string[];
  readonly recommendedChannels: readonly string[];
  readonly recommendedAgentFamilies: readonly string[];
  readonly projects: readonly TemplateProject[];
  /** Optional specialty milestones/tasks merged canonically into the first starter project. */
  readonly specialtyTasks?: readonly TemplateMilestone[];
  readonly governancePreset?: TemplateGovernancePreset;
  readonly isCustom?: boolean;
}

export interface ResolvedTemplateMilestone {
  readonly kind: MilestoneKind;
  readonly offsetDays: number;
  readonly date: string | null;
  readonly note: string;
  readonly source: 'project' | 'specialty';
}

export interface ResolvedTemplateProject {
  readonly title: string;
  readonly brief: string;
  readonly milestones: readonly ResolvedTemplateMilestone[];
}

export interface ResolvedTemplateSeedPlan {
  readonly templateId: string;
  readonly version: string;
  readonly today: string | null;
  readonly projects: readonly ResolvedTemplateProject[];
  readonly projectCount: number;
  readonly projectMilestoneCount: number;
  readonly specialtyTaskCount: number;
  readonly totalMilestoneCount: number;
  readonly deduplicatedCount: number;
  readonly outputKinds: readonly string[];
  readonly recommendedChannels: readonly string[];
  readonly recommendedAgentFamilies: readonly string[];
  readonly hasGovernancePreset: boolean;
  readonly governanceSummary: {
    readonly isolation: ContractIsolation;
    readonly ownerRole: string;
    readonly maxProjects: number;
    readonly maxActiveProjects: number;
    readonly storageQuotaMb: number;
    readonly allowedChannels: readonly string[];
    readonly allowedAgentFamilies: readonly string[];
    readonly approvalMaxHours: number;
    readonly reviewCadenceDays: number;
    readonly noteAr: string;
    readonly noteEn: string;
  } | null;
}

export const MAX_CUSTOM_TEMPLATE_BYTES = 65_536;
export const MAX_CUSTOM_TEMPLATE_ID_LEN = 48;
export const MAX_CUSTOM_TEMPLATE_PROJECTS = 12;
export const MAX_CUSTOM_TEMPLATE_MILESTONES = 16;
export const MAX_CUSTOM_TEMPLATE_SPECIALTY_TASKS = 12;
export const MAX_CUSTOM_TEMPLATE_TAGS = 8;

const VALID_TONES: ReadonlySet<WorkspaceTone> = new Set([
  'teal',
  'blue',
  'amber',
  'violet',
  'green',
]);
const VALID_CATEGORIES: ReadonlySet<TemplateCategory> = new Set([
  'educational',
  'medical',
  'tech',
  'history',
  'general',
]);
const VALID_MILESTONE_KINDS: ReadonlySet<MilestoneKind> = new Set([
  'Review',
  'Recording',
  'Deadline',
  'Publication target',
]);
const VALID_ISOLATIONS: ReadonlySet<ContractIsolation> = new Set([
  'shared',
  'isolated',
  'dedicated',
]);

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/i;

export const workspaceTemplates: readonly WorkspaceTemplate[] = [
  {
    templateId: 'edu-youtube',
    version: '1.0.0',
    category: 'educational',
    nameAr: 'تعليمي / يوتيوب',
    nameEn: 'Education / YouTube',
    descriptionAr: 'قالب إنتاج دروس مرئية منظمة بسير عمل من السيناريو حتى النشر على يوتيوب.',
    descriptionEn:
      'Structured visual lesson production from script review through YouTube publication.',
    defaultNiche: 'محتوى تعليمي وشروحات مرئية منظمة ليوتيوب',
    defaultNicheEn: 'Educational explainers and structured visual lessons for YouTube',
    defaultTone: 'teal',
    tags: ['تعليمي', 'يوتيوب', 'شروحات'],
    outputKinds: ['Long-form Video', 'Short Clip'],
    recommendedChannels: ['youtube'],
    recommendedAgentFamilies: ['research', 'script', 'review'],
    projects: [
      {
        title: 'أولى حلقات السلسلة التعليمية',
        brief: 'تحديد المفهوم المحوري وبناء هيكل الشرح والأمثلة البصرية والاختبار السريع.',
        milestones: [
          { kind: 'Review', offsetDays: 3, note: 'مراجعة السيناريو التعليمي والأمثلة' },
          { kind: 'Recording', offsetDays: 6, note: 'تسجيل الحلقة وإعداد الرسوم التوضيحية' },
          { kind: 'Publication target', offsetDays: 10, note: 'النشر الأول على يوتيوب' },
        ],
      },
      {
        title: 'ملخصات قصيرة للدعم',
        brief: 'إنتاج 3 مقاطع قصيرة تستخلص أهم نقاط الدرس لدعم الاسترجاع.',
        milestones: [{ kind: 'Deadline', offsetDays: 12, note: 'تسليم المقاطع القصيرة' }],
      },
    ],
    specialtyTasks: [
      { kind: 'Review', offsetDays: 2, note: 'التحقق من مخرجات التعلم والأهداف التعليمية' },
      { kind: 'Review', offsetDays: 5, note: 'تدقيق الوضوح البصري والتدفق التدريسي' },
    ],
    governancePreset: {
      ownerRole: 'Education Editorial Lead (unassigned draft)',
      isolation: 'isolated',
      maxProjects: 20,
      maxActiveProjects: 5,
      allowedChannels: ['youtube'],
      allowedAgentFamilies: ['research', 'script', 'review'],
      storageQuotaMb: 1024,
      approvalMaxHours: 48,
      reviewCadenceDays: 30,
      noteAr: 'مسودة حوكمة غير موقّعة تتطلب مراجعة بشرية قبل النشر (تُفعّل بعد التوقيع).',
      noteEn: 'Unsigned governance draft requiring human review before publication.',
    },
  },
  {
    templateId: 'tech-podcast',
    version: '1.0.0',
    category: 'tech',
    nameAr: 'بودكاست تقني',
    nameEn: 'Tech / Podcast',
    descriptionAr: 'حلقات حوارية وتقارير تقنية مع تدقيق للمصطلحات وإعداد للملاحظات الصوتية.',
    descriptionEn:
      'Technical interviews and briefings with terminology verification and audio show notes.',
    defaultNiche: 'بودكاست تقني وحوارات حول البرمجيات والذكاء الاصطناعي',
    defaultNicheEn: 'Technical podcast and briefings on software engineering and AI',
    defaultTone: 'violet',
    tags: ['تقني', 'بودكاست', 'ذكاء-اصطناعي'],
    outputKinds: ['Audio Episode', 'Video Cut', 'Highlight Clip'],
    recommendedChannels: ['youtube', 'podcast'],
    recommendedAgentFamilies: ['research', 'script', 'review'],
    projects: [
      {
        title: 'الحلقة الافتتاحية للبودكاست',
        brief: 'إعداد محاور الحوار والأسئلة التقنية وبطاقة الضيف وخطة النشر الصوتي والمرئي.',
        milestones: [
          { kind: 'Review', offsetDays: 2, note: 'اعتماد محاور الحوار والمصطلحات التقنية' },
          { kind: 'Recording', offsetDays: 5, note: 'جلسة التسجيل الصوتي والمرئي' },
          { kind: 'Publication target', offsetDays: 9, note: 'إطلاق الحلقة على المنصات' },
        ],
      },
    ],
    specialtyTasks: [
      { kind: 'Review', offsetDays: 1, note: 'مراجعة المصادر التقنية ومذكرة المراجع' },
      { kind: 'Review', offsetDays: 7, note: 'تدقيق الصوت والملخصات النصية للحلقة' },
    ],
    governancePreset: {
      ownerRole: 'Tech Producer (unassigned draft)',
      isolation: 'isolated',
      maxProjects: 15,
      maxActiveProjects: 4,
      allowedChannels: ['youtube', 'podcast'],
      allowedAgentFamilies: ['research', 'script', 'review'],
      storageQuotaMb: 2048,
      approvalMaxHours: 24,
      reviewCadenceDays: 14,
      noteAr: 'مسودة حوكمة غير موقّعة مع سعة تخزين مناسبة للملفات الصوتية والمرئية.',
      noteEn: 'Unsigned governance draft with storage allowance sized for audio/video drafts.',
    },
  },
  {
    templateId: 'medical-campaign',
    version: '1.0.0',
    category: 'medical',
    nameAr: 'حملة توعية طبية',
    nameEn: 'Medical Campaign',
    descriptionAr:
      'إنتاج توعوي طبي بمراحل تدقيق علمي وصياغة إخلاء مسؤولية ومراجعة طبية بشرية إلزامية.',
    descriptionEn:
      'Medical education production with source verification, disclaimer checks, and mandatory human clinical review.',
    defaultNiche: 'توعية طبية مبسطة مبنية على الأدلة وبمراجعة بشرية مختصة',
    defaultNicheEn: 'Evidence-informed medical awareness requiring human clinical review',
    defaultTone: 'blue',
    tags: ['طبي', 'توعية', 'توثيق-علمي'],
    outputKinds: ['Clinical Explainer', 'Awareness Short'],
    recommendedChannels: ['youtube'],
    recommendedAgentFamilies: ['research', 'script', 'review'],
    projects: [
      {
        title: 'فيديو توعوي — الحملة 1',
        brief: 'تبسيط المعلومة السريرية للجمهور مع توثيق المصادر وإبراز إخلاء المسؤولية الطبية.',
        milestones: [
          {
            kind: 'Deadline',
            offsetDays: 6,
            note: 'اعتماد المراجعة الطبية البشرية وتسليم النسخة النهائية',
          },
        ],
      },
      {
        title: 'مقطع قصير — سؤال شائع',
        brief: 'إجابة توعوية قصيرة مبنية على الأدلة مع إخلاء مسؤولية واضح.',
      },
    ],
    specialtyTasks: [
      {
        kind: 'Review',
        offsetDays: 2,
        note: 'تدقيق المراجع الطبية المحكّمة وصياغة إخلاء المسؤولية قبل التصوير',
      },
    ],
    governancePreset: {
      ownerRole: 'Clinical Review Lead (unassigned draft)',
      isolation: 'dedicated',
      maxProjects: 12,
      maxActiveProjects: 3,
      allowedChannels: ['youtube'],
      allowedAgentFamilies: ['research', 'script', 'review'],
      storageQuotaMb: 1024,
      approvalMaxHours: 72,
      reviewCadenceDays: 14,
      noteAr:
        'مسودة حوكمة غير موقّعة بعزل مخصص؛ لا تمثل اعتمادًا طبيًا ولا تغني عن مراجعة طبيب مختص.',
      noteEn:
        'Unsigned dedicated-isolation draft; never implies medical approval or replaces licensed human clinical review.',
    },
  },
  {
    templateId: 'documentary-history',
    version: '1.0.0',
    category: 'history',
    nameAr: 'وثائقي / تاريخي',
    nameEn: 'Historical Documentary',
    descriptionAr:
      'إنتاج أفلام وتقارير وثائقية مع توثيق المصادر والأرشيف وحقوق الاستخدام وإعداد السرد.',
    descriptionEn:
      'Documentary production covering primary source provenance, archive rights clearance, and narration prep.',
    defaultNiche: 'وثائقيات تاريخية وثقافية مع توثيق الأرشيف والمصادر الأولية',
    defaultNicheEn: 'Historical and cultural documentaries with archival provenance tracking',
    defaultTone: 'amber',
    tags: ['وثائقي', 'تاريخي', 'أرشيف'],
    outputKinds: ['Documentary Episode', 'Archival Feature'],
    recommendedChannels: ['youtube'],
    recommendedAgentFamilies: ['research', 'script', 'review'],
    projects: [
      {
        title: 'الحلقة الوثائقية الافتتاحية',
        brief: 'بناء الملف التاريخي وتوثيق الخرائط والوثائق الأرشيفية وإعداد السرد الصوتي.',
        milestones: [
          { kind: 'Review', offsetDays: 3, note: 'التحقق من المصادر الأولية وسلسلة الإسناد' },
          { kind: 'Review', offsetDays: 6, note: 'مراجعة حقوق الأرشيف والصور والخرائط' },
          { kind: 'Recording', offsetDays: 10, note: 'تسجيل التعليق الصوتي للسرد الوثائقي' },
          { kind: 'Publication target', offsetDays: 16, note: 'العرض الأول للوثائقي' },
        ],
      },
    ],
    specialtyTasks: [
      { kind: 'Review', offsetDays: 4, note: 'مراجعة تحريرية وتدقيق التسلسل الزمني للوقائع' },
      { kind: 'Deadline', offsetDays: 8, note: 'اعتماد ملف التوثيق وحقوق المواد الأرشيفية' },
    ],
    governancePreset: {
      ownerRole: 'Documentary Editor (unassigned draft)',
      isolation: 'isolated',
      maxProjects: 15,
      maxActiveProjects: 4,
      allowedChannels: ['youtube'],
      allowedAgentFamilies: ['research', 'script', 'review'],
      storageQuotaMb: 2048,
      approvalMaxHours: 48,
      reviewCadenceDays: 30,
      noteAr: 'مسودة حوكمة غير موقّعة تتضمن سعة لأرشيف الخرائط والمصادر.',
      noteEn: 'Unsigned governance draft with storage allowance for archival maps and references.',
    },
  },
  {
    templateId: 'smart-empty',
    version: '1.0.0',
    category: 'general',
    nameAr: 'بداية ذكية منظمة',
    nameEn: 'Smart Empty',
    descriptionAr:
      'هيكل بداية خفيف قابل للتعديل بمشروع مسودة واحد ومعلم مراجعة أولي — بخلاف المساحة الفارغة تمامًا.',
    descriptionEn:
      'Lightweight editable starter with one draft project and an initial review milestone — distinct from a completely empty workspace.',
    defaultNiche: 'مساحة إنتاج مرنة بهيكل بداية منظم وقابل للتخصيص',
    defaultNicheEn: 'Flexible production workspace with a minimal editable starter structure',
    defaultTone: 'teal',
    tags: ['بداية-ذكية', 'عام'],
    outputKinds: ['Draft Project'],
    recommendedChannels: [],
    recommendedAgentFamilies: ['research', 'script'],
    projects: [
      {
        title: 'مشروع البداية',
        brief: 'مسودة أولية لتحديد نطاق العمل والخطوة الأولى ومراجعة خطة الإنتاج.',
        milestones: [
          { kind: 'Review', offsetDays: 3, note: 'مراجعة النطاق وتحديد المخرجات المطلوبة' },
        ],
      },
    ],
  },
] as const;

export function findTemplate(
  id: string | undefined | null,
  customTemplates: readonly WorkspaceTemplate[] = [],
): WorkspaceTemplate | undefined {
  if (!id) return undefined;
  return (
    workspaceTemplates.find((t) => t.templateId === id) ??
    customTemplates.find((t) => t.templateId === id)
  );
}

/** Latest canonical template -> tone recommendation (Medical=blue, History=amber, Tech=violet, Edu/General=teal). */
export function suggestedToneForTemplate(
  templateId: string | null | undefined,
  customTemplates: readonly WorkspaceTemplate[] = [],
): WorkspaceTone {
  const tpl = findTemplate(templateId, customTemplates);
  if (tpl) return tpl.defaultTone;
  return 'teal';
}

/** Add a whole number of days to a YYYY-MM-DD calendar date in UTC (no local DST drift). */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Single canonical seed plan resolver shared by BOTH dialog live preview AND createWorkspace.
 * Deterministically merges project milestones + template specialtyTasks (attached to the first
 * project when present), deduplicates by (kind, offsetDays, normalized note), and sorts stably.
 */
export function resolveTemplateSeedPlan(
  template: WorkspaceTemplate,
  today?: string | null,
): ResolvedTemplateSeedPlan {
  const cleanToday = today?.trim() || null;
  const hasValidToday = Boolean(cleanToday && isCalendarDay(cleanToday));
  const specialty = template.specialtyTasks ?? [];

  let projectMilestoneCount = 0;
  let specialtyTaskCount = 0;
  let deduplicatedCount = 0;

  const projects: ResolvedTemplateProject[] = template.projects.map((proj, projIndex) => {
    const rawItems: { item: TemplateMilestone; source: 'project' | 'specialty'; order: number }[] =
      [];
    let order = 0;
    for (const m of proj.milestones ?? []) {
      rawItems.push({ item: m, source: 'project', order: order++ });
    }
    if (projIndex === 0) {
      for (const s of specialty) {
        rawItems.push({ item: s, source: 'specialty', order: order++ });
      }
    }

    const seen = new Set<string>();
    const unique: { item: TemplateMilestone; source: 'project' | 'specialty'; order: number }[] =
      [];
    for (const entry of rawItems) {
      const key = `${entry.item.kind}|${entry.item.offsetDays}|${entry.item.note.trim().toLowerCase()}`;
      if (seen.has(key)) {
        deduplicatedCount += 1;
        continue;
      }
      seen.add(key);
      unique.push(entry);
    }

    unique.sort((a, b) => a.item.offsetDays - b.item.offsetDays || a.order - b.order);

    const milestones: ResolvedTemplateMilestone[] = unique.map(({ item, source }) => {
      if (source === 'project') projectMilestoneCount += 1;
      else specialtyTaskCount += 1;
      return {
        kind: item.kind,
        offsetDays: item.offsetDays,
        date: hasValidToday ? addDays(cleanToday!, item.offsetDays) : null,
        note: item.note.trim(),
        source,
      };
    });

    return {
      title: proj.title.trim(),
      brief: proj.brief.trim(),
      milestones,
    };
  });

  const gov = template.governancePreset;
  return {
    templateId: template.templateId,
    version: template.version,
    today: hasValidToday ? cleanToday : null,
    projects,
    projectCount: projects.length,
    projectMilestoneCount,
    specialtyTaskCount,
    totalMilestoneCount: projectMilestoneCount + specialtyTaskCount,
    deduplicatedCount,
    outputKinds: [...template.outputKinds],
    recommendedChannels: [...template.recommendedChannels],
    recommendedAgentFamilies: [...template.recommendedAgentFamilies],
    hasGovernancePreset: Boolean(gov),
    governanceSummary: gov
      ? {
          isolation: gov.isolation,
          ownerRole: gov.ownerRole,
          maxProjects: gov.maxProjects,
          maxActiveProjects: gov.maxActiveProjects,
          storageQuotaMb: gov.storageQuotaMb,
          allowedChannels: [...gov.allowedChannels],
          allowedAgentFamilies: [...gov.allowedAgentFamilies],
          approvalMaxHours: gov.approvalMaxHours,
          reviewCadenceDays: gov.reviewCadenceDays,
          noteAr: gov.noteAr,
          noteEn: gov.noteEn,
        }
      : null,
  };
}

export interface TemplatePreviewStats {
  readonly projects: number;
  readonly milestones: number;
  readonly specialtyTasks: number;
  readonly totalMilestones: number;
  readonly hasGovernance: boolean;
}

export function templatePreviewStats(
  template: WorkspaceTemplate,
  today?: string | null,
): TemplatePreviewStats {
  const plan = resolveTemplateSeedPlan(template, today);
  return {
    projects: plan.projectCount,
    milestones: plan.projectMilestoneCount,
    specialtyTasks: plan.specialtyTaskCount,
    totalMilestones: plan.totalMilestoneCount,
    hasGovernance: plan.hasGovernancePreset,
  };
}

/**
 * Build an UNSIGNED draft ContractDraft from a template governance preset.
 * Proposal metadata uses explicit unassigned placeholders (never fabricates a real identity/email).
 */
export function buildContractDraftFromTemplate(
  template: WorkspaceTemplate,
  effectiveFrom: string,
): ContractDraft | null {
  const gov = template.governancePreset;
  if (!gov) return null;
  if (!isCalendarDay(effectiveFrom)) {
    throw new Error('Effective date must be a valid calendar day (YYYY-MM-DD).');
  }
  if (gov.maxActiveProjects > gov.maxProjects) {
    throw new Error('Template governance active project cap exceeds total project cap.');
  }
  if (template.projects.length > gov.maxProjects) {
    throw new Error(
      `Template starter projects (${template.projects.length}) exceed governance cap (${gov.maxProjects}).`,
    );
  }
  return {
    owner: {
      name: 'Unassigned Workspace Owner (draft)',
      role: gov.ownerRole,
      contact: 'owner-contact-pending',
    },
    isolation: gov.isolation,
    effectiveFrom,
    resources: {
      maxProjects: gov.maxProjects,
      maxActiveProjects: gov.maxActiveProjects,
      allowedChannels: [...gov.allowedChannels],
      allowedAgentFamilies: [...gov.allowedAgentFamilies],
      storageQuotaMb: gov.storageQuotaMb,
    },
    retention: {
      archiveAfterDays: null,
      purgeArchivedAfterDays: null,
      keepAuditLog: true,
    },
    sla: {
      approvalMaxHours: gov.approvalMaxHours,
      taskSuccessMin: 0.9,
      agentResponseP95Ms: 8000,
      reviewCadenceDays: gov.reviewCadenceDays,
    },
  };
}

/**
 * Normalize text for matching/search ONLY (never mutate displayed labels or user input).
 * Strips Arabic diacritics/tatweel, folds safe alef/teh-marbuta/alef-maksura variants, lowercases.
 */
export function normalizeTemplateSearch(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function searchTemplates(
  templates: readonly WorkspaceTemplate[],
  query: string,
  category: TemplateCategory | 'all' = 'all',
  pinnedSelectedId?: string | null,
): WorkspaceTemplate[] {
  const q = normalizeTemplateSearch(query);
  const terms = q ? q.split(/\s+/).filter(Boolean) : [];
  const matches = templates.filter((t) => {
    if (category !== 'all' && t.category !== category) return false;
    if (terms.length === 0) return true;
    const haystack = normalizeTemplateSearch(
      [
        t.templateId,
        t.nameAr,
        t.nameEn,
        t.descriptionAr,
        t.descriptionEn,
        t.defaultNiche,
        t.defaultNicheEn,
        t.category,
        ...t.tags,
        ...t.outputKinds,
        ...t.projects.map((p) => `${p.title} ${p.brief}`),
      ].join(' '),
    );
    return terms.every((term) => haystack.includes(term));
  });
  if (pinnedSelectedId && !matches.some((t) => t.templateId === pinnedSelectedId)) {
    const pinned = templates.find((t) => t.templateId === pinnedSelectedId);
    if (pinned) return [pinned, ...matches];
  }
  return matches;
}

/* ═══════════════════════════════════════════════════════════════════════
   STRICT CUSTOM JSON TEMPLATE IMPORT (SESSION-ONLY, WHITELIST RECONSTRUCTION)
   ═══════════════════════════════════════════════════════════════════════ */

function hasDangerousKeys(value: unknown, depth = 0): boolean {
  if (depth > 16 || !value || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    return value.some((item) => hasDangerousKeys(item, depth + 1));
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return true;
    if (hasDangerousKeys((value as Record<string, unknown>)[key], depth + 1)) return true;
  }
  return false;
}

function readCleanString(
  value: unknown,
  label: string,
  maxLen: number,
  required: boolean,
  errors: string[],
): string {
  if (value === undefined || value === null) {
    if (required) errors.push(`${label} is required.`);
    return '';
  }
  if (typeof value !== 'string') {
    errors.push(`${label} must be a string.`);
    return '';
  }
  const trimmed = value.trim();
  if (CONTROL_CHARS_RE.test(trimmed)) {
    errors.push(`${label} contains invalid control characters.`);
    return '';
  }
  if (required && !trimmed) {
    errors.push(`${label} cannot be empty.`);
    return '';
  }
  if (trimmed.length > maxLen) {
    errors.push(`${label} exceeds maximum length (${maxLen}).`);
    return '';
  }
  return trimmed;
}

function parseMilestonesList(
  rawList: unknown,
  label: string,
  maxCount: number,
  errors: string[],
): TemplateMilestone[] {
  if (rawList === undefined) return [];
  if (!Array.isArray(rawList)) {
    errors.push(`${label} must be an array.`);
    return [];
  }
  if (rawList.length > maxCount) {
    errors.push(`${label} exceeds maximum allowed count (${maxCount}).`);
    return [];
  }
  const out: TemplateMilestone[] = [];
  for (let i = 0; i < rawList.length; i++) {
    const raw = rawList[i];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      errors.push(`${label}[${i}] must be an object.`);
      continue;
    }
    const obj = raw as Record<string, unknown>;
    const kind = obj.kind;
    if (typeof kind !== 'string' || !VALID_MILESTONE_KINDS.has(kind as MilestoneKind)) {
      errors.push(
        `${label}[${i}].kind must be one of Review, Recording, Deadline, Publication target.`,
      );
      continue;
    }
    const offset = obj.offsetDays;
    if (
      typeof offset !== 'number' ||
      !Number.isSafeInteger(offset) ||
      offset < -365 ||
      offset > 1825
    ) {
      errors.push(`${label}[${i}].offsetDays must be a whole number between -365 and 1825.`);
      continue;
    }
    const note = readCleanString(obj.note, `${label}[${i}].note`, 200, true, errors);
    if (note) {
      out.push({ kind: kind as MilestoneKind, offsetDays: offset, note });
    }
  }
  return out;
}

export type ParseCustomTemplateResult =
  | { readonly ok: true; readonly template: WorkspaceTemplate }
  | { readonly ok: false; readonly errors: readonly string[]; readonly error: string };

export function parseCustomTemplateJson(
  jsonText: string,
  existingCustomIds: readonly string[] = [],
): ParseCustomTemplateResult {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    const errors = ['Provide a non-empty JSON template document.'];
    return { ok: false, errors, error: errors[0] };
  }
  const byteLen = new TextEncoder().encode(jsonText).length;
  if (byteLen > MAX_CUSTOM_TEMPLATE_BYTES) {
    const errors = [
      `Custom template exceeds the maximum size (${MAX_CUSTOM_TEMPLATE_BYTES / 1024} KB).`,
    ];
    return { ok: false, errors, error: errors[0] };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    const errors = ['Invalid JSON syntax.'];
    return { ok: false, errors, error: errors[0] };
  }
  return parseCustomTemplate(parsed, existingCustomIds);
}

export function parseCustomTemplate(
  raw: unknown,
  existingCustomIds: readonly string[] = [],
): ParseCustomTemplateResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    const errors = ['Custom template must be a JSON object.'];
    return { ok: false, errors, error: errors[0] };
  }
  if (hasDangerousKeys(raw)) {
    const errors = ['Custom template contains forbidden prototype/constructor keys.'];
    return { ok: false, errors, error: errors[0] };
  }

  const obj = raw as Record<string, unknown>;
  const errors: string[] = [];

  const rawId = readCleanString(
    obj.templateId,
    'templateId',
    MAX_CUSTOM_TEMPLATE_ID_LEN,
    true,
    errors,
  );
  const slug = rawId.toLowerCase();
  if (rawId && !/^[a-z0-9][a-z0-9-]{1,47}$/.test(slug)) {
    errors.push('templateId must use lowercase letters, digits, and hyphens (2–48 chars).');
  }
  const normalizedId = slug.startsWith('custom-') ? slug : `custom-${slug}`;
  if (normalizedId.length > MAX_CUSTOM_TEMPLATE_ID_LEN) {
    errors.push(
      `Normalized templateId ("${normalizedId}") exceeds ${MAX_CUSTOM_TEMPLATE_ID_LEN} characters.`,
    );
  }
  if (
    workspaceTemplates.some((t) => t.templateId === slug || t.templateId === normalizedId) ||
    existingCustomIds.includes(normalizedId) ||
    existingCustomIds.includes(slug)
  ) {
    errors.push(`Template ID "${normalizedId}" collides with an existing template.`);
  }

  const version =
    obj.version === undefined ? '1.0.0' : readCleanString(obj.version, 'version', 24, true, errors);
  if (version && !SEMVER_RE.test(version)) {
    errors.push('version must follow semver format (e.g. "1.0.0").');
  }

  const rawCategory = obj.category === undefined ? 'general' : obj.category;
  if (typeof rawCategory !== 'string' || !VALID_CATEGORIES.has(rawCategory as TemplateCategory)) {
    errors.push('category must be one of educational, medical, tech, history, general.');
  }
  const category: TemplateCategory = VALID_CATEGORIES.has(rawCategory as TemplateCategory)
    ? (rawCategory as TemplateCategory)
    : 'general';

  const rawTone = obj.defaultTone === undefined ? 'teal' : obj.defaultTone;
  if (typeof rawTone !== 'string' || !VALID_TONES.has(rawTone as WorkspaceTone)) {
    errors.push('defaultTone must be one of teal, blue, amber, violet, green.');
  }
  const defaultTone: WorkspaceTone = VALID_TONES.has(rawTone as WorkspaceTone)
    ? (rawTone as WorkspaceTone)
    : 'teal';

  const nameAr = readCleanString(obj.nameAr ?? obj.nameEn, 'nameAr', 80, true, errors);
  const nameEn = readCleanString(obj.nameEn ?? obj.nameAr, 'nameEn', 80, true, errors);
  const descriptionAr = readCleanString(
    obj.descriptionAr ?? obj.descriptionEn,
    'descriptionAr',
    240,
    true,
    errors,
  );
  const descriptionEn = readCleanString(
    obj.descriptionEn ?? obj.descriptionAr,
    'descriptionEn',
    240,
    true,
    errors,
  );
  const defaultNiche = readCleanString(
    obj.defaultNiche ?? obj.defaultNicheEn,
    'defaultNiche',
    160,
    true,
    errors,
  );
  const defaultNicheEn = readCleanString(
    obj.defaultNicheEn ?? obj.defaultNiche,
    'defaultNicheEn',
    160,
    true,
    errors,
  );

  const parseStringArray = (
    val: unknown,
    label: string,
    maxItems: number,
    maxItemLen: number,
  ): string[] => {
    if (val === undefined) return [];
    if (!Array.isArray(val)) {
      errors.push(`${label} must be an array.`);
      return [];
    }
    if (val.length > maxItems) {
      errors.push(`${label} exceeds maximum allowed items (${maxItems}).`);
      return [];
    }
    const items: string[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < val.length; i++) {
      const s = readCleanString(val[i], `${label}[${i}]`, maxItemLen, true, errors);
      if (s && !seen.has(s.toLowerCase())) {
        seen.add(s.toLowerCase());
        items.push(s);
      }
    }
    return items;
  };

  const tags = parseStringArray(obj.tags, 'tags', MAX_CUSTOM_TEMPLATE_TAGS, 24);
  const outputKinds = parseStringArray(obj.outputKinds, 'outputKinds', 8, 40);
  const recommendedChannels = parseStringArray(
    obj.recommendedChannels,
    'recommendedChannels',
    8,
    32,
  );
  const recommendedAgentFamilies = parseStringArray(
    obj.recommendedAgentFamilies,
    'recommendedAgentFamilies',
    8,
    32,
  );

  const projects: TemplateProject[] = [];
  if (!Array.isArray(obj.projects)) {
    errors.push('projects must be an array.');
  } else if (obj.projects.length > MAX_CUSTOM_TEMPLATE_PROJECTS) {
    errors.push(`projects exceeds maximum allowed count (${MAX_CUSTOM_TEMPLATE_PROJECTS}).`);
  } else {
    for (let i = 0; i < obj.projects.length; i++) {
      const rawProj = obj.projects[i];
      if (!rawProj || typeof rawProj !== 'object' || Array.isArray(rawProj)) {
        errors.push(`projects[${i}] must be an object.`);
        continue;
      }
      const p = rawProj as Record<string, unknown>;
      const title = readCleanString(p.title, `projects[${i}].title`, 120, true, errors);
      const brief = readCleanString(p.brief, `projects[${i}].brief`, 600, true, errors);
      const milestones = parseMilestonesList(
        p.milestones,
        `projects[${i}].milestones`,
        MAX_CUSTOM_TEMPLATE_MILESTONES,
        errors,
      );
      if (title && brief) {
        projects.push({
          title,
          brief,
          ...(milestones.length ? { milestones } : {}),
        });
      }
    }
  }

  const specialtyTasks = parseMilestonesList(
    obj.specialtyTasks,
    'specialtyTasks',
    MAX_CUSTOM_TEMPLATE_SPECIALTY_TASKS,
    errors,
  );

  let governancePreset: TemplateGovernancePreset | undefined;
  if (obj.governancePreset !== undefined && obj.governancePreset !== null) {
    if (typeof obj.governancePreset !== 'object' || Array.isArray(obj.governancePreset)) {
      errors.push('governancePreset must be an object.');
    } else {
      const g = obj.governancePreset as Record<string, unknown>;
      for (const forbidden of [
        'signature',
        'signed',
        'contractId',
        'fingerprint',
        'status',
        'supersedes',
      ]) {
        if (forbidden in g) {
          errors.push(`governancePreset must not include immutable/signed field "${forbidden}".`);
        }
      }
      const ownerRole = readCleanString(
        g.ownerRole,
        'governancePreset.ownerRole',
        80,
        true,
        errors,
      );
      const isolation = g.isolation;
      if (typeof isolation !== 'string' || !VALID_ISOLATIONS.has(isolation as ContractIsolation)) {
        errors.push('governancePreset.isolation must be shared, isolated, or dedicated.');
      }
      const checkInt = (val: unknown, label: string, min: number, max: number): number => {
        if (typeof val !== 'number' || !Number.isSafeInteger(val) || val < min || val > max) {
          errors.push(`${label} must be a whole number between ${min} and ${max}.`);
          return min;
        }
        return val;
      };
      const maxProjects = checkInt(g.maxProjects, 'governancePreset.maxProjects', 1, 200);
      const maxActiveProjects = checkInt(
        g.maxActiveProjects,
        'governancePreset.maxActiveProjects',
        1,
        200,
      );
      if (maxActiveProjects > maxProjects) {
        errors.push('governancePreset.maxActiveProjects cannot exceed maxProjects.');
      }
      if (projects.length > maxProjects) {
        errors.push(
          `projects count (${projects.length}) exceeds governancePreset.maxProjects (${maxProjects}).`,
        );
      }
      const storageQuotaMb = checkInt(
        g.storageQuotaMb ?? 512,
        'governancePreset.storageQuotaMb',
        64,
        1_048_576,
      );
      const approvalMaxHours = checkInt(
        g.approvalMaxHours ?? 48,
        'governancePreset.approvalMaxHours',
        1,
        720,
      );
      const reviewCadenceDays = checkInt(
        g.reviewCadenceDays ?? 30,
        'governancePreset.reviewCadenceDays',
        1,
        365,
      );
      const allowedChannels = parseStringArray(
        g.allowedChannels,
        'governancePreset.allowedChannels',
        10,
        32,
      );
      const allowedAgentFamilies = parseStringArray(
        g.allowedAgentFamilies,
        'governancePreset.allowedAgentFamilies',
        10,
        32,
      );
      const noteAr =
        readCleanString(g.noteAr ?? g.noteEn, 'governancePreset.noteAr', 240, false, errors) ||
        'مسودة حوكمة مخصصة غير موقّعة تتطلب اعتمادًا بشريًا.';
      const noteEn =
        readCleanString(g.noteEn ?? g.noteAr, 'governancePreset.noteEn', 240, false, errors) ||
        'Custom unsigned governance draft requiring human review and signing.';

      if (errors.length === 0) {
        governancePreset = {
          ownerRole,
          isolation: isolation as ContractIsolation,
          maxProjects,
          maxActiveProjects,
          allowedChannels,
          allowedAgentFamilies,
          storageQuotaMb,
          approvalMaxHours,
          reviewCadenceDays,
          noteAr,
          noteEn,
        };
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, error: errors[0] };
  }

  return {
    ok: true,
    template: {
      templateId: normalizedId,
      version,
      category,
      nameAr,
      nameEn,
      descriptionAr,
      descriptionEn,
      defaultNiche,
      defaultNicheEn,
      defaultTone,
      tags,
      outputKinds,
      recommendedChannels,
      recommendedAgentFamilies,
      projects,
      ...(specialtyTasks.length ? { specialtyTasks } : {}),
      ...(governancePreset ? { governancePreset } : {}),
      isCustom: true,
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   LOCAL INTELLIGENCE: DOMAIN DETECTION, BILINGUAL NAME SUGGESTIONS & DRAFTING
   Single lexicon (zero duplication), zero network/AI calls, deterministic.
   ═══════════════════════════════════════════════════════════════════════ */

export type NameDomainId = 'health' | 'tech' | 'education' | 'history' | 'news' | 'general';

export interface NameDomainHint {
  readonly domain: NameDomainId;
  readonly templateId: string | null;
  readonly suggestedTone: WorkspaceTone;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly defaultTags: readonly string[];
}

interface DomainRule {
  readonly domain: NameDomainId;
  readonly templateId: string | null;
  readonly suggestedTone: WorkspaceTone;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly defaultTags: readonly string[];
  readonly tokens: readonly string[];
  readonly arSuggestions: readonly string[];
  readonly enSuggestions: readonly string[];
}

const DOMAIN_RULES: readonly DomainRule[] = [
  {
    domain: 'health',
    templateId: 'medical-campaign',
    suggestedTone: 'blue',
    labelAr: 'محتوى طبي وتوعوي',
    labelEn: 'Medical & clinical awareness',
    defaultTags: ['طبي', 'توعية'],
    tokens: [
      'طب',
      'طبي',
      'صحه',
      'صحي',
      'علاج',
      'عياده',
      'قلب',
      'دواء',
      'توعيه',
      'سريري',
      'med',
      'medical',
      'health',
      'clinic',
      'clinical',
      'cardio',
      'ecg',
      'radiology',
      'anatomy',
      'care',
    ],
    arSuggestions: [
      'عيادة التوعية الطبية',
      'مرصد الصحة المبسط',
      'مختبر الثقافة الصحية',
      'ملف التوعية السريرية',
    ],
    enSuggestions: ['Clinical Briefing Lab', 'Medical Media Desk', 'Evidence Health Studio'],
  },
  {
    domain: 'tech',
    templateId: 'tech-podcast',
    suggestedTone: 'violet',
    labelAr: 'تقنية وبرمجيات وبودكاست',
    labelEn: 'Tech, AI & podcasting',
    defaultTags: ['تقني', 'بودكاست'],
    tokens: [
      'تقني',
      'تقنيه',
      'برمجه',
      'برمجيات',
      'ذكاء',
      'اصطناعي',
      'بودكاست',
      'حوار',
      'كود',
      'انظمه',
      'tech',
      'ai',
      'code',
      'dev',
      'software',
      'podcast',
      'audio',
      'talk',
      'systems',
      'ml',
    ],
    arSuggestions: [
      'بودكاست التقنية والذكاء',
      'استوديو الحوارات التقنية',
      'مختبر الأنظمة والبرمجيات',
      'نبض الذكاء الاصطناعي',
    ],
    enSuggestions: ['Systems Tech Podcast', 'AI Engineering Desk', 'Developer Signals Studio'],
  },
  {
    domain: 'education',
    templateId: 'edu-youtube',
    suggestedTone: 'teal',
    labelAr: 'تعليمي وشروحات مرئية',
    labelEn: 'Educational explainers',
    defaultTags: ['تعليمي', 'شروحات'],
    tokens: [
      'تعليم',
      'تعليمي',
      'درس',
      'دروس',
      'شرح',
      'شروحات',
      'اكاديميه',
      'منهج',
      'يوتيوب',
      'دوره',
      'edu',
      'education',
      'learn',
      'learning',
      'course',
      'academy',
      'lesson',
      'tutorial',
      'youtube',
      'explain',
    ],
    arSuggestions: [
      'أكاديمية الشروحات المرئية',
      'مختبر الدروس المنظمة',
      'سلسلة التعلّم العملي',
      'منصة الشرح المبسط',
    ],
    enSuggestions: ['Visual Lessons Studio', 'Explainer Academy', 'Structured Learning Lab'],
  },
  {
    domain: 'history',
    templateId: 'documentary-history',
    suggestedTone: 'amber',
    labelAr: 'تاريخي ووثائقي وأرشيف',
    labelEn: 'Historical documentary & archive',
    defaultTags: ['وثائقي', 'تاريخي'],
    tokens: [
      'تاريخ',
      'تاريخي',
      'وثائقي',
      'حضاره',
      'حضارات',
      'خرائط',
      'اطلس',
      'ارشيف',
      'مدن',
      'بغداد',
      'history',
      'historical',
      'archive',
      'atlas',
      'documentary',
      'doc',
      'maps',
      'heritage',
      'chronicle',
    ],
    arSuggestions: [
      'أطلس الوثائقيات التاريخية',
      'أرشيف المدن والخرائط',
      'ذاكرة الحضارات المرئية',
      'استوديو السرد الوثائقي',
    ],
    enSuggestions: ['Archival Atlas Studio', 'Historical Chronicles', 'Documentary Maps Desk'],
  },
  {
    domain: 'news',
    templateId: 'smart-empty',
    suggestedTone: 'teal',
    labelAr: 'تحليل أخبار وتقارير',
    labelEn: 'Newsroom & editorial analysis',
    defaultTags: ['تحليل', 'تقارير'],
    tokens: [
      'اخبار',
      'خبر',
      'تقرير',
      'تقارير',
      'تحليل',
      'صحافه',
      'نشره',
      'news',
      'briefing',
      'report',
      'editorial',
      'press',
      'journal',
    ],
    arSuggestions: ['غرفة التقارير والتحليل', 'مرصد الأخبار المرئية', 'مكتب النشرات التحريرية'],
    enSuggestions: ['Editorial Briefing Desk', 'Visual Reports Studio', 'News Analysis Hub'],
  },
];

function extractNormalizedTokens(raw: string): string[] {
  const norm = normalizeTemplateSearch(raw);
  if (!norm) return [];
  return norm.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/** Detect the closest domain hint from whole normalized tokens / safe prefixes (deterministic). */
export function detectNameDomain(rawName: string): NameDomainHint | null {
  const tokens = extractNormalizedTokens(rawName);
  if (tokens.length === 0) return null;
  let best: { rule: DomainRule; score: number } | null = null;
  for (const rule of DOMAIN_RULES) {
    let score = 0;
    for (const token of tokens) {
      if (token.length < 2) continue;
      for (const kw of rule.tokens) {
        if (token === kw) {
          score += 3;
          break;
        }
        if (token.length >= 3 && kw.length >= 3 && (token.startsWith(kw) || kw.startsWith(token))) {
          score += 1;
          break;
        }
      }
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { rule, score };
    }
  }
  if (!best) return null;
  return {
    domain: best.rule.domain,
    templateId: best.rule.templateId,
    suggestedTone: best.rule.suggestedTone,
    labelAr: best.rule.labelAr,
    labelEn: best.rule.labelEn,
    defaultTags: best.rule.defaultTags,
  };
}

export interface WorkspaceNameSuggestion {
  readonly name: string;
  readonly reasonAr: string;
  readonly reasonEn: string;
  readonly templateId: string | null;
}

function isArabicText(text: string): boolean {
  return /[\u0600-\u06ff]/.test(text);
}

/**
 * Generate bounded (<= 6), collision-filtered bilingual workspace name suggestions.
 * Filters strictly against canonical case-insensitive existing names (including archived).
 */
export function suggestWorkspaceNames(
  input: string,
  existingNames: readonly string[],
  templateId?: string | null,
  customTemplates: readonly WorkspaceTemplate[] = [],
  limit = 6,
): WorkspaceNameSuggestion[] {
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()).filter(Boolean));
  const trimmed = input.trim();
  const cap = Math.max(1, Math.min(6, Math.floor(limit)));
  const out: WorkspaceNameSuggestion[] = [];
  const seen = new Set<string>();

  const pushUnique = (s: WorkspaceNameSuggestion) => {
    const clean = s.name.trim();
    if (!clean || clean.length > 80) return;
    const key = clean.toLowerCase();
    if (taken.has(key) || seen.has(key)) return;
    if (trimmed && key === trimmed.toLowerCase()) return;
    seen.add(key);
    out.push({ ...s, name: clean });
  };

  const preferArabic = trimmed ? isArabicText(trimmed) : true;
  const tpl = findTemplate(templateId, customTemplates);
  const detected = detectNameDomain(trimmed);

  // 1) Collision disambiguators when user typed a colliding or short name
  if (trimmed) {
    const suffixes = preferArabic
      ? ['— الموسم الثاني', '— المختبر', '— الإصدار الجديد', '2']
      : ['Studio', 'Lab', 'Desk', '2'];
    for (const suffix of suffixes) {
      if (out.length >= 2) break;
      const candidate = suffix.startsWith('—') ? `${trimmed} ${suffix}` : `${trimmed} ${suffix}`;
      pushUnique({
        name: candidate,
        reasonAr: 'صياغة مميزة متاحة',
        reasonEn: 'Available variation',
        templateId: tpl?.templateId ?? detected?.templateId ?? null,
      });
    }
  }

  // 2) Active template-aligned ideas (supports valid imported custom templates too)
  if (tpl) {
    const rule = DOMAIN_RULES.find((r) => r.templateId === tpl.templateId);
    if (rule) {
      const pool = preferArabic
        ? [...rule.arSuggestions, ...rule.enSuggestions]
        : [...rule.enSuggestions, ...rule.arSuggestions];
      for (const candidate of pool) {
        if (out.length >= cap) break;
        pushUnique({
          name: candidate,
          reasonAr: `مقترح لقالب ${tpl.nameAr}`,
          reasonEn: `Fits ${tpl.nameEn}`,
          templateId: tpl.templateId,
        });
      }
    } else {
      const customSeeds = preferArabic
        ? [`${tpl.nameAr} — استوديو`, `${tpl.nameAr} — الإنتاج`]
        : [`${tpl.nameEn} Studio`, `${tpl.nameEn} Workspace`];
      for (const candidate of customSeeds) {
        if (out.length >= cap) break;
        pushUnique({
          name: candidate,
          reasonAr: `مقترح لقالب ${tpl.nameAr}`,
          reasonEn: `Fits ${tpl.nameEn}`,
          templateId: tpl.templateId,
        });
      }
    }
  }

  // 3) Domain-detected suggestions from user's typed text
  if (detected) {
    const rule = DOMAIN_RULES.find((r) => r.domain === detected.domain);
    if (rule) {
      const pool = preferArabic
        ? [...rule.arSuggestions, ...rule.enSuggestions]
        : [...rule.enSuggestions, ...rule.arSuggestions];
      for (const candidate of pool) {
        if (out.length >= cap) break;
        pushUnique({
          name: candidate,
          reasonAr: rule.labelAr,
          reasonEn: rule.labelEn,
          templateId: rule.templateId,
        });
      }
    }
  }

  // 4) Balanced starter suggestions when input & template are still empty
  if (!trimmed && !tpl) {
    for (const rule of DOMAIN_RULES.slice(0, 4)) {
      if (out.length >= cap) break;
      pushUnique({
        name: rule.arSuggestions[0],
        reasonAr: rule.labelAr,
        reasonEn: rule.labelEn,
        templateId: rule.templateId,
      });
      if (out.length < cap) {
        pushUnique({
          name: rule.enSuggestions[0],
          reasonAr: rule.labelAr,
          reasonEn: rule.labelEn,
          templateId: rule.templateId,
        });
      }
    }
  }

  return out.slice(0, cap);
}

/**
 * Deterministic local description drafter (zero network/AI calls).
 * Explicitly labeled "Local suggestion / اقتراح محلي" in UI and never overwrites user text automatically.
 */
export function draftWorkspaceNiche(input: {
  readonly name: string;
  readonly template?: WorkspaceTemplate | null;
  readonly tags?: readonly string[];
  readonly locale?: 'en' | 'ar';
}): string {
  const name = input.name.trim();
  const tpl = input.template ?? null;
  const tags = (input.tags ?? []).map((t) => t.trim()).filter(Boolean);
  const useAr = name ? isArabicText(name) : input.locale === 'ar';
  const domain = detectNameDomain(name);

  let draft: string;
  if (tpl) {
    const base = useAr ? tpl.defaultNiche : tpl.defaultNicheEn;
    draft = name ? (useAr ? `${name}: ${base}` : `${name} — ${base}`) : base;
  } else if (domain) {
    const rule = DOMAIN_RULES.find((r) => r.domain === domain.domain);
    const label = rule ? (useAr ? rule.labelAr : rule.labelEn) : '';
    draft = useAr
      ? `${name || 'مساحة العمل'}: إنتاج وتنظيم ${label} ضمن نطاق عمل معزول.`
      : `${name || 'Workspace'} — scoped production for ${label.toLowerCase()}.`;
  } else if (name) {
    draft = useAr
      ? `مساحة إنتاج وتنظيم مشاريع "${name}" من الفكرة حتى النشر.`
      : `Dedicated production workspace for "${name}" from concept to release.`;
  } else {
    draft = useAr
      ? 'مساحة عمل لإنتاج وتنظيم المشاريع المرئية والمواعيد ضمن نطاق مستقل.'
      : 'Focused production workspace for organizing creative projects and delivery milestones.';
  }

  if (tags.length > 0) {
    const tagSuffix = useAr
      ? ` (${tags.slice(0, 3).join('، ')})`
      : ` (${tags.slice(0, 3).join(', ')})`;
    if (draft.length + tagSuffix.length <= 160) draft += tagSuffix;
  }

  return draft.slice(0, 160).trim();
}

/** Preview-only deterministic identity fingerprint (never persisted to catalog). */
export function workspaceNameFingerprint(rawName: string): string {
  const norm = rawName.trim().toLowerCase();
  if (!norm) return '';
  let hash = 0x811c9dc5;
  for (let i = 0; i < norm.length; i++) {
    hash = Math.imul(hash ^ norm.charCodeAt(i), 0x01000193) >>> 0;
  }
  return `WS-${hash.toString(16).toUpperCase().padStart(8, '0').slice(0, 6)}`;
}
