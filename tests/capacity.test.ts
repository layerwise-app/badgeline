import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { db } from '~/db';
import { event } from '~/event.config';
import { cancelTicket, getTicket, giveBack } from '~/server/registration.server';
import { close, inbox } from './cloudflare';
import { freshEvent, join, ORIGIN, rows } from './helpers';

const WORKSHOP = 'look-closer';
beforeEach(() => freshEvent());
afterAll(close);

const names = Array.from({ length: 30 }, (_, i) => `Racer ${i + 1}`);

test('30 people race for the last seat of a workshop: 1 gets it', async () => {
  await db.run(sql`update program_session set seats = 1 where id = ${WORKSHOP}`);
  const tokens = await Promise.all(names.map((n) => join(n, [WORKSHOP])));
  const tickets = await Promise.all(tokens.map((t) => getTicket(t)));
  const states = tickets.map((t) => t!.sessions[0]!.state);
  expect(states.filter((s) => s === 'seat')).toHaveLength(1);
  expect(states.filter((s) => s === 'waiting')).toHaveLength(29);
  // Everyone has their own place in line.
  const lines = tickets.flatMap((t) => t!.sessions[0]!.line ?? []);
  expect([...lines].sort((a, b) => a - b)).toEqual(Array.from({ length: 29 }, (_, i) => i + 1));
});

test('30 people race for the last place of the event: 1 gets it', async () => {
  await db.run(sql`insert into registration (id, group_id, token, code, name, badge_name, contact_email, ticket_type, status, diet, access, created_at, updated_at)
    select 'fill-' || value, 'g', 't' || value, 'c' || value, 'Fill', 'Fill', 'fill@mail.test', 'regular', 'confirmed', '[]', '[]', 0, 0
    from json_each(${JSON.stringify(Array.from({ length: event.capacity - 1 }, (_, i) => i))})`);
  const tokens = await Promise.all(names.map((n) => join(n)));
  const tickets = await Promise.all(tokens.map((t) => getTicket(t)));
  expect(tickets.filter((t) => t!.status === 'confirmed')).toHaveLength(1);
  expect(tickets.filter((t) => t!.status === 'waiting')).toHaveLength(29);
  const [count] = await rows<{ n: number }>(sql`select count(*) as n from registration where status = 'confirmed'`);
  expect(count!.n).toBe(event.capacity);
});

test('a canceled seat goes to the first in line, once, with 1 email', async () => {
  await db.run(sql`update program_session set seats = 2 where id = ${WORKSHOP}`);
  const a = await join('Seat A', [WORKSHOP]);
  const b = await join('Seat B', [WORKSHOP]);
  const first = await join('Line First', [WORKSHOP]);
  const second = await join('Line Second', [WORKSHOP]);
  inbox.length = 0;
  // The same cancellation arrives 5 times at once.
  await Promise.all(Array.from({ length: 5 }, () => cancelTicket(a, ORIGIN)));
  const state = async (t: string) => (await getTicket(t))!.sessions[0]?.state;
  expect(await state(first)).toBe('seat');
  expect(await state(second)).toBe('waiting');
  expect(await state(b)).toBe('seat');
  const seatMails = inbox.filter((m) => m.subject.startsWith('You have a seat'));
  expect(seatMails.map((m) => m.to)).toEqual(['line.first@mail.test']);
  // The link in that email gives the seat back, and it moves on.
  expect(seatMails[0]!.text).toContain(`/ticket/${first}?back=${WORKSHOP}`);
  await Promise.all([1, 2, 3].map(() => giveBack(first, WORKSHOP, ORIGIN)));
  expect(await state(first)).toBeUndefined();
  expect(await state(second)).toBe('seat');
  const [taken] = await rows<{ n: number }>(sql`select count(*) as n from choice where session_id = ${WORKSHOP} and state = 'seat'`);
  expect(taken!.n).toBe(2);
});

test('a place at the event goes to the first in line, and their workshop wish with it', async () => {
  await db.run(sql`insert into registration (id, group_id, token, code, name, badge_name, contact_email, ticket_type, status, diet, access, created_at, updated_at)
    select 'fill-' || value, 'g', 't' || value, 'c' || value, 'Fill', 'Fill', 'fill@mail.test', 'regular', 'confirmed', '[]', '[]', 0, 0
    from json_each(${JSON.stringify(Array.from({ length: event.capacity - 1 }, (_, i) => i))})`);
  const last = await join('Last In');
  const first = await join('Wait First', [WORKSHOP]);
  const second = await join('Wait Second');
  expect((await getTicket(first))!.place).toBe(1);
  expect((await getTicket(first))!.sessions[0]!.state).toBe('waiting');
  await cancelTicket(last, ORIGIN);
  expect(await getTicket(first)).toMatchObject({ status: 'confirmed', sessions: [{ state: 'seat' }] });
  expect(await getTicket(second)).toMatchObject({ status: 'waiting', place: 1 });
});
