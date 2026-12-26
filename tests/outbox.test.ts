import { afterAll, beforeEach, expect, test } from 'vitest';
import { clock } from '~/server/clock';
import { runOp } from '~/server/dashboard.server';
import { getTicket } from '~/server/registration.server';
import { close, inbox, mailbox } from './cloudflare';
import { actor, freshEvent, join, MARCH, ORIGIN } from './helpers';

beforeEach(() => freshEvent());
afterAll(close);

test('a ticket is saved when the email fails, and waits in the outbox', async () => {
  mailbox.error = { code: 'send_failed', message: 'Down' };
  const token = await join('Patient Person');
  expect((await getTicket(token))!.status).toBe('confirmed');
  expect(inbox).toHaveLength(0);
  mailbox.error = null;
  await runOp('messages.continue', {}, actor('organizer'), ORIGIN, true);
  expect(inbox.map((m) => m.to)).toEqual(['patient.person@mail.test']);
});

test('at most 100 emails a day, tickets first, and announcements leave room', async () => {
  for (let i = 0; i < 90; i++) await join(`Guest Number ${i}`);
  expect(inbox).toHaveLength(90);
  const send = { audience: 'all', subject: 'Before the day', body: 'Hello {name}' };
  await runOp('messages.send', send, actor('owner'), ORIGIN, true);
  expect(inbox).toHaveLength(90);
  for (let i = 0; i < 15; i++) await join(`Late Guest ${i}`);
  expect(inbox).toHaveLength(100);
  // Tomorrow: the 5 late tickets go before the announcement.
  clock.now = () => MARCH + 86_400_000;
  await runOp('messages.continue', {}, actor('owner'), ORIGIN, true);
  expect(inbox.slice(100, 105).every((m) => m.subject.startsWith('Your ticket'))).toBe(true);
  expect(inbox[105]!.subject).toBe('Before the day');
  for (let i = 0; i < 8; i++) await runOp('messages.continue', {}, actor('owner'), ORIGIN, true);
  expect(inbox).toHaveLength(180);
});

