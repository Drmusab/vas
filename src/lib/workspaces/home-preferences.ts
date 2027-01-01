/**
 * Non-authoritative Home presentation preferences (HWC-01 Slice 1).
 *
 * Stores ONLY display/layout preferences (presentation mode, contrast, text size,
 * RTL toggle, calendar display system, optional Smart Priority factor weights, and
 * last-visit timestamp for "Since you were away").
 * NEVER stores workspace decisions, snoozes, approvals, acknowledgements, or domain truth.
 */
import { parseStrictUtcMs } from '../calendar/time.ts';

export type HomeMode = 'focus' | 'review' | 'launch' | 'admin';
export type HomeTextScale = 'normal' | 'large' | 'xlarge';
export type HomeCalendarSystem = 'gregorian' | 'hijri';

export interface HomePriorityWeights {
  /** 0..100 slider weight for the impact factor. */
  readonly impact: number;
  /** 0..100 slider weight for the time-remaining factor. */
  readonly urgency: number;
  /** 0..100 slider weight for the dependency factor. */
  readonly dependency: number;
}

export const DEFAULT_PRIORITY_WEIGHTS: HomePriorityWeights = Object.freeze({
  impact: 50,
  urgency: 50,
  dependency: 50,
});

export interface HomeA11yPrefs {
  readonly contrast: boolean;
  readonly textScale: HomeTextScale;
  readonly rtl: boolean;
  readonly calendar: HomeCalendarSystem;
}

export interface HomePresentationPrefs {
  readonly homeMode: HomeMode;
  readonly a11y: HomeA11yPrefs;
  readonly lastVisitIso: string | null;
  readonly priorityWeights?: HomePriorityWeights;
}

export const HOME_PREFS_KEY = 'vas.home-prefs.v1';

const LEGACY_HOME_MODE_KEY = 'vas.home-mode.v1';
const LEGACY_A11Y_KEY = 'vas.a11y.v1';

export const DEFAULT_HOME_PREFS: HomePresentationPrefs = Object.freeze({
  homeMode: 'focus',
  a11y: Object.freeze({
    contrast: false,
    textScale: 'normal',
    rtl: false,
    calendar: 'gregorian',
  }),
  lastVisitIso: null,
});

function isHomeMode(value: unknown): value is HomeMode {
  return value === 'focus' || value === 'review' || value === 'launch' || value === 'admin';
}

function isTextScale(value: unknown): value is HomeTextScale {
  return value === 'normal' || value === 'large' || value === 'xlarge';
}

function isCalendarSystem(value: unknown): value is HomeCalendarSystem {
  return value === 'gregorian' || value === 'hijri';
}

function validIsoOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const ms = parseStrictUtcMs(value);
  return Number.isFinite(ms) ? value : null;
}

export function parsePriorityWeights(raw: unknown): HomePriorityWeights {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return DEFAULT_PRIORITY_WEIGHTS;
  const obj = raw as Record<string, unknown>;
  const weight = (value: unknown, fallback: number): number =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.min(100, Math.max(0, Math.round(value)))
      : fallback;
  return {
    impact: weight(obj.impact, DEFAULT_PRIORITY_WEIGHTS.impact),
    urgency: weight(obj.urgency, DEFAULT_PRIORITY_WEIGHTS.urgency),
    dependency: weight(obj.dependency, DEFAULT_PRIORITY_WEIGHTS.dependency),
  };
}

export function resolvePriorityWeights(prefs: HomePresentationPrefs): HomePriorityWeights {
  return prefs.priorityWeights
    ? parsePriorityWeights(prefs.priorityWeights)
    : DEFAULT_PRIORITY_WEIGHTS;
}

export function parseHomePresentationPrefs(raw: unknown): HomePresentationPrefs {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return DEFAULT_HOME_PREFS;
  }
  const obj = raw as Record<string, unknown>;
  const a11yRaw =
    obj.a11y && typeof obj.a11y === 'object' && !Array.isArray(obj.a11y)
      ? (obj.a11y as Record<string, unknown>)
      : {};
  const hasWeights =
    obj.priorityWeights !== undefined &&
    obj.priorityWeights !== null &&
    typeof obj.priorityWeights === 'object' &&
    !Array.isArray(obj.priorityWeights);
  return {
    homeMode: isHomeMode(obj.homeMode) ? obj.homeMode : DEFAULT_HOME_PREFS.homeMode,
    a11y: {
      contrast: typeof a11yRaw.contrast === 'boolean' ? a11yRaw.contrast : false,
      textScale: isTextScale(a11yRaw.textScale) ? a11yRaw.textScale : 'normal',
      rtl: typeof a11yRaw.rtl === 'boolean' ? a11yRaw.rtl : false,
      calendar: isCalendarSystem(a11yRaw.calendar) ? a11yRaw.calendar : 'gregorian',
    },
    lastVisitIso: validIsoOrNull(obj.lastVisitIso),
    ...(hasWeights ? { priorityWeights: parsePriorityWeights(obj.priorityWeights) } : {}),
  };
}

export function loadHomePresentationPrefs(storage: Storage | null): HomePresentationPrefs {
  if (!storage) return DEFAULT_HOME_PREFS;
  try {
    const raw = storage.getItem(HOME_PREFS_KEY);
    if (raw) {
      return parseHomePresentationPrefs(JSON.parse(raw));
    }
    // Non-destructive read fallback from legacy presentation keys if present
    const legacyMode = storage.getItem(LEGACY_HOME_MODE_KEY);
    const legacyA11yRaw = storage.getItem(LEGACY_A11Y_KEY);
    const legacyA11y = legacyA11yRaw ? JSON.parse(legacyA11yRaw) : {};
    return parseHomePresentationPrefs({
      homeMode: legacyMode ?? undefined,
      a11y: legacyA11y,
      lastVisitIso: null,
    });
  } catch {
    return DEFAULT_HOME_PREFS;
  }
}

export function saveHomePresentationPrefs(
  storage: Storage | null,
  prefs: HomePresentationPrefs,
): void {
  if (!storage) return;
  try {
    const validated = parseHomePresentationPrefs(prefs);
    storage.setItem(HOME_PREFS_KEY, JSON.stringify(validated));
  } catch {
    // Storage quota or private browsing restriction — fail softly without altering domain state.
  }
}

const OBSOLETE_NEWS_KEY_PATTERN = /^vas[._-]news(?:[._-]|$)/i;

/**
 * Safely removes any obsolete persisted News module preference keys without touching
 * unrelated Home preferences, workspace catalog data, locale, or WSC template pins.
 */
export function purgeObsoleteNewsPreferences(storage: Storage | null): number {
  if (!storage) return 0;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && OBSOLETE_NEWS_KEY_PATTERN.test(key)) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      storage.removeItem(key);
    }
    return toRemove.length;
  } catch {
    return 0;
  }
}

/** Format a YYYY-MM-DD calendar day using the chosen display calendar (presentation only). */
export function formatHomeDate(isoDay: string, calendar: HomeCalendarSystem): string {
  if (calendar !== 'hijri') return isoDay;
  try {
    const [y, m, d] = isoDay.split('-').map(Number);
    if (!y || !m || !d) return isoDay;
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
    return `${hijri} (${isoDay})`;
  } catch {
    return isoDay;
  }
}
