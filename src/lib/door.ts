import { event, ticketTypeById } from '~/event.config';
import { longDate } from './time';

/** A person on the door list. There is no email address in here on purpose. */
export type DoorPerson = {
  id: string;
  /** Usually 1. A 2nd form sent with the same address adds its code. */
  codes: string[];
  name: string;
  type: string;
  access: string[];
  accessNote: string;
  status: 'confirmed' | 'waiting' | 'canceled';
  /** On a workshop's list: whether this person holds a seat in it. */
  seat: boolean;
};
export type DoorCheckIn = {
  /** Id of the scan that counts. */
  scan: string;
  at: number;
  door: string;
};
export type DoorList = {
  /** `day:2027-05-14` or `session:<id>`. */
  list: string;
  title: string;
  people: DoorPerson[];
  checkIns: Record<string, DoorCheckIn>;
  /** The server's clock when it made the list. */
  at: number;
};
export type Scan = {
  id: string;
  registrationId: string;
  list: string;
  door: string;
  scannedAt: number;
  undone: boolean;
};

export type Verdict =
  | { result: 'welcome'; person: DoorPerson }
  | { result: 'already'; person: DoorPerson; checkIn: DoorCheckIn }
  | { result: 'wrong'; person: DoorPerson; reason: string }
  | { result: 'unknown' };

export const listDay = (list: string) =>
  list.startsWith('day:') ? list.slice(4) : null;

/** Which of the 4 results a person gets. Works without a connection. */
export function judge(
  list: Pick<DoorList, 'list' | 'checkIns'>,
  person: DoorPerson | undefined
): Verdict {
  if (!person) return { result: 'unknown' };
  if (person.status === 'canceled')
    return { result: 'wrong', person, reason: 'This ticket was canceled.' };
  if (person.status === 'waiting')
    return {
      result: 'wrong',
      person,
      reason: 'Still on the waiting list for the event.'
    };
  const day = listDay(list.list);
  const days = ticketTypeById(person.type)?.days;
  if (day && days && !days.includes(day))
    return {
      result: 'wrong',
      person,
      reason: `This ticket is for ${days.map((d) => longDate(d, false)).join(' and ')}.`
    };
  if (!day && !person.seat)
    return { result: 'wrong', person, reason: 'No seat in this workshop.' };
  const checkIn = list.checkIns[person.id];
  if (checkIn) return { result: 'already', person, checkIn };
  return { result: 'welcome', person };
}

/** A code can arrive as the bare value or inside a link. */
export const codeFrom = (text: string) =>
  /[0-9a-f]{32}/i.exec(text)?.[0].toLowerCase() ?? '';

export const findByCode = (people: DoorPerson[], code: string) =>
  code ? people.find((p) => p.codes.includes(code)) : undefined;

export const plain = (text: string) =>
  text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

export function findByName(people: DoorPerson[], query: string) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return people.filter((p) => {
    const name = plain(p.name);
    return words.every((w) => name.includes(w));
  });
}

/**
 * The scan that counts for each person: the earliest that wasn't undone. The
 * id breaks a tie, so every phone and the server always agree.
 */
export function winners(
  scans: Pick<Scan, 'id' | 'registrationId' | 'door' | 'scannedAt' | 'undone'>[]
) {
  const out: Record<string, DoorCheckIn> = {};
  for (const s of scans) {
    if (s.undone) continue;
    const best = out[s.registrationId];
    if (
      !best ||
      s.scannedAt < best.at ||
      (s.scannedAt === best.at && s.id < best.scan)
    )
      out[s.registrationId] = { scan: s.id, at: s.scannedAt, door: s.door };
  }
  return out;
}

export const accessLabels = (ids: string[]) => {
  const options = event.questions.find((q) => q.id === 'access')?.options ?? [];
  return ids.map((id) => options.find((o) => o.id === id)?.label ?? id);
};
