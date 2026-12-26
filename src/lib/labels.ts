import { levels, topics } from '~/content/types';
import { event, roomById, type ColorName } from '~/event.config';
import type { SessionCard } from './program';
import { localDate } from './time';

export const topicName = (id: string | null) =>
  topics.find((t) => t.id === id)?.name ?? '';
export const levelName = (id: string) =>
  levels.find((l) => l.id === id)?.name ?? '';
export const roomName = (id: string) => roomById(id)?.name ?? id;
export const roomColor = (id: string): ColorName => roomById(id)?.color ?? 'milk';
export const dayFor = (at: number) =>
  event.days.find((d) => d.date === localDate(at)) ?? event.days[0]!;
/** Color of the day, on every page a session shows up. */
export const dayColor = (at: number): ColorName => dayFor(at).ground;

export const seatsText = (s: Pick<SessionCard, 'seats' | 'left' | 'full'>) => {
  if (s.seats === null) return 'Open to everyone';
  if (s.full)
    return event.parts.waitingLists ? 'Full, waiting list open' : 'Full';
  if (s.left !== null) return `${s.left} ${s.left === 1 ? 'seat' : 'seats'} left`;
  return `${s.seats} seats`;
};
export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;
