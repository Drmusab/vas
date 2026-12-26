// Validated non-authoritative UI presentation preferences for Home & Workspace Command Center (HWC-01).
// NEVER stores decisions, snoozes, delegations, approvals, grants, or domain state in localStorage.
// Authoritative domain state remains in canonical owners; interaction metadata (snooze / follow-up notes) is session-only.

import { parseStrictUtcMs } from '../calendar/time.ts';

export type HomeMode = 'focus' | 'review' | 'launch' | 'admin';
export type HomeTextScale = 'normal' | 'large' | 'xlarge';
export type HomeCalendarSystem = 'gregorian' | 'hijri';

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
}

export const HOME_PREFS_KEY = 'vas.home-prefs.v1';
const LEGACY_HOME_MODE_KEY = 'vas.home-mode.v1';
const LEGACY_A11Y_KEY = 'vas-a11y-v1';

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
  if (typeof value !== 'string' || !value.trim()) return null;
  const ms = parseStrictUtcMs(value);
  return Number.isFinite(ms) ? value : null;
}

export function parseHomePresentationPrefs(raw: unknown): HomePresentationPrefs {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return DEFAULT_HOME_PREFS;
  }
  const obj = raw as Record<string, unknown>;
  const rawA11y =
    obj.a11y && typeof obj.a11y === 'object' && !Array.isArray(obj.a11y)
      ? (obj.a11y as Record<string, unknown>)
      : {};
  return {
    homeMode: isHomeMode(obj.homeMode) ? obj.homeMode : DEFAULT_HOME_PREFS.homeMode,
    a11y: {
      contrast: rawA11y.contrast === true,
      textScale: isTextScale(rawA11y.textScale)
        ? rawA11y.textScale
        : DEFAULT_HOME_PREFS.a11y.textScale,
      rtl: rawA11y.rtl === true,
      calendar: isCalendarSystem(rawA11y.calendar)
        ? rawA11y.calendar
        : DEFAULT_HOME_PREFS.a11y.calendar,
    },
    lastVisitIso: validIsoOrNull(obj.lastVisitIso),
  };
}

export function loadHomePresentationPrefs(storage: Storage | null): HomePresentationPrefs {
  if (!storage) return DEFAULT_HOME_PREFS;
  try {
    const raw = storage.getItem(HOME_PREFS_KEY);
    if (raw) {
      return parseHomePresentationPrefs(JSON.parse(raw));
    }
    // One-way validated fallback from legacy presentation keys (ignores any decision/snooze keys)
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
): boolean {
  if (!storage) return false;
  try {
    const normalized = parseHomePresentationPrefs(prefs);
    storage.setItem(HOME_PREFS_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

export function formatHomeDate(day: string, calendar: HomeCalendarSystem): string {
  const ms = Date.parse(day.length === 10 ? `${day}T12:00:00Z` : day);
  if (!Number.isFinite(ms)) return day;
  const date = new Date(ms);
  const greg = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'UTC',
  }).format(date);
  if (calendar === 'gregorian') return greg;
  try {
    const hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(date);
    return `${hijri} هـ · ${greg} م`;
  } catch {
    return greg;
  }
}
