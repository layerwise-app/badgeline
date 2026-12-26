import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { codeFrom, findByCode, judge, type DoorList, type Scan } from '~/lib/door';
import { runOp } from '~/server/dashboard.server';
import { clock } from '~/server/clock';
import { cancelTicket, getTicket } from '~/server/registration.server';
import { close } from './cloudflare';
import { actor, freshEvent, join, MARCH, ORIGIN, rows } from './helpers';

beforeEach(() => freshEvent());
afterAll(close);

const FRIDAY = 'day:2027-05-14';
const list = (name = FRIDAY) =>
  runOp('door.list', { list: name }, actor('door'), ORIGIN, false) as Promise<DoorList>;
const sync = (scans: Scan[], name = FRIDAY) =>
  runOp('door.sync', { list: name, scans }, actor('door'), ORIGIN, true) as Promise<{
    checkIns: DoorList['checkIns'];
  }>;

test.each([
  ['the first door syncs first', false],
  ['the second door syncs first', true]
])('the same ticket at 2 offline doors: %s', async (_, reversed) => {
  const token = await join('Twice Scanned');
  const code = (await getTicket(token))!.code;
  // Both phones load the list and lose the connection.
  const [front, yard] = [await list(), await list()];
  const id = findByCode(front.people, code)!.id;
  expect(judge(front, findByCode(front.people, code)).result).toBe('welcome');
  expect(judge(yard, findByCode(yard.people, code)).result).toBe('welcome');
  const early: Scan = { id: 'scan-front', registrationId: id, list: FRIDAY, door: 'Front door', scannedAt: MARCH - 60_000, undone: false };
  const late: Scan = { id: 'scan-yard', registrationId: id, list: FRIDAY, door: 'Yard door', scannedAt: MARCH - 30_000, undone: false };
  const order = reversed ? [late, early] : [early, late];
  await sync([order[0]!]);
  const { checkIns } = await sync([order[1]!]);
  // The first time wins in both orders, and the other phone can say so.
  expect(checkIns[id]).toEqual({ scan: 'scan-front', at: MARCH - 60_000, door: 'Front door' });
  const verdict = judge({ list: FRIDAY, checkIns }, findByCode(yard.people, code));
  expect(verdict).toMatchObject({ result: 'already', checkIn: { door: 'Front door' } });
  // Sending everything again changes nothing.
  await sync([early, late]);
  expect((await rows<{ n: number }>(sql`select count(*) as n from check_in`))[0]!.n).toBe(2);
  // The dashboard sees this person once.
  const { people } = (await runOp('people.list', {}, actor('owner'), ORIGIN, false)) as {
    people: { checkIns: unknown[] }[];
  };
  expect(people[0]!.checkIns).toEqual([{ list: FRIDAY, at: MARCH - 60_000, door: 'Front door' }]);
});

test('undo sticks, even when the scan arrives after it', async () => {
  await join('Undone Guest');
  const { people } = await list();
  const scan: Scan = { id: 'u1', registrationId: people[0]!.id, list: FRIDAY, door: 'Front door', scannedAt: MARCH, undone: true };
  await sync([scan]);
  expect((await sync([{ ...scan, undone: false }])).checkIns).toEqual({});
});

test('4 results: welcome, already in, wrong day or canceled, not found', async () => {
  const ok = await join('Good Guest', ['look-closer']);
  const gone = await join('Gone Guest');
  await cancelTicket(gone, ORIGIN);
  const code = async (t: string) => (await getTicket(t))!.code;
  const day = await list();
  const at = async (l: DoorList, t: string) => judge(l, findByCode(l.people, await code(t))).result;
  expect(await at(day, ok)).toBe('welcome');
  expect(await at(day, gone)).toBe('wrong');
  expect(judge(day, findByCode(day.people, 'f'.repeat(32))).result).toBe('unknown');
  const person = findByCode(day.people, await code(ok))!;
  const { checkIns } = await sync([{ id: 'x', registrationId: person.id, list: FRIDAY, door: 'Front door', scannedAt: MARCH, undone: false }]);
  expect(judge({ ...day, checkIns }, person).result).toBe('already');
  // Saturday and the workshops keep their own lists.
  expect(await at(await list('day:2027-05-15'), ok)).toBe('welcome');
  expect(await at(await list('session:look-closer'), ok)).toBe('welcome');
  expect(await at(await list('session:miso-for-december'), ok)).toBe('wrong');
});

test('a phone with a fast clock can’t check in tomorrow', async () => {
  await join('Early Bird');
  const { people } = await list();
  clock.now = () => MARCH;
  const { checkIns } = await sync([{ id: 'f', registrationId: people[0]!.id, list: FRIDAY, door: 'Front door', scannedAt: MARCH + 9e8, undone: false }]);
  expect(checkIns[people[0]!.id]!.at).toBe(MARCH);
});

test('the code is a random value and nothing else', async () => {
  const token = await join('Plain Code');
  const { code } = (await getTicket(token))!;
  expect(code).toMatch(/^[0-9a-f]{32}$/);
  expect(codeFrom(` ${code.toUpperCase()}\n`)).toBe(code);
  expect(codeFrom('https://example.com')).toBe('');
});
