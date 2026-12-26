import type { KindId, LevelId, TopicId } from '~/content/types';
import { event, roomById } from '~/event.config';
import { localDate } from './time';

/** A session as the program shows it. */
export type SessionCard = {
  id: string;
  kind: KindId;
  title: string;
  summary: string;
  topic: TopicId | null;
  level: LevelId;
  room: string;
  startsAt: number;
  endsAt: number;
  /** Null when anyone with a ticket can walk in. */
  seats: number | null;
  /** Only told when fewer than 10 remain. */
  left: number | null;
  full: boolean;
  photo: string;
  speakers: { id: string; name: string }[];
};
export type SessionDetail = SessionCard & {
  description: string;
  link: string;
  linkLabel: string;
};
export type SpeakerCard = {
  id: string;
  name: string;
  role: string;
  place: string;
  photo: string;
  photoAlt: string;
};

type Span = { startsAt: number; endsAt: number };
export const overlaps = (a: Span, b: Span) =>
  a.startsAt < b.endsAt && b.startsAt < a.endsAt;

export const minutes = (s: Span) => Math.round((s.endsAt - s.startsAt) / 60_000);

export const byTime = (a: SessionCard, b: SessionCard) =>
  a.startsAt - b.startsAt ||
  event.rooms.findIndex((r) => r.id === a.room) -
    event.rooms.findIndex((r) => r.id === b.room);

/**
 * Sessions that overlap in 1 room stand side by side. Gives each its place
 * from the left, and how many share the column at that time.
 */
export function lanes(sessions: (Span & { id: string; room: string })[]) {
  const places = new Map<string, { lane: number; of: number }>();
  for (const room of new Set(sessions.map((s) => s.room))) {
    const list = sessions
      .filter((s) => s.room === room)
      .sort((a, b) => a.startsAt - b.startsAt || b.endsAt - a.endsAt || (a.id < b.id ? -1 : 1));
    let group: typeof list = [];
    let ends: number[] = [];
    const close = () => {
      for (const s of group) places.get(s.id)!.of = ends.length;
      group = [];
      ends = [];
    };
    for (const s of list) {
      if (ends.every((end) => end <= s.startsAt)) close();
      const free = ends.findIndex((end) => end <= s.startsAt);
      const lane = free < 0 ? ends.length : free;
      ends[lane] = s.endsAt;
      places.set(s.id, { lane, of: 1 });
      group.push(s);
    }
    close();
  }
  return places;
}

/** Chosen sessions that happen at the same time as this one. */
export const clashesWith = (s: SessionCard, chosen: SessionCard[]) =>
  chosen.filter((c) => c.id !== s.id && overlaps(c, s));

/** Every pair of chosen sessions that overlap. */
export function clashPairs<T extends Span & { id: string }>(chosen: T[]) {
  const pairs: [T, T][] = [];
  for (let i = 0; i < chosen.length; i++)
    for (let j = i + 1; j < chosen.length; j++)
      if (overlaps(chosen[i]!, chosen[j]!)) pairs.push([chosen[i]!, chosen[j]!]);
  return pairs;
}

/** Sessions on the same topic that fit around everything else chosen. */
export function otherTimes(
  s: SessionCard,
  all: SessionCard[],
  chosen: SessionCard[]
) {
  const rest = chosen.filter((c) => c.id !== s.id);
  return all
    .filter(
      (o) =>
        o.id !== s.id &&
        o.topic !== null &&
        o.topic === s.topic &&
        !rest.some((c) => c.id === o.id || overlaps(c, o)) &&
        !overlaps(o, s)
    )
    .sort(
      (a, b) =>
        Number(a.full) - Number(b.full) ||
        Number(b.kind === s.kind) - Number(a.kind === s.kind) ||
        a.startsAt - b.startsAt
    );
}

export type Problem = {
  kind: 'speaker' | 'room' | 'walk';
  text: string;
  sessions: [string, string];
};

type Placed = Span & {
  id: string;
  title: string;
  kind: string;
  room: string;
  speakers: { id: string; name: string }[];
};

/** Minutes a speaker needs between 2 rooms, and a room between 2 sessions. */
export const WALK = 15;

/**
 * Everything that makes a program impossible: a speaker or a room in 2 places
 * at once, and changes with less than 15 minutes.
 */
export function programProblems(sessions: Placed[]) {
  const problems: Problem[] = [];
  const list = [...sessions].sort((a, b) => a.startsAt - b.startsAt);
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i]!;
      const b = list[j]!;
      const gap = (b.startsAt - a.endsAt) / 60_000;
      if (gap >= WALK) continue;
      const pair: [string, string] = [a.id, b.id];
      const clash = overlaps(a, b);
      const where = roomById(a.room)?.name ?? a.room;
      if (a.room === b.room && a.kind !== 'break' && b.kind !== 'break') {
        problems.push({
          kind: clash ? 'room' : 'walk',
          sessions: pair,
          text: clash
            ? `${where} is used twice: “${a.title}” and “${b.title}”.`
            : `${gap ? `Only ${gap} minutes` : 'No time to change over'} in ${where} between “${a.title}” and “${b.title}”.`
        });
      } else if (a.room === b.room && clash) {
        problems.push({
          kind: 'room',
          sessions: pair,
          text: `${where} is used twice: “${a.title}” and “${b.title}”.`
        });
      }
      for (const s of a.speakers) {
        if (!b.speakers.some((o) => o.id === s.id)) continue;
        problems.push({
          kind: clash ? 'speaker' : 'walk',
          sessions: pair,
          text: clash
            ? `${s.name} is in 2 places at once: “${a.title}” and “${b.title}”.`
            : `${s.name} has ${gap ? `only ${gap} minutes` : 'no time'} between “${a.title}” and “${b.title}”.`
        });
      }
    }
  }
  return problems;
}

export const dayOf = (s: Span) => localDate(s.startsAt);

/** What is on at this moment and what comes next, 1 per room. */
export function nowAndNext(sessions: SessionCard[], at: number) {
  const now = sessions.filter((s) => s.startsAt <= at && at < s.endsAt).sort(byTime);
  const later = sessions.filter((s) => s.startsAt > at).sort(byTime);
  const first = later[0];
  const next = first
    ? later.filter(
        (s) => dayOf(s) === dayOf(first) && s.startsAt - first.startsAt <= 30 * 60_000
      )
    : [];
  return { now, next };
}
