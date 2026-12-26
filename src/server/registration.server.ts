import { and, eq, inArray, isNull, ne, sql, type SQL } from 'drizzle-orm';
import { db } from '~/db';
import { choice, programSession, registration } from '~/db/schema';
import { event, roomById } from '~/event.config';
import {
  checkRegistration,
  type FormErrors,
  type PersonInput
} from '~/lib/form';
import { clashPairs, type SessionCard } from '~/lib/program';
import { clock, secret } from './clock';
import { mails, type MailSession } from './emails';
import { enqueue, trySending, type Outgoing } from './outbox.server';
import { ensureProgram, getProgram } from './program.server';

/** True while the event has room and nobody is ahead in line. */
const eventHasRoom = sql`(
  (select count(*) from registration r where r.status = 'confirmed' and r.shadow_of is null) < ${event.capacity}
  and not exists (select 1 from registration r where r.status = 'waiting' and r.shadow_of is null)
)`;

/** The same for 1 workshop. `s` is the program_session row in the statement. */
const workshopHasRoom = sql`(
  (select count(*) from choice c where c.session_id = s.id and c.state = 'seat' and c.shadow = 0) < s.seats
  and not exists (
    select 1 from choice c join registration w on w.id = c.registration_id
    where c.session_id = s.id and c.state = 'waiting' and c.shadow = 0 and w.status = 'confirmed'
  )
)`;

/** Counting and taking the seat is 1 statement, so 2 people can't share it. */
function insertChoice(registrationId: string, sessionId: string, now: number) {
  return db.run(sql`
    insert or ignore into choice (registration_id, session_id, state, shadow, created_at)
    select r.id, s.id,
      case when s.seats is null then 'going'
        when r.status = 'confirmed' and ${workshopHasRoom} then 'seat'
        else 'waiting' end,
      r.shadow_of is not null, ${now}
    from registration r, program_session s
    where r.id = ${registrationId} and s.id = ${sessionId} and s.kind <> 'break' and r.status <> 'canceled'`);
}

type NewPerson = PersonInput & {
  contactEmail: string;
  source: string;
  notes?: string;
};

function insertPerson(
  p: NewPerson,
  id: string,
  groupId: string,
  now: number,
  shadowOf: SQL | null
) {
  return db.run(sql`
    insert or ignore into registration
      (id, group_id, token, code, name, badge_name, email, contact_email, ticket_type, status, shadow_of,
       diet, diet_note, access, access_note, notes, source, created_at, updated_at)
    select ${id}, ${groupId}, ${secret()}, ${secret()}, ${p.name}, ${p.badgeName || p.name}, ${p.email || null}, ${p.contactEmail}, ${p.ticketType},
      case when ${eventHasRoom} then 'confirmed' else 'waiting' end,
      ${shadowOf ?? sql`null`},
      ${JSON.stringify(p.diet)}, ${p.dietNote}, ${JSON.stringify(p.access)}, ${p.accessNote}, ${p.notes ?? ''}, ${p.source}, ${now}, ${now}`);
}

/**
 * Made-up people never stand in the way of a real one. Without this, somebody
 * who uses the same address would get a copy of a sample ticket.
 */
export const freeSampleAddress = (address: string) =>
  db.run(sql`update registration set email = null where email = ${address} and sample = 1`);

const liveWithEmail = (address: string) =>
  sql`(select e.id from registration e where e.email = ${address} and e.status <> 'canceled' and e.shadow_of is null)`;

/**
 * Saves 1 group. Each person is a transaction with their choices. An address
 * that already has a ticket gets a shadow: the visitor sees exactly what a new
 * person sees, and the first ticket goes to the address by email.
 */
async function savePeople(people: NewPerson[], sessions: string[]) {
  const now = clock.now();
  const groupId = secret();
  const ids: string[] = [];
  for (const p of people) {
    const id = crypto.randomUUID();
    ids.push(id);
    await db.batch([
      freeSampleAddress(p.email),
      insertPerson(p, id, groupId, now, null),
      ...sessions.map((s) => insertChoice(id, s, now))
    ]);
  }
  let saved = await db
    .select()
    .from(registration)
    .where(inArray(registration.id, ids));
  const missing = people
    .map((p, i) => ({ p, id: ids[i]! }))
    .filter(({ id }) => !saved.some((r) => r.id === id));
  if (missing.length) {
    for (const { p, id } of missing)
      await db.batch([
        insertPerson(p, id, groupId, now, liveWithEmail(p.email)),
        ...sessions.map((s) => insertChoice(id, s, now))
      ]);
    saved = await db
      .select()
      .from(registration)
      .where(inArray(registration.id, ids));
  }
  return { groupId, rows: ids.map((id) => saved.find((r) => r.id === id)!) };
}

type Saved = typeof registration.$inferSelect;

async function sessionsOf(registrationId: string): Promise<MailSession[]> {
  const rows = await db
    .select({
      id: programSession.id,
      title: programSession.title,
      startsAt: programSession.startsAt,
      endsAt: programSession.endsAt,
      room: programSession.roomId,
      state: choice.state
    })
    .from(choice)
    .innerJoin(programSession, eq(programSession.id, choice.sessionId))
    .where(eq(choice.registrationId, registrationId))
    .orderBy(programSession.startsAt);
  return rows.map(({ room, ...r }) => ({
    ...r,
    roomName: roomById(room)?.name ?? room
  }));
}

/** 1 email per address, with every ticket that belongs to it. */
async function ticketMails(origin: string, rows: Saved[]): Promise<Outgoing[]> {
  const byAddress = new Map<string, { to: Saved; again: boolean; tickets: Saved[] }>();
  for (const row of rows) {
    let ticket = row;
    if (row.shadowOf) {
      const [original] = await db
        .select()
        .from(registration)
        .where(eq(registration.id, row.shadowOf));
      if (!original) continue;
      ticket = original;
    }
    const known = byAddress.get(row.contactEmail);
    if (known) {
      known.tickets.push(ticket);
      known.again ||= !!row.shadowOf;
    } else
      byAddress.set(row.contactEmail, {
        to: ticket,
        again: !!row.shadowOf,
        tickets: [ticket]
      });
  }
  const out: Outgoing[] = [];
  for (const [address, { to, again, tickets }] of byAddress) {
    if (to.sample) continue;
    out.push({
      kind: 'ticket',
      to: address,
      registrationId: to.id,
      mail: mails.ticket(
        origin,
        { name: to.name, again },
        tickets,
        await sessionsOf(to.id)
      )
    });
  }
  return out;
}

/** 2 seats at the same time would keep 1 of them from somebody else. */
export function seatClash(ids: string[], sessions: SessionCard[]) {
  const seated = sessions.filter((s) => ids.includes(s.id) && s.seats !== null);
  const [pair] = clashPairs(seated);
  return pair
    ? `“${pair[0].title}” and “${pair[1].title}” are at the same time. Choose 1 of them, so that someone else can have the other seat.`
    : null;
}

export type RegisterResult =
  | { ok: true; next: string }
  | { ok: false; errors: FormErrors };

export async function register(
  raw: unknown,
  origin: string
): Promise<RegisterResult> {
  const { value, errors } = checkRegistration(raw);
  // A filled hidden field means a script. It gets a friendly dead end.
  if (value.website) return { ok: true, next: '/register/sent' };
  const { sessions } = await getProgram();
  const chosen = value.sessions.filter((id) =>
    sessions.some((s) => s.id === id && s.kind !== 'break')
  );
  const clash = seatClash(chosen, sessions);
  if (clash) errors.sessions = clash;
  if (Object.keys(errors).length) return { ok: false, errors };

  const lead = value.people[0]!;
  const { groupId, rows } = await savePeople(
    value.people.map((p) => ({
      ...p,
      contactEmail: p.email || lead.email,
      source: 'site'
    })),
    chosen
  );
  await enqueue(await ticketMails(origin, rows));
  await trySending();
  return {
    ok: true,
    next: rows.length > 1 ? `/tickets/${groupId}` : `/ticket/${rows[0]!.token}?new=1`
  };
}

/** Adds people from the dashboard. Known addresses are skipped, and told. */
export async function addPeople(
  people: (PersonInput & { notes?: string })[],
  sessions: string[],
  source: 'hand' | 'csv',
  origin: string,
  send: boolean
) {
  await ensureProgram();
  const added: Saved[] = [];
  const skipped: string[] = [];
  const now = clock.now();
  for (const p of people) {
    const id = crypto.randomUUID();
    await db.batch([
      freeSampleAddress(p.email),
      insertPerson(
        { ...p, contactEmail: p.email, source },
        id,
        secret(),
        now,
        null
      ),
      ...sessions.map((s) => insertChoice(id, s, now))
    ]);
    const [row] = await db
      .select()
      .from(registration)
      .where(eq(registration.id, id));
    if (row) added.push(row);
    else skipped.push(p.email);
  }
  if (send) {
    const list = (
      await Promise.all(added.map((row) => ticketMails(origin, [row])))
    ).flat();
    await enqueue(list);
    await trySending(10);
  }
  return { added: added.length, waiting: added.filter((r) => r.status === 'waiting').length, skipped };
}

export type Ticket = {
  name: string;
  badgeName: string;
  ticketType: string;
  status: 'confirmed' | 'waiting' | 'canceled';
  code: string;
  place: number | null;
  createdAt: number;
  sessions: (SessionCard & {
    state: 'going' | 'seat' | 'waiting';
    /** Place in line on a waiting list. */
    line: number | null;
    movedUp: boolean;
  })[];
};

const isToken = (token: string) => /^[0-9a-f]{32}$/.test(token);

async function byToken(token: string) {
  if (!isToken(token)) return null;
  const [row] = await db
    .select()
    .from(registration)
    .where(eq(registration.token, token));
  return row ?? null;
}

export async function getTicket(token: string): Promise<Ticket | null> {
  const row = await byToken(token);
  if (!row) return null;
  const mine = await db.all<{
    session_id: string;
    state: 'going' | 'seat' | 'waiting';
    moved_up_at: number | null;
    line: number;
  }>(sql`
    select c.session_id, c.state, c.moved_up_at,
      (select count(*) from choice o join registration w on w.id = o.registration_id
        where o.session_id = c.session_id and o.state = 'waiting' and o.shadow = 0 and w.status = 'confirmed' and o.seq < c.seq) as line
    from choice c where c.registration_id = ${row.id}`);
  const { sessions } = await getProgram();
  let place: number | null = null;
  if (row.status === 'waiting') {
    const [ahead] = await db.all<{ n: number }>(
      sql`select count(*) as n from registration where status = 'waiting' and shadow_of is null and seq < ${row.seq}`
    );
    place = (ahead?.n ?? 0) + 1;
  }
  return {
    name: row.name,
    badgeName: row.badgeName,
    ticketType: row.ticketType,
    status: row.status,
    code: row.code,
    place,
    createdAt: row.createdAt,
    sessions: sessions.flatMap((s) => {
      const c = mine.find((m) => m.session_id === s.id);
      return c
        ? [
            {
              ...s,
              state: c.state,
              line: c.state === 'waiting' ? c.line + 1 : null,
              movedUp: c.moved_up_at !== null
            }
          ]
        : [];
    })
  };
}

/** Names and links of 1 group, for the person who filled in the form. */
export async function getGroup(groupId: string) {
  if (!isToken(groupId)) return null;
  const rows = await db
    .select({
      id: registration.id,
      name: registration.name,
      token: registration.token,
      status: registration.status
    })
    .from(registration)
    .where(eq(registration.groupId, groupId))
    .orderBy(registration.seq);
  if (!rows.length) return null;
  // The drawings need the sessions, to be the same as on the tickets.
  const picks = await db
    .select({ person: choice.registrationId, id: programSession.id, topic: programSession.topic })
    .from(choice)
    .innerJoin(programSession, eq(programSession.id, choice.sessionId))
    .where(inArray(choice.registrationId, rows.map((r) => r.id)));
  return rows.map(({ id, ...r }) => ({
    ...r,
    sessions: picks.filter((p) => p.person === id).map((p) => ({ id: p.id, topic: p.topic }))
  }));
}

/**
 * Gives free seats of a workshop to the first in line. Finding the person,
 * checking the room, and moving them up is 1 statement, so a seat goes to the
 * right person, once, however many requests arrive together.
 */
export async function moveUpWorkshop(sessionId: string, origin: string) {
  for (let i = 0; i < 400; i++) {
    const [row] = await db.all<{ registration_id: string }>(sql`
      update choice set state = 'seat', moved_up_at = ${clock.now()}
      where seq = (
        select c.seq from choice c join registration r on r.id = c.registration_id
        where c.session_id = ${sessionId} and c.state = 'waiting' and c.shadow = 0 and r.status = 'confirmed'
        order by c.seq limit 1
      )
      and (select count(*) from choice c where c.session_id = ${sessionId} and c.state = 'seat' and c.shadow = 0)
        < coalesce((select seats from program_session where id = ${sessionId}), 1000000)
      returning registration_id`);
    if (!row) return;
    const [person] = await db
      .select()
      .from(registration)
      .where(eq(registration.id, row.registration_id));
    const session = (await sessionsOf(row.registration_id)).find(
      (s) => s.id === sessionId
    );
    if (!person || !session || person.sample) continue;
    await enqueue([
      {
        kind: 'seat',
        to: person.contactEmail,
        registrationId: person.id,
        mail: mails.seat(origin, person, session)
      }
    ]);
  }
}

/** The same for the event itself. */
export async function moveUpEvent(origin: string) {
  for (let i = 0; i < 400; i++) {
    const [person] = await db.all<{
      id: string;
      name: string;
      token: string;
      contact_email: string;
      sample: number;
    }>(sql`
      update registration set status = 'confirmed', updated_at = ${clock.now()}
      where seq = (select seq from registration where status = 'waiting' and shadow_of is null order by seq limit 1)
        and (select count(*) from registration where status = 'confirmed' and shadow_of is null) < ${event.capacity}
      returning id, name, token, contact_email, sample`);
    if (!person) return;
    // Their workshop wishes were waiting too, so they may fit now.
    const wishes = await db
      .select({ id: choice.sessionId })
      .from(choice)
      .where(and(eq(choice.registrationId, person.id), eq(choice.state, 'waiting')));
    for (const wish of wishes) await moveUpWorkshop(wish.id, origin);
    if (person.sample) continue;
    await enqueue([
      {
        kind: 'seat',
        to: person.contact_email,
        registrationId: person.id,
        mail: mails.place(origin, { ...person, status: 'confirmed' })
      }
    ]);
  }
}

/** Replaces the chosen sessions. Seats that stay are not touched. */
export async function setChoices(id: string, wanted: string[], origin: string) {
  const { sessions } = await getProgram();
  const next = wanted.filter((w) =>
    sessions.some((s) => s.id === w && s.kind !== 'break')
  );
  const clash = seatClash(next, sessions);
  if (clash) return { error: clash, changed: false };
  const have = await db
    .select({ id: choice.sessionId, state: choice.state })
    .from(choice)
    .where(eq(choice.registrationId, id));
  const gone = have.filter((h) => !next.includes(h.id));
  const fresh = next.filter((n) => !have.some((h) => h.id === n));
  if (!gone.length && !fresh.length) return { error: null, changed: false };
  const now = clock.now();
  await db.batch([
    db.run(sql`update registration set updated_at = ${now} where id = ${id}`),
    ...gone.map((g) =>
      db.run(sql`delete from choice where registration_id = ${id} and session_id = ${g.id}`)
    ),
    ...fresh.map((f) => insertChoice(id, f, now))
  ]);
  for (const g of gone)
    if (g.state === 'seat') await moveUpWorkshop(g.id, origin);
  return { error: null, changed: true };
}

export async function mailChange(id: string, origin: string) {
  const [row] = await db
    .select()
    .from(registration)
    .where(eq(registration.id, id));
  if (!row || row.sample || row.shadowOf) return;
  await db.run(sql`delete from email where registration_id = ${id} and kind = 'change' and state = 'queued'`);
  await enqueue([
    {
      kind: 'change',
      to: row.contactEmail,
      registrationId: id,
      mail: mails.change(origin, row, await sessionsOf(id))
    }
  ]);
}

export async function changeTicket(
  token: string,
  change: { sessions?: string[]; name?: string; badgeName?: string },
  origin: string
): Promise<{ ok: boolean; error?: string }> {
  const row = await byToken(token);
  if (!row || row.status === 'canceled')
    return { ok: false, error: 'This ticket can’t be changed anymore.' };
  let changed = false;
  if (change.name !== undefined || change.badgeName !== undefined) {
    const { value, errors } = checkRegistration({
      people: [
        {
          ...row,
          email: row.email ?? row.contactEmail,
          name: change.name ?? row.name,
          badgeName: change.badgeName ?? row.badgeName
        }
      ]
    });
    if (errors['people.0.name']) return { ok: false, error: errors['people.0.name'] };
    const p = value.people[0]!;
    if (p.name !== row.name || p.badgeName !== row.badgeName) {
      // A new name needs a new badge.
      await db
        .update(registration)
        .set({
          name: p.name,
          badgeName: p.badgeName,
          printedAt: null,
          updatedAt: clock.now()
        })
        .where(eq(registration.id, row.id));
      changed = true;
    }
  }
  if (change.sessions) {
    const result = await setChoices(row.id, change.sessions, origin);
    if (result.error) return { ok: false, error: result.error };
    changed ||= result.changed;
  }
  if (changed) {
    await mailChange(row.id, origin);
    await trySending();
  }
  return { ok: true };
}

/** Gives back 1 seat, or leaves 1 waiting list. Doing it twice is fine. */
export async function giveBack(token: string, sessionId: string, origin: string) {
  const row = await byToken(token);
  if (!row) return { ok: false };
  const [gone] = await db.all<{ state: string }>(
    sql`delete from choice where registration_id = ${row.id} and session_id = ${sessionId} returning state`
  );
  if (gone?.state === 'seat' && !row.shadowOf) {
    await moveUpWorkshop(sessionId, origin);
    await trySending();
  }
  return { ok: true };
}

export async function cancelById(id: string, origin: string, byOrganizer: boolean) {
  const now = clock.now();
  const [row] = await db
    .update(registration)
    .set({ status: 'canceled', canceledAt: now, updatedAt: now })
    .where(and(eq(registration.id, id), ne(registration.status, 'canceled')))
    .returning();
  if (!row) return { ok: false };
  const gone = await db
    .delete(choice)
    .where(eq(choice.registrationId, id))
    .returning({ session: choice.sessionId, state: choice.state });
  if (!row.shadowOf) {
    for (const g of gone)
      if (g.state === 'seat') await moveUpWorkshop(g.session, origin);
    await moveUpEvent(origin);
    if (!row.sample)
      await enqueue([
        {
          kind: 'canceled',
          to: row.contactEmail,
          registrationId: id,
          mail: mails.canceled(origin, row, byOrganizer)
        }
      ]);
    await trySending();
  }
  return { ok: true };
}

export async function cancelTicket(token: string, origin: string) {
  const row = await byToken(token);
  return row ? cancelById(row.id, origin, false) : { ok: false };
}

export async function resendTicket(id: string, origin: string) {
  const [row] = await db
    .select()
    .from(registration)
    .where(and(eq(registration.id, id), isNull(registration.shadowOf)));
  if (!row || row.sample || row.status === 'canceled') return { ok: false };
  await enqueue(await ticketMails(origin, [row]));
  await trySending();
  return { ok: true };
}

