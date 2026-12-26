import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { levels, topics } from '~/content/types';
import { db } from '~/db';
import {
  email,
  message,
  programSession,
  registration,
  speaker
} from '~/db/schema';
import { event, roomById, ticketTypeById } from '~/event.config';
import { parseCsv, toCsv } from '~/lib/csv';
import {
  cleanPerson,
  personErrors,
  type PersonInput
} from '~/lib/form';
import { programProblems } from '~/lib/program';
import { dateAndTime, eventEnd, eventStart } from '~/lib/time';
import { clock } from './clock';
import { doorChoices, doorList, syncScans, undoCheckIn } from './door.server';
import { mails } from './emails';
import { enqueue, flush, outboxState, trySending } from './outbox.server';
import {
  ensureProgram,
  getProgram,
  loadProgramFiles,
  readSettings,
  removeSamplePeople
} from './program.server';
import {
  addPeople,
  cancelById,
  freeSampleAddress,
  mailChange,
  moveUpEvent,
  moveUpWorkshop,
  resendTicket,
  setChoices
} from './registration.server';
import {
  invite,
  listTeam,
  removeMember,
  revokeInvitation,
  type Actor,
  type Role
} from './team.server';

/**
 * Every dashboard function lives in this list, with the roles that may call
 * it. `runOp` is the only way in, so no function can skip the check, and the
 * tests walk through the whole list for every role.
 */
type Call = { actor: Actor; origin: string };
type Op<I, O> = {
  roles: readonly Role[];
  write: boolean;
  run: (input: I, call: Call) => Promise<O>;
};
const op =
  (roles: readonly Role[], write: boolean) =>
  <I, O>(run: (input: I, call: Call) => Promise<O>): Op<I, O> => ({
    roles,
    write,
    run
  });

const TEAM = ['owner', 'organizer'] as const;
const read = op(TEAM, false);
const write = op(TEAM, true);
const ownerRead = op(['owner'], false);
const ownerWrite = op(['owner'], true);
const doorRead = op(['owner', 'organizer', 'door'], false);
const doorWrite = op(['owner', 'organizer', 'door'], true);

const str = (value: unknown, max = 200) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

export type PersonRow = {
  id: string;
  name: string;
  badgeName: string;
  email: string;
  ownEmail: boolean;
  ticketType: string;
  status: 'confirmed' | 'waiting' | 'canceled';
  diet: string[];
  dietNote: string;
  access: string[];
  accessNote: string;
  notes: string;
  source: string;
  sample: boolean;
  printed: boolean;
  createdAt: number;
  canceledAt: number | null;
  choices: { session: string; state: 'going' | 'seat' | 'waiting' }[];
  checkIns: { list: string; at: number; door: string }[];
};

async function allPeople(): Promise<PersonRow[]> {
  await ensureProgram();
  const rows = await db.all<Record<string, string | number | null>>(sql`
    select r.id, r.name, r.badge_name, r.email, r.contact_email, r.ticket_type, r.status, r.diet, r.diet_note, r.access, r.access_note,
      r.notes, r.source, r.sample, r.printed_at, r.created_at, r.canceled_at,
      (select json_group_array(json_object('session', c.session_id, 'state', c.state)) from choice c where c.registration_id = r.id) as choices,
      (select json_group_array(json_object('list', k.list, 'at', k.at, 'door', k.door)) from
        (select list, min(scanned_at) as at, door from check_in where registration_id = r.id and undone_at is null group by list) k) as check_ins
    from registration r where r.shadow_of is null order by r.seq desc`);
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    badgeName: String(r.badge_name),
    email: String(r.email ?? r.contact_email),
    ownEmail: r.email !== null,
    ticketType: String(r.ticket_type),
    status: r.status as PersonRow['status'],
    diet: JSON.parse(String(r.diet)) as string[],
    dietNote: String(r.diet_note),
    access: JSON.parse(String(r.access)) as string[],
    accessNote: String(r.access_note),
    notes: String(r.notes),
    source: String(r.source),
    sample: !!r.sample,
    printed: r.printed_at !== null,
    createdAt: Number(r.created_at),
    canceledAt: r.canceled_at === null ? null : Number(r.canceled_at),
    choices: JSON.parse(String(r.choices)) as PersonRow['choices'],
    checkIns: JSON.parse(String(r.check_ins)) as PersonRow['checkIns']
  }));
}

export type ProgramRow = {
  id: string;
  kind: string;
  title: string;
  summary: string;
  description: string;
  topic: string | null;
  level: string;
  room: string;
  startsAt: number;
  endsAt: number;
  seats: number | null;
  link: string;
  linkLabel: string;
  photo: string;
  speakers: { id: string; name: string }[];
  chosen: number;
  taken: number;
  waiting: number;
};

async function programRows(): Promise<ProgramRow[]> {
  await ensureProgram();
  const rows = await db.all<Record<string, string | number | null>>(sql`
    select s.*, (select json_group_array(json_object('id', p.id, 'name', p.name)) from
        (select sp.id, sp.name from session_speaker x join speaker sp on sp.id = x.speaker_id where x.session_id = s.id order by x.sort) p) as speakers,
      (select count(*) from choice c where c.session_id = s.id and c.shadow = 0) as chosen,
      (select count(*) from choice c where c.session_id = s.id and c.shadow = 0 and c.state = 'seat') as taken,
      (select count(*) from choice c where c.session_id = s.id and c.shadow = 0 and c.state = 'waiting') as waiting
    from program_session s order by s.starts_at`);
  return rows.map((r) => ({
    id: String(r.id),
    kind: String(r.kind),
    title: String(r.title),
    summary: String(r.summary),
    description: String(r.description),
    topic: r.topic === null ? null : String(r.topic),
    level: String(r.level),
    room: String(r.room_id),
    startsAt: Number(r.starts_at),
    endsAt: Number(r.ends_at),
    seats: r.seats === null ? null : Number(r.seats),
    link: String(r.link),
    linkLabel: String(r.link_label),
    photo: String(r.photo),
    speakers: JSON.parse(String(r.speakers)) as ProgramRow['speakers'],
    chosen: Number(r.chosen),
    taken: Number(r.taken),
    waiting: Number(r.waiting)
  }));
}

export type SessionEdit = {
  id: string;
  title: string;
  summary: string;
  description: string;
  topic: string | null;
  level: string;
  room: string;
  startsAt: number;
  endsAt: number;
  seats: number | null;
  link: string;
  linkLabel: string;
  speakers: string[];
};

function checkSession(s: SessionEdit): string | null {
  if (!str(s.title)) return 'A session needs a title.';
  if (!roomById(s.room)) return 'Choose a room.';
  const length = (s.endsAt - s.startsAt) / 60_000;
  if (!Number.isInteger(s.startsAt) || !(length >= 5 && length <= 720))
    return 'A session lasts from 5 minutes to 12 hours.';
  if (s.startsAt < eventStart - 86_400_000 || s.endsAt > eventEnd + 86_400_000)
    return 'This time is outside the days of the event.';
  if (s.topic !== null && !topics.some((t) => t.id === s.topic))
    return 'Choose a topic.';
  if (!levels.some((l) => l.id === s.level)) return 'Choose a level.';
  if (s.seats !== null && !(Number.isInteger(s.seats) && s.seats >= 0 && s.seats <= 5000))
    return 'Seats must be a whole number.';
  if (s.link && !/^https?:\/\/\S+$/i.test(s.link))
    return 'A link starts with https://';
  return null;
}

/** People an announcement goes to: confirmed, real, and with an address. */
const audienceWhere = (audience: string) => {
  const base = sql`r.status = 'confirmed' and r.shadow_of is null`;
  if (audience === 'all') return base;
  if (audience.startsWith('ticket:') && ticketTypeById(audience.slice(7)))
    return sql`${base} and r.ticket_type = ${audience.slice(7)}`;
  if (audience.startsWith('session:'))
    return sql`${base} and exists (select 1 from choice c where c.registration_id = r.id and c.session_id = ${audience.slice(8)} and c.shadow = 0)`;
  return null;
};

type Recipient = { id: string; name: string; token: string; status: string; contact_email: string; sample: number };
async function recipients(audience: string) {
  const where = audienceWhere(audience);
  return where
    ? db.all<Recipient>(sql`select r.id, r.name, r.token, r.status, r.contact_email, r.sample from registration r where ${where} order by r.seq`)
    : null;
}

async function createMessage(
  audience: string,
  subject: string,
  body: string,
  call: Call,
  build?: (r: Recipient) => ReturnType<typeof mails.message>
) {
  const people = await recipients(audience);
  if (!people) return { ok: false as const, error: 'Choose who gets it.' };
  const id = crypto.randomUUID();
  await db.insert(message).values({
    id,
    audience,
    subject,
    body,
    createdBy: call.actor.email,
    createdAt: clock.now()
  });
  // Made-up people have made-up addresses, so they get nothing.
  const list = people.filter((p) => !p.sample);
  await enqueue(
    list.map((p) => ({
      kind: 'message' as const,
      to: p.contact_email,
      registrationId: p.id,
      messageId: id,
      mail: build ? build(p) : mails.message(call.origin, p, subject, body)
    }))
  );
  const result = await flush(20);
  return { ok: true as const, id, people: list.length, skipped: people.length - list.length, result };
}

const csvHead = [
  'Name',
  'Email',
  'Badge name',
  'Ticket type',
  'Status',
  'Diet',
  'Diet note',
  'Access',
  'Access note',
  'Sessions',
  'Waiting for',
  'Notes',
  'Registered',
  'Checked in'
];

/** Reads a CSV into people, with a reason for every row that can't be used. */
async function readCsv(csv: string) {
  const [head = [], ...rows] = parseCsv(csv.slice(0, 1_500_000));
  const find = (...names: string[]) =>
    head.findIndex((h) => names.includes(h.toLowerCase().trim()));
  const at = {
    name: find('name', 'full name', 'attendee'),
    email: find('email', 'e-mail', 'email address'),
    badgeName: find('badge name', 'badge'),
    ticketType: find('ticket type', 'ticket', 'type'),
    diet: find('diet'),
    dietNote: find('diet note'),
    access: find('access'),
    accessNote: find('access note'),
    notes: find('notes', 'note')
  };
  if (at.name < 0 || at.email < 0)
    return {
      error: 'The first line needs at least the columns Name and Email.',
      rows: []
    };
  const known = new Set(
    (
      await db
        .select({ email: registration.email })
        .from(registration)
        .where(and(isNull(registration.shadowOf), eq(registration.sample, false), sql`status <> 'canceled'`))
    ).map((r) => r.email)
  );
  const options = (id: 'diet' | 'access', cell: string) => {
    const words = cell.toLowerCase().split(/[;,|]/).map((w) => w.trim());
    return (event.questions.find((q) => q.id === id)?.options ?? [])
      .filter((o) => words.includes(o.id) || words.includes(o.label.toLowerCase()))
      .map((o) => o.id);
  };
  const seen = new Set<string>();
  return {
    error: '',
    rows: rows.slice(0, 1000).map((cells, i) => {
      const cell = (n: number) => (n < 0 ? '' : (cells[n] ?? ''));
      const type = cell(at.ticketType).toLowerCase();
      const person = {
        ...cleanPerson({
          name: cell(at.name),
          email: cell(at.email),
          badgeName: cell(at.badgeName),
          ticketType:
            event.ticketTypes.find(
              (t) => t.id === type || t.name.toLowerCase() === type
            )?.id ?? (type ? type : event.ticketTypes[0]!.id),
          diet: options('diet', cell(at.diet)),
          dietNote: cell(at.dietNote),
          access: options('access', cell(at.access)),
          accessNote: cell(at.accessNote)
        }),
        notes: str(cell(at.notes), 1000)
      };
      let problem = Object.values(personErrors(person, true))[0] ?? '';
      if (!problem && known.has(person.email))
        problem = 'Has a ticket already.';
      if (!problem && seen.has(person.email))
        problem = 'Is in this file twice.';
      seen.add(person.email);
      return { line: i + 2, person, problem };
    })
  };
}

export const ops = {
  'overview.get': read(async () => {
    const [people, program, outbox, settings] = [
      await allPeople(),
      await programRows(),
      await outboxState(),
      await readSettings()
    ];
    return { people, program, outbox, settings, at: clock.now() };
  }),

  'people.list': read(async () => ({
    people: await allPeople(),
    program: await programRows(),
    at: clock.now()
  })),
  'people.save': write(
    async (input: { id: string; notes?: string } & Partial<PersonInput>, call) => {
      const [row] = await db
        .select()
        .from(registration)
        .where(and(eq(registration.id, str(input.id)), isNull(registration.shadowOf)));
      if (!row) return { ok: false, error: 'This person is gone.' };
      const p = cleanPerson({
        ...row,
        email: row.email ?? row.contactEmail,
        ...input
      });
      const [problem] = Object.values(personErrors(p, true));
      if (problem) return { ok: false, error: problem };
      const own = row.email !== null || p.email !== row.contactEmail;
      const moved = p.email !== row.contactEmail;
      try {
        if (moved) await freeSampleAddress(p.email);
        await db
          .update(registration)
          .set({
            // With an address of their own, a made-up person is a real one.
            ...(moved && { sample: false }),
            name: p.name,
            badgeName: p.badgeName,
            email: own ? p.email : null,
            contactEmail: p.email,
            ticketType: p.ticketType,
            diet: p.diet,
            dietNote: p.dietNote,
            access: p.access,
            accessNote: p.accessNote,
            notes: input.notes === undefined ? row.notes : str(input.notes, 2000),
            updatedAt: clock.now(),
            ...(p.badgeName !== row.badgeName || p.ticketType !== row.ticketType
              ? { printedAt: null }
              : {})
          })
          .where(eq(registration.id, row.id));
      } catch {
        return { ok: false, error: 'Someone else has a ticket with this address.' };
      }
      if (p.name !== row.name) {
        await mailChange(row.id, call.origin);
        await trySending();
      }
      return { ok: true, error: '' };
    }
  ),
  'people.sessions': write(
    async (input: { id: string; sessions: string[] }, call) => {
      const [row] = await db
        .select({ status: registration.status })
        .from(registration)
        .where(and(eq(registration.id, str(input.id)), isNull(registration.shadowOf)));
      if (!row || row.status === 'canceled')
        return { ok: false, error: 'This ticket is canceled.' };
      const result = await setChoices(input.id, input.sessions.map(String), call.origin);
      if (result.error) return { ok: false, error: result.error };
      if (result.changed) {
        await mailChange(input.id, call.origin);
        await trySending();
      }
      return { ok: true, error: '' };
    }
  ),
  'people.cancel': write(async (input: { id: string }, call) =>
    cancelById(str(input.id), call.origin, true)
  ),
  'people.resend': write(async (input: { id: string }, call) =>
    resendTicket(str(input.id), call.origin)
  ),
  'people.add': write(
    async (
      input: { person: PersonInput & { notes?: string }; sessions: string[]; send: boolean },
      call
    ) => {
      const person = {
        ...cleanPerson(input.person),
        notes: str(input.person.notes, 2000)
      };
      const [problem] = Object.values(personErrors(person, true));
      if (problem) return { ok: false, error: problem };
      const result = await addPeople(
        [person],
        input.sessions.map(String),
        'hand',
        call.origin,
        input.send
      );
      return result.added
        ? { ok: true, error: '' }
        : { ok: false, error: 'Someone has a ticket with this address already.' };
    }
  ),
  'people.importPreview': write(async (input: { csv: string }) =>
    readCsv(String(input.csv))
  ),
  'people.import': write(async (input: { csv: string; send: boolean }, call) => {
    const { error, rows } = await readCsv(String(input.csv));
    if (error) return { ok: false, error, added: 0, waiting: 0, skipped: 0 };
    const good = rows.filter((r) => !r.problem).map((r) => r.person);
    const result = await addPeople(good, [], 'csv', call.origin, input.send);
    return {
      ok: true,
      error: '',
      added: result.added,
      waiting: result.waiting,
      skipped: rows.length - result.added
    };
  }),
  'people.export': read(async () => {
    const people = await allPeople();
    const titles = new Map((await programRows()).map((s) => [s.id, s.title]));
    const label = (id: 'diet' | 'access', ids: string[]) =>
      ids
        .map((v) => event.questions.find((q) => q.id === id)?.options.find((o) => o.id === v)?.label ?? v)
        .join('; ');
    return toCsv([
      csvHead,
      ...people.map((p) => [
        p.name,
        p.email,
        p.badgeName,
        ticketTypeById(p.ticketType)?.name ?? p.ticketType,
        p.status,
        label('diet', p.diet),
        p.dietNote,
        label('access', p.access),
        p.accessNote,
        p.choices.filter((c) => c.state !== 'waiting').map((c) => titles.get(c.session)).join('; '),
        p.choices.filter((c) => c.state === 'waiting').map((c) => titles.get(c.session)).join('; '),
        p.notes,
        dateAndTime(p.createdAt),
        p.checkIns.map((c) => `${dateAndTime(c.at)} ${c.door}`).join('; ')
      ])
    ]);
  }),
  'people.undoCheckIn': write(async (input: { id: string; list: string }) => {
    await undoCheckIn(str(input.list), str(input.id));
    return { ok: true };
  }),

  'program.get': read(async () => ({
    sessions: await programRows(),
    speakers: await db
      .select({ id: speaker.id, name: speaker.name })
      .from(speaker)
      .orderBy(speaker.name)
  })),
  'program.save': write(async (input: SessionEdit, call) => {
    const error = checkSession(input);
    if (error) return { ok: false as const, error };
    const [before] = await db
      .select()
      .from(programSession)
      .where(eq(programSession.id, input.id));
    if (!before) return { ok: false as const, error: 'This session is gone.' };
    const now = clock.now();
    await db.batch([
      db
        .update(programSession)
        .set({
          title: str(input.title, 160),
          summary: str(input.summary, 300),
          description: str(input.description, 6000),
          topic: input.topic,
          level: input.level,
          roomId: input.room,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          seats: input.seats,
          link: str(input.link, 500),
          linkLabel: str(input.linkLabel, 80),
          updatedAt: now
        })
        .where(eq(programSession.id, input.id)),
      db.run(sql`delete from session_speaker where session_id = ${input.id}`),
      db.run(sql`insert or ignore into session_speaker (session_id, speaker_id, sort)
        select ${input.id}, value, key from json_each(${JSON.stringify(input.speakers.map(String))}) where value in (select id from speaker)`),
      // Without a limit nobody waits; with a new limit, those going hold seats.
      db.run(sql`update choice set state = 'going' where session_id = ${input.id} and ${input.seats} is null`),
      db.run(sql`update choice set state = 'seat' where session_id = ${input.id} and state = 'going' and ${input.seats} is not null`)
    ]);
    if (input.seats !== null) {
      await moveUpWorkshop(input.id, call.origin);
      await trySending();
    }
    const moved =
      before.startsAt !== input.startsAt ||
      before.endsAt !== input.endsAt ||
      before.roomId !== input.room;
    const sessions = await programRows();
    const row = sessions.find((s) => s.id === input.id)!;
    return {
      ok: true as const,
      error: '',
      moved,
      chosen: row.chosen,
      sessions,
      problems: programProblems(sessions)
    };
  }),
  /** Tells only the people who chose the session. */
  'program.tell': write(async (input: { id: string }, call) => {
    const row = (await programRows()).find((s) => s.id === input.id);
    if (!row) return { ok: false as const, error: 'This session is gone.' };
    const session = { ...row, roomName: roomById(row.room)?.name ?? row.room };
    return createMessage(
      `session:${row.id}`,
      `New time or room: ${row.title}`,
      `“${row.title}” is now on ${dateAndTime(row.startsAt)} in ${session.roomName}.`,
      call,
      (r) => mails.moved(call.origin, r, session)
    );
  }),

  'badges.list': read(async () => {
    const rows = await db.all<{
      id: string;
      code: string;
      badge_name: string;
      name: string;
      ticket_type: string;
      printed_at: number | null;
      created_at: number;
      sessions: string;
    }>(sql`select r.id, r.code, r.badge_name, r.name, r.ticket_type, r.printed_at, r.created_at,
        (select json_group_array(c.session_id) from choice c where c.registration_id = r.id) as sessions
      from registration r where r.status = 'confirmed' and r.shadow_of is null`);
    const { sessions } = await getProgram();
    return {
      people: rows.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        badgeName: r.badge_name,
        ticketType: r.ticket_type,
        printed: r.printed_at !== null,
        createdAt: r.created_at,
        sessions: JSON.parse(r.sessions) as string[]
      })),
      sessions: sessions.map(({ id, title, topic, startsAt, room, seats }) => ({
        id,
        title,
        topic,
        startsAt,
        room,
        seats
      }))
    };
  }),
  'badges.printed': write(async (input: { ids: string[] }) => {
    await db.run(sql`update registration set printed_at = ${clock.now()}
      where id in (select value from json_each(${JSON.stringify(input.ids.map(String))}))`);
    return { ok: true };
  }),

  'messages.list': read(async () => {
    await ensureProgram();
    const messages = await db
      .select()
      .from(message)
      .orderBy(desc(message.createdAt));
    const counts = await db.all<{
      message_id: string | null;
      kind: string;
      state: string;
      n: number;
    }>(sql`select message_id, kind, state, count(*) as n from email group by message_id, kind, state`);
    const failed = await db
      .select({ id: email.id, to: email.to, subject: email.subject, error: email.error })
      .from(email)
      .where(eq(email.state, 'failed'))
      .orderBy(desc(email.seq))
      .limit(50);
    const audiences = await db.all<{ key: string; n: number }>(sql`
      select 'all' as key, count(*) as n from registration where status = 'confirmed' and shadow_of is null
      union all select 'ticket:' || ticket_type, count(*) from registration where status = 'confirmed' and shadow_of is null group by ticket_type
      union all select 'session:' || c.session_id, count(*) from choice c join registration r on r.id = c.registration_id
        where r.status = 'confirmed' and r.shadow_of is null group by c.session_id`);
    return {
      messages: messages.map((m) => {
        const of = (state: string) =>
          counts
            .filter((c) => c.message_id === m.id && c.state === state)
            .reduce((n, c) => n + c.n, 0);
        return {
          ...m,
          sent: of('sent'),
          waiting: of('queued') + of('sending'),
          failed: of('failed')
        };
      }),
      automatic: counts
        .filter((c) => !c.message_id)
        .map(({ kind, state, n }) => ({ kind, state, n })),
      failed,
      audiences: Object.fromEntries(audiences.map((a) => [a.key, a.n])) as Record<string, number>,
      sessions: (await programRows())
        .filter((s) => s.kind !== 'break')
        .map((s) => ({ id: s.id, title: s.title })),
      outbox: await outboxState(),
      samples: (await readSettings()).samples
    };
  }),
  'messages.test': write(async (input: { subject: string; body: string }, call) => {
    const subject = str(input.subject, 150);
    const body = str(input.body, 8000);
    if (!subject || !body) return { ok: false, error: 'Write a subject and a message.' };
    await enqueue([
      {
        // A test should arrive now, so it doesn't wait behind announcements.
        kind: 'invitation',
        to: call.actor.email,
        mail: mails.message(call.origin, null, `Test: ${subject}`, body)
      }
    ]);
    const result = await flush(5, { priority: 1 });
    return { ok: !result.stopped, error: result.detail };
  }),
  'messages.send': write(
    async (input: { audience: string; subject: string; body: string }, call) => {
      const subject = str(input.subject, 150);
      const body = str(input.body, 8000);
      if (!subject || !body)
        return { ok: false as const, error: 'Write a subject and a message.' };
      return createMessage(str(input.audience), subject, body, call);
    }
  ),
  /** The button that sends what waits, 20 at a time. */
  'messages.continue': write(async () => flush(20)),
  'messages.retry': write(async (input: { id: string }) => {
    await db
      .update(email)
      .set({ state: 'queued', error: '' })
      .where(and(eq(email.id, str(input.id)), eq(email.state, 'failed')));
    return flush(5);
  }),

  'team.list': ownerRead(async () => ({
    ...(await listTeam()),
    settings: await readSettings()
  })),
  'team.invite': ownerWrite(async (input: { email: string; role: string }, call) =>
    invite(input.email, input.role, call.actor, call.origin)
  ),
  'team.revoke': ownerWrite(async (input: { id: string }) => {
    await revokeInvitation(str(input.id));
    return { ok: true };
  }),
  'team.remove': ownerWrite(async (input: { email: string }) => {
    await removeMember(str(input.email));
    return { ok: true };
  }),
  'setup.set': ownerWrite(async (input: { key: string; value: string }) => {
    const allowed: Record<string, string[]> = {
      publicTotal: ['on', 'off'],
      registration: ['open', 'closed'],
      archive: ['on', 'off']
    };
    if (!allowed[input.key]?.includes(input.value)) return { ok: false };
    await db.run(sql`insert into setting (key, value) values (${input.key}, ${input.value})
      on conflict (key) do update set value = excluded.value`);
    return { ok: true };
  }),
  /** How many made-up people are still in the dashboard. */
  'setup.samples': read(async () => {
    const [row] = await db.all<{ n: number }>(sql`select count(*) as n from registration where sample = 1`);
    return { people: row?.n ?? 0 };
  }),
  /** Removes made-up people only. Whoever really registered can move up. */
  'setup.removeSamples': write(async (_: Record<string, never>, call) => {
    await removeSamplePeople();
    await moveUpEvent(call.origin);
    for (const s of await programRows())
      if (s.waiting) await moveUpWorkshop(s.id, call.origin);
    await trySending();
    return { ok: true };
  }),
  'setup.reloadProgram': ownerWrite(async () => {
    await loadProgramFiles();
    return { ok: true };
  }),
  'setup.clearCheckIns': ownerWrite(async () => {
    await db.run(sql`delete from check_in`);
    return { ok: true };
  }),

  'door.choices': doorRead(async () => ({
    choices: await doorChoices(),
    doors: event.doors
  })),
  'door.list': doorRead(async (input: { list: string }) => doorList(str(input.list))),
  'door.sync': doorWrite(async (input: { list: string; scans: unknown }, call) =>
    syncScans(str(input.list), input.scans, call.actor.id)
  )
};

export type Ops = typeof ops;
export type OpName = keyof Ops;
export type OpInput<K extends OpName> = Parameters<Ops[K]['run']>[0];
export type OpOutput<K extends OpName> = Awaited<ReturnType<Ops[K]['run']>>;

export class NotAllowed extends Error {
  constructor(public signedIn: boolean) {
    super(signedIn ? 'Your role can’t do this.' : 'Sign in first.');
  }
}

export async function runOp(
  name: string,
  input: unknown,
  actor: Actor | null,
  origin: string,
  writes: boolean
) {
  const found = Object.hasOwn(ops, name) ? ops[name as OpName] : undefined;
  if (!found || found.write !== writes) throw new Error('Unknown function');
  if (!actor || !(found.roles as readonly Role[]).includes(actor.role))
    throw new NotAllowed(!!actor);
  return (found as Op<unknown, unknown>).run(input ?? {}, { actor, origin });
}


