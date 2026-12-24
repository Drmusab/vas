// src/lib/workspaces/templates.ts
import type { MilestoneKind, WorkspaceTone } from './catalog';

export interface TemplateMilestone {
  kind: MilestoneKind;
  offsetDays: number; // عدد الأيام بعد تاريخ الإنشاء
  note: string;
}

export interface TemplateProject {
  title: string;
  brief: string;
  milestones?: TemplateMilestone[];
}

export interface WorkspaceTemplate {
  templateId: string;
  version: 1;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  defaultNiche: string;
  defaultTone: WorkspaceTone;
  projects: TemplateProject[];
  // توصيات فقط (المرحلة 2) — لا تُنفَّذ تلقائيًا
  recommendedChannels: string[];
  recommendedAgentFamilies: string[];
  governancePreset: 'strict-review' | 'standard' | 'exploratory';
}

export const workspaceTemplates: readonly WorkspaceTemplate[] = [
  {
    templateId: 'edu-youtube',
    version: 1,
    nameAr: 'قناة يوتيوب تعليمية',
    nameEn: 'Educational YouTube Channel',
    descriptionAr: 'سلسلة دروس منتظمة مع مراجعة تحريرية قبل النشر.',
    defaultNiche: 'Education & Tutorials',
    defaultTone: 'teal',
    projects: [
      {
        title: 'الفيديو التعريفي بالقناة',
        brief: 'فيديو قصير يعرّف بالجمهور المستهدف وخطة المحتوى.',
        milestones: [
          { kind: 'Review', offsetDays: 3, note: 'مراجعة تحريرية للبنية' },
          { kind: 'Publication target', offsetDays: 10, note: 'نافذة النشر المستهدفة' },
        ],
      },
      {
        title: 'سلسلة الدروس — الحلقة 1',
        brief: 'أول درس في السلسلة الأساسية للقناة.',
        milestones: [{ kind: 'Recording', offsetDays: 7, note: 'تسجيل السرد الصوتي' }],
      },
    ],
    recommendedChannels: ['youtube', 'youtube-shorts'],
    recommendedAgentFamilies: ['research', 'script', 'review'],
    governancePreset: 'strict-review',
  },
  {
    templateId: 'tech-podcast',
    version: 1,
    nameAr: 'بودكاست تقني',
    nameEn: 'Tech Podcast',
    descriptionAr: 'حلقات حوارية تقنية مع حلقة تجريبية أولى.',
    defaultNiche: 'Technology & Podcasts',
    defaultTone: 'violet',
    projects: [
      {
        title: 'الحلقة التجريبية (Pilot)',
        brief: 'حلقة اختبار لضبط الصوت والإيقاع قبل الموسم الأول.',
        milestones: [
          { kind: 'Recording', offsetDays: 5, note: 'تسجيل الحلقة التجريبية' },
          { kind: 'Review', offsetDays: 8, note: 'مراجعة جودة الصوت والمحتوى' },
        ],
      },
    ],
    recommendedChannels: ['spotify', 'apple-podcasts', 'youtube'],
    recommendedAgentFamilies: ['research', 'transcript', 'review'],
    governancePreset: 'standard',
  },
  {
    templateId: 'medical-campaign',
    version: 1,
    nameAr: 'حملة تسويق طبي',
    nameEn: 'Medical Marketing Campaign',
    descriptionAr: 'محتوى توعوي قصير بمراجعة دقيقة قبل النشر.',
    defaultNiche: 'Clinical Education & Awareness',
    defaultTone: 'green',
    projects: [
      {
        title: 'فيديو توعوي — الحملة 1',
        brief: 'رسالة توعوية واحدة مدعومة بمصادر موثوقة.',
        milestones: [
          { kind: 'Review', offsetDays: 2, note: 'تدقيق طبي للادعاءات' },
          { kind: 'Deadline', offsetDays: 6, note: 'تسليم النسخة النهائية' },
        ],
      },
      {
        title: 'مقطع قصير — سؤال شائع',
        brief: 'إجابة قصيرة عن سؤال يتكرر من الجمهور.',
      },
    ],
    recommendedChannels: ['instagram', 'tiktok', 'youtube-shorts'],
    recommendedAgentFamilies: ['research', 'review'],
    governancePreset: 'strict-review',
  },
] as const;

export function findTemplate(id: string): WorkspaceTemplate | undefined {
  return workspaceTemplates.find((t) => t.templateId === id);
}

// جمع أيام على تاريخ YYYY-MM-DD بشكل حتمي (UTC)
export function addDays(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
