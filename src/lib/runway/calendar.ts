import {
  MS_PER_MINUTE,
  resolveWallDateTime,
  utcMinuteToZonedWallMinute,
} from '../calendar/time.ts';
import { DAY, MIN, iso, type Calendar } from './models.ts';

export function wallInstant(wall: number, zone: string) {
  if (zone === 'UTC') return wall;
  const d = new Date(wall * MIN);
  const res = resolveWallDateTime(
    {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      second: 0,
    },
    zone,
  );
  if (res.kind === 'invalid-zone') {
    throw new RangeError('Invalid time zone specified: ' + zone);
  }
  if (res.kind !== 'valid') {
    throw Error(
      'Ambiguous or nonexistent shift boundary in ' +
        zone +
        ' at ' +
        iso(wall).slice(0, 16) +
        '. Supply a calendar exception.',
    );
  }
  // Confirm whole-minute round-trip consistency via shared kernel helper
  const minute = Math.round(res.instant.utcMs / MS_PER_MINUTE);
  if (utcMinuteToZonedWallMinute(minute, zone) !== wall) {
    throw Error(
      'Ambiguous or nonexistent shift boundary in ' +
        zone +
        ' at ' +
        iso(wall).slice(0, 16) +
        '. Supply a calendar exception.',
    );
  }
  return minute;
}
export function lower(lo: number, hi: number, test: (n: number) => boolean) {
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (test(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
export class WorkingTime {
  spans: { a: number; b: number; offset: number }[] = [];
  total = 0;
  constructor(publicSpec: Calendar, anchor: number) {
    const { zone, weekdays, windows, exceptions } = publicSpec;
    if (
      !weekdays.length ||
      weekdays.some((x) => !Number.isInteger(x) || x < 0 || x > 6) ||
      !windows.length
    )
      throw Error('Define working weekdays and shifts for ' + publicSpec.id);
    for (const dayWindows of [windows, ...Object.values(exceptions)])
      for (const [a, b] of dayWindows)
        if (
          !Number.isInteger(a) ||
          !Number.isInteger(b) ||
          a < 0 ||
          a >= DAY ||
          b <= a ||
          b > a + DAY
        )
          throw Error('Invalid shift window in ' + publicSpec.id);
    const base = Math.floor(anchor / DAY) * DAY;
    for (let date = base - 370 * DAY; date <= base + 735 * DAY; date += DAY) {
      const key = iso(date).slice(0, 10);
      const shifts =
        exceptions[key] ?? (weekdays.includes(new Date(date * MIN).getUTCDay()) ? windows : []);
      for (const [start, end] of [...shifts].sort((a, b) => a[0] - b[0])) {
        const a = wallInstant(date + start, zone),
          b = wallInstant(date + end, zone);
        if (b <= a || (this.spans.at(-1)?.b ?? -Infinity) > a)
          throw Error('Overlapping or invalid calendar shifts in ' + publicSpec.id);
        this.spans.push({ a, b, offset: this.total });
        this.total += b - a;
      }
    }
    if (!this.total) throw Error('Calendar contains no working time.');
  }
  index(t: number) {
    const spans = this.spans;
    if (t < spans[0].a || t > spans.at(-1)!.b)
      throw Error('Date exceeds the local scheduling horizon.');
    const i = lower(0, spans.length, (j) => spans[j].b >= t);
    const s = spans[i];
    return s.offset + Math.max(0, t - s.a);
  }
  at(k: number, end = false) {
    if (
      !Number.isInteger(k) ||
      k < 0 ||
      k > this.total ||
      (!end && k === this.total) ||
      (end && k === 0)
    )
      throw Error('Schedule exceeds the working calendar horizon.');
    const i = lower(
      0,
      this.spans.length,
      (j) => this.spans[j].offset + this.spans[j].b - this.spans[j].a >= (end ? k : k + 1),
    );
    const s = this.spans[i];
    return s.a + k - s.offset;
  }
  shift(t: number, minutes: number) {
    return minutes === 0 ? t : this.at(this.index(t) + minutes, minutes > 0);
  }
  slices(a: number, b: number) {
    const start = lower(0, this.spans.length, (j) => this.spans[j].b > a);
    const list: { a: number; b: number }[] = [];
    for (let j = start; j < this.spans.length && this.spans[j].a < b; j++) {
      const s = this.spans[j];
      list.push({ a: Math.max(a, s.a), b: Math.min(b, s.b) });
    }
    return list;
  }
}
const cache = new Map<string, WorkingTime>();
export function calendar(specs: Calendar[], id: string, anchor: number) {
  const spec = specs.find((s) => s.id === id);
  if (!spec) throw Error('Missing calendar ' + id);
  const key = JSON.stringify([spec, Math.floor(anchor / DAY)]);
  let value = cache.get(key);
  if (!value) {
    value = new WorkingTime(spec, anchor);
    if (cache.size >= 24) cache.delete(cache.keys().next().value!);
    cache.set(key, value);
  }
  return value;
}
