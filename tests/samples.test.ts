import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { event } from '~/event.config';
import { runOp, type OpName } from '~/server/dashboard.server';
import { getTicket, register } from '~/server/registration.server';
import { close, inbox } from './cloudflare';
import { actor, freshEvent, join, MARCH, ORIGIN, person, rows } from './helpers';

beforeEach(() => freshEvent({ samples: true }));
afterAll(close);

const run = (name: OpName, input: unknown = {}, writes = true) =>
  runOp(name, input, actor('organizer'), ORIGIN, writes) as Promise<Record<string, unknown>>;
const count = async (where: ReturnType<typeof sql>) =>
  (await rows<{ n: number }>(sql`select count(*) as n from registration where ${where}`))[0]!.n;

test('removing the sample people never touches a real registration', async () => {
  expect(await run('setup.samples', {}, false)).toEqual({ people: 312 });
  const taken = await rows<{ id: string; name: string; email: string }>(
    sql`select id, name, email from registration where sample = 1 and status = 'confirmed' and email is not null order by seq limit 4`
  );
  const [bySite, byHand, byCsv, edited] = taken as [typeof taken[0], typeof taken[0], typeof taken[0], typeof taken[0]];

  // Real people from every door in, 3 of them with an address a sample had.
  const plain = await join('Real Visitor', ['look-closer']);
  const same = await join('Same Address', ['look-closer'], { email: bySite.email });
  const group = await register(
    { people: [person('Group Lead'), person('Group Guest', { email: '' })], sessions: [], website: '' },
    ORIGIN
  );
  expect(group.ok).toBe(true);
  await run('people.add', { person: person('By Hand', { email: byHand.email }), sessions: [], send: false });
  const csv = await run('people.import', { csv: `Name,Email\nBy List,${byCsv.email}\nOther List,other@mail.test`, send: false });
  expect(csv).toMatchObject({ ok: true, added: 2, skipped: 0 });
  // A made-up person that somebody turned into a real one.
  expect(await run('people.save', { id: edited.id, name: 'Now Real', email: 'now.real@mail.test' })).toMatchObject({ ok: true });
  // Nobody real became a hidden copy of a sample ticket.
  expect(await count(sql`shadow_of is not null`)).toBe(0);
  // 1 real and 1 made-up person are checked in.
  for (const where of [sql`name = 'Real Visitor'`, sql`sample = 1 and status = 'confirmed'`])
    await rows(sql`insert into check_in (id, registration_id, list, door, scanned_at, received_at)
      select 'in-' || id, id, 'day:2027-05-14', 'Front door', ${MARCH}, ${MARCH} from registration where ${where} limit 1`);

  const real = sql`select id, name, email, contact_email, token, code from registration where sample = 0 order by seq`;
  const before = await rows<{ name: string }>(real);
  expect(before.map((r) => r.name).sort()).toEqual(
    ['By Hand', 'By List', 'Group Guest', 'Group Lead', 'Now Real', 'Other List', 'Real Visitor', 'Same Address'].sort()
  );
  inbox.length = 0;
  await run('setup.removeSamples');

  expect(await rows(real)).toEqual(before);
  expect(await count(sql`sample = 1`)).toBe(0);
  expect(await run('setup.samples', {}, false)).toEqual({ people: 0 });
  // Only what belongs to real people is left.
  expect(await rows(sql`select seq from choice where registration_id not in (select id from registration)`)).toEqual([]);
  expect((await rows(sql`select id from check_in`)).length).toBe(1);
  for (const token of [plain, same]) {
    const ticket = await getTicket(token);
    expect(ticket?.status).toBe('confirmed');
    expect(ticket?.sessions.map((s) => s.id)).toEqual(['look-closer']);
  }
  // A second press finds nothing to remove.
  await run('setup.removeSamples');
  expect(await rows(real)).toEqual(before);
});

test('a real person waiting behind sample people moves up and gets an email', async () => {
  const [full] = await rows<{ id: string }>(sql`
    select s.id from program_session s where s.seats is not null and s.seats <=
      (select count(*) from choice c where c.session_id = s.id and c.state = 'seat') limit 1`);
  // More made-up people, until the event is full.
  const free = event.capacity - (await count(sql`status = 'confirmed'`));
  await rows(sql`
    with recursive n(i) as (select 1 union all select i + 1 from n where i < ${free})
    insert into registration (id, group_id, token, code, name, badge_name, contact_email, ticket_type, status, diet, access, source, sample, created_at, updated_at)
    select 'extra-' || i, 'extra', 'extra-t' || i, 'extra-c' || i, 'Extra', 'Extra', 'extra@example.com', ${event.ticketTypes[0]!.id}, 'confirmed', '[]', '[]', 'site', 1, 0, 0 from n`);
  const token = await join('Waiting Visitor', [full!.id]);
  expect((await getTicket(token))?.status).toBe('waiting');
  inbox.length = 0;
  await run('setup.removeSamples');
  const ticket = await getTicket(token);
  expect(ticket?.status).toBe('confirmed');
  expect(ticket?.sessions[0]?.state).toBe('seat');
  expect(inbox.length).toBeGreaterThan(0);
  expect(inbox.every((m) => m.to === 'waiting.visitor@mail.test')).toBe(true);
});
