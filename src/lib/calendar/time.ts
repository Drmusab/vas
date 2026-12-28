// Shared Temporal Kernel for VAS (Calendar, Runway, Channels, Publishing).
// Framework-independent pure TypeScript using native Intl.DateTimeFormat (zero external dependencies).
// Enforces CAL-01 D4 Unified Temporal Policy: never silently normalizes invalid, nonexistent, or ambiguous local times.

export const MS_PER_MINUTE = 60_000;
export const MS_PER_HOUR = 3_600_000;
export const MS_PER_DAY = 86_400_000;
export const MINUTES_PER_DAY = 1_440;

export interface LocalWallDateTime {
  readonly year: number;
  readonly month: number; // 1..12
  readonly day: number; // 1..31
  readonly hour: number; // 0..23
  readonly minute: number; // 0..59
  readonly second?: number; // 0..59 (default 0)
}

export interface TemporalClock {
  readonly nowIso: () => string;
  readonly nowMs: () => number;
}

export type TimezoneValidationResult =
  | { readonly valid: true; readonly zone: string }
  | {
      readonly valid: false;
      readonly zone: string;
      readonly code: 'EMPTY_TIMEZONE' | 'INVALID_IANA_TIMEZONE';
    };

export interface WallResolutionCandidate {
  readonly utcMs: number;
  readonly utcIso: string;
  readonly offsetMinutes: number;
  readonly offsetLabel: string;
  readonly localIso: string;
}

export type WallTimeResolution =
  | {
      readonly kind: 'valid';
      readonly zone: string;
      readonly wall: LocalWallDateTime;
      readonly instant: WallResolutionCandidate;
      readonly disambiguation: 'unique';
    }
  | {
      readonly kind: 'ambiguous';
      readonly zone: string;
      readonly wall: LocalWallDateTime;
      readonly candidates: readonly [WallResolutionCandidate, WallResolutionCandidate];
      readonly reasonCode: 'DST_FOLD_AMBIGUOUS';
    }
  | {
      readonly kind: 'nonexistent';
      readonly zone: string;
      readonly wall: LocalWallDateTime;
      readonly previousValid: WallResolutionCandidate;
      readonly nextValid: WallResolutionCandidate;
      readonly reasonCode: 'DST_GAP_NONEXISTENT';
    }
  | {
      readonly kind: 'invalid-zone';
      readonly zone: string;
      readonly reasonCode: 'EMPTY_TIMEZONE' | 'INVALID_IANA_TIMEZONE';
    }
  | {
      readonly kind: 'invalid-input';
      readonly zone: string;
      readonly reasonCode: 'INVALID_WALL_DATETIME';
    };

export type DisambiguationChoice = 'earlier' | 'later' | { readonly offsetMinutes: number };

export type DisambiguatedInstantResult =
  | {
      readonly ok: true;
      readonly zone: string;
      readonly instant: WallResolutionCandidate;
      readonly disambiguation: 'unique' | 'earlier' | 'later';
      readonly wasFold: boolean;
    }
  | {
      readonly ok: false;
      readonly zone: string;
      readonly code:
        | 'EMPTY_TIMEZONE'
        | 'INVALID_IANA_TIMEZONE'
        | 'INVALID_WALL_DATETIME'
        | 'DST_GAP_NONEXISTENT'
        | 'DST_FOLD_CHOICE_MISMATCH';
      readonly message: string;
      readonly resolution: WallTimeResolution;
    };

export type ExplicitOffsetValidationResult =
  | {
      readonly ok: true;
      readonly utcMs: number;
      readonly utcIso: string;
      readonly zone: string;
      readonly offsetMinutes: number;
      readonly offsetLabel: string;
      readonly localIso: string;
      readonly wasFold: boolean;
      readonly disambiguation: 'unique' | 'earlier' | 'later';
    }
  | {
      readonly ok: false;
      readonly code:
        | 'EMPTY_TIMEZONE'
        | 'INVALID_IANA_TIMEZONE'
        | 'INVALID_ISO_TIMESTAMP'
        | 'MISSING_EXPLICIT_OFFSET'
        | 'INCONSISTENT_OFFSET_OR_UTC'
        | 'OFFSET_MISMATCH_FOR_IANA_ZONE';
      readonly message: string;
    };

export type SchedulePoint =
  | {
      readonly kind: 'date-only';
      readonly day: string; // YYYY-MM-DD, timezone-invariant
    }
  | {
      readonly kind: 'fixed-instant';
      readonly utcIso: string;
      readonly schedulingZone: string;
      readonly offsetMinutes: number;
      readonly offsetLabel: string;
      readonly localIso: string;
      readonly disambiguation: 'unique' | 'earlier' | 'later';
      readonly provenance: 'explicit-utc' | 'disambiguated-wall' | 'owner-record';
    }
  | {
      readonly kind: 'wall-clock-intent';
      readonly wall: LocalWallDateTime;
      readonly wallIso: string; // YYYY-MM-DDTHH:mm:ss (no offset — local wall intent)
      readonly schedulingZone: string;
      readonly resolution: WallTimeResolution;
      readonly selectedUtcIso: string | null;
      readonly selectedOffsetMinutes: number | null;
    }
  | {
      readonly kind: 'unscheduled';
    };

export interface SchedulingWindowSpec {
  readonly openUtcIso: string;
  readonly endUtcIso: string;
  readonly zone: string;
  readonly inclusivity: 'half-open';
  readonly policy: 'strict' | 'grace' | 'reschedule' | 'manual fallback' | 'expire';
  readonly graceSeconds: number;
}

export interface WindowEvaluationResult {
  readonly valid: boolean;
  readonly state: 'invalid' | 'before-open' | 'open' | 'in-grace' | 'expired';
  readonly reasonCode:
    | 'WINDOW_OPEN'
    | 'WINDOW_IN_GRACE'
    | 'WINDOW_NOT_YET_OPEN'
    | 'WINDOW_EXPIRED'
    | 'INVALID_UTC_WINDOW'
    | 'REVERSED_OR_EMPTY_WINDOW'
    | 'INVALID_IANA_TIMEZONE'
    | 'INVALID_GRACE_SECONDS'
    | 'INVALID_EVALUATION_CLOCK';
  readonly effectiveEndUtcIso: string | null;
}

export interface ZonedRangeBounds {
  readonly startUtcMs: number;
  readonly endUtcMs: number;
  readonly startUtcIso: string;
  readonly endUtcIso: string;
  readonly zone: string;
  readonly durationMinutes: number;
}

export interface ZonedDisplayConversion {
  readonly zone: string;
  readonly valid: boolean;
  readonly day: string | null;
  readonly localIso: string | null;
  readonly offsetMinutes: number | null;
  readonly offsetLabel: string | null;
  readonly displayLabel: string;
}

// Bounded formatter cache (pure, immutable Intl instances keyed by IANA zone).
const partsFormatters = new Map<string, Intl.DateTimeFormat>();
const fastFormatZones = new Map<string, boolean>();
const FAST_ISO_PARTS_RE = /^(\d{4})-(\d{2})-(\d{2}),?\s+(\d{2}):(\d{2}):(\d{2})$/;
const STRICT_UTC_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{3}))?Z$/;
const MAX_FORMATTER_CACHE = 64;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function pad4(n: number): string {
  return String(n).padStart(4, '0');
}

function getPartsFormatter(zone: string): Intl.DateTimeFormat {
  let fmt = partsFormatters.get(zone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      calendar: 'iso8601',
      numberingSystem: 'latn',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    if (partsFormatters.size >= MAX_FORMATTER_CACHE) {
      const oldest = partsFormatters.keys().next().value;
      if (oldest !== undefined) {
        partsFormatters.delete(oldest);
        fastFormatZones.delete(oldest);
      }
    }
    partsFormatters.set(zone, fmt);
  }
  return fmt;
}

export function createFixedClock(utcIso: string): TemporalClock {
  const ms = parseStrictUtcMs(utcIso);
  if (!Number.isFinite(ms)) {
    throw new Error(`Invalid deterministic clock UTC timestamp: "${utcIso}".`);
  }
  const normalized = new Date(ms).toISOString();
  return Object.freeze({
    nowIso: () => normalized,
    nowMs: () => ms,
  });
}

export function systemClock(): TemporalClock {
  return {
    nowIso: () => new Date().toISOString(),
    nowMs: () => Date.now(),
  };
}

export function validateIanaTimezone(zone: string | null | undefined): TimezoneValidationResult {
  if (!zone || !zone.trim()) {
    return { valid: false, zone: zone ?? '', code: 'EMPTY_TIMEZONE' };
  }
  const trimmed = zone.trim();
  try {
    getPartsFormatter(trimmed);
    return { valid: true, zone: trimmed };
  } catch {
    return { valid: false, zone: trimmed, code: 'INVALID_IANA_TIMEZONE' };
  }
}

export function isValidIanaTimezone(zone: string | null | undefined): boolean {
  return validateIanaTimezone(zone).valid;
}

export function resolveDeviceTimezone(): string {
  try {
    const candidate = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidIanaTimezone(candidate) ? candidate : 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Strictly parses an ISO-8601 UTC timestamp (`YYYY-MM-DDTHH:mm:ss(.sss)?Z`), rejecting
 * calendar rollovers (e.g. 2026-02-30), date-only strings, and non-UTC offsets.
 */
export function parseStrictUtcMs(value: string | null | undefined): number {
  if (!value || typeof value !== 'string') return NaN;
  const trimmed = value.trim();
  const match = STRICT_UTC_RE.exec(trimmed);
  if (!match) return NaN;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const millis = match[7] ? Number(match[7]) : 0;
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return NaN;
  }
  const ms = Date.UTC(year, month - 1, day, hour, minute, second, millis);
  if (!Number.isFinite(ms)) return NaN;
  const probe = new Date(ms);
  return probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
    ? ms
    : NaN;
}

export function isCalendarDay(value: string | null | undefined): boolean {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function parseCalendarDay(
  day: string,
): { readonly year: number; readonly month: number; readonly day: number } | null {
  if (!isCalendarDay(day)) return null;
  const [y, m, d] = day.trim().split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function formatCalendarDayIso(year: number, month: number, day: number): string {
  return `${pad4(year)}-${pad2(month)}-${pad2(day)}`;
}

const UTC_MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

export function formatCalendarDay(date: string): { month: string; day: string; full: string } {
  if (!isCalendarDay(date)) return { month: '---', day: '--', full: date };
  const [year, month, day] = date.trim().split('-').map(Number);
  const label = UTC_MONTHS[month - 1] ?? '---';
  return {
    month: label,
    day: pad2(day),
    full: `${label} ${pad2(day)}, ${year}`,
  };
}

export function addCalendarDays(day: string, deltaDays: number): string | null {
  const parsed = parseCalendarDay(day);
  if (!parsed || !Number.isInteger(deltaDays)) return null;
  const probe = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + deltaDays));
  return formatCalendarDayIso(probe.getUTCFullYear(), probe.getUTCMonth() + 1, probe.getUTCDate());
}

export function compareCalendarDays(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function isValidWallDateTime(wall: LocalWallDateTime): boolean {
  const sec = wall.second ?? 0;
  if (
    !Number.isInteger(wall.year) ||
    !Number.isInteger(wall.month) ||
    !Number.isInteger(wall.day) ||
    !Number.isInteger(wall.hour) ||
    !Number.isInteger(wall.minute) ||
    !Number.isInteger(sec)
  ) {
    return false;
  }
  if (
    wall.hour < 0 ||
    wall.hour > 23 ||
    wall.minute < 0 ||
    wall.minute > 59 ||
    sec < 0 ||
    sec > 59
  ) {
    return false;
  }
  return isCalendarDay(formatCalendarDayIso(wall.year, wall.month, wall.day));
}

export function formatWallIso(wall: LocalWallDateTime): string {
  const sec = wall.second ?? 0;
  return `${formatCalendarDayIso(wall.year, wall.month, wall.day)}T${pad2(wall.hour)}:${pad2(wall.minute)}:${pad2(sec)}`;
}

export function formatOffsetMinutes(offsetMinutes: number): string {
  if (offsetMinutes === 0) return '+00:00';
  const sign = offsetMinutes > 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${sign}${pad2(h)}:${pad2(m)}`;
}

export function parseOffsetLabelMinutes(offsetLabel: string): number | null {
  if (offsetLabel === 'Z') return 0;
  const match = /^([+-])(\d{2}):(\d{2})$/.exec(offsetLabel);
  if (!match) return null;
  const sign = match[1] === '+' ? 1 : -1;
  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  if (hours > 14 || minutes > 59) return null;
  return sign * (hours * 60 + minutes);
}

export function utcToZonedParts(
  utcMs: number,
  zone: string,
): {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
} {
  if (zone === 'UTC') {
    const d = new Date(utcMs);
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      second: d.getUTCSeconds(),
    };
  }
  const fmt = getPartsFormatter(zone);
  let fast = fastFormatZones.get(zone);
  if (fast !== false) {
    const formatted = fmt.format(utcMs);
    const m = FAST_ISO_PARTS_RE.exec(formatted);
    if (m) {
      if (fast === undefined) fastFormatZones.set(zone, true);
      const rawHour = Number(m[4]);
      return {
        year: Number(m[1]),
        month: Number(m[2]),
        day: Number(m[3]),
        hour: rawHour === 24 ? 0 : rawHour,
        minute: Number(m[5]),
        second: Number(m[6]),
      };
    }
    fastFormatZones.set(zone, false);
  }
  let year = 0;
  let month = 0;
  let day = 0;
  let rawHour = 0;
  let minute = 0;
  let second = 0;
  for (const part of fmt.formatToParts(utcMs)) {
    switch (part.type) {
      case 'year':
        year = Number(part.value);
        break;
      case 'month':
        month = Number(part.value);
        break;
      case 'day':
        day = Number(part.value);
        break;
      case 'hour':
        rawHour = Number(part.value);
        break;
      case 'minute':
        minute = Number(part.value);
        break;
      case 'second':
        second = Number(part.value);
        break;
      default:
        break;
    }
  }
  return {
    year,
    month,
    day,
    hour: rawHour === 24 ? 0 : rawHour,
    minute,
    second,
  };
}

/**
 * Converts a UTC minute index into wall-clock minute index in `zone` (used by Runway WorkingTime).
 */
export function utcMinuteToZonedWallMinute(utcMinute: number, zone: string): number {
  if (zone === 'UTC') return utcMinute;
  const p = utcToZonedParts(utcMinute * MS_PER_MINUTE, zone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) / MS_PER_MINUTE;
}

/**
 * Returns the exact UTC offset in minutes for `zone` at `utcMs` (positive east of UTC, e.g. +180 for Asia/Baghdad, +345 for Asia/Kathmandu).
 */
export function offsetMinutesAt(utcMs: number, zone: string): number {
  if (zone === 'UTC') return 0;
  const p = utcToZonedParts(utcMs, zone);
  const wallAsUtcMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncatedUtcMs = Math.floor(utcMs / 1000) * 1000;
  return Math.round((wallAsUtcMs - truncatedUtcMs) / MS_PER_MINUTE);
}

function buildCandidate(utcMs: number, zone: string): WallResolutionCandidate {
  const offsetMinutes = offsetMinutesAt(utcMs, zone);
  const offsetLabel = formatOffsetMinutes(offsetMinutes);
  const p = utcToZonedParts(utcMs, zone);
  const localIso = `${formatCalendarDayIso(p.year, p.month, p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}${offsetLabel}`;
  return {
    utcMs,
    utcIso: new Date(utcMs).toISOString(),
    offsetMinutes,
    offsetLabel,
    localIso,
  };
}

function matchesWall(utcMs: number, zone: string, wall: LocalWallDateTime): boolean {
  const p = utcToZonedParts(utcMs, zone);
  const sec = wall.second ?? 0;
  return (
    p.year === wall.year &&
    p.month === wall.month &&
    p.day === wall.day &&
    p.hour === wall.hour &&
    p.minute === wall.minute &&
    p.second === sec
  );
}

/**
 * Resolves a local wall-clock date/time in an IANA timezone into an explicit discriminated result:
 * - `valid`: single unambiguous UTC instant
 * - `ambiguous`: DST fold with BOTH valid instants sorted chronologically (never silently picks one)
 * - `nonexistent`: DST spring-forward gap with nearest previous and next valid instants (never silently shifts)
 * - `invalid-zone` / `invalid-input`: fail-closed validation result
 */
export function resolveWallDateTime(wall: LocalWallDateTime, zone: string): WallTimeResolution {
  const tz = validateIanaTimezone(zone);
  if (!tz.valid) {
    return { kind: 'invalid-zone', zone: tz.zone, reasonCode: tz.code };
  }
  if (!isValidWallDateTime(wall)) {
    return { kind: 'invalid-input', zone: tz.zone, reasonCode: 'INVALID_WALL_DATETIME' };
  }

  const sec = wall.second ?? 0;
  const normalizedWall: LocalWallDateTime = {
    year: wall.year,
    month: wall.month,
    day: wall.day,
    hour: wall.hour,
    minute: wall.minute,
    second: sec,
  };
  const wallAsUtcMs = Date.UTC(
    normalizedWall.year,
    normalizedWall.month - 1,
    normalizedWall.day,
    normalizedWall.hour,
    normalizedWall.minute,
    sec,
  );

  if (tz.zone === 'UTC') {
    return {
      kind: 'valid',
      zone: 'UTC',
      wall: normalizedWall,
      instant: buildCandidate(wallAsUtcMs, 'UTC'),
      disambiguation: 'unique',
    };
  }

  // Probe offsets across +/- 36h around wallAsUtcMs to cover every IANA offset (-12:00..+14:00)
  // and every DST transition (30m, 45m, 60m, 120m).
  const probeDeltasHours = [-36, -24, -12, -3, 0, 3, 12, 24, 36];
  const candidateOffsets = new Set<number>();
  for (const h of probeDeltasHours) {
    candidateOffsets.add(offsetMinutesAt(wallAsUtcMs + h * MS_PER_HOUR, tz.zone));
  }

  const matchedUtc = new Set<number>();
  for (const offsetMin of candidateOffsets) {
    const guessUtcMs = wallAsUtcMs - offsetMin * MS_PER_MINUTE;
    if (matchesWall(guessUtcMs, tz.zone, normalizedWall)) {
      matchedUtc.add(guessUtcMs);
    }
  }

  const sorted = [...matchedUtc].sort((a, b) => a - b);
  if (sorted.length === 1) {
    return {
      kind: 'valid',
      zone: tz.zone,
      wall: normalizedWall,
      instant: buildCandidate(sorted[0], tz.zone),
      disambiguation: 'unique',
    };
  }
  if (sorted.length >= 2) {
    return {
      kind: 'ambiguous',
      zone: tz.zone,
      wall: normalizedWall,
      candidates: [buildCandidate(sorted[0], tz.zone), buildCandidate(sorted[1], tz.zone)],
      reasonCode: 'DST_FOLD_AMBIGUOUS',
    };
  }

  // Nonexistent local wall time (spring-forward gap): find exact minute boundary where local wall jumps over target.
  const wallAtMs = (utcMs: number): number => {
    const p = utcToZonedParts(utcMs, tz.zone);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  };
  let lo = wallAsUtcMs - 24 * MS_PER_HOUR;
  let hi = wallAsUtcMs + 24 * MS_PER_HOUR;
  // Binary search on 1-minute resolution to locate the first UTC minute whose wall clock >= target wall.
  lo = Math.floor(lo / MS_PER_MINUTE);
  hi = Math.ceil(hi / MS_PER_MINUTE);
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (wallAtMs(mid * MS_PER_MINUTE) >= wallAsUtcMs) hi = mid;
    else lo = mid + 1;
  }
  const nextValidMs = lo * MS_PER_MINUTE;
  const previousValidMs = (lo - 1) * MS_PER_MINUTE;

  return {
    kind: 'nonexistent',
    zone: tz.zone,
    wall: normalizedWall,
    previousValid: buildCandidate(previousValidMs, tz.zone),
    nextValid: buildCandidate(nextValidMs, tz.zone),
    reasonCode: 'DST_GAP_NONEXISTENT',
  };
}

/**
 * Resolves a wall-clock time with an explicit user disambiguation choice (`earlier`, `later`, or exact offsetMinutes).
 * Fails closed on gaps, invalid zones, invalid wall dates, or mismatched offsets.
 */
export function disambiguateWallDateTime(
  wall: LocalWallDateTime,
  zone: string,
  choice: DisambiguationChoice,
): DisambiguatedInstantResult {
  const resolution = resolveWallDateTime(wall, zone);
  if (resolution.kind === 'invalid-zone') {
    return {
      ok: false,
      zone: resolution.zone,
      code: resolution.reasonCode,
      message: `Invalid or empty IANA timezone "${resolution.zone}".`,
      resolution,
    };
  }
  if (resolution.kind === 'invalid-input') {
    return {
      ok: false,
      zone: resolution.zone,
      code: 'INVALID_WALL_DATETIME',
      message: 'Local wall-clock date/time is invalid.',
      resolution,
    };
  }
  if (resolution.kind === 'nonexistent') {
    return {
      ok: false,
      zone: resolution.zone,
      code: 'DST_GAP_NONEXISTENT',
      message: `Local time ${formatWallIso(wall)} does not exist in ${resolution.zone} (DST spring-forward gap). Nearest valid instants: ${resolution.previousValid.localIso} or ${resolution.nextValid.localIso}.`,
      resolution,
    };
  }
  if (resolution.kind === 'valid') {
    if (typeof choice === 'object' && choice.offsetMinutes !== resolution.instant.offsetMinutes) {
      return {
        ok: false,
        zone: resolution.zone,
        code: 'DST_FOLD_CHOICE_MISMATCH',
        message: `Offset ${formatOffsetMinutes(choice.offsetMinutes)} does not match ${resolution.zone} offset ${resolution.instant.offsetLabel} at ${formatWallIso(wall)}.`,
        resolution,
      };
    }
    return {
      ok: true,
      zone: resolution.zone,
      instant: resolution.instant,
      disambiguation: 'unique',
      wasFold: false,
    };
  }

  // Ambiguous fold: require exact match against one of the two valid instants.
  const [earlier, later] = resolution.candidates;
  if (choice === 'earlier') {
    return {
      ok: true,
      zone: resolution.zone,
      instant: earlier,
      disambiguation: 'earlier',
      wasFold: true,
    };
  }
  if (choice === 'later') {
    return {
      ok: true,
      zone: resolution.zone,
      instant: later,
      disambiguation: 'later',
      wasFold: true,
    };
  }
  if (choice.offsetMinutes === earlier.offsetMinutes) {
    return {
      ok: true,
      zone: resolution.zone,
      instant: earlier,
      disambiguation: 'earlier',
      wasFold: true,
    };
  }
  if (choice.offsetMinutes === later.offsetMinutes) {
    return {
      ok: true,
      zone: resolution.zone,
      instant: later,
      disambiguation: 'later',
      wasFold: true,
    };
  }
  return {
    ok: false,
    zone: resolution.zone,
    code: 'DST_FOLD_CHOICE_MISMATCH',
    message: `Offset ${formatOffsetMinutes(choice.offsetMinutes)} is not valid for the DST fold at ${formatWallIso(wall)} in ${resolution.zone} (valid offsets: ${earlier.offsetLabel}, ${later.offsetLabel}).`,
    resolution,
  };
}

/**
 * Validates an ISO-8601 timestamp with explicit offset (`YYYY-MM-DDTHH:mm(:ss)?(Z|[+-]HH:MM)`)
 * against an IANA timezone and optional expected strict UTC ISO timestamp.
 * Detects invalid zones, missing/inconsistent offsets, impossible spring-forward gaps, and identifies resolved DST folds.
 */
export function validateExplicitOffsetInstant(
  localIsoWithOffset: string,
  zone: string,
  expectedUtcIso?: string,
): ExplicitOffsetValidationResult {
  const tz = validateIanaTimezone(zone);
  if (!tz.valid) {
    return {
      ok: false,
      code: tz.code,
      message: `Invalid or missing IANA timezone "${zone}".`,
    };
  }

  const trimmed = localIsoWithOffset.trim();
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{3})?)?(Z|[+-]\d{2}:\d{2})$/.exec(
      trimmed,
    );
  if (!match) {
    const looksLikeBareLocal = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(trimmed);
    return {
      ok: false,
      code: looksLikeBareLocal ? 'MISSING_EXPLICIT_OFFSET' : 'INVALID_ISO_TIMESTAMP',
      message: looksLikeBareLocal
        ? `Timestamp "${localIsoWithOffset}" is missing an explicit UTC offset.`
        : `Timestamp "${localIsoWithOffset}" is not a valid ISO-8601 instant.`,
    };
  }

  const wall: LocalWallDateTime = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: match[6] ? Number(match[6]) : 0,
  };
  const offsetMinutes = parseOffsetLabelMinutes(match[7]);
  if (!isValidWallDateTime(wall) || offsetMinutes === null) {
    return {
      ok: false,
      code: 'INVALID_ISO_TIMESTAMP',
      message: `Timestamp "${localIsoWithOffset}" contains an invalid calendar date or offset.`,
    };
  }

  const localMs = Date.parse(trimmed);
  if (!Number.isFinite(localMs)) {
    return {
      ok: false,
      code: 'INVALID_ISO_TIMESTAMP',
      message: `Timestamp "${localIsoWithOffset}" could not be parsed.`,
    };
  }

  if (expectedUtcIso !== undefined) {
    const expectedMs = parseStrictUtcMs(expectedUtcIso);
    if (!Number.isFinite(expectedMs) || expectedMs !== localMs) {
      return {
        ok: false,
        code: 'INCONSISTENT_OFFSET_OR_UTC',
        message: `Local timestamp "${localIsoWithOffset}" does not match strict UTC instant "${expectedUtcIso}".`,
      };
    }
  }

  const actualParts = utcToZonedParts(localMs, tz.zone);
  const actualOffset = offsetMinutesAt(localMs, tz.zone);
  if (
    actualParts.year !== wall.year ||
    actualParts.month !== wall.month ||
    actualParts.day !== wall.day ||
    actualParts.hour !== wall.hour ||
    actualParts.minute !== wall.minute ||
    actualParts.second !== (wall.second ?? 0) ||
    actualOffset !== offsetMinutes
  ) {
    return {
      ok: false,
      code: 'OFFSET_MISMATCH_FOR_IANA_ZONE',
      message: `Wall-clock "${localIsoWithOffset}" does not match IANA zone ${tz.zone} (actual offset ${formatOffsetMinutes(actualOffset)} at ${new Date(localMs).toISOString()}).`,
    };
  }

  const res = resolveWallDateTime(wall, tz.zone);
  const wasFold = res.kind === 'ambiguous';
  const disambiguation: 'unique' | 'earlier' | 'later' =
    res.kind === 'ambiguous'
      ? res.candidates[0].utcMs === localMs
        ? 'earlier'
        : 'later'
      : 'unique';

  return {
    ok: true,
    utcMs: localMs,
    utcIso: new Date(localMs).toISOString(),
    zone: tz.zone,
    offsetMinutes,
    offsetLabel: formatOffsetMinutes(offsetMinutes),
    localIso: buildCandidate(localMs, tz.zone).localIso,
    wasFold,
    disambiguation,
  };
}

/**
 * Returns the calendar day (`YYYY-MM-DD`) of a UTC instant when displayed in `displayZone`.
 * Replaces naive `timestamp.slice(0, 10)` UTC truncation.
 */
export function calendarDayInZone(utcMsOrIso: number | string, displayZone: string): string | null {
  if (!displayZone) return null;
  const trimmed = displayZone.trim();
  if (!trimmed) return null;
  if (trimmed === 'UTC') {
    if (typeof utcMsOrIso === 'string') {
      const ms = parseStrictUtcMs(utcMsOrIso);
      if (Number.isFinite(ms)) return utcMsOrIso.trim().slice(0, 10);
      const fallbackMs = Date.parse(utcMsOrIso);
      if (!Number.isFinite(fallbackMs)) return null;
      const d = new Date(fallbackMs);
      return formatCalendarDayIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    }
    if (!Number.isFinite(utcMsOrIso)) return null;
    const d = new Date(utcMsOrIso);
    return formatCalendarDayIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  if (!partsFormatters.has(trimmed) && !isValidIanaTimezone(trimmed)) return null;
  const ms = typeof utcMsOrIso === 'number' ? utcMsOrIso : Date.parse(utcMsOrIso);
  if (!Number.isFinite(ms)) return null;
  const p = utcToZonedParts(ms, trimmed);
  return formatCalendarDayIso(p.year, p.month, p.day);
}

/**
 * Computes the exact start instant of a local calendar day in `zone`, safely handling
 * timezones where 00:00 falls inside a DST spring-forward gap or fall-back fold.
 */
function startInstantOfZonedDay(day: string, zone: string): number | null {
  const parsed = parseCalendarDay(day);
  if (!parsed || !isValidIanaTimezone(zone)) return null;
  const res = resolveWallDateTime(
    { year: parsed.year, month: parsed.month, day: parsed.day, hour: 0, minute: 0, second: 0 },
    zone,
  );
  if (res.kind === 'valid') return res.instant.utcMs;
  if (res.kind === 'ambiguous') return res.candidates[0].utcMs; // Earlier midnight starts the 25h day
  if (res.kind === 'nonexistent') return res.nextValid.utcMs; // First valid instant of a midnight-gap day
  return null;
}

/**
 * Returns exact half-open `[startUtcMs, endUtcMs)` bounds for a local calendar day in `zone`.
 * Correctly yields 23h (1380m), 24h (1440m), 25h (1500m), 23.5h (1410m), and 24.5h (1470m) days.
 */
export function zonedDayBounds(day: string, zone: string): ZonedRangeBounds | null {
  const tz = validateIanaTimezone(zone);
  const nextDay = addCalendarDays(day, 1);
  if (!tz.valid || !nextDay) return null;
  const startUtcMs = startInstantOfZonedDay(day, tz.zone);
  const endUtcMs = startInstantOfZonedDay(nextDay, tz.zone);
  if (startUtcMs === null || endUtcMs === null || endUtcMs <= startUtcMs) return null;
  return {
    startUtcMs,
    endUtcMs,
    startUtcIso: new Date(startUtcMs).toISOString(),
    endUtcIso: new Date(endUtcMs).toISOString(),
    zone: tz.zone,
    durationMinutes: Math.round((endUtcMs - startUtcMs) / MS_PER_MINUTE),
  };
}

/**
 * Returns exact half-open `[startUtcMs, endUtcMs)` bounds for a calendar month (`month`: 1..12) in `zone`.
 */
export function zonedMonthBounds(
  year: number,
  month: number,
  zone: string,
): ZonedRangeBounds | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return null;
  const tz = validateIanaTimezone(zone);
  if (!tz.valid) return null;
  const firstDay = formatCalendarDayIso(year, month, 1);
  const nextMonthYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextFirstDay = formatCalendarDayIso(nextMonthYear, nextMonth, 1);
  const startUtcMs = startInstantOfZonedDay(firstDay, tz.zone);
  const endUtcMs = startInstantOfZonedDay(nextFirstDay, tz.zone);
  if (startUtcMs === null || endUtcMs === null || endUtcMs <= startUtcMs) return null;
  return {
    startUtcMs,
    endUtcMs,
    startUtcIso: new Date(startUtcMs).toISOString(),
    endUtcIso: new Date(endUtcMs).toISOString(),
    zone: tz.zone,
    durationMinutes: Math.round((endUtcMs - startUtcMs) / MS_PER_MINUTE),
  };
}

/**
 * Returns exact half-open `[startUtcMs, endUtcMs)` bounds for an inclusive local day range `[startDay, endDay]` in `zone`.
 */
export function zonedDaySpanBounds(
  startDay: string,
  endDay: string,
  zone: string,
): ZonedRangeBounds | null {
  const tz = validateIanaTimezone(zone);
  if (!tz.valid || !isCalendarDay(startDay) || !isCalendarDay(endDay) || startDay > endDay) {
    return null;
  }
  const dayAfterEnd = addCalendarDays(endDay, 1);
  if (!dayAfterEnd) return null;
  const startUtcMs = startInstantOfZonedDay(startDay, tz.zone);
  const endUtcMs = startInstantOfZonedDay(dayAfterEnd, tz.zone);
  if (startUtcMs === null || endUtcMs === null || endUtcMs <= startUtcMs) return null;
  return {
    startUtcMs,
    endUtcMs,
    startUtcIso: new Date(startUtcMs).toISOString(),
    endUtcIso: new Date(endUtcMs).toISOString(),
    zone: tz.zone,
    durationMinutes: Math.round((endUtcMs - startUtcMs) / MS_PER_MINUTE),
  };
}

/**
 * Evaluates a scheduling window with explicit half-open `[open, end)` semantics and bounded grace period.
 * Rejects invalid UTC timestamps, reversed windows (`open >= end`), invalid IANA zones, and invalid graceSeconds.
 */
export function evaluateSchedulingWindow(
  window: SchedulingWindowSpec,
  clockOrIso: TemporalClock | string,
): WindowEvaluationResult {
  const clockMs =
    typeof clockOrIso === 'string' ? parseStrictUtcMs(clockOrIso) : clockOrIso.nowMs();
  if (!Number.isFinite(clockMs)) {
    return {
      valid: false,
      state: 'invalid',
      reasonCode: 'INVALID_EVALUATION_CLOCK',
      effectiveEndUtcIso: null,
    };
  }
  if (!isValidIanaTimezone(window.zone)) {
    return {
      valid: false,
      state: 'invalid',
      reasonCode: 'INVALID_IANA_TIMEZONE',
      effectiveEndUtcIso: null,
    };
  }
  const openMs = parseStrictUtcMs(window.openUtcIso);
  const endMs = parseStrictUtcMs(window.endUtcIso);
  if (!Number.isFinite(openMs) || !Number.isFinite(endMs)) {
    return {
      valid: false,
      state: 'invalid',
      reasonCode: 'INVALID_UTC_WINDOW',
      effectiveEndUtcIso: null,
    };
  }
  if (openMs >= endMs) {
    return {
      valid: false,
      state: 'invalid',
      reasonCode: 'REVERSED_OR_EMPTY_WINDOW',
      effectiveEndUtcIso: null,
    };
  }
  if (!Number.isSafeInteger(window.graceSeconds) || window.graceSeconds < 0) {
    return {
      valid: false,
      state: 'invalid',
      reasonCode: 'INVALID_GRACE_SECONDS',
      effectiveEndUtcIso: null,
    };
  }
  const effectiveEndMs = window.policy === 'grace' ? endMs + window.graceSeconds * 1000 : endMs;
  const effectiveEndUtcIso = new Date(effectiveEndMs).toISOString();

  if (clockMs < openMs) {
    return {
      valid: true,
      state: 'before-open',
      reasonCode: 'WINDOW_NOT_YET_OPEN',
      effectiveEndUtcIso,
    };
  }
  if (clockMs < endMs) {
    return {
      valid: true,
      state: 'open',
      reasonCode: 'WINDOW_OPEN',
      effectiveEndUtcIso,
    };
  }
  if (window.policy === 'grace' && clockMs < effectiveEndMs) {
    return {
      valid: true,
      state: 'in-grace',
      reasonCode: 'WINDOW_IN_GRACE',
      effectiveEndUtcIso,
    };
  }
  return {
    valid: true,
    state: 'expired',
    reasonCode: 'WINDOW_EXPIRED',
    effectiveEndUtcIso,
  };
}

/**
 * Half-open `[start, end)` interval intersection (also supports instant points where `aStart === aEnd`).
 */
export function intervalsIntersect(
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number,
): boolean {
  if (
    !Number.isFinite(aStartMs) ||
    !Number.isFinite(aEndMs) ||
    !Number.isFinite(bStartMs) ||
    !Number.isFinite(bEndMs) ||
    aEndMs < aStartMs ||
    bEndMs <= bStartMs
  ) {
    return false;
  }
  if (aStartMs === aEndMs) {
    return aStartMs >= bStartMs && aStartMs < bEndMs;
  }
  return aStartMs < bEndMs && aEndMs > bStartMs;
}

/**
 * Non-mutating display conversion of a fixed UTC instant across multiple IANA zones (Local / UTC / Scheduling / Channel).
 */
export function convertInstantToZones(
  utcIso: string,
  zones: readonly string[],
): readonly ZonedDisplayConversion[] {
  const utcMs = Date.parse(utcIso);
  return zones.map((zone) => {
    const tz = validateIanaTimezone(zone);
    if (!tz.valid || !Number.isFinite(utcMs)) {
      return {
        zone,
        valid: false,
        day: null,
        localIso: null,
        offsetMinutes: null,
        offsetLabel: null,
        displayLabel: `${zone || 'Unknown'} (invalid)`,
      };
    }
    const c = buildCandidate(utcMs, tz.zone);
    const day = c.localIso.slice(0, 10);
    const hm = c.localIso.slice(11, 16);
    return {
      zone: tz.zone,
      valid: true,
      day,
      localIso: c.localIso,
      offsetMinutes: c.offsetMinutes,
      offsetLabel: c.offsetLabel,
      displayLabel: `${day} ${hm} (${tz.zone} UTC${c.offsetLabel})`,
    };
  });
}
