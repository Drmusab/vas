import { isCalendarDay } from '../calendar/time.ts';
import type {
  ContractDraft,
  ContractIsolation,
  MilestoneKind,
  WorkspaceStatus,
  WorkspaceTone,
} from './catalog.ts';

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

export interface TemplateChangelogEntry {
  readonly version: string;
  readonly date?: string;
  readonly noteAr: string;
  readonly noteEn: string;
}

/**
 * Shared fallback SLA targets for template-derived unsigned contract drafts.
 * Targets are never measured production performance.
 */
export const TEMPLATE_SLA_DEFAULTS = Object.freeze({
  approvalMaxHours: 48,
  taskSuccessMin: 0.9,
  agentResponseP95Ms: 8000,
  reviewCadenceDays: 30,
  defaultAgentFamilies: Object.freeze(['research', 'script', 'review']),
});

/**
 * Canonical registered agent families recognized by VAS contracts and AI System V21.
 * Includes the 3 editorial contract families (`research`, `script`, `review`) plus
 * canonical `AgentFamilyId` entries from `src/lib/ai-system/agents-v21-domain.ts`.
 * Unregistered names (e.g. `audio`, `medical-review`) are NEVER auto-granted.
 */
export const REGISTERED_AGENT_FAMILIES: ReadonlySet<string> = new Set([
  'research',
  'script',
  'review',
  'coordination',
  'creative-narrative',
  'production',
  'media',
  'distribution',
  'analytics',
  'knowledge',
  'critic-assurance',
  'validation-services',
]);

export interface UnavailableAgentFamily {
  readonly id: string;
  readonly suggestedCanonical?: string;
  readonly reasonEn: string;
  readonly reasonAr: string;
}

export interface AgentFamilyAvailability {
  readonly available: readonly string[];
  readonly unavailable: readonly UnavailableAgentFamily[];
}

const KNOWN_UNAVAILABLE_GUIDANCE: Readonly<
  Record<string, { suggestedCanonical?: string; reasonEn: string; reasonAr: string }>
> = {
  audio: {
    suggestedCanonical: 'media',
    reasonEn:
      '"audio" is not a registered agent family (closest registered AI System family is "media"; not auto-granted).',
    reasonAr:
      'العائلة "audio" غير مسجّلة في السجل الكنسي (أقرب عائلة مسجّلة هي "media"؛ لا تُمنح تلقائيًا).',
  },
  'medical-review': {
    suggestedCanonical: 'critic-assurance',
    reasonEn:
      '"medical-review" is not a registered autonomous agent family; clinical review requires human approval (or "review" / "critic-assurance" workflow).',
    reasonAr:
      'العائلة "medical-review" غير مسجّلة كوكيل مستقل؛ المراجعة الطبية تتطلب اعتمادًا بشريًا مختصًا (أو مسار "review" / "critic-assurance").',
  },
};

export function evaluateAgentFamilyAvailability(
  families: readonly string[],
): AgentFamilyAvailability {
  const available: string[] = [];
  const unavailable: UnavailableAgentFamily[] = [];
  const seen = new Set<string>();
  for (const raw of families) {
    const id = raw.trim().toLowerCase();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    if (REGISTERED_AGENT_FAMILIES.has(id)) {
      available.push(id);
    } else {
      const guidance = KNOWN_UNAVAILABLE_GUIDANCE[id];
      unavailable.push({
        id,
        ...(guidance?.suggestedCanonical
          ? { suggestedCanonical: guidance.suggestedCanonical }
          : {}),
        reasonEn:
          guidance?.reasonEn ??
          `"${id}" is not registered in the canonical agent family registry and will not be auto-granted.`,
        reasonAr:
          guidance?.reasonAr ??
          `العائلة "${id}" غير مسجّلة في سجل الوكلاء الكنسي ولن تُمنح تلقائيًا.`,
      });
    }
  }
  return { available, unavailable };
}

/**
 * Normalize comma-separated (Latin or Arabic comma) agent family input with strict bounds.
 */
export function normalizeAgentFamilyInput(
  raw: string | readonly string[],
):
  | { readonly ok: true; readonly families: readonly string[] }
  | { readonly ok: false; readonly errorEn: string; readonly errorAr: string } {
  const items = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/[,،]/) : null;
  if (!items) {
    return {
      ok: false,
      errorEn: 'Agent families must be text or a list.',
      errorAr: 'يجب أن تكون عائلات الوكلاء نصًا أو قائمة.',
    };
  }
  const seen = new Set<string>();
  const families: string[] = [];
  for (const entry of items) {
    if (typeof entry !== 'string') {
      return {
        ok: false,
        errorEn: 'Each agent family entry must be a string.',
        errorAr: 'يجب أن يكون كل عنصر في عائلات الوكلاء نصيًا.',
      };
    }
    const clean = entry.trim().toLowerCase();
    if (!clean) continue;
    if (CONTROL_CHARS_RE.test(clean)) {
      return {
        ok: false,
        errorEn: 'Agent family contains unsupported control characters.',
        errorAr: 'تحتوي عائلة الوكيل على رموز تحكم غير صالحة.',
      };
    }
    if (clean.length > 32) {
      return {
        ok: false,
        errorEn: `Agent family "${clean}" exceeds 32 characters.`,
        errorAr: `تتجاوز عائلة الوكيل "${clean}" الحد الأقصى (32 حرفًا).`,
      };
    }
    if (!/^[a-z0-9][a-z0-9-]*$/.test(clean)) {
      return {
        ok: false,
        errorEn: `Agent family "${clean}" must use lowercase letters, digits, and hyphens.`,
        errorAr: `يجب أن تستخدم عائلة الوكيل "${clean}" أحرفًا إنجليزية وأرقامًا وشرطات فقط.`,
      };
    }
    if (seen.has(clean)) continue;
    seen.add(clean);
    if (families.length >= 10) {
      return {
        ok: false,
        errorEn: 'At most 10 agent families are allowed.',
        errorAr: 'الحد الأقصى المسموح به هو 10 عائلات وكلاء.',
      };
    }
    families.push(clean);
  }
  return { ok: true, families };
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
  /** Target task success ratio within (0, 1]. Never measured performance. */
  readonly taskSuccessMin?: number;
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
  /** Optional strict YYYY-MM-DD recorded update day (unknown when omitted — never fabricated). */
  readonly updatedAt?: string;
  /** Optional strict YYYY-MM-DD recorded human review day (distinct from updatedAt). */
  readonly lastReviewedAt?: string;
  /** Optional genuine localized changelog entries (neutral when absent). */
  readonly changelog?: readonly TemplateChangelogEntry[];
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
    readonly taskSuccessMin: number;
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
export const MAX_CUSTOM_TEMPLATE_CHANGELOG = 12;
export const TEMPLATE_WORKSPACE_TTL_MAX_DAYS = 90;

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
      taskSuccessMin: 0.9,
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
    // Note: "audio" is surfaced honestly as unavailable in canonical registry (never auto-granted in contract).
    recommendedAgentFamilies: ['research', 'script', 'audio'],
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
      // Only registered canonical families are placed in the contract allowlist (no phantom "audio" grant).
      allowedAgentFamilies: ['research', 'script'],
      storageQuotaMb: 2048,
      approvalMaxHours: 72,
      taskSuccessMin: 0.85,
      reviewCadenceDays: 14,
      noteAr:
        'مسودة حوكمة غير موقّعة مع سعة تخزين للملفات الصوتية والمرئية (توصية "audio" غير مسجّلة ولا تُمنح تلقائيًا).',
      noteEn:
        'Unsigned governance draft sized for audio/video drafts ("audio" recommendation is unregistered and not auto-granted).',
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
    // Note: "medical-review" is surfaced honestly as unavailable as an autonomous agent family.
    recommendedAgentFamilies: ['research', 'script', 'medical-review'],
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
      // Only registered canonical families are placed in the contract allowlist (no phantom "medical-review" grant).
      allowedAgentFamilies: ['research', 'script', 'review'],
      storageQuotaMb: 1024,
      approvalMaxHours: 24,
      taskSuccessMin: 0.98,
      reviewCadenceDays: 7,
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
      taskSuccessMin: 0.9,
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

/**
 * Template-aware OKLCH identity accent (reconciled with WSC-01 approved palette:
 * Medical preserves approved WSC-01 clinical blue 235/0.13; Tech=violet 285/0.17; History=gold 72/0.14;
 * Education=teal 175/0.12; General/custom falls back to explicit tone/neutral).
 */
export function templateFieldAccent(
  template: WorkspaceTemplate | null | undefined,
): { readonly hue: number; readonly chroma: number } | null {
  if (!template) return null;
  switch (template.category) {
    case 'medical':
      return { hue: 235, chroma: 0.13 };
    case 'tech':
      return { hue: 285, chroma: 0.17 };
    case 'history':
      return { hue: 72, chroma: 0.14 };
    case 'educational':
      return { hue: 175, chroma: 0.12 };
    default:
      return null;
  }
}

/** Add a whole number of days to a YYYY-MM-DD calendar date in UTC (no local DST drift). */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

const UTC_DAY_MS = 86_400_000;

/** Signed whole UTC calendar days between two strict YYYY-MM-DD dates (later - earlier). */
export function diffCalendarDays(earlierDay: string, laterDay: string): number | null {
  if (!isCalendarDay(earlierDay) || !isCalendarDay(laterDay)) return null;
  const [ey, em, ed] = earlierDay.split('-').map(Number);
  const [ly, lm, ld] = laterDay.split('-').map(Number);
  return Math.round((Date.UTC(ly, lm - 1, ld) - Date.UTC(ey, em - 1, ed)) / UTC_DAY_MS);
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
          taskSuccessMin: gov.taskSuccessMin ?? TEMPLATE_SLA_DEFAULTS.taskSuccessMin,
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

/** Format a fraction in (0, 1] as a lossless percentage number (e.g. 0.985 -> 98.5, 0.9 -> 90). */
export function formatSuccessPercent(fraction: number): number {
  if (!Number.isFinite(fraction)) return Math.round(TEMPLATE_SLA_DEFAULTS.taskSuccessMin * 100);
  return Math.round(fraction * 10000) / 100;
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
  const taskSuccessMin = gov.taskSuccessMin ?? TEMPLATE_SLA_DEFAULTS.taskSuccessMin;
  if (!Number.isFinite(taskSuccessMin) || taskSuccessMin <= 0 || taskSuccessMin > 1) {
    throw new Error('Template governance taskSuccessMin must be within (0, 1].');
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
      taskSuccessMin,
      agentResponseP95Ms: TEMPLATE_SLA_DEFAULTS.agentResponseP95Ms,
      reviewCadenceDays: gov.reviewCadenceDays,
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   WSC-02 SLICE 1 & 2 — MEDIA CLASSIFICATION, LIFECYCLE DECAY & CLOCK
   Freshness policy is independent of compatibility and workspace TTL.
   Missing/future dates stay unknown (never clamped into fresh).
   Overdue recorded reviews are NEVER modulo-reset.
   ═══════════════════════════════════════════════════════════════════════ */

export type TemplateMediaKind = 'video' | 'audio' | 'text' | 'campaign' | 'unknown';

/** Derive media groups strictly from verified outputKinds vocabulary with honest 'unknown' fallback. */
export function templateMediaKinds(template: WorkspaceTemplate): readonly TemplateMediaKind[] {
  const kinds = new Set<TemplateMediaKind>();
  const hay = template.outputKinds.join(' ').toLowerCase();
  if (/\b(video|clip|short|explainer|documentary|feature|lesson|cut)\b/.test(hay)) {
    kinds.add('video');
  }
  if (/\b(audio|podcast|narration)\b/.test(hay)) {
    kinds.add('audio');
  }
  if (/\b(draft|text|notes|article|essay|script|brief)\b/.test(hay)) {
    kinds.add('text');
  }
  if (/\b(campaign|awareness)\b/.test(hay)) {
    kinds.add('campaign');
  }
  if (kinds.size === 0) kinds.add('unknown');
  return [...kinds];
}

export const TEMPLATE_DECAY_POLICY = Object.freeze({
  freshDays: 90,
  agingDays: 180,
  sunsetDays: 365,
});

export type TemplateDecayState = 'fresh' | 'aging' | 'stale' | 'sunset' | 'unknown';

/** Whole UTC calendar days since recorded updatedAt; null when missing, invalid, or future. */
export function templateAgeDays(template: WorkspaceTemplate, today: string): number | null {
  const raw = template.updatedAt?.trim();
  if (!raw || !isCalendarDay(raw) || !isCalendarDay(today)) return null;
  const diff = diffCalendarDays(raw, today);
  return diff !== null && diff >= 0 ? diff : null;
}

export function templateDecayState(template: WorkspaceTemplate, today: string): TemplateDecayState {
  const age = templateAgeDays(template, today);
  if (age === null) return 'unknown';
  if (age <= TEMPLATE_DECAY_POLICY.freshDays) return 'fresh';
  if (age <= TEMPLATE_DECAY_POLICY.agingDays) return 'aging';
  if (age <= TEMPLATE_DECAY_POLICY.sunsetDays) return 'stale';
  return 'sunset';
}

export const TEMPLATE_CLOCK_POLICY = Object.freeze({
  nearWindowDays: 3,
  demoMsPerDay: 400,
  demoMinMs: 2000,
  demoMaxMs: 16000,
});

export interface TemplateTemporalReading {
  readonly ageDays: number | null;
  readonly freshness: TemplateDecayState;
  readonly review: {
    readonly basis: 'recorded' | 'estimated-from-update' | 'unknown' | 'none';
    readonly cadenceDays: number | null;
    readonly anchorDay: string | null;
    readonly dueDay: string | null;
    readonly daysRemaining: number | null;
    readonly ratio: number | null;
    readonly handAngle: number | null;
    readonly state: 'upcoming' | 'near' | 'due' | 'overdue' | 'unknown' | 'none';
  };
  readonly archive: {
    readonly thresholdDay: string | null;
    readonly daysRemaining: number | null;
    readonly ratio: number | null;
    readonly reached: boolean;
  };
  readonly milestone: {
    readonly kind: MilestoneKind;
    readonly date: string | null;
    readonly offsetDays: number;
    readonly note: string;
  } | null;
  readonly publicationTarget: {
    readonly date: string | null;
    readonly offsetDays: number;
    readonly note: string;
  } | null;
  readonly planError: string | null;
}

/**
 * Pure informational temporal reading for a template (never writes Calendar bookings).
 * - Recorded lastReviewedAt + cadence: exact signed daysRemaining (negative = overdue; never modulo-reset).
 * - updatedAt without lastReviewedAt + cadence: clearly labeled 'estimated-from-update' (still signed, no fake review completion).
 * - Archive threshold starts on day 366 (sunsetDays + 1), stopping countdown cleanly at 0 once reached.
 */
export function resolveTemplateTemporalReading(
  template: WorkspaceTemplate,
  today: string,
): TemplateTemporalReading {
  const validToday = isCalendarDay(today);
  const ageDays = validToday ? templateAgeDays(template, today) : null;
  const freshness = validToday ? templateDecayState(template, today) : 'unknown';

  let planError: string | null = null;
  let milestone: TemplateTemporalReading['milestone'] = null;
  let publicationTarget: TemplateTemporalReading['publicationTarget'] = null;

  try {
    const plan = resolveTemplateSeedPlan(template, validToday ? today : null);
    const allMilestones = plan.projects
      .flatMap((p) => p.milestones)
      .sort((a, b) => a.offsetDays - b.offsetDays);
    if (allMilestones.length > 0) {
      const first = allMilestones[0];
      milestone = {
        kind: first.kind,
        date: first.date,
        offsetDays: first.offsetDays,
        note: first.note,
      };
      const pub = allMilestones.find((m) => m.kind === 'Publication target') ?? null;
      if (pub) {
        publicationTarget = { date: pub.date, offsetDays: pub.offsetDays, note: pub.note };
      }
    }
  } catch (err) {
    planError = err instanceof Error ? err.message : 'Unable to resolve template seed schedule.';
  }

  const cadence = template.governancePreset?.reviewCadenceDays ?? null;
  const recordedReview = template.lastReviewedAt?.trim() || null;
  const recordedUpdate = template.updatedAt?.trim() || null;
  const validReviewAnchor =
    recordedReview &&
    validToday &&
    isCalendarDay(recordedReview) &&
    (diffCalendarDays(recordedReview, today) ?? -1) >= 0
      ? recordedReview
      : null;
  const validUpdateAnchor =
    recordedUpdate &&
    validToday &&
    isCalendarDay(recordedUpdate) &&
    (diffCalendarDays(recordedUpdate, today) ?? -1) >= 0
      ? recordedUpdate
      : null;

  let review: TemplateTemporalReading['review'];
  if (!cadence || cadence <= 0) {
    review = {
      basis: 'none',
      cadenceDays: null,
      anchorDay: null,
      dueDay: null,
      daysRemaining: null,
      ratio: null,
      handAngle: null,
      state: 'none',
    };
  } else if (validReviewAnchor || validUpdateAnchor) {
    const anchor = (validReviewAnchor ?? validUpdateAnchor)!;
    const basis = validReviewAnchor ? 'recorded' : 'estimated-from-update';
    const elapsed = diffCalendarDays(anchor, today) ?? 0;
    const dueDay = addDays(anchor, cadence);
    const daysRemaining = cadence - elapsed; // negative => genuinely overdue (never modulo-reset!)
    const ratio = Math.max(0, Math.min(1, elapsed / cadence));
    const state =
      daysRemaining < 0
        ? 'overdue'
        : daysRemaining === 0
          ? 'due'
          : daysRemaining <= TEMPLATE_CLOCK_POLICY.nearWindowDays
            ? 'near'
            : 'upcoming';
    review = {
      basis,
      cadenceDays: cadence,
      anchorDay: anchor,
      dueDay,
      daysRemaining,
      ratio: Math.round(ratio * 1000) / 1000,
      handAngle: Math.round(ratio * 360),
      state,
    };
  } else {
    review = {
      basis: 'unknown',
      cadenceDays: cadence,
      anchorDay: null,
      dueDay: null,
      daysRemaining: null,
      ratio: null,
      handAngle: null,
      state: 'unknown',
    };
  }

  // Archive policy enters sunset on day 366 (> 365 days)
  const archiveDayThreshold = TEMPLATE_DECAY_POLICY.sunsetDays + 1;
  const archive: TemplateTemporalReading['archive'] =
    ageDays !== null && validUpdateAnchor
      ? {
          thresholdDay: addDays(validUpdateAnchor, archiveDayThreshold),
          daysRemaining: Math.max(0, archiveDayThreshold - ageDays),
          ratio: Math.round(Math.min(1, ageDays / archiveDayThreshold) * 1000) / 1000,
          reached: ageDays >= archiveDayThreshold,
        }
      : { thresholdDay: null, daysRemaining: null, ratio: null, reached: false };

  return {
    ageDays,
    freshness,
    review,
    archive,
    milestone,
    publicationTarget,
    planError,
  };
}

/** Compressed demo duration (2..16s, 400ms/day) for the opt-in clock rhythm illustration. */
export function clockDemoDurationMs(cadenceDays: number | null): {
  readonly ms: number;
  readonly capped: boolean;
} {
  if (!cadenceDays || !Number.isFinite(cadenceDays) || cadenceDays <= 0) {
    return { ms: TEMPLATE_CLOCK_POLICY.demoMinMs, capped: true };
  }
  const raw = cadenceDays * TEMPLATE_CLOCK_POLICY.demoMsPerDay;
  const ms = Math.max(
    TEMPLATE_CLOCK_POLICY.demoMinMs,
    Math.min(TEMPLATE_CLOCK_POLICY.demoMaxMs, Math.round(raw)),
  );
  return { ms, capped: ms !== Math.round(raw) };
}

/* ═══════════════════════════════════════════════════════════════════════
   WSC-02 SLICE 1 — REAL TEMPLATE CARD MODEL, PARTIAL APPLY & CONTRACT MIXER
   Single pure derivation for gallery, details, dry-run, and create command.
   ═══════════════════════════════════════════════════════════════════════ */

export interface TemplateCardViewModel {
  readonly template: WorkspaceTemplate;
  readonly mediaKinds: readonly TemplateMediaKind[];
  readonly seedPlan: ResolvedTemplateSeedPlan;
  readonly agentAvailability: AgentFamilyAvailability;
  readonly governanceAgentAvailability: AgentFamilyAvailability | null;
  readonly proposedLaunch: {
    readonly isPublicationTarget: boolean;
    readonly kind: MilestoneKind;
    readonly date: string | null;
    readonly offsetDays: number;
    readonly note: string;
  } | null;
  readonly temporal: TemplateTemporalReading;
  readonly hasChangelog: boolean;
}

export function buildTemplateCardModel(
  template: WorkspaceTemplate,
  today: string,
): TemplateCardViewModel {
  const seedPlan = resolveTemplateSeedPlan(template, today);
  const temporal = resolveTemplateTemporalReading(template, today);
  const agentAvailability = evaluateAgentFamilyAvailability(template.recommendedAgentFamilies);
  const governanceAgentAvailability = template.governancePreset
    ? evaluateAgentFamilyAvailability(template.governancePreset.allowedAgentFamilies)
    : null;
  const proposedLaunch = temporal.publicationTarget
    ? {
        isPublicationTarget: true,
        kind: 'Publication target' as MilestoneKind,
        date: temporal.publicationTarget.date,
        offsetDays: temporal.publicationTarget.offsetDays,
        note: temporal.publicationTarget.note,
      }
    : temporal.milestone
      ? {
          isPublicationTarget: false,
          kind: temporal.milestone.kind,
          date: temporal.milestone.date,
          offsetDays: temporal.milestone.offsetDays,
          note: temporal.milestone.note,
        }
      : null;

  return {
    template,
    mediaKinds: templateMediaKinds(template),
    seedPlan,
    agentAvailability,
    governanceAgentAvailability,
    proposedLaunch,
    temporal,
    hasChangelog: Boolean(template.changelog && template.changelog.length > 0),
  };
}

export interface TemplateParts {
  readonly projects: boolean;
  readonly channels: boolean;
  readonly agents: boolean;
  readonly attachGovernance: boolean;
}

export const DEFAULT_TEMPLATE_PARTS: TemplateParts = Object.freeze({
  projects: true,
  channels: true,
  agents: true,
  attachGovernance: false,
});

export interface GovernanceFieldOverrides {
  readonly approvalMaxHours?: number;
  /** User-entered percentage in (0, 100], converted canonically to fraction in (0, 1]. */
  readonly taskSuccessPercent?: number;
  readonly reviewCadenceDays?: number;
  readonly allowedAgentFamilies?: readonly string[];
}

export type CreationPlanIssueSeverity = 'error' | 'warning' | 'info';

export interface CreationPlanIssue {
  readonly code: string;
  readonly severity: CreationPlanIssueSeverity;
  readonly field:
    | 'template'
    | 'projects'
    | 'channels'
    | 'agents'
    | 'governance'
    | 'ttl'
    | 'name'
    | 'niche'
    | 'tags'
    | 'accent';
  readonly messageEn: string;
  readonly messageAr: string;
  readonly remediationEn?: string;
  readonly remediationAr?: string;
}

export interface EffectiveCreationPlanInput {
  readonly baseTemplate: WorkspaceTemplate | null;
  readonly parts?: Partial<TemplateParts>;
  /** Optional second template supplying governancePreset (Contract Mixer). */
  readonly governanceSource?: WorkspaceTemplate | null;
  /** Optional expected mixer templateId so missing/removed mixer sources never silently fall back. */
  readonly governanceSourceId?: string | null;
  readonly governanceOverrides?: GovernanceFieldOverrides;
  readonly workspaceKind?: WorkspaceStatus;
  readonly ttlDays?: number;
  readonly referenceDay: string;
  readonly catalogRevision?: string | number;
}

export interface EffectiveCreationPlan {
  readonly valid: boolean;
  readonly compatibility: 'compatible' | 'warning' | 'incompatible';
  readonly issues: readonly CreationPlanIssue[];
  readonly parts: TemplateParts;
  readonly baseTemplate: WorkspaceTemplate | null;
  readonly governanceSource: WorkspaceTemplate | null;
  readonly isDerived: boolean;
  readonly isMixed: boolean;
  readonly effectiveTemplate: WorkspaceTemplate | null;
  readonly seedPlan: ResolvedTemplateSeedPlan | null;
  readonly contractDraft: ContractDraft | null;
  readonly provenance: {
    readonly templateId: string;
    readonly version: string;
    readonly nameAr: string;
    readonly nameEn: string;
    readonly isCustom: boolean;
    readonly derivedFromId?: string;
    readonly governanceSourceId?: string;
    readonly isPartial?: boolean;
  } | null;
  readonly skippedParts: readonly ('projects' | 'channels' | 'agents' | 'governance')[];
  readonly fingerprintKey: string;
  readonly unavailableChecks: readonly string[];
}

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash = Math.imul(hash ^ input.charCodeAt(i), 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function buildCollisionSafeDerivedId(
  base: WorkspaceTemplate,
  parts: TemplateParts,
  govSource: WorkspaceTemplate | null,
  overridesKey: string,
): string {
  const cleanSlug = (id: string) =>
    id
      .replace(/^custom-/, '')
      .replace(/[^a-z0-9-]/gi, '-')
      .toLowerCase()
      .slice(0, 12)
      .replace(/-+$/, '') || 'tpl';
  const flags =
    `${parts.projects ? 'p' : ''}${parts.channels ? 'c' : ''}${parts.agents ? 'a' : ''}${parts.attachGovernance ? 'g' : ''}` ||
    'none';
  const digest = fnv1aHex(
    JSON.stringify({
      b: base.templateId,
      bv: base.version,
      p: parts,
      g: govSource?.templateId ?? null,
      gv: govSource?.version ?? null,
      o: overridesKey,
    }),
  );
  // Final parseCustomTemplate prefixes "custom-" (7 chars) -> keep pre-prefix <= 40 chars (<= 47 total)
  return `drv-${cleanSlug(base.templateId)}-${flags}-${digest}`.slice(0, 40);
}

/**
 * Single pure derivation for gallery preview, sidebar summary, dry-run, and actual createWorkspace command.
 * Never mutates inputs, never silently falls back on missing mixer sources, never broadens permissions.
 */
export function resolveEffectiveCreationPlan(
  input: EffectiveCreationPlanInput,
): EffectiveCreationPlan {
  const parts: TemplateParts = {
    projects: input.parts?.projects ?? true,
    channels: input.parts?.channels ?? true,
    agents: input.parts?.agents ?? true,
    attachGovernance: input.parts?.attachGovernance ?? false,
  };
  const issues: CreationPlanIssue[] = [];
  const base = input.baseTemplate;
  const kind: WorkspaceStatus = input.workspaceKind ?? 'active';
  const today = input.referenceDay?.trim() || '';
  const validToday = isCalendarDay(today);
  const unavailableChecks: readonly string[] = [
    'External channel OAuth / live platform capabilities are not verified offline.',
    'Remote AI providers and concurrent cross-tab catalog edits are not checked during local preview.',
  ];

  // Validate TTL range when disposable
  const ttlValid =
    kind !== 'disposable' ||
    (typeof input.ttlDays === 'number' &&
      Number.isInteger(input.ttlDays) &&
      input.ttlDays >= 1 &&
      input.ttlDays <= TEMPLATE_WORKSPACE_TTL_MAX_DAYS);
  if (kind === 'disposable' && !ttlValid) {
    issues.push({
      code: 'invalid-ttl',
      severity: 'error',
      field: 'ttl',
      messageEn: `Disposable TTL must be a whole number of days between 1 and ${TEMPLATE_WORKSPACE_TTL_MAX_DAYS}.`,
      messageAr: `يجب أن تكون مدة الخمول رقمًا صحيحًا بين 1 و${TEMPLATE_WORKSPACE_TTL_MAX_DAYS} يومًا.`,
    });
  }

  // Empty workspace (no template selected)
  if (!base) {
    if (parts.attachGovernance) {
      issues.push({
        code: 'governance-without-template',
        severity: 'error',
        field: 'governance',
        messageEn: 'Select a template with a governance preset before attaching a draft contract.',
        messageAr: 'اختر قالبًا يتضمن مسودة حوكمة قبل تفعيل إرفاق العقد.',
      });
    }
    const fingerprintKey = fnv1aHex(
      JSON.stringify({
        base: null,
        parts,
        kind,
        ttl: input.ttlDays ?? null,
        today,
        rev: input.catalogRevision ?? null,
      }),
    );
    const hasErr = issues.some((i) => i.severity === 'error');
    return {
      valid: !hasErr,
      compatibility: hasErr ? 'incompatible' : 'compatible',
      issues,
      parts,
      baseTemplate: null,
      governanceSource: null,
      isDerived: false,
      isMixed: false,
      effectiveTemplate: null,
      seedPlan: null,
      contractDraft: null,
      provenance: null,
      skippedParts: ['projects', 'channels', 'agents', 'governance'],
      fingerprintKey,
      unavailableChecks,
    };
  }

  // Resolve Contract Mixer source strictly (never silently fall back if expected source disappeared!)
  const requestedMixerId = input.governanceSourceId?.trim() || null;
  let govSource: WorkspaceTemplate | null = null;
  let isMixed = false;
  if (requestedMixerId && requestedMixerId !== base.templateId) {
    isMixed = true;
    if (!input.governanceSource || input.governanceSource.templateId !== requestedMixerId) {
      issues.push({
        code: 'missing-governance-source',
        severity: 'error',
        field: 'governance',
        messageEn: `Selected governance source "${requestedMixerId}" is no longer available. Choose another source or disable governance.`,
        messageAr: `مصدر الحوكمة المحدد "${requestedMixerId}" لم يعد متاحًا. اختر مصدرًا آخر أو أوقف إرفاق الحوكمة.`,
      });
    } else if (!input.governanceSource.governancePreset) {
      issues.push({
        code: 'source-without-governance',
        severity: 'error',
        field: 'governance',
        messageEn: `Template "${input.governanceSource.nameEn}" does not provide a governance preset.`,
        messageAr: `القالب "${input.governanceSource.nameAr}" لا يتضمن مسودة حوكمة.`,
      });
    } else {
      govSource = input.governanceSource;
    }
  } else if (input.governanceSource && input.governanceSource.templateId !== base.templateId) {
    isMixed = true;
    if (!input.governanceSource.governancePreset) {
      issues.push({
        code: 'source-without-governance',
        severity: 'error',
        field: 'governance',
        messageEn: `Template "${input.governanceSource.nameEn}" does not provide a governance preset.`,
        messageAr: `القالب "${input.governanceSource.nameAr}" لا يتضمن مسودة حوكمة.`,
      });
    } else {
      govSource = input.governanceSource;
    }
  } else if (base.governancePreset) {
    govSource = base;
  }

  if (
    parts.attachGovernance &&
    !govSource?.governancePreset &&
    !issues.some((i) => i.field === 'governance')
  ) {
    issues.push({
      code: 'no-governance-preset',
      severity: 'error',
      field: 'governance',
      messageEn: 'No valid governance preset is available to attach.',
      messageAr: 'لا تتوفر مسودة حوكمة صالحة للإرفاق.',
    });
  }

  const ov = input.governanceOverrides ?? {};
  const sourceGov = govSource?.governancePreset ?? null;
  let effectiveGov: TemplateGovernancePreset | undefined;
  let hasGovEdits = false;

  if (sourceGov) {
    const baseSuccessFraction = sourceGov.taskSuccessMin ?? TEMPLATE_SLA_DEFAULTS.taskSuccessMin;
    const effApproval =
      ov.approvalMaxHours !== undefined ? ov.approvalMaxHours : sourceGov.approvalMaxHours;
    const effCadence =
      ov.reviewCadenceDays !== undefined ? ov.reviewCadenceDays : sourceGov.reviewCadenceDays;
    const effSuccessFraction =
      ov.taskSuccessPercent !== undefined
        ? Math.round((ov.taskSuccessPercent / 100) * 10000) / 10000
        : baseSuccessFraction;
    const rawFamilies =
      ov.allowedAgentFamilies !== undefined
        ? [...ov.allowedAgentFamilies]
        : [...sourceGov.allowedAgentFamilies];

    // Stripping parts MUST govern effective contract scope (never let dormant edits restore stripped permissions)
    const effChannels = parts.channels ? [...sourceGov.allowedChannels] : [];
    const effFamilies = parts.agents ? rawFamilies : [];

    hasGovEdits =
      effApproval !== sourceGov.approvalMaxHours ||
      effCadence !== sourceGov.reviewCadenceDays ||
      Math.abs(effSuccessFraction - baseSuccessFraction) > 1e-6 ||
      effChannels.join('|') !== sourceGov.allowedChannels.join('|') ||
      effFamilies.join('|') !== sourceGov.allowedAgentFamilies.join('|');

    if (parts.attachGovernance) {
      if (!Number.isSafeInteger(effApproval) || effApproval < 1 || effApproval > 720) {
        issues.push({
          code: 'invalid-approval-hours',
          severity: 'error',
          field: 'governance',
          messageEn: 'Approval max hours must be a whole number between 1 and 720.',
          messageAr: 'يجب أن يكون الحد الأقصى لساعات الاعتماد رقمًا صحيحًا بين 1 و720.',
        });
      }
      if (!Number.isSafeInteger(effCadence) || effCadence < 1 || effCadence > 365) {
        issues.push({
          code: 'invalid-review-cadence',
          severity: 'error',
          field: 'governance',
          messageEn: 'Review cadence must be a whole number of days between 1 and 365.',
          messageAr: 'يجب أن تكون وتيرة المراجعة رقمًا صحيحًا بين 1 و365 يومًا.',
        });
      }
      if (
        !Number.isFinite(effSuccessFraction) ||
        effSuccessFraction <= 0 ||
        effSuccessFraction > 1
      ) {
        issues.push({
          code: 'invalid-task-success',
          severity: 'error',
          field: 'governance',
          messageEn: 'Task success target must be greater than 0% and at most 100%.',
          messageAr: 'يجب أن يكون هدف نجاح المهام أكبر من 0% ولا يتجاوز 100%.',
        });
      }
      if (parts.agents) {
        const norm = normalizeAgentFamilyInput(effFamilies);
        if (!norm.ok) {
          issues.push({
            code: 'invalid-agent-families',
            severity: 'error',
            field: 'agents',
            messageEn: norm.errorEn,
            messageAr: norm.errorAr,
          });
        } else {
          const avail = evaluateAgentFamilyAvailability(norm.families);
          for (const missing of avail.unavailable) {
            issues.push({
              code: `unregistered-agent-family:${missing.id}`,
              severity: 'error',
              field: 'agents',
              messageEn: missing.reasonEn,
              messageAr: missing.reasonAr,
              remediationEn: missing.suggestedCanonical
                ? `Replace "${missing.id}" with "${missing.suggestedCanonical}" or remove it.`
                : `Remove unregistered family "${missing.id}".`,
              remediationAr: missing.suggestedCanonical
                ? `استبدل "${missing.id}" بالعائلة المسجّلة "${missing.suggestedCanonical}" أو أزلها.`
                : `أزل العائلة غير المسجّلة "${missing.id}".`,
            });
          }
        }
      } else {
        issues.push({
          code: 'governance-agents-stripped',
          severity: 'warning',
          field: 'agents',
          messageEn:
            'Agent recommendations are off: attached draft will have an empty allowedAgentFamilies list (denies all agent families, never acts as wildcard).',
          messageAr:
            'توصيات الوكلاء معطّلة: ستكون قائمة allowedAgentFamilies في المسودة فارغة (تمنع جميع العائلات ولا تعمل كإذن شامل).',
        });
      }
      if (!parts.channels) {
        issues.push({
          code: 'governance-channels-stripped',
          severity: 'warning',
          field: 'channels',
          messageEn:
            'Channel recommendations are off: attached draft will have an empty allowedChannels list (denies channel publishing, never acts as wildcard).',
          messageAr:
            'توصيات القنوات معطّلة: ستكون قائمة allowedChannels في المسودة فارغة (تمنع النشر ولا تعمل كإذن شامل).',
        });
      }
    }

    effectiveGov = {
      ...sourceGov,
      approvalMaxHours: effApproval,
      reviewCadenceDays: effCadence,
      taskSuccessMin: effSuccessFraction,
      allowedChannels: effChannels,
      allowedAgentFamilies: effFamilies,
    };
  }

  // Informational note for unavailable recommendations on the base template (non-blocking)
  if (parts.agents) {
    const recAvail = evaluateAgentFamilyAvailability(base.recommendedAgentFamilies);
    for (const missing of recAvail.unavailable) {
      issues.push({
        code: `recommended-agent-unavailable:${missing.id}`,
        severity: 'info',
        field: 'agents',
        messageEn: missing.reasonEn,
        messageAr: missing.reasonAr,
      });
    }
  }

  // Determine whether template structure was modified (unchecked governance alone does NOT make canonical custom!)
  const strippedAnyCorePart = !parts.projects || !parts.channels || !parts.agents;
  const isDerived = strippedAnyCorePart || (parts.attachGovernance && (isMixed || hasGovEdits));

  const overridesSig = JSON.stringify({
    a: ov.approvalMaxHours ?? null,
    s: ov.taskSuccessPercent ?? null,
    c: ov.reviewCadenceDays ?? null,
    f: ov.allowedAgentFamilies ?? null,
  });

  let effectiveTemplate: WorkspaceTemplate = base;
  if (isDerived) {
    const derivedProjects = parts.projects
      ? base.projects.map((p) => ({
          title: p.title,
          brief: p.brief,
          ...(p.milestones ? { milestones: p.milestones.map((m) => ({ ...m })) } : {}),
        }))
      : [];
    const derivedSpecialty =
      parts.projects && base.specialtyTasks ? base.specialtyTasks.map((s) => ({ ...s })) : [];
    const candidateRaw: WorkspaceTemplate = {
      templateId: buildCollisionSafeDerivedId(base, parts, govSource, overridesSig),
      version: base.version,
      category: base.category,
      nameAr: base.nameAr,
      nameEn: base.nameEn,
      descriptionAr: base.descriptionAr,
      descriptionEn: base.descriptionEn,
      defaultNiche: base.defaultNiche,
      defaultNicheEn: base.defaultNicheEn,
      defaultTone: base.defaultTone,
      tags: [...base.tags],
      outputKinds: [...base.outputKinds],
      recommendedChannels: parts.channels ? [...base.recommendedChannels] : [],
      recommendedAgentFamilies: parts.agents ? [...base.recommendedAgentFamilies] : [],
      projects: derivedProjects,
      ...(derivedSpecialty.length ? { specialtyTasks: derivedSpecialty } : {}),
      ...(parts.attachGovernance && effectiveGov ? { governancePreset: effectiveGov } : {}),
      ...(base.updatedAt ? { updatedAt: base.updatedAt } : {}),
      ...(base.lastReviewedAt ? { lastReviewedAt: base.lastReviewedAt } : {}),
      ...(base.changelog ? { changelog: base.changelog.map((c) => ({ ...c })) } : {}),
      isCustom: true,
    };

    // Validate capacity BEFORE parseCustomTemplate so error is structured and actionable
    if (
      parts.attachGovernance &&
      effectiveGov &&
      derivedProjects.length > effectiveGov.maxProjects
    ) {
      issues.push({
        code: 'project-capacity-exceeded',
        severity: 'error',
        field: 'projects',
        messageEn: `Starter projects (${derivedProjects.length}) exceed governance cap (${effectiveGov.maxProjects}).`,
        messageAr: `عدد مشاريع البداية (${derivedProjects.length}) يتجاوز حد الحوكمة (${effectiveGov.maxProjects}).`,
        remediationEn: 'Disable starter projects or choose a governance source with a higher cap.',
        remediationAr: 'عطّل مشاريع البداية أو اختر مصدر حوكمة بسقف أعلى.',
      });
    }

    if (!issues.some((i) => i.severity === 'error')) {
      const parsed = parseCustomTemplate(candidateRaw);
      if (!parsed.ok) {
        issues.push({
          code: 'derived-template-invalid',
          severity: 'error',
          field: 'template',
          messageEn: parsed.errors.join(' '),
          messageAr: parsed.errors.join(' '),
        });
      } else {
        effectiveTemplate = parsed.template;
      }
    } else {
      effectiveTemplate = candidateRaw;
    }
  }

  const seedPlan = resolveTemplateSeedPlan(effectiveTemplate, validToday ? today : null);

  // Check starter project capacity against attached governance even for non-derived case
  if (
    parts.attachGovernance &&
    effectiveGov &&
    seedPlan.projectCount > effectiveGov.maxProjects &&
    !issues.some((i) => i.code === 'project-capacity-exceeded')
  ) {
    issues.push({
      code: 'project-capacity-exceeded',
      severity: 'error',
      field: 'projects',
      messageEn: `Starter projects (${seedPlan.projectCount}) exceed governance cap (${effectiveGov.maxProjects}).`,
      messageAr: `عدد مشاريع البداية (${seedPlan.projectCount}) يتجاوز حد الحوكمة (${effectiveGov.maxProjects}).`,
    });
  }

  // Real workspace TTL compatibility (WORKSPACE_TTL_MAX_DAYS=90 applies to disposable policy, NOT persistent workspaces or template age!)
  if (kind === 'disposable' && ttlValid && typeof input.ttlDays === 'number') {
    const ttl = input.ttlDays;
    const allMilestones = seedPlan.projects.flatMap((p) => p.milestones);
    const maxOffset = allMilestones.length
      ? Math.max(...allMilestones.map((m) => m.offsetDays))
      : null;
    if (maxOffset !== null && maxOffset > ttl) {
      issues.push({
        code: 'milestone-exceeds-disposable-ttl',
        severity: 'error',
        field: 'ttl',
        messageEn: `Planned milestone (+${maxOffset}d) exceeds this disposable workspace TTL (${ttl}d).`,
        messageAr: `المعلم المخطط (+${maxOffset} يومًا) يتجاوز مهلة الخمول للمساحة المؤقتة (${ttl} يومًا).`,
        remediationEn:
          'Switch workspace lifecycle to Active/Draft, increase TTL (up to 90d), or disable starter projects.',
        remediationAr:
          'بدّل نوع المساحة إلى نشطة/مسودة، أو زد مهلة الخمول (حتى 90 يومًا)، أو عطّل مشاريع البداية.',
      });
    }
    if (parts.attachGovernance && effectiveGov && effectiveGov.reviewCadenceDays > ttl) {
      issues.push({
        code: 'cadence-exceeds-disposable-ttl',
        severity: 'warning',
        field: 'ttl',
        messageEn: `Planning warning: governance review cadence (${effectiveGov.reviewCadenceDays}d) is longer than disposable TTL (${ttl}d).`,
        messageAr: `تنبيه تخطيطي: وتيرة المراجعة (${effectiveGov.reviewCadenceDays} يومًا) أطول من مهلة المساحة المؤقتة (${ttl} يومًا).`,
      });
    }
  }

  // Build unsigned contract draft ONLY when explicitly opted in and valid
  let contractDraft: ContractDraft | null = null;
  const hasBlockingErrors = issues.some((i) => i.severity === 'error');
  if (parts.attachGovernance && effectiveGov && !hasBlockingErrors) {
    if (!validToday) {
      issues.push({
        code: 'invalid-reference-day',
        severity: 'error',
        field: 'governance',
        messageEn:
          'A valid reference calendar day (YYYY-MM-DD) is required for governance effective date.',
        messageAr: 'مطلوب تاريخ مرجعي صالح (YYYY-MM-DD) لتاريخ بدء مسودة الحوكمة.',
      });
    } else {
      try {
        contractDraft = buildContractDraftFromTemplate(
          { ...effectiveTemplate, governancePreset: effectiveGov },
          today,
        );
      } catch (err) {
        issues.push({
          code: 'contract-draft-invalid',
          severity: 'error',
          field: 'governance',
          messageEn: err instanceof Error ? err.message : 'Governance draft validation failed.',
          messageAr: err instanceof Error ? err.message : 'تعذر التحقق من مسودة الحوكمة.',
        });
      }
    }
  }

  const finalError = issues.some((i) => i.severity === 'error');
  const finalWarning = issues.some((i) => i.severity === 'warning');
  const skippedParts: ('projects' | 'channels' | 'agents' | 'governance')[] = [];
  if (!parts.projects) skippedParts.push('projects');
  if (!parts.channels) skippedParts.push('channels');
  if (!parts.agents) skippedParts.push('agents');
  if (!parts.attachGovernance) skippedParts.push('governance');

  const provenance = {
    templateId: isDerived ? effectiveTemplate.templateId : base.templateId,
    version: base.version,
    nameAr: base.nameAr,
    nameEn: base.nameEn,
    isCustom: Boolean(base.isCustom || isDerived),
    ...(isDerived ? { derivedFromId: base.templateId, isPartial: true } : {}),
    ...(parts.attachGovernance && govSource && govSource.templateId !== base.templateId
      ? { governanceSourceId: govSource.templateId }
      : {}),
  };

  const fingerprintKey = fnv1aHex(
    JSON.stringify({
      base: base.templateId,
      bv: base.version,
      parts,
      govSource: govSource?.templateId ?? null,
      gv: govSource?.version ?? null,
      overrides: overridesSig,
      kind,
      ttl: input.ttlDays ?? null,
      today,
      rev: input.catalogRevision ?? null,
    }),
  );

  return {
    valid: !finalError,
    compatibility: finalError ? 'incompatible' : finalWarning ? 'warning' : 'compatible',
    issues,
    parts,
    baseTemplate: base,
    governanceSource: govSource,
    isDerived,
    isMixed,
    effectiveTemplate,
    seedPlan,
    contractDraft,
    provenance,
    skippedParts,
    fingerprintKey,
    unavailableChecks,
  };
}

/**
 * Local bounded template suggestion / refresh request artifact (manual export only, never sent over network).
 */
export interface TemplateRequestArtifactV1 {
  readonly schemaVersion: 1;
  readonly kind: 'vas-template-request';
  readonly requestType: 'suggest-template' | 'request-refresh';
  readonly exportedAt: string;
  readonly locale: 'en' | 'ar';
  readonly title: string;
  readonly notes: string;
  readonly sourceTemplate?: {
    readonly templateId: string;
    readonly version: string;
    readonly updatedAt?: string;
    readonly lastReviewedAt?: string;
  };
  readonly knownReviewContext?: {
    readonly ageDays: number | null;
    readonly freshness: TemplateDecayState;
    readonly reviewState: TemplateTemporalReading['review']['state'];
  };
}

export function buildTemplateRequestArtifact(input: {
  readonly requestType: 'suggest-template' | 'request-refresh';
  readonly title: string;
  readonly notes: string;
  readonly locale: 'en' | 'ar';
  readonly exportedAt: string;
  readonly sourceTemplate?: WorkspaceTemplate | null;
  readonly temporal?: TemplateTemporalReading | null;
}):
  | { readonly ok: true; readonly artifact: TemplateRequestArtifactV1 }
  | { readonly ok: false; readonly errorEn: string; readonly errorAr: string } {
  const title = input.title.trim();
  const notes = input.notes.trim();
  if (!title || title.length > 120 || CONTROL_CHARS_RE.test(title)) {
    return {
      ok: false,
      errorEn: 'Enter a request title (1–120 characters, no control characters).',
      errorAr: 'أدخل عنوانًا للطلب (1 إلى 120 حرفًا دون رموز تحكم).',
    };
  }
  if (notes.length > 800 || CONTROL_CHARS_RE.test(notes)) {
    return {
      ok: false,
      errorEn: 'Notes must be at most 800 characters without control characters.',
      errorAr: 'يجب ألا تتجاوز الملاحظات 800 حرف دون رموز تحكم.',
    };
  }
  const src = input.sourceTemplate ?? null;
  const artifact: TemplateRequestArtifactV1 = {
    schemaVersion: 1,
    kind: 'vas-template-request',
    requestType: input.requestType,
    exportedAt: input.exportedAt,
    locale: input.locale,
    title,
    notes,
    ...(src
      ? {
          sourceTemplate: {
            templateId: src.templateId,
            version: src.version,
            ...(src.updatedAt ? { updatedAt: src.updatedAt } : {}),
            ...(src.lastReviewedAt ? { lastReviewedAt: src.lastReviewedAt } : {}),
          },
        }
      : {}),
    ...(input.temporal
      ? {
          knownReviewContext: {
            ageDays: input.temporal.ageDays,
            freshness: input.temporal.freshness,
            reviewState: input.temporal.review.state,
          },
        }
      : {}),
  };
  return { ok: true, artifact };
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
        ...t.recommendedChannels,
        ...t.recommendedAgentFamilies,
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

/**
 * Deterministic gallery ordering: pinned (in user pin order, max 6) -> eligible recent (if unpinned) -> remaining.
 */
export function orderTemplatesForGallery(
  templates: readonly WorkspaceTemplate[],
  pinnedIds: readonly string[],
  lastUsedId: string | null | undefined,
): WorkspaceTemplate[] {
  const pinOrder = new Map<string, number>();
  pinnedIds.slice(0, 6).forEach((id, idx) => {
    if (!pinOrder.has(id)) pinOrder.set(id, idx);
  });
  const baseOrder = new Map(templates.map((t, i) => [t.templateId, i]));
  return [...templates].sort((a, b) => {
    const pa = pinOrder.has(a.templateId) ? pinOrder.get(a.templateId)! : Infinity;
    const pb = pinOrder.has(b.templateId) ? pinOrder.get(b.templateId)! : Infinity;
    if (pa !== pb) return pa - pb;
    const ra = !pinOrder.has(a.templateId) && lastUsedId === a.templateId ? 0 : 1;
    const rb = !pinOrder.has(b.templateId) && lastUsedId === b.templateId ? 0 : 1;
    if (ra !== rb) return ra - rb;
    return (baseOrder.get(a.templateId) ?? 0) - (baseOrder.get(b.templateId) ?? 0);
  });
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

function parseOptionalCalendarDay(
  raw: unknown,
  label: string,
  errors: string[],
): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'string' || !isCalendarDay(raw.trim())) {
    errors.push(`${label} must be a valid YYYY-MM-DD calendar day.`);
    return undefined;
  }
  return raw.trim();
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

  const updatedAt = parseOptionalCalendarDay(obj.updatedAt, 'updatedAt', errors);
  const lastReviewedAt = parseOptionalCalendarDay(obj.lastReviewedAt, 'lastReviewedAt', errors);

  const changelog: TemplateChangelogEntry[] = [];
  if (obj.changelog !== undefined && obj.changelog !== null) {
    if (!Array.isArray(obj.changelog)) {
      errors.push('changelog must be an array.');
    } else if (obj.changelog.length > MAX_CUSTOM_TEMPLATE_CHANGELOG) {
      errors.push(`changelog exceeds maximum allowed entries (${MAX_CUSTOM_TEMPLATE_CHANGELOG}).`);
    } else {
      for (let i = 0; i < obj.changelog.length; i++) {
        const rawEntry = obj.changelog[i];
        if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) {
          errors.push(`changelog[${i}] must be an object.`);
          continue;
        }
        const entry = rawEntry as Record<string, unknown>;
        const ev = readCleanString(entry.version, `changelog[${i}].version`, 24, true, errors);
        if (ev && !SEMVER_RE.test(ev)) {
          errors.push(`changelog[${i}].version must follow semver format.`);
        }
        const ed = parseOptionalCalendarDay(entry.date, `changelog[${i}].date`, errors);
        const noteAr = readCleanString(
          entry.noteAr ?? entry.noteEn,
          `changelog[${i}].noteAr`,
          200,
          true,
          errors,
        );
        const noteEn = readCleanString(
          entry.noteEn ?? entry.noteAr,
          `changelog[${i}].noteEn`,
          200,
          true,
          errors,
        );
        if (ev && noteAr && noteEn) {
          changelog.push({ version: ev, ...(ed ? { date: ed } : {}), noteAr, noteEn });
        }
      }
    }
  }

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
    10,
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
        g.approvalMaxHours ?? TEMPLATE_SLA_DEFAULTS.approvalMaxHours,
        'governancePreset.approvalMaxHours',
        1,
        720,
      );
      const reviewCadenceDays = checkInt(
        g.reviewCadenceDays ?? TEMPLATE_SLA_DEFAULTS.reviewCadenceDays,
        'governancePreset.reviewCadenceDays',
        1,
        365,
      );
      let taskSuccessMin: number | undefined;
      if (g.taskSuccessMin !== undefined && g.taskSuccessMin !== null) {
        if (
          typeof g.taskSuccessMin !== 'number' ||
          !Number.isFinite(g.taskSuccessMin) ||
          g.taskSuccessMin <= 0 ||
          g.taskSuccessMin > 1
        ) {
          errors.push('governancePreset.taskSuccessMin must be a finite number within (0, 1].');
        } else {
          taskSuccessMin = Math.round(g.taskSuccessMin * 10000) / 10000;
        }
      }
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
          ...(taskSuccessMin !== undefined ? { taskSuccessMin } : {}),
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
      ...(updatedAt ? { updatedAt } : {}),
      ...(lastReviewedAt ? { lastReviewedAt } : {}),
      ...(changelog.length ? { changelog } : {}),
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

  if (trimmed) {
    const suffixes = preferArabic
      ? ['— الموسم الثاني', '— المختبر', '— الإصدار الجديد', '2']
      : ['Studio', 'Lab', 'Desk', '2'];
    for (const suffix of suffixes) {
      if (out.length >= 2) break;
      const candidate = `${trimmed} ${suffix}`;
      pushUnique({
        name: candidate,
        reasonAr: 'صياغة مميزة متاحة',
        reasonEn: 'Available variation',
        templateId: tpl?.templateId ?? detected?.templateId ?? null,
      });
    }
  }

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

/** Preview-only deterministic visual identity label (NOT a canonical workspaceId, slug, or cryptographic digest). */
export function workspaceNameFingerprint(rawName: string): string {
  const norm = rawName.trim().toLowerCase();
  if (!norm) return '';
  return `WS-${fnv1aHex(norm).toUpperCase().slice(0, 6)}`;
}

/** Deterministic decorative hue (0..359) derived from the exact same normalized name input as workspaceNameFingerprint. */
export function workspaceNameFingerprintHue(rawName: string): number | null {
  const norm = rawName.trim().toLowerCase();
  if (!norm) return null;
  return Number.parseInt(fnv1aHex(norm).slice(0, 6), 16) % 360;
}
