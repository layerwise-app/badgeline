import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { clock } from '~/server/clock';
import { runOp } from '~/server/dashboard.server';
import { allow } from '~/server/limits.server';
import {
  changeTicket,
  getGroup,
  getTicket,
  register
} from '~/server/registration.server';
import { close, inbox } from './cloudflare';
import { actor, freshEvent, join, MARCH, ORIGIN, person, rows } from './helpers';

beforeEach(() => freshEvent());
afterAll(close);

test('a ticket link opens 1 ticket and nobody else’s data', async () => {
  const ada = await join('Ada Private', ['look-closer'], { accessNote: 'ada-secret' });
  const ben = await join('Ben Private', [], { dietNote: 'ben-secret' });
  const seen = JSON.stringify(await getTicket(ada));
  expect(seen).toContain('Ada Private');
  expect(seen).not.toMatch(/ben|@|secret/i);
  expect(ada).toMatch(/^[0-9a-f]{32}$/);
  // Codes, ids, parts, and tricks open nothing.
  const [row] = await rows<{ id: string; code: string; group_id: string }>(
    sql`select id, code, group_id from registration where token = ${ben}`
  );
  expect(row!.code).not.toBe(ben);
  for (const wrong of [row!.code, row!.id, row!.group_id, ada.slice(0, 31), `${ada}0`, ada.toUpperCase() + '%', '', "' or 1=1 --"])
    expect(await getTicket(wrong)).toBeNull();
  // Changing with 1 link leaves the other ticket alone.
  await changeTicket(ada, { name: 'Ada Changed', sessions: [] }, ORIGIN);
  expect((await getTicket(ben))!.name).toBe('Ben Private');
});

test('new and known addresses get the same answer', async () => {
  const first = await join('Known Person', ['look-closer']);
  inbox.length = 0;
  const form = (email: string) => ({
    people: [person('Curious Visitor', { email })],
    sessions: ['look-closer', 'everything-here-is-alive'],
    website: ''
  });
  const fresh = await register(form('new.person@mail.test'), ORIGIN);
  const known = await register(form('Known.Person@mail.test '), ORIGIN);
  const shape = (r: typeof fresh) => JSON.stringify(r).replace(/[0-9a-f]{32}/, 'TOKEN');
  expect(shape(known)).toBe(shape(fresh));

  const tokenOf = (r: typeof fresh) => (r.ok ? /[0-9a-f]{32}/.exec(r.next)![0] : '');
  const strip = async (r: typeof fresh) => ({ ...(await getTicket(tokenOf(r)))!, code: '' });
  expect(await strip(known)).toEqual(await strip(fresh));

  // The address gets the first ticket, and the visitor sees no trace of it.
  const mail = inbox.find((m) => m.to === 'known.person@mail.test')!;
  expect(mail.text).toContain(`/ticket/${first}`);
  expect(mail.text).not.toContain(tokenOf(known));
  // Nothing counts twice, and the dashboard shows 1 person.
  const list = (await runOp('people.list', {}, actor('owner'), ORIGIN, false)) as {
    people: { name: string }[];
  };
  expect(list.people.map((p) => p.name).sort()).toEqual(['Curious Visitor', 'Known Person']);
  // Its code still opens the door, as the first ticket.
  const door = (await runOp('door.list', { list: 'day:2027-05-14' }, actor('door'), ORIGIN, false)) as {
    people: { name: string; codes: string[] }[];
  };
  const shadow = (await getTicket(tokenOf(known)))!;
  expect(door.people.find((p) => p.codes.includes(shadow.code))!.name).toBe('Known Person');
});

test('a group of 5 gets 5 tickets, and a hidden field stops scripts', async () => {
  const people = ['A One', 'B Two', 'C Three', 'D Four', 'E Five'].map((n, i) =>
    person(n, i ? { email: '' } : {})
  );
  const result = await register({ people, sessions: [], website: '' }, ORIGIN);
  const group = await getGroup(result.ok ? result.next.split('/').pop()! : '');
  expect(new Set(group!.map((g) => g.token)).size).toBe(5);
  expect(inbox).toHaveLength(1);
  for (const g of group!) expect(inbox[0]!.text).toContain(g.token);
  const before = (await rows<{ n: number }>(sql`select count(*) as n from registration`))[0]!.n;
  await register({ people: [person('Bot')], sessions: [], website: 'http://spam.test' }, ORIGIN);
  expect((await rows<{ n: number }>(sql`select count(*) as n from registration`))[0]!.n).toBe(before);
  expect((await register({ people: [...people, person('F Six')], sessions: [], website: '' }, ORIGIN)).ok).toBe(false);
});

test('visitors are limited without storing their address', async () => {
  const results: boolean[] = [];
  for (let i = 0; i < 5; i++) results.push(await allow('203.0.113.9', 'register', 3, 10));
  expect(results).toEqual([true, true, true, false, false]);
  expect(await allow('203.0.113.10', 'register', 3, 10)).toBe(true);
  expect(JSON.stringify(await rows(sql`select * from rate_limit`))).not.toContain('203.0.113');
  clock.now = () => MARCH + 11 * 60_000;
  expect(await allow('203.0.113.9', 'register', 3, 10)).toBe(true);
});

