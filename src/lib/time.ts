import { event } from '~/event.config';

// Times are stored as UTC milliseconds and always shown in the event's zone.

const parts = new Map<string, Intl.DateTimeFormat>();
function partsFor(zone: string) {
  let format = parts.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    parts.set(zone, format);
  }
  return format;
}

function wallClock(at: number, zone: string) {
  const out: Record<string, number> = {};
  for (const { type, value } of partsFor(zone).formatToParts(at)) {
    if (type !== 'literal') out[type] = Number(value);
  }
  return out as Record<
    'year' | 'month' | 'day' | 'hour' | 'minute' | 'second',
    number
  >;
}

/** How far the zone is ahead of UTC at that moment, in milliseconds. */
export function zoneOffset(at: number, zone: string = event.timeZone) {
  const w = wallClock(at, zone);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - Math.floor(at / 1000) * 1000;
}

/** `2027-05-14` and `09:15` at the venue, as UTC milliseconds. */
export function toUtc(date: string, time: string, zone: string = event.timeZone) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const wall = Date.UTC(y!, m! - 1, d!, hh!, mm!);
  // The offset can differ on both sides of a clock change, so look twice.
  const first = wall - zoneOffset(wall, zone);
  return wall - zoneOffset(first, zone);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local date at the venue, like `2027-05-14`. */
export function localDate(at: number, zone: string = event.timeZone) {
  const w = wallClock(at, zone);
  return `${w.year}-${pad(w.month)}-${pad(w.day)}`;
}

/** Local time at the venue in 24 hours, like `09:15`. */
export function localTime(at: number, zone: string = event.timeZone) {
  const w = wallClock(at, zone);
  return `${pad(w.hour)}:${pad(w.minute)}`;
}

/** Minutes since midnight at the venue. */
export function minuteOfDay(at: number, zone: string = event.timeZone) {
  const w = wallClock(at, zone);
  return w.hour * 60 + w.minute;
}

/** `9:15 a.m.`, or `9:15` without the half of the day. */
export function clock(at: number, half = true, zone: string = event.timeZone) {
  const w = wallClock(at, zone);
  const time = `${w.hour % 12 || 12}:${pad(w.minute)}`;
  return half ? `${time} ${w.hour < 12 ? 'a.m.' : 'p.m.'}` : time;
}

/** `10:20–11:00 a.m.` or `11:20 a.m.–12:00 p.m.` */
export function clockRange(from: number, to: number, zone: string = event.timeZone) {
  const same = wallClock(from, zone).hour < 12 === wallClock(to, zone).hour < 12;
  return `${clock(from, !same, zone)}–${clock(to, true, zone)}`;
}

const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

/** `May 14, 2027`, or `May 14` when `year` is off. */
export function longDate(date: string, year = true) {
  const [y, m, d] = date.split('-').map(Number);
  return `${months[m! - 1]} ${d}${year ? `, ${y}` : ''}`;
}

/** `May 14, 2027, 9:15 a.m.` */
export const dateAndTime = (at: number) =>
  `${longDate(localDate(at))}, ${clock(at)}`;

const firstDay = event.days[0]!;
const lastDay = event.days[event.days.length - 1]!;

export const eventStart = toUtc(firstDay.date, firstDay.opens);
export const eventEnd = toUtc(lastDay.date, lastDay.closes);

/** `May 14 and 15, 2027`, `May 14 to 16, 2027`, or `April 30 to May 1, 2027`. */
export const eventDates = (() => {
  if (event.days.length === 1) return longDate(firstDay.date);
  const [y1, m1] = firstDay.date.split('-');
  const [y2, m2, d2] = lastDay.date.split('-');
  const link = event.days.length === 2 ? 'and' : 'to';
  if (y1 !== y2) return `${longDate(firstDay.date)} ${link} ${longDate(lastDay.date)}`;
  if (m1 !== m2) return `${longDate(firstDay.date, false)} ${link} ${longDate(lastDay.date)}`;
  return `${longDate(firstDay.date, false)} ${link} ${Number(d2)}, ${y2}`;
})();

export type Phase = 'before' | 'during' | 'after';
export function phaseAt(at: number): Phase {
  if (at < eventStart) return 'before';
  return at <= eventEnd ? 'during' : 'after';
}

/** Door staff keep their access until the day after the event has ended. */
export const doorAccessEnds = (() => {
  const next = new Date(toUtc(lastDay.date, '12:00') + 2 * 86_400_000);
  return toUtc(localDate(next.getTime()), '00:00');
})();

/**
 * What to tell a visitor whose clock differs from the venue's, or null when it
 * is the same at that moment.
 */
export function visitorZoneNote(at: number, visitorZone: string) {
  if (zoneOffset(at, visitorZone) === zoneOffset(at)) return null;
  const city = visitorZone.split('/').pop()!.replaceAll('_', ' ');
  const sameDay = localDate(at, visitorZone) === localDate(at);
  const there = `${clock(at, true, visitorZone)}${sameDay ? '' : ` on ${longDate(localDate(at, visitorZone), false)}`}`;
  return { city, there, here: clock(at) };
}
