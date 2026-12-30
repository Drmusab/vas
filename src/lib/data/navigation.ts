import { writable, get } from 'svelte/store';
import { aiSystemPages, aiSystemPageForPath } from '../ai-system/navigation.ts';
import { analyzePages, analyzePageForPath } from '../analyze/navigation.ts';
import { channelsPages, channelsPageForPath } from '../channels/navigation.ts';
import { creativeWorkflowPages } from '../creative-workflows/navigation.ts';
import { studioPages, studioPageForPath } from '../studio/navigation.ts';
import { seriesPages, seriesPageForPath } from './series-navigation.ts';
import { storyPages, storyPageForPath } from './story-navigation.ts';
export type { ProjectSeriesContext } from '../series/context.ts';

export type NavigationNodeKind = 'route' | 'group';
export type NavScope = 'global' | 'workspace' | 'project';

export const navScopes: readonly NavScope[] = ['global', 'workspace', 'project'] as const;

/* ================= Single Locale Authority & Translation Contract ================= */
export type Locale = 'en' | 'ar';
export type Direction = 'ltr' | 'rtl';

export const SUPPORTED_LOCALES: readonly Locale[] = ['en', 'ar'] as const;
export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_KEY = 'vas-locale-v1';
export const LOCALE_DIRECTION: Readonly<Record<Locale, Direction>> = {
  en: 'ltr',
  ar: 'rtl',
};

const isBrowser = (): boolean => typeof window !== 'undefined' && typeof document !== 'undefined';

export function isSupportedLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'ar';
}

export function directionForLocale(l: Locale): Direction {
  return LOCALE_DIRECTION[l];
}

export function resolveLocale(options?: {
  saved?: unknown;
  browserLanguages?: readonly string[] | string | null;
  fallback?: Locale;
}): Locale {
  const fallback = isSupportedLocale(options?.fallback) ? options.fallback : DEFAULT_LOCALE;
  if (isSupportedLocale(options?.saved)) return options.saved;
  const raw = options?.browserLanguages;
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' && raw ? [raw] : [];
  for (const entry of list) {
    if (typeof entry !== 'string') continue;
    const tag = entry.trim().toLowerCase();
    if (tag === 'ar' || tag.startsWith('ar-')) return 'ar';
    if (tag === 'en' || tag.startsWith('en-')) return 'en';
  }
  return fallback;
}

export const locale = writable<Locale>(DEFAULT_LOCALE);

export function currentLocale(): Locale {
  return get(locale);
}

export function applyDocumentLocale(
  l: Locale,
  doc: Pick<Document, 'documentElement'> | null = isBrowser() ? document : null,
): void {
  if (!doc?.documentElement) return;
  doc.documentElement.lang = l;
  doc.documentElement.dir = directionForLocale(l);
}

export function initLocale(): Locale {
  if (!isBrowser()) return DEFAULT_LOCALE;
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(LOCALE_KEY);
  } catch {
    /* Storage unavailable or blocked; fall back independently to browser language. */
  }
  const browserLanguages =
    Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : navigator.language
        ? [navigator.language]
        : [];
  const resolved = resolveLocale({ saved, browserLanguages, fallback: DEFAULT_LOCALE });
  locale.set(resolved);
  applyDocumentLocale(resolved);
  return resolved;
}

export function setLocale(next: Locale): Locale {
  const valid: Locale = isSupportedLocale(next) ? next : DEFAULT_LOCALE;
  locale.set(valid);
  if (isBrowser()) {
    applyDocumentLocale(valid);
    try {
      window.localStorage.setItem(LOCALE_KEY, valid);
    } catch {
      /* Storage optional; in-memory preference remains active for session. */
    }
  }
  return valid;
}

export function watchLocaleStorage(): () => void {
  if (!isBrowser()) return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key !== LOCALE_KEY) return;
    const resolved = resolveLocale({
      saved: event.newValue,
      browserLanguages:
        Array.isArray(navigator.languages) && navigator.languages.length
          ? navigator.languages
          : navigator.language,
    });
    locale.set(resolved);
    applyDocumentLocale(resolved);
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

/* Canonical MSA route and group labels keyed by stable route path or group ID (never English text). */
export const arNavLabels: Readonly<Record<string, string>> = {
  // Canonical navigation group IDs
  workspaces: 'مساحات العمل',
  ideas: 'مختبر الأفكار',
  series: 'استوديو السلاسل',
  pre: 'ما قبل الإنتاج',
  research: 'مختبر البحث',
  story: 'ذكاء السرد',
  production: 'خطة الإنتاج',
  'creative-workflows': 'سير العمل الإبداعي',
  media: 'الوسائط',
  'media-intelligence': 'ذكاء الوسائط',
  studio: 'مركز الاستوديو',
  analyze: 'التحليلات',
  'ai-system': 'نظام الذكاء الاصطناعي',
  channels: 'القنوات',
  strategy: 'الاستراتيجية',

  // Canonical route paths & view-qualified paths (all 67 canonical destinations + scope routes)
  '/home': 'الرئيسية',
  '/home?view=news': 'الأخبار',
  '/home?view=archive': 'الأرشيف',
  '/home?new=workspace': 'مساحة عمل جديدة',
  '/home?view=projects': 'المشاريع',
  '/home?view=agenda': 'التقويم',
  '/calendar': 'التقويم',
  '/settings': 'الإعدادات',

  // Ideas Lab
  '/pre-production/ideas': 'مختبر الأفكار',
  '/pre-production/ideas?view=board': 'اللوحة',
  '/pre-production/ideas?view=timeline': 'الجدول الزمني',
  '/pre-production/ideas?view=clusters': 'العناقيد',
  '/pre-production/ideas?view=mutation': 'لوحة التحوير',
  '/pre-production/ideas?view=vault': 'خزنة الأفكار',

  // Series Studio
  '/series-studio/builder': 'باني السلسلة',
  '/series-studio/bible': 'دليل السلسلة',
  '/series-studio/episodes': 'مخطط الحلقات',
  '/series-studio/arc-timeline': 'الخط الزمني للأقواس',

  // Research Lab
  '/pre-production/research': 'نظرة عامة على البحث',
  '/pre-production/research/discovery': 'البحث الاستكشافي',
  '/pre-production/research/sources-evidence': 'المصادر والأدلة',
  '/pre-production/research/skills': 'مهارات البحث',
  '/pre-production/research/runs': 'جولات البحث',
  '/pre-production/research/synthesis': 'التركيب البحثي',
  '/pre-production/research/vaults': 'خزائن البحث',

  // Transcript & Story Intelligence
  '/pre-production/transcript': 'التفريغ النصي',
  '/pre-production/story/narrative-structure': 'البنية السردية',
  '/pre-production/story/key-moments': 'اللحظات المفصلية',
  '/pre-production/story/scenes-topics': 'المشاهد والموضوعات',
  '/pre-production/story/teaching-flow': 'المسار التعليمي',
  '/pre-production/story/story-diagnostics': 'تشخيص السرد',
  '/pre-production/story/compare-versions': 'مقارنة النسخ',

  // Script, Storyboard, Shot List & Production Plan
  '/pre-production/script': 'السيناريو',
  '/pre-production/storyboard': 'لوحة المشاهد',
  '/pre-production/shot-list': 'قائمة اللقطات',
  '/pre-production/production-plan/blueprint': 'المخطط الإنتاجي',
  '/pre-production/production-plan/runway': 'مدرج الإنتاج',
  '/pre-production/production-plan/readiness': 'الجاهزية',

  // Creative Workflows
  '/pre-production/creative-workflows/library': 'مكتبة سير العمل',
  '/pre-production/creative-workflows/editor': 'محرر الرسم البياني',
  '/pre-production/creative-workflows/history': 'سجل التنفيذ',

  // Media
  '/library': 'مكتبة الوسائط',
  '/media-intelligence/semantic-search': 'البحث الدلالي',
  '/media-intelligence/smart-collections': 'المجموعات الذكية',
  '/templates': 'القوالب',

  // Studio Hub
  '/studio/execution-hub': 'تنفيذ المشاهد',
  '/studio/creative-applications': 'التطبيقات الإبداعية',
  '/studio/review-compare': 'المراجعة والمقارنة',
  '/studio/operations': 'العمليات',

  // Analytics
  '/analyze/overview': 'نظرة عامة',
  '/analyze/content-retention': 'المحتوى والاحتفاظ',
  '/analyze/audience': 'الجمهور',
  '/analyze/opportunities': 'الفرص',
  '/analyze/experiments': 'التجارب',
  '/analyze/learning': 'التعلّم',

  // AI System
  '/ai-system/command-center': 'مركز القيادة',
  '/ai-system/agents': 'الوكلاء',
  '/ai-system/skills-tools': 'المهارات والأدوات',
  '/ai-system/models': 'النماذج',
  '/ai-system/providers': 'المزوّدون',
  '/ai-system/context-memory': 'السياق والذاكرة',
  '/ai-system/governance': 'الحوكمة',
  '/ai-system/runs-observability': 'التشغيل والمراقبة',
  '/ai-system/evolution-lab': 'مختبر التطوير',

  // Channels
  '/channels/overview': 'نظرة عامة',
  '/channels/connected-channels': 'القنوات المتصلة',
  '/channels/distribution': 'التوزيع',
  '/channels/publishing': 'النشر',
  '/channels/audience': 'الجمهور',
  '/channels/competitors': 'المنافسون',
  '/channels/operations': 'العمليات',

  // Strategy
  '/strategy/doctrine-positioning': 'المذهب والتموضع',
  '/strategy/growth-monetization': 'النمو والربحية',
};

const arSearchLabels: Readonly<Record<string, string>> = {
  '/pre-production/ideas?view=board': 'لوحة الأفكار',
  '/pre-production/ideas?view=timeline': 'الجدول الزمني للأفكار',
  '/pre-production/ideas?view=clusters': 'عناقيد الأفكار',
  '/pre-production/ideas?view=mutation': 'لوحة تحوير الأفكار',
  '/pre-production/ideas?view=vault': 'خزنة الأفكار',
};

/* Semantic UI message catalog keyed by stable IDs (not English prose). */
export const UI_MESSAGES = {
  'shell.home': { en: 'Home', ar: 'الرئيسية' },
  'shell.workspace': { en: 'Workspace', ar: 'مساحة العمل' },
  'shell.workspaces': { en: 'Workspaces', ar: 'مساحات العمل' },
  'shell.allWorkspaces': { en: 'All Workspaces', ar: 'كل مساحات العمل' },
  'shell.allWorkspacesHome': { en: 'All Workspaces (Home)', ar: 'كل مساحات العمل (الرئيسية)' },
  'shell.backTo': { en: 'Back to', ar: 'العودة إلى' },
  'shell.backToProject': { en: 'Back to project', ar: 'العودة إلى المشروع' },
  'shell.projectOverview': { en: 'Project Overview', ar: 'نظرة عامة على المشروع' },
  'shell.overview': { en: 'Overview', ar: 'نظرة عامة' },
  'shell.projects': { en: 'Projects', ar: 'المشاريع' },
  'shell.news': { en: 'News', ar: 'الأخبار' },
  'shell.calendar': { en: 'Calendar', ar: 'التقويم' },
  'shell.archive': { en: 'Archive', ar: 'الأرشيف' },
  'shell.newWorkspace': { en: 'New workspace', ar: 'مساحة عمل جديدة' },
  'shell.module': { en: 'Module', ar: 'وحدة' },
  'shell.unavailable': { en: 'Unavailable', ar: 'غير متاح' },
  'shell.script': { en: 'Script', ar: 'السيناريو' },
  'shell.scriptReadOnly': { en: 'Script (Read-only)', ar: 'السيناريو (للقراءة فقط)' },
  'shell.openEpisode': { en: 'Open episode', ar: 'فتح الحلقة' },
  'shell.mainNav': { en: 'Main navigation', ar: 'التنقل الرئيسي' },
  'shell.openNav': { en: 'Open navigation', ar: 'فتح التنقل' },
  'shell.closeNav': { en: 'Close navigation', ar: 'إغلاق التنقل' },
  'shell.breadcrumb': { en: 'Breadcrumb', ar: 'مسار التنقل' },
  'shell.switchWorkspace': {
    en: 'Switch workspace or context',
    ar: 'تبديل مساحة العمل أو السياق',
  },
  'shell.workspaceSwitcher': { en: 'Workspace switcher', ar: 'مبدّل مساحات العمل' },
  'shell.navScope': { en: 'Navigation scope', ar: 'نطاق التنقل' },
  'shell.scope.global': { en: 'Global', ar: 'عام' },
  'shell.scope.workspace': { en: 'Workspace', ar: 'مساحة العمل' },
  'shell.scope.project': { en: 'Project', ar: 'المشروع' },
  'shell.scopeHeading.global': { en: 'GLOBAL', ar: 'عام' },
  'shell.scopeHeading.workspace': { en: 'WORKSPACE', ar: 'مساحة العمل' },
  'shell.scopeHeading.project': { en: 'PROJECT', ar: 'المشروع' },
  'shell.localWorkspace': { en: 'Local workspace', ar: 'مساحة محلية' },
  'shell.expandSidebar': { en: 'Expand sidebar', ar: 'توسيع الشريط الجانبي' },
  'shell.collapseSidebar': { en: 'Collapse sidebar', ar: 'طي الشريط الجانبي' },
  'shell.searchPagesAria': { en: 'Search workspace pages', ar: 'البحث في صفحات مساحة العمل' },
  'shell.searchPlaceholder': {
    en: 'Search pages, Studio, Analyze...',
    ar: 'ابحث في الصفحات، الاستوديو، التحليلات…',
  },
  'shell.jumpTo': { en: 'JUMP TO', ar: 'انتقال إلى' },
  'shell.jumpToRegion': { en: 'Jump to destination', ar: 'الانتقال إلى وجهة' },
  'shell.noMatchingPages': { en: 'No matching pages', ar: 'لا توجد صفحات مطابقة' },
  'shell.catalogSavedLocally': { en: 'Catalog saved locally', ar: 'الفهرس محفوظ محليًا' },
  'shell.catalogSavedTooltip': {
    en: 'The workspace catalog is saved in this browser. Module drafts, calendar bookings, and other working data may stay in the current session.',
    ar: 'فهرس مساحات العمل محفوظ في هذا المتصفح، بينما تبقى المسودات وحجوزات التقويم وبيانات العمل الأخرى في الجلسة الحالية.',
  },
  'shell.findScene': { en: 'Find a scene', ar: 'ابحث عن مشهد' },
  'shell.findInTranscript': { en: 'Find in Transcript', ar: 'ابحث في التفريغ النصي' },
  'shell.newEpisode': { en: 'New Episode', ar: 'حلقة جديدة' },
  'shell.newIdea': { en: 'New Idea', ar: 'فكرة جديدة' },
  'shell.createNewEpisode': { en: 'Create new episode', ar: 'إنشاء حلقة جديدة' },
  'shell.createNewIdea': { en: 'Create new idea', ar: 'إنشاء فكرة جديدة' },
  'shell.lightTheme': { en: 'Light theme', ar: 'السمة الفاتحة' },
  'shell.switchToLight': { en: 'Switch to light theme', ar: 'التبديل إلى السمة الفاتحة' },
  'shell.switchToDark': { en: 'Switch to dark theme', ar: 'التبديل إلى السمة الداكنة' },
  'shell.switchToArabic': { en: 'Switch UI language to Arabic', ar: 'التبديل إلى اللغة العربية' },
  'shell.switchToEnglish': {
    en: 'Switch UI language to English',
    ar: 'التبديل إلى اللغة الإنجليزية',
  },
  'shell.flavor.aria': { en: 'Color flavor', ar: 'نكهة الألوان' },
  'shell.flavor.adaptive': { en: 'Adaptive (default)', ar: 'تكيفي (افتراضي)' },
  'shell.flavor.vasDark': { en: 'VAS Dark', ar: 'VAS داكن' },
  'shell.flavor.vasLight': { en: 'VAS Light', ar: 'VAS فاتح' },
  'shell.flavor.mocha': { en: 'Mocha', ar: 'موكا' },
  'shell.flavor.macchiato': { en: 'Macchiato', ar: 'ماكياتو' },
  'shell.flavor.frappe': { en: 'Frappé', ar: 'فرابيه' },
  'shell.flavor.latte': { en: 'Latte', ar: 'لاتيه' },
  'shell.motion.material': { en: 'Surface material', ar: 'مادة الأسطح' },
  'shell.motion.materialAdaptive': { en: 'Adaptive glass', ar: 'زجاج تكيفي' },
  'shell.motion.materialSolid': { en: 'Solid (opaque)', ar: 'مصمت (معتم)' },
  'shell.motion.perfBudget': { en: 'Performance budget', ar: 'ميزانية الأداء' },
  'shell.motion.perfAuto': { en: 'Auto', ar: 'تلقائي' },
  'shell.motion.perfLow': { en: 'Low cost (budget)', ar: 'اقتصادي (منخفض التكلفة)' },
  'shell.motion.scrollFx': { en: 'Scroll hints', ar: 'تلميحات التمرير' },
  'shell.motion.focusMode': { en: 'Focus feedback', ar: 'إشارة التركيز' },
  'shell.motion.focusRing': { en: 'Ring — crisp static outline', ar: 'حلقة — إطار ثابت واضح' },
  'shell.motion.focusBounce': { en: 'Bounce — subtle scale', ar: 'ارتداد — تكبير خفيف' },
  'shell.motion.focusSlide': { en: 'Slide — subtle lift', ar: 'انزلاق — رفع خفيف' },
  'shell.motion.layeredBorders': { en: 'Layered active borders', ar: 'حدود نشطة متعددة الطبقات' },
  'shell.motion.personality': { en: 'Motion preset', ar: 'نمط الحركة' },
  'shell.motion.presetFast': { en: 'Fast', ar: 'سريع' },
  'shell.motion.presetCalm': { en: 'Calm', ar: 'هادئ' },
  'shell.motion.presetPlayful': { en: 'Playful', ar: 'مرن' },
  'shell.motion.presetCustom': { en: 'Custom', ar: 'مخصّص' },
  'shell.motion.stiffness': { en: 'Spring stiffness (m=1)', ar: 'صلابة النابض (m=1)' },
  'shell.motion.damping': { en: 'Spring damping', ar: 'تخميد النابض' },
  'shell.motion.styleSet': { en: 'Animation style set', ar: 'مجموعة أنماط الحركة' },
  'shell.motion.previewOpen': { en: 'Open', ar: 'فتح' },
  'shell.motion.previewClose': { en: 'Close', ar: 'إغلاق' },
  'shell.motion.previewTab': { en: 'Tab', ar: 'تبويب' },
  'shell.motion.previewSpring': { en: 'Preview spring curve', ar: 'معاينة منحنى النابض' },
  'shell.motion.previewLive': { en: 'Live preview', ar: 'معاينة حية' },
  'shell.motion.policySummary': { en: 'Effective policy', ar: 'السياسة الفعلية' },
  'shell.notifications': { en: 'Notifications', ar: 'الإشعارات' },
  'shell.allCaughtUp': { en: 'You’re all caught up', ar: 'لا توجد إشعارات جديدة' },
  'shell.noNotifications': {
    en: 'No new project notifications.',
    ar: 'لا توجد إشعارات جديدة في المشروع.',
  },
  'shell.localPreview': { en: 'Local preview workspace', ar: 'مساحة معاينة محلية' },
  'shell.ownerTitle': { en: 'Dr. Musab — workspace owner', ar: 'د. مصعب — مالك مساحة العمل' },
  'shell.personalWorkspace': { en: 'Personal workspace', ar: 'مساحة عمل شخصية' },
  'shell.localCatalog': { en: 'local catalog', ar: 'فهرس محلي' },
  'shell.review': { en: 'Review', ar: 'المراجعة' },
  'shell.publishing': { en: 'Publishing', ar: 'النشر' },
  'shell.performance': { en: 'Performance', ar: 'الأداء' },
  'shell.settings': { en: 'Settings', ar: 'الإعدادات' },
  'shell.approve': { en: 'Approve', ar: 'اعتماد' },
  'shell.publish': { en: 'Publish', ar: 'نشر' },
  'shell.dashboard': { en: 'Dashboard', ar: 'لوحة العمل' },
  'shell.context.story': { en: 'Story Intelligence', ar: 'ذكاء السرد' },
  'shell.context.transcript': { en: 'Transcript context', ar: 'سياق التفريغ النصي' },
  'shell.context.series': { en: 'Series Studio', ar: 'استوديو السلاسل' },
  'shell.context.research': { en: 'Research context', ar: 'سياق البحث' },
  'shell.context.library': { en: 'Media · Library', ar: 'الوسائط · المكتبة' },
  'shell.context.mediaIntelligence': { en: 'Media Intelligence', ar: 'ذكاء الوسائط' },
  'shell.context.creativeWorkflows': { en: 'Creative Workflows', ar: 'سير العمل الإبداعي' },
  'shell.context.studio': { en: 'Studio Hub · Execution', ar: 'مركز الاستوديو · التنفيذ' },
  'shell.context.analyze': { en: 'Analytics · Intelligence', ar: 'التحليلات · الذكاء' },
  'shell.context.aiSystem': {
    en: 'AI System · Control Plane',
    ar: 'نظام الذكاء الاصطناعي · لوحة التحكم',
  },
  'shell.context.channels': { en: 'Channels · Distribution OS', ar: 'القنوات · نظام التوزيع' },
  'shell.context.strategy': { en: 'Strategy · Decisions', ar: 'الاستراتيجية · القرارات' },
  'shell.palette.aria': { en: 'Workspace accent palette', ar: 'لوحة ألوان مساحة العمل' },
  'shell.palette.hue': { en: 'Hue', ar: 'درجة اللون' },
  'shell.palette.chroma': { en: 'Chroma', ar: 'التشبّع' },
  'shell.palette.reset': { en: 'Reset workspace palette', ar: 'إعادة ضبط ألوان المساحة' },
  'common.loading': { en: 'Loading…', ar: 'جارٍ التحميل…' },
  'common.empty': { en: 'Nothing here yet', ar: 'لا يوجد محتوى بعد' },
  'common.error': { en: 'Something went wrong', ar: 'حدث خطأ غير متوقع' },
  'common.cancel': { en: 'Cancel', ar: 'إلغاء' },
  'common.close': { en: 'Close', ar: 'إغلاق' },
  'common.save': { en: 'Save', ar: 'حفظ' },

  // WSC-01: New Workspace Creation & Identity Experience
  'wsc.title': { en: 'New workspace', ar: 'مساحة عمل جديدة' },
  'wsc.subtitle': {
    en: 'Create an isolated editorial scope for a channel or content niche. Saved in this browser catalog.',
    ar: 'أنشئ نطاقًا تحريريًا معزولًا لقناة أو مجال محتوى. يُحفظ الفهرس محليًا في هذا المتصفح.',
  },
  'wsc.name.label': { en: 'Workspace name', ar: 'اسم مساحة العمل' },
  'wsc.name.placeholder': {
    en: 'e.g. Urban Atlas or تاريخ المدن',
    ar: 'مثال: تاريخ المدن أو Urban Atlas',
  },
  'wsc.name.hint': {
    en: 'Unique across active and archived workspaces (max 80 characters).',
    ar: 'اسم فريد عبر المساحات النشطة والمؤرشفة (بحد أقصى 80 حرفًا).',
  },
  'wsc.name.suggestions': { en: 'Smart name ideas', ar: 'اقتراحات أسماء متاحة' },
  'wsc.name.dismissSuggestions': { en: 'Hide ideas', ar: 'إخفاء الاقتراحات' },
  'wsc.name.showSuggestions': { en: 'Show name ideas', ar: 'إظهار اقتراحات' },
  'wsc.name.fingerprint': { en: 'Preview ID', ar: 'معرّف المعاينة' },
  'wsc.domain.detected': { en: 'Detected focus', ar: 'المجال المقترح' },
  'wsc.domain.apply': { en: 'Apply suggestion', ar: 'تطبيق الاقتراح' },
  'wsc.domain.undo': { en: 'Undo', ar: 'تراجع' },
  'wsc.template.legend': { en: 'Start from a template', ar: 'ابدأ من قالب' },
  'wsc.template.emptyTitle': { en: 'No template (Empty workspace)', ar: 'بدون قالب (مساحة فارغة)' },
  'wsc.template.emptyDesc': {
    en: 'Starts completely empty — zero starter projects, milestones, or drafts.',
    ar: 'تبدأ فارغة تمامًا — دون أي مشاريع أو مواعيد أو مسودات مسبقة.',
  },
  'wsc.template.searchPlaceholder': {
    en: 'Search templates by topic, tag, or format…',
    ar: 'ابحث في القوالب حسب الموضوع أو الوسم أو النوع…',
  },
  'wsc.template.searchAria': {
    en: 'Search workspace templates',
    ar: 'البحث في قوالب مساحات العمل',
  },
  'wsc.template.noResults': {
    en: 'No templates match this search. Clear filters or start without a template.',
    ar: 'لا توجد قوالب مطابقة لهذا البحث. امسح التصفية أو ابدأ بدون قالب.',
  },
  'wsc.template.importJson': { en: 'Import custom JSON', ar: 'استيراد قالب JSON مخصص' },
  'wsc.template.importHint': {
    en: 'Session-only custom template (max 64 KB). Validated strictly before selection; never creates a workspace or signs governance.',
    ar: 'قالب مخصص للجلسة الحالية فقط (بحد أقصى 64 كيلوبايت). يُفحص بدقة قبل اختياره ولا ينشئ مساحة تلقائيًا.',
  },
  'wsc.template.customBadge': { en: 'Custom (session)', ar: 'مخصص (للجلسة)' },
  'wsc.template.removeCustom': { en: 'Remove custom template', ar: 'إزالة القالب المخصص' },
  'wsc.niche.label': { en: 'Niche description', ar: 'وصف المجال والغرض' },
  'wsc.niche.placeholder': {
    en: 'e.g. Urban history, documentary essays, or clinical explainers',
    ar: 'مثال: التاريخ الحضري، وثائقيات الخرائط، أو شروحات طبية مبسطة',
  },
  'wsc.niche.localDraftBtn': { en: 'Local suggestion', ar: 'اقتراح محلي' },
  'wsc.niche.localDraftBadge': {
    en: 'Local deterministic suggestion (no AI / network)',
    ar: 'اقتراح محلي حتمي (بدون ذكاء اصطناعي أو شبكة)',
  },
  'wsc.niche.applyDraft': { en: 'Use suggestion', ar: 'اعتماد الاقتراح' },
  'wsc.niche.dismissDraft': { en: 'Dismiss', ar: 'تجاهل' },
  'wsc.tags.label': { en: 'Tags (optional)', ar: 'الوسوم (اختياري)' },
  'wsc.tags.placeholder': {
    en: 'Add tag and press Enter or comma…',
    ar: 'أضف وسمًا واضغط Enter أو فاصلة…',
  },
  'wsc.tags.hint': {
    en: 'Up to 8 tags, max 24 characters each. Used for filtering and organization.',
    ar: 'حتى 8 وسوم، بحد أقصى 24 حرفًا لكل وسم، للتصفية والتنظيم.',
  },
  'wsc.tags.add': { en: 'Add', ar: 'إضافة' },
  'wsc.kind.label': { en: 'Workspace lifecycle', ar: 'نوع مساحة العمل' },
  'wsc.kind.active': { en: 'Active (Production)', ar: 'نشطة (إنتاجية)' },
  'wsc.kind.draft': { en: 'Draft (Planning)', ar: 'مسودة (تخطيط)' },
  'wsc.kind.paused': { en: 'Paused', ar: 'متوقفة مؤقتًا' },
  'wsc.kind.disposable': { en: 'Disposable (Sandbox with TTL)', ar: 'مؤقتة (تجريبية بمهلة خمول)' },
  'wsc.ttl.label': { en: 'Archive after days of inactivity', ar: 'الأرشفة بعد أيام من الخمول' },
  'wsc.appearance.legend': { en: 'Appearance & live identity', ar: 'المظهر والهوية الحية' },
  'wsc.appearance.suggested': { en: 'Suggested', ar: 'مقترح' },
  'wsc.appearance.customToggle': {
    en: 'Custom primary & secondary colors',
    ar: 'ألوان أساسية وثانوية مخصصة',
  },
  'wsc.appearance.primary': { en: 'Primary accent', ar: 'اللون الأساسي' },
  'wsc.appearance.secondary': { en: 'Secondary accent (optional)', ar: 'اللون الثانوي (اختياري)' },
  'wsc.appearance.enableSecondary': { en: 'Use secondary accent', ar: 'تفعيل لون ثانوي' },
  'wsc.appearance.reset': { en: 'Use preset tone', ar: 'العودة للون القالب' },
  'wsc.appearance.contrast': { en: 'Contrast check', ar: 'فحص التباين' },
  'wsc.appearance.preview': { en: 'Live identity preview', ar: 'معاينة الهوية الحية' },
  'wsc.appearance.previewNote': {
    en: 'Preview only — scoped inside this window with zero global theme changes.',
    ar: 'معاينة محصورة داخل هذه النافذة ولا تغيّر سمة التطبيق قبل الإنشاء.',
  },
  'wsc.appearance.previewModeToggle': { en: 'Inspect light/dark card', ar: 'معاينة فاتح/داكن' },
  'wsc.summary.title': { en: 'Creation summary', ar: 'ملخص الإنشاء' },
  'wsc.summary.emptyNote': {
    en: 'Creates 1 isolated workspace with 0 starter projects and 0 scheduled milestones.',
    ar: 'سيتم إنشاء مساحة عمل معزولة واحدة بدون مشاريع أو مواعيد أولية.',
  },
  'wsc.summary.projects': { en: 'Starter projects (Draft)', ar: 'مشاريع البداية (مسودة)' },
  'wsc.summary.milestones': { en: 'Resolved milestones', ar: 'المواعيد المحسوبة' },
  'wsc.summary.outputs': { en: 'Suggested outputs', ar: 'المخرجات المقترحة' },
  'wsc.summary.recommendations': {
    en: 'Advisory recommendations (never auto-connected or activated)',
    ar: 'توصيات إرشادية (لا تُربط القنوات أو تُفعّل الوكلاء تلقائيًا)',
  },
  'wsc.gov.title': {
    en: 'Optional unsigned governance preset',
    ar: 'حوكمة مقترحة غير موقّعة (اختياري)',
  },
  'wsc.gov.optIn': {
    en: 'Attach unsigned governance draft (requires later human review and signing)',
    ar: 'إرفاق مسودة الحوكمة غير الموقّعة (تتطلب مراجعة وتوقيعًا بشريًا لاحقًا)',
  },
  'wsc.gov.proposalNotice': {
    en: 'Proposal placeholder only — never assigns a real person, signs automatically, or guarantees domain approval.',
    ar: 'مسودة مقترحة فقط — لا تعيّن شخصًا فعليًا ولا توقّع تلقائيًا ولا تمثل اعتمادًا رسميًا.',
  },
  'wsc.submit': { en: 'Create workspace', ar: 'إنشاء مساحة العمل' },

  // WSC-02: Gallery, Composition, Dry-Run, Clone, Lifecycle, Clock & Stress Preview
  'wsc.mode.template': { en: 'Blank / Template', ar: 'فارغة / من قالب' },
  'wsc.mode.clone': { en: 'Copy existing workspace', ar: 'نسخ مساحة عمل قائمة' },
  'wsc.gallery.results': { en: '{count} template(s)', ar: '{count} قالب/قوالب' },
  'wsc.gallery.shortcutHint': { en: 'Press / to search', ar: 'اضغط / للبحث' },
  'wsc.gallery.clearFilters': { en: 'Clear filters', ar: 'مسح التصفية' },
  'wsc.gallery.archiveToggle': {
    en: 'Archived templates ({count})',
    ar: 'القوالب المؤرشفة ({count})',
  },
  'wsc.gallery.pinned': { en: 'Pinned', ar: 'مثبّت' },
  'wsc.gallery.recent': { en: 'Recent', ar: 'مستخدم مؤخرًا' },
  'wsc.gallery.pin': { en: 'Pin template', ar: 'تثبيت القالب' },
  'wsc.gallery.unpin': { en: 'Unpin template', ar: 'إلغاء التثبيت' },
  'wsc.gallery.details': { en: 'Details', ar: 'التفاصيل' },
  'wsc.gallery.hideDetails': { en: 'Back', ar: 'عودة' },
  'wsc.gallery.revive': { en: 'Show in gallery', ar: 'إظهار في المعرض' },
  'wsc.gallery.archiveBack': { en: 'Return to archive', ar: 'إعادة للأرشيف' },
  'wsc.gallery.suggest': { en: 'Suggest template', ar: 'اقتراح قالب' },
  'wsc.gallery.requestRefresh': { en: 'Request refresh', ar: 'طلب تحديث القالب' },
  'wsc.parts.title': { en: 'Included parts & composition', ar: 'الأجزاء المضمّنة والتركيب' },
  'wsc.parts.projects': {
    en: 'Starter projects & milestones (seeds drafts)',
    ar: 'مشاريع البداية والمواعيد (تُنشأ كمسودات)',
  },
  'wsc.parts.channels': {
    en: 'Channel recommendations (advisory)',
    ar: 'توصيات القنوات (إرشادية)',
  },
  'wsc.parts.agents': { en: 'Agent recommendations (advisory)', ar: 'توصيات الوكلاء (إرشادية)' },
  'wsc.mixer.label': { en: 'Governance preset source', ar: 'مصدر مسودة الحوكمة' },
  'wsc.mixer.sameAsBase': { en: 'Same as selected template', ar: 'نفس القالب المختار' },
  'wsc.gov.advanced': {
    en: 'Customize unsigned governance targets',
    ar: 'تخصيص أهداف الحوكمة غير الموقّعة',
  },
  'wsc.gov.approvalHours': { en: 'Approval max (hours)', ar: 'أقصى مهلة اعتماد (ساعة)' },
  'wsc.gov.successPct': { en: 'Task success target (%)', ar: 'هدف نجاح المهام (%)' },
  'wsc.gov.reviewCadence': { en: 'Review cadence (days)', ar: 'وتيرة المراجعة (أيام)' },
  'wsc.gov.agentFamilies': {
    en: 'Allowed agent families (comma-separated)',
    ar: 'عائلات الوكلاء المسموحة (مفصولة بفاصلة)',
  },
  'wsc.gov.resetDefaults': { en: 'Reset to source defaults', ar: 'استعادة افتراضيات المصدر' },
  'wsc.gov.targetDisclaimer': {
    en: 'SLA values are draft targets, not measured production performance.',
    ar: 'قيم SLA هي أهداف مقترحة وليست أداءً فعليًا مُقاسًا.',
  },
  'wsc.dryRun.button': { en: 'Run local dry-run check', ar: 'فحص محلي غير مُعدِّل (Dry-run)' },
  'wsc.dryRun.title': { en: 'Local dry-run receipt', ar: 'إيصال الفحص المحلي' },
  'wsc.dryRun.stale': {
    en: 'Draft changed since last dry-run — run check again.',
    ar: 'تغيّرت المسودة بعد آخر فحص — أعد تشغيل الفحص.',
  },
  'wsc.clock.title': {
    en: 'Template schedule & review clock (informational)',
    ar: 'ساعة القالب والمراجعة (معلوماتية فقط)',
  },
  'wsc.clock.startDemo': { en: 'Preview rhythm', ar: 'معاينة الإيقاع' },
  'wsc.clock.stopDemo': { en: 'Stop preview', ar: 'إيقاف المعاينة' },
  'wsc.clock.demoCaption': {
    en: 'Compressed illustration (400 ms/day, capped 2–16 s) — not real time or a booking.',
    ar: 'توضيح مضغوط (400 مللي ثانية/يوم، بين 2 و16 ثانية) — ليس وقتًا حقيقيًا ولا حجزًا.',
  },
  'wsc.clone.title': { en: 'Copy an existing workspace', ar: 'نسخ مساحة عمل قائمة' },
  'wsc.clone.source': { en: 'Source workspace', ar: 'مساحة العمل المصدر' },
  'wsc.clone.includeProjects': {
    en: 'Include active project plans (copied cleanly as Draft)',
    ar: 'تضمين خطط المشاريع النشطة (تُنسخ كمسودات Draft فقط)',
  },
  'wsc.clone.omitNote': {
    en: 'Never copied: signed contracts, credentials, active jobs, approvals, calendar bookings, or live publishing state.',
    ar: 'لا يُنسخ أبدًا: العقود الموقّعة، بيانات الاعتماد، المهام الجارية، الاعتمادات، حجوزات التقويم، أو حالة النشر.',
  },
  'wsc.clone.submit': { en: 'Create copied workspace', ar: 'إنشاء نسخة مساحة العمل' },
  'wsc.request.title': {
    en: 'Export request locally — share manually',
    ar: 'تصدير الطلب محليًا — للمشاركة اليدوية',
  },
  'wsc.request.nameLabel': { en: 'Request title', ar: 'عنوان الطلب' },
  'wsc.request.notesLabel': {
    en: 'Details / requested changes',
    ar: 'التفاصيل أو التعديلات المقترحة',
  },
  'wsc.request.download': { en: 'Download JSON', ar: 'تنزيل JSON' },
  'wsc.request.copy': { en: 'Copy JSON', ar: 'نسخ JSON' },
  'wsc.preview.card': { en: 'Card', ar: 'بطاقة' },
  'wsc.preview.sidebar': { en: 'Sidebar', ar: 'شريط جانبي' },
  'wsc.preview.notification': { en: 'Notification mock', ar: 'معاينة إشعار' },
  'wsc.preview.demoStart': { en: 'Cycle preview', ar: 'عرض السياقات' },
  'wsc.preview.demoStop': { en: 'Stop cycle', ar: 'إيقاف العرض' },
} as const satisfies Record<string, { en: string; ar: string }>;

export type UiMessageKey = keyof typeof UI_MESSAGES;

const missingKeys = new Set<string>();

export function getMissingTranslationKeys(): readonly string[] {
  return [...missingKeys];
}

export function resetMissingTranslationKeys(): void {
  missingKeys.clear();
}

export function tKey(
  key: UiMessageKey | string,
  l: Locale,
  params?: Record<string, string | number>,
): string {
  const entry = (UI_MESSAGES as Record<string, { en: string; ar: string }>)[key];
  let template: string;
  if (!entry) {
    missingKeys.add(key);
    template = key;
  } else {
    template = entry[l] || entry.en;
  }
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_m, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : `{${name}}`,
  );
}

/* Display-only status label mapping; canonical status enum values remain untouched in data. */
const STATUS_AR_LABELS: Readonly<Record<string, string>> = {
  draft: 'مسودة',
  active: 'نشط',
  paused: 'متوقف مؤقتًا',
  completed: 'مكتمل',
  cancelled: 'ملغى',
  canceled: 'ملغى',
  archived: 'مؤرشف',
  disposable: 'مؤقت',
  approved: 'معتمد',
  pending: 'قيد الانتظار',
  blocked: 'محجوب',
  ready: 'جاهز',
  'in progress': 'قيد التنفيذ',
  review: 'قيد المراجعة',
  published: 'منشور',
  scheduled: 'مجدول',
  healthy: 'سليم',
  warning: 'تحذير',
  critical: 'حرج',
  unknown: 'غير معروف',
};

export function statusLabel(status: string, l: Locale): string {
  if (l !== 'ar') return status;
  return STATUS_AR_LABELS[status.trim().toLowerCase()] ?? status;
}

/* Legacy microcopy fallback helper for English keys when a semantic key is not used. */
const arUiFallback: Readonly<Record<string, string>> = {
  Dashboard: 'لوحة العمل',
  Draft: 'مسودة',
  'New Idea': 'فكرة جديدة',
  'New Episode': 'حلقة جديدة',
  Notifications: 'الإشعارات',
  'You’re all caught up': 'لا توجد إشعارات جديدة',
  'No new project notifications.': 'لا توجد إشعارات جديدة في المشروع.',
  'Local preview workspace': 'مساحة معاينة محلية',
  'Main navigation': 'التنقل الرئيسي',
  Breadcrumb: 'مسار التنقل',
  Review: 'المراجعة',
  Approve: 'اعتماد',
  Publish: 'نشر',
  Publishing: 'النشر',
  Performance: 'الأداء',
  Settings: 'الإعدادات',
  Overview: 'نظرة عامة',
  Projects: 'المشاريع',
  'Project Overview': 'نظرة عامة على المشروع',
  News: 'الأخبار',
  Archive: 'الأرشيف',
  'New workspace': 'مساحة عمل جديدة',
  Workspace: 'مساحة العمل',
  Home: 'الرئيسية',
  Calendar: 'التقويم',
};

export const t = (s: string, l: Locale): string => (l === 'ar' ? (arUiFallback[s] ?? s) : s);

function canonicalHrefKey(href: string): string {
  const [pathPart, queryPart = ''] = href.split('#')[0].split('?');
  const canonicalPath = resolveCanonicalPathname(pathPart);
  if (!queryPart) return canonicalPath;
  const params = new URLSearchParams(queryPart);
  const kept = new URLSearchParams();
  for (const key of ['view', 'new']) {
    const val = params.get(key);
    if (val) kept.set(key, val);
  }
  const qs = kept.toString();
  return qs ? `${canonicalPath}?${qs}` : canonicalPath;
}

export function labelFor(
  item: { id?: string; label: string; href?: string; searchLabel?: string },
  l: Locale,
  options?: { preferSearchLabel?: boolean },
): string {
  const baseLabel = options?.preferSearchLabel ? (item.searchLabel ?? item.label) : item.label;
  if (l !== 'ar') return baseLabel;

  if (item.href) {
    const rawKey = item.href.split('#')[0];
    const normKey = canonicalHrefKey(item.href);
    // Preserve dynamic user workspace names on `/home?workspace=<id>` (without `view`/`new`).
    if (normKey === '/home' && rawKey.includes('workspace=')) {
      if (item.label === 'Overview' || item.label === 'Project Overview') {
        return arUiFallback[item.label] ?? item.label;
      }
      return item.label;
    }
    if (options?.preferSearchLabel && arSearchLabels[normKey]) return arSearchLabels[normKey];
    if (normKey === '/home?view=archive') {
      const m = item.label.match(/\((\d+)\)$/);
      return m ? `الأرشيف (${formatNumber(Number(m[1]), 'ar')})` : arNavLabels[normKey];
    }
    if (arNavLabels[normKey]) return arNavLabels[normKey];
    const barePath = normKey.split('?')[0];
    if (arNavLabels[barePath]) return arNavLabels[barePath];
  }
  if (item.id && arNavLabels[item.id]) return arNavLabels[item.id];
  return arUiFallback[baseLabel] ?? baseLabel;
}

/* Cached Intl formatters & collators — never instantiate inside hot loops or comparators.
 * Digit policy: Arabic UI uses 'ar-IQ-u-nu-latn' by default so operational metrics, badges,
 * and counters stay visually consistent with Latin timecodes/IDs while using Iraqi Arabic
 * month/weekday names and punctuation. Callers may explicitly opt into 'arab' digits. */
const numberFormatters = new Map<string, Intl.NumberFormat>();
const dateFormatters = new Map<string, Intl.DateTimeFormat>();
const pluralRulesCache = new Map<Locale, Intl.PluralRules>();
const collatorCache = new Map<Locale, Intl.Collator>();

export function formatNumber(
  n: number,
  l: Locale,
  options?: { numberingSystem?: 'latn' | 'arab'; maximumFractionDigits?: number },
): string {
  const numSys = options?.numberingSystem ?? 'latn';
  const localeTag = l === 'ar' ? `ar-IQ-u-nu-${numSys}` : 'en-US';
  const maxFrac = options?.maximumFractionDigits ?? '';
  const key = `${localeTag}|${maxFrac}`;
  let fmt = numberFormatters.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(
      localeTag,
      options?.maximumFractionDigits !== undefined
        ? { maximumFractionDigits: options.maximumFractionDigits }
        : undefined,
    );
    numberFormatters.set(key, fmt);
  }
  return fmt.format(n);
}

export function formatDate(
  d: Date | string | number,
  l: Locale,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(date.getTime())) return '';
  const localeTag = l === 'ar' ? 'ar-IQ-u-nu-latn' : 'en-US';
  const effective: Intl.DateTimeFormatOptions = options ?? { dateStyle: 'medium' };
  const key = `${localeTag}|${JSON.stringify(effective)}`;
  let fmt = dateFormatters.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(localeTag, effective);
    dateFormatters.set(key, fmt);
  }
  return fmt.format(date);
}

export interface PluralForms {
  zero?: string;
  one: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
}

export function formatPluralCount(n: number, forms: PluralForms, l: Locale): string {
  let pr = pluralRulesCache.get(l);
  if (!pr) {
    pr = new Intl.PluralRules(l === 'ar' ? 'ar' : 'en');
    pluralRulesCache.set(l, pr);
  }
  const category = pr.select(n);
  const template = forms[category] ?? forms.other;
  return template.replace(/\{count\}/g, formatNumber(n, l));
}

export function getCollator(l: Locale): Intl.Collator {
  let collator = collatorCache.get(l);
  if (!collator) {
    collator = new Intl.Collator(l === 'ar' ? 'ar' : 'en', {
      usage: 'sort',
      sensitivity: 'base',
      numeric: true,
    });
    collatorCache.set(l, collator);
  }
  return collator;
}

export function compareLocalized(a: string, b: string, l: Locale): number {
  return getCollator(l).compare(a, b);
}

/* Search normalization — strictly separate from collation and never mutates source data. */
const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u0640]/g;

export function normalizeSearchText(
  input: string,
  options?: { foldArabicLetters?: boolean },
): string {
  let out = input.normalize('NFC').trim().toLowerCase().replace(ARABIC_DIACRITICS_RE, '');
  if (options?.foldArabicLetters) {
    out = out
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه');
  }
  return out.replace(/\s+/g, ' ');
}

export const fmtNumber = formatNumber;
export const fmtDate = formatDate;
export const makeCollator = getCollator;
export interface NavItem {
  id?: string;
  label: string;
  kind: NavigationNodeKind;
  icon: string;
  href?: string;
  children?: NavItem[];
  defaultExpanded?: boolean;
  searchLabel?: string;
  scope?: NavScope;
  scopes?: readonly NavScope[];
  aliases?: readonly string[];
}

export interface BreadcrumbSegment {
  label: string;
  href?: string;
  current: boolean;
}

export interface CommandDestination {
  label: string;
  href: string;
  group?: string;
  scope?: NavScope;
  aliases?: readonly string[];
}

export interface ScopeWorkspaceOption {
  workspaceId: string;
  name: string;
  archived?: boolean;
}

export interface ScopeNavigationOptions {
  workspaceHref?: (workspaceId: string) => string;
  workspaces?: readonly ScopeWorkspaceOption[];
  archivedCount?: number;
  activeWorkspaceId?: string;
  activeProjectId?: string;
  activeProjectRevision?: number;
  currentPathname?: string;
}

interface RouteOptions {
  searchLabel?: string;
  scope?: NavScope;
  scopes?: readonly NavScope[];
  aliases?: readonly string[];
}

interface GroupOptions {
  defaultExpanded?: boolean;
  scope?: NavScope;
  scopes?: readonly NavScope[];
  aliases?: readonly string[];
}

const route = (
  label: string,
  href: string,
  icon = 'file',
  options?: string | RouteOptions,
): NavItem => {
  const opts: RouteOptions =
    typeof options === 'string' ? { searchLabel: options } : (options ?? {});
  return {
    label,
    kind: 'route',
    icon,
    href,
    ...(opts.searchLabel ? { searchLabel: opts.searchLabel } : {}),
    ...(opts.scope ? { scope: opts.scope } : {}),
    ...(opts.scopes ? { scopes: opts.scopes } : {}),
    ...(opts.aliases?.length ? { aliases: opts.aliases } : {}),
  };
};

const pre = (
  label: string,
  slug: string,
  icon = 'file',
  options?: string | RouteOptions,
): NavItem => route(label, `/pre-production/${slug}`, icon, options);

const group = (
  id: string,
  label: string,
  icon: string,
  children: NavItem[],
  options?: boolean | GroupOptions,
): NavItem => {
  const opts: GroupOptions =
    typeof options === 'boolean' ? { defaultExpanded: options } : (options ?? {});
  return {
    id,
    label,
    kind: 'group',
    icon,
    children,
    ...(opts.defaultExpanded ? { defaultExpanded: true } : {}),
    ...(opts.scope ? { scope: opts.scope } : {}),
    ...(opts.scopes ? { scopes: opts.scopes } : {}),
    ...(opts.aliases?.length ? { aliases: opts.aliases } : {}),
  };
};

export const navigation: NavItem[] = [
  route('Home', '/home', 'home', {
    scope: 'global',
    aliases: ['Workspaces', 'Portal', 'Home Portal'],
  }),
  group(
    'ideas',
    'Ideas Lab',
    'bulb',
    [
      route('Board', '/pre-production/ideas?view=board', 'board', {
        searchLabel: 'Ideas board',
        scope: 'workspace',
        aliases: ['Ideas', 'Ideation'],
      }),
      route('Timeline', '/pre-production/ideas?view=timeline', 'timeline', {
        searchLabel: 'Idea timeline',
        scope: 'workspace',
      }),
      route('Clusters', '/pre-production/ideas?view=clusters', 'network', {
        searchLabel: 'Idea clusters',
        scope: 'workspace',
      }),
      route('Mutation Canvas', '/pre-production/ideas?view=mutation', 'sparkles', {
        searchLabel: 'Mutation Canvas',
        scope: 'workspace',
      }),
      route('Idea Vault', '/pre-production/ideas?view=vault', 'bookmark', {
        searchLabel: 'Idea vault',
        scope: 'workspace',
      }),
    ],
    {
      defaultExpanded: true,
      scope: 'workspace',
      aliases: ['Ideas', 'Ideation'],
    },
  ),
  group(
    'series',
    'Series Studio',
    'layers',
    seriesPages.map(({ label, icon, href }) => route(label, href, icon, { scope: 'workspace' })),
    { scope: 'workspace', aliases: ['Series'] },
  ),
  group(
    'pre',
    'Pre-Production',
    'clapperboard',
    [
      group(
        'research',
        'Research Lab',
        'flask',
        [
          pre('Research Overview', 'research', 'flask', { scope: 'project' }),
          pre('Discovery Research', 'research/discovery', 'search', { scope: 'project' }),
          pre('Sources & Evidence', 'research/sources-evidence', 'folder', { scope: 'project' }),
          pre('Research Skills', 'research/skills', 'sparkles', { scope: 'project' }),
          pre('Research Runs', 'research/runs', 'workflow', { scope: 'project' }),
          pre('Research Synthesis', 'research/synthesis', 'file', { scope: 'project' }),
          pre('Research Vaults', 'research/vaults', 'bookmark', { scope: 'project' }),
        ],
        { scope: 'project', aliases: ['Research'] },
      ),
      pre('Transcript', 'transcript', 'transcript', { scope: 'project' }),
      group(
        'story',
        'Story Intelligence',
        'workflow',
        storyPages.map(({ label, icon, href }) => route(label, href, icon, { scope: 'project' })),
        { scope: 'project', aliases: ['Story'] },
      ),
      pre('Script', 'script', 'file', { scope: 'project' }),
      pre('Storyboard', 'storyboard', 'board', { scope: 'project' }),
      pre('Shot List', 'shot-list', 'camera', { scope: 'project' }),
      group(
        'production',
        'Production Plan',
        'clipboard',
        [
          pre('Blueprint', 'production-plan/blueprint', 'file', { scope: 'project' }),
          pre('Runway', 'production-plan/runway', 'file', { scope: 'project' }),
          pre('Readiness', 'production-plan/readiness', 'file', { scope: 'project' }),
        ],
        { scope: 'project' },
      ),
      group(
        'creative-workflows',
        'Creative Workflows',
        'workflow',
        creativeWorkflowPages.map(({ label, icon, href, searchLabel }) =>
          route(label, href, icon, { searchLabel, scope: 'project' }),
        ),
        { scope: 'project', scopes: ['project', 'workspace'], aliases: ['Workflows'] },
      ),
    ],
    { defaultExpanded: true, scope: 'project' },
  ),
  group(
    'media',
    'Media',
    'image',
    [
      route('Library', '/library', 'folder', { scope: 'workspace' }),
      group(
        'media-intelligence',
        'Media Intelligence',
        'brain',
        [
          route('Semantic Search', '/media-intelligence/semantic-search', 'search', {
            scope: 'workspace',
          }),
          route('Smart Collections', '/media-intelligence/smart-collections', 'folder', {
            scope: 'workspace',
          }),
        ],
        { scope: 'workspace' },
      ),
      route('Templates', '/templates', 'layers', { scope: 'workspace' }),
    ],
    { scope: 'workspace' },
  ),
  group(
    'studio',
    'Studio Hub',
    'film',
    studioPages.map(({ label, icon, href, searchLabel, aliases }) =>
      route(label, href, icon, { searchLabel, scope: 'project', aliases }),
    ),
    { scope: 'project', aliases: ['Studio', 'Execution Hub'] },
  ),
  group(
    'analyze',
    'Analytics',
    'chart',
    analyzePages.map(({ label, icon, href, searchLabel, aliases }) =>
      route(label, href, icon, { searchLabel, scope: 'workspace', aliases }),
    ),
    { scope: 'workspace', scopes: ['workspace', 'project'], aliases: ['Analyze', 'Performance'] },
  ),
  group(
    'ai-system',
    'AI System',
    'sparkles',
    aiSystemPages.map(({ label, icon, href, searchLabel }) =>
      route(label, href, icon, { searchLabel, scope: 'global' }),
    ),
    { scope: 'global', scopes: ['global', 'workspace'] },
  ),
  route('Calendar', '/calendar', 'calendar', {
    scope: 'global',
    scopes: ['global', 'workspace'],
    aliases: ['Agenda', 'Schedule'],
  }),
  group(
    'channels',
    'Channels',
    'radio',
    channelsPages.map(({ label, icon, href, searchLabel }) =>
      route(label, href, icon, { searchLabel, scope: 'workspace' }),
    ),
    {
      scope: 'workspace',
      scopes: ['workspace', 'project'],
      aliases: ['Publishing', 'Distribution'],
    },
  ),
  group(
    'strategy',
    'Strategy',
    'target',
    [
      route('Doctrine & Positioning', '/strategy/doctrine-positioning', 'compass', {
        scope: 'workspace',
      }),
      route('Growth & Monetization', '/strategy/growth-monetization', 'chart', {
        scope: 'workspace',
      }),
    ],
    { scope: 'workspace' },
  ),
  route('Settings', '/settings', 'settings', {
    scope: 'global',
    scopes: ['global', 'workspace'],
  }),
];

export function flattenNavigation(items: NavItem[] = navigation): NavItem[] {
  return items.flatMap((item) => [item, ...flattenNavigation(item.children ?? [])]);
}

export function defaultExpandedGroups(items: NavItem[] = navigation): Record<string, boolean> {
  const state: Record<string, boolean> = {};
  for (const item of flattenNavigation(items)) {
    if (item.kind === 'group' && item.id && item.defaultExpanded) {
      state[item.id] = true;
    }
  }
  return state;
}

export function resolveCanonicalPathname(pathname: string): string {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (normalized === '/pre-production/research/news-desk') {
    return '/pre-production/research/discovery';
  }
  if (normalized === '/strategy') return '/strategy/doctrine-positioning';
  const story = storyPageForPath(normalized);
  if (story) return story.href;
  const series = seriesPageForPath(normalized);
  if (series) return series.href;
  const studio = studioPageForPath(normalized);
  if (studio) return studio.href;
  const analyze = analyzePageForPath(normalized);
  if (analyze) return analyze.href;
  const aiSystem = aiSystemPageForPath(normalized);
  if (aiSystem) return aiSystem.href;
  const channels = channelsPageForPath(normalized);
  if (channels) return channels.href;
  return normalized;
}

export function detectRouteScope(pathname: string, search = ''): NavScope {
  const normalized = resolveCanonicalPathname(pathname);
  const params = new URLSearchParams(search);
  const hasWorkspace = Boolean(params.get('workspace')?.trim());
  const hasProject = Boolean(params.get('project')?.trim());

  if (normalized === '/home') {
    if (hasWorkspace && hasProject) return 'project';
    if (hasWorkspace) return 'workspace';
    return 'global';
  }
  if (normalized === '/calendar' && hasWorkspace) {
    return hasProject ? 'project' : 'workspace';
  }
  if (
    normalized === '/calendar' ||
    normalized === '/settings' ||
    normalized === '/ai-system' ||
    normalized.startsWith('/ai-system/')
  ) {
    return 'global';
  }
  if (
    normalized === '/pre-production/ideas' ||
    normalized === '/library' ||
    normalized === '/templates' ||
    normalized.startsWith('/media-intelligence/') ||
    normalized.startsWith('/series-studio/') ||
    normalized.startsWith('/pre-production/series-studio') ||
    normalized.startsWith('/strategy/')
  ) {
    return 'workspace';
  }
  if (normalized.startsWith('/channels/') || normalized.startsWith('/analyze/')) {
    return hasWorkspace && hasProject ? 'project' : 'workspace';
  }
  if (normalized.startsWith('/pre-production/') || normalized.startsWith('/studio/')) {
    return 'project';
  }
  return 'global';
}

export function appendScopeQuery(
  href: string,
  scopeRef?: { workspaceId?: string; projectId?: string; revision?: number | string },
): string {
  const workspaceId = scopeRef?.workspaceId?.trim();
  const projectId = scopeRef?.projectId?.trim();
  const revision =
    scopeRef?.revision !== undefined && scopeRef?.revision !== null
      ? String(scopeRef.revision).trim()
      : '';
  if (!workspaceId && !projectId) return href;
  const [base, hash = ''] = href.split('#');
  const [path, query = ''] = base.split('?');
  const params = new URLSearchParams(query);
  if (workspaceId && !params.has('workspace')) {
    params.set('workspace', workspaceId);
  }
  if (projectId && workspaceId && !params.has('project')) {
    params.set('project', projectId);
  }
  if (revision && projectId && workspaceId && !params.has('revision')) {
    params.set('revision', revision);
  }
  const nextQuery = params.toString();
  return `${path}${nextQuery ? `?${nextQuery}` : ''}${hash ? `#${hash}` : ''}`;
}

function cloneWithScope(
  item: NavItem,
  scopeRef?: { workspaceId?: string; projectId?: string; revision?: number | string },
  rewriteHref?: (item: NavItem, href: string) => string,
): NavItem {
  const nextHref = item.href
    ? rewriteHref
      ? rewriteHref(item, item.href)
      : appendScopeQuery(item.href, scopeRef)
    : undefined;
  return {
    ...item,
    ...(nextHref ? { href: nextHref } : {}),
    ...(item.children
      ? { children: item.children.map((child) => cloneWithScope(child, scopeRef, rewriteHref)) }
      : {}),
  };
}

function canonicalGroup(id: string): NavItem {
  const found = navigation.find((item) => item.id === id);
  if (!found) throw new Error(`Missing canonical navigation group: ${id}`);
  return found;
}

export function navigationForScope(
  scope: NavScope,
  options: ScopeNavigationOptions = {},
): NavItem[] {
  const activeWorkspaceId = options.activeWorkspaceId?.trim() || undefined;
  const activeProjectId = activeWorkspaceId
    ? options.activeProjectId?.trim() || undefined
    : undefined;
  const currentPathname = options.currentPathname
    ? resolveCanonicalPathname(options.currentPathname)
    : '';

  if (scope === 'global') {
    const activeWorkspaces = (options.workspaces ?? []).filter((ws) => !ws.archived);
    const archivedLabel =
      options.archivedCount && options.archivedCount > 0
        ? `Archive (${options.archivedCount})`
        : 'Archive';
    return [
      route('Home', '/home', 'home', {
        scope: 'global',
        aliases: ['Portal', 'Workspaces'],
      }),
      group(
        'workspaces',
        'Workspaces',
        'folder',
        [
          ...activeWorkspaces.map((ws) =>
            route(
              ws.name,
              options.workspaceHref?.(ws.workspaceId) ??
                `/home?workspace=${encodeURIComponent(ws.workspaceId)}`,
              'folder',
              {
                scope: 'workspace',
              },
            ),
          ),
          route(archivedLabel, '/home?view=archive', 'bookmark', {
            scope: 'global',
            aliases: ['Archived workspaces', 'Archive'],
          }),
          route('New workspace', '/home?new=workspace', 'plus', {
            scope: 'global',
          }),
        ],
        { defaultExpanded: true, scope: 'global' },
      ),
      route('News', '/home?view=news', 'web', { scope: 'global' }),
      route('Calendar', '/calendar', 'calendar', { scope: 'global' }),
      cloneWithScope(canonicalGroup('ai-system')),
      route('Settings', '/settings', 'settings', { scope: 'global' }),
    ];
  }

  if (scope === 'workspace') {
    const wsRef = activeWorkspaceId ? { workspaceId: activeWorkspaceId } : undefined;
    const overviewHref = activeWorkspaceId
      ? `/home?workspace=${encodeURIComponent(activeWorkspaceId)}`
      : '/home';
    const projectsHref = activeWorkspaceId
      ? `/home?workspace=${encodeURIComponent(activeWorkspaceId)}&view=projects`
      : '/home?view=projects';
    const calendarHref = activeWorkspaceId
      ? `/home?workspace=${encodeURIComponent(activeWorkspaceId)}&view=agenda`
      : '/calendar';
    return [
      route('Overview', overviewHref, 'home', { scope: 'workspace' }),
      route('Projects', projectsHref, 'grid', { scope: 'workspace' }),
      cloneWithScope(canonicalGroup('ideas'), wsRef),
      cloneWithScope(canonicalGroup('series'), wsRef),
      cloneWithScope(canonicalGroup('media'), wsRef),
      route('Calendar', calendarHref, 'calendar', { scope: 'workspace' }),
      cloneWithScope(canonicalGroup('channels'), wsRef),
      cloneWithScope(canonicalGroup('analyze'), wsRef),
      cloneWithScope(canonicalGroup('strategy'), wsRef),
      cloneWithScope(canonicalGroup('ai-system')),
      route('Settings', '/settings', 'settings', { scope: 'workspace' }),
    ];
  }

  const projectRef =
    activeWorkspaceId && activeProjectId
      ? {
          workspaceId: activeWorkspaceId,
          projectId: activeProjectId,
          ...(options.activeProjectRevision !== undefined
            ? { revision: options.activeProjectRevision }
            : {}),
        }
      : undefined;
  const projectOverviewHref = projectRef
    ? `/home?workspace=${encodeURIComponent(projectRef.workspaceId)}&project=${encodeURIComponent(projectRef.projectId)}`
    : activeWorkspaceId
      ? `/home?workspace=${encodeURIComponent(activeWorkspaceId)}`
      : '/home';
  const scriptPortalHref = projectRef
    ? `/home?workspace=${encodeURIComponent(projectRef.workspaceId)}&project=${encodeURIComponent(projectRef.projectId)}&view=script`
    : undefined;

  const preProduction = cloneWithScope(canonicalGroup('pre'), projectRef, (_item, href) => {
    if (href === '/pre-production/script' && scriptPortalHref) {
      return scriptPortalHref;
    }
    return appendScopeQuery(href, projectRef);
  });

  const studioBase = cloneWithScope(canonicalGroup('studio'), projectRef);
  const studioHub: NavItem = {
    ...studioBase,
    children: [
      ...(studioBase.children ?? []),
      route(
        'Creative Workflows',
        appendScopeQuery('/pre-production/creative-workflows/library', projectRef),
        'workflow',
        { scope: 'project' },
      ),
    ],
  };

  const includeSeparateReviewShortcut =
    Boolean(projectRef) || !currentPathname.startsWith('/studio/');

  return [
    route('Project Overview', projectOverviewHref, 'home', { scope: 'project' }),
    preProduction,
    studioHub,
    ...(includeSeparateReviewShortcut
      ? [
          route('Review', appendScopeQuery('/studio/review-compare', projectRef), 'clipboard', {
            scope: 'project',
            aliases: ['Review & Compare', 'Studio Review'],
          }),
        ]
      : []),
    route('Publishing', appendScopeQuery('/channels/publishing', projectRef), 'radio', {
      scope: 'project',
      aliases: ['Channels Publishing', 'Release'],
    }),
    route('Performance', appendScopeQuery('/analyze/overview', projectRef), 'chart', {
      scope: 'project',
      aliases: ['Analytics', 'Analyze'],
    }),
  ];
}

export function isNavItemActive(
  item: NavItem,
  pathname: string,
  view = 'board',
  search = '',
): boolean {
  if (item.kind !== 'route' || !item.href) return false;
  const [path, query] = item.href.split('?');
  const canonicalPath = resolveCanonicalPathname(pathname);
  const currentParams = new URLSearchParams(search);
  const currentView = currentParams.get('view') ?? '';
  const currentWorkspace = currentParams.get('workspace') ?? '';
  const currentProject = currentParams.get('project') ?? '';
  const currentNew = currentParams.get('new') ?? '';

  if (path === '/calendar') {
    if (canonicalPath === '/calendar') return !currentWorkspace;
    return canonicalPath === '/home' && currentView === 'agenda' && !currentWorkspace;
  }

  if (path === '/home') {
    const itemParams = new URLSearchParams(query ?? '');
    const itemView = itemParams.get('view') ?? '';
    const itemWorkspace = itemParams.get('workspace') ?? '';
    const itemProject = itemParams.get('project') ?? '';
    const itemNew = itemParams.get('new') ?? '';
    if (canonicalPath === '/calendar') {
      return (
        itemView === 'agenda' &&
        itemWorkspace === currentWorkspace &&
        !itemProject &&
        !currentProject
      );
    }
    if (canonicalPath !== '/home') return false;
    return (
      itemView === currentView &&
      itemWorkspace === currentWorkspace &&
      itemProject === currentProject &&
      itemNew === currentNew
    );
  }

  if (path !== canonicalPath) return false;
  if (!query) return true;
  const itemParams = new URLSearchParams(query);
  const expectedView = itemParams.get('view');
  if (!expectedView) return true;
  return expectedView === (view || 'board');
}

export function isNavBranchActive(
  item: NavItem,
  pathname: string,
  view = 'board',
  search = '',
): boolean {
  return (
    isNavItemActive(item, pathname, view, search) ||
    Boolean(item.children?.some((child) => isNavBranchActive(child, pathname, view, search)))
  );
}

export function findNavTrail(
  pathname: string,
  view = 'board',
  items: NavItem[] = navigation,
  search = '',
): NavItem[] {
  for (const item of items) {
    if (isNavItemActive(item, pathname, view, search)) return [item];
    if (item.children) {
      const childTrail = findNavTrail(pathname, view, item.children, search);
      if (childTrail.length) return [item, ...childTrail];
    }
  }
  return [];
}

export function findNavItemForPath(
  pathname: string,
  view = 'board',
  search = '',
): NavItem | undefined {
  return findNavTrail(pathname, view, navigation, search).at(-1);
}

export function breadcrumbsForLocation(
  pathname: string,
  view = 'board',
  search = '',
  l: Locale = 'en',
): BreadcrumbSegment[] {
  const trail = findNavTrail(pathname, view, navigation, search);
  if (trail.length) {
    return [
      { label: tKey('shell.workspace', l), current: false },
      ...trail.map((item, index) => ({
        label: labelFor(item, l),
        href: item.href,
        current: index === trail.length - 1,
      })),
    ];
  }
  const fallback =
    pathname
      .split('/')
      .filter(Boolean)
      .at(-1)
      ?.split('-')
      .map((part) => part[0].toUpperCase() + part.slice(1))
      .join(' ') || tKey('shell.workspace', l);
  return [
    { label: tKey('shell.workspace', l), current: false },
    { label: fallback, current: true },
  ];
}

export const commandPaletteLinks: CommandDestination[] = (function collect(
  items: NavItem[],
  parents: string[] = [],
  inheritedAliases: string[] = [],
  inheritedScope?: NavScope,
): CommandDestination[] {
  const out: CommandDestination[] = [];
  for (const item of items) {
    const scope = item.scope ?? inheritedScope;
    const aliases = Array.from(new Set([...inheritedAliases, ...(item.aliases ?? [])]));
    if (item.kind === 'route' && item.href) {
      out.push({
        label: item.searchLabel ?? item.label,
        href: item.href,
        ...(parents.length ? { group: parents.join(' → ') } : {}),
        ...(scope ? { scope } : {}),
        ...(aliases.length ? { aliases } : {}),
      });
    }
    if (item.children) {
      out.push(...collect(item.children, [...parents, item.label], aliases, scope));
    }
  }
  return out;
})(navigation);

export function localizedCommandDestination(
  link: CommandDestination,
  l: Locale,
): { label: string; group?: string; href: string } {
  if (l !== 'ar') return { label: link.label, group: link.group, href: link.href };
  const arLabel = labelFor({ label: link.label, searchLabel: link.label, href: link.href }, 'ar', {
    preferSearchLabel: true,
  });
  const arGroup = link.group
    ? link.group
        .split(' → ')
        .map((seg) => {
          const match = flattenNavigation(navigation).find(
            (n) => n.kind === 'group' && n.label === seg,
          );
          return match ? labelFor(match, 'ar') : t(seg, 'ar');
        })
        .join(' ← ')
    : undefined;
  return { label: arLabel, group: arGroup, href: link.href };
}

export function searchCommandDestinations(
  query: string,
  destinations: readonly CommandDestination[] = commandPaletteLinks,
  _l: Locale = 'en',
): CommandDestination[] {
  const rawTrimmed = query.trim();
  if (!rawTrimmed) return [...destinations];
  const exactTerm = rawTrimmed.toLowerCase();
  const normTerm = normalizeSearchText(rawTrimmed, { foldArabicLetters: true });
  const isRouteLike = exactTerm.startsWith('/');

  const ranked: { link: CommandDestination; rank: number; idx: number }[] = [];
  destinations.forEach((link, idx) => {
    const hrefLower = link.href.toLowerCase();
    if (isRouteLike) {
      if (hrefLower === exactTerm) ranked.push({ link, rank: 0, idx });
      else if (hrefLower.startsWith(exactTerm)) ranked.push({ link, rank: 1, idx });
      else if (hrefLower.includes(exactTerm)) ranked.push({ link, rank: 2, idx });
      return;
    }

    const arLoc = localizedCommandDestination(link, 'ar');
    const enLabel = normalizeSearchText(link.label);
    const arLabel = normalizeSearchText(arLoc.label, { foldArabicLetters: true });
    const enGroup = normalizeSearchText(link.group ?? '');
    const arGroup = normalizeSearchText(arLoc.group ?? '', { foldArabicLetters: true });
    const aliases = (link.aliases ?? []).map((a) =>
      normalizeSearchText(a, { foldArabicLetters: true }),
    );

    if (enLabel === normTerm || arLabel === normTerm || hrefLower === exactTerm) {
      ranked.push({ link, rank: 0, idx });
    } else if (
      enLabel.startsWith(normTerm) ||
      arLabel.startsWith(normTerm) ||
      aliases.some((a) => a === normTerm)
    ) {
      ranked.push({ link, rank: 1, idx });
    } else {
      const haystack = [enLabel, arLabel, enGroup, arGroup, ...aliases].join(' ');
      if (haystack.includes(normTerm)) {
        ranked.push({ link, rank: 2, idx });
      }
    }
  });

  ranked.sort((a, b) => a.rank - b.rank || a.idx - b.idx);
  return ranked.map((r) => r.link);
}
