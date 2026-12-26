import { eq, sql } from 'drizzle-orm';
import { sessions as sessionFiles } from '~/content/sessions';
import { samplePeople } from '~/content/sample-people';
import { speakers as speakerFiles } from '~/content/speakers';
import type { KindId, LevelId, TopicId } from '~/content/types';
import { db } from '~/db';
import {
  programSession,
  registration,
  setting,
  speaker,
  sessionSpeaker
} from '~/db/schema';
import { event } from '~/event.config';
import type { SessionCard, SessionDetail, SpeakerCard } from '~/lib/program';
import { eventEnd, eventStart, toUtc } from '~/lib/time';
import { clock, secret } from './clock';

let ready = false;

/** Fills an empty database from the files in `src/content/`, once. */
export async function ensureProgram() {
  if (ready) return;
  const [done] = await db
    .select({ value: setting.value })
    .from(setting)
    .where(eq(setting.key, 'program'));
  if (!done) await loadProgramFiles();
  ready = true;
}

/** Tests start with an empty database. */
export const forgetProgram = () => {
  ready = false;
};

/**
 * Writes the files into the database. Sessions keep their registrations,
 * because the ids stay the same. Sessions that aren't in the files are removed
 * only when nobody chose them.
 */
export async function loadProgramFiles() {
  const now = clock.now();
  const rooms = JSON.stringify(
    event.rooms.map((r, i) => ({ id: r.id, name: r.name, sort: i }))
  );
  const people = JSON.stringify(speakerFiles);
  const list = JSON.stringify(
    sessionFiles.map((s) => ({
      ...s,
      startsAt: toUtc(s.day, s.from),
      endsAt: toUtc(s.day, s.to)
    }))
  );
  const links = JSON.stringify(
    sessionFiles.flatMap((s) =>
      (s.speakers ?? []).map((id, i) => ({ s: s.id, p: id, i }))
    )
  );
  const [first] = await db
    .select({ value: setting.value })
    .from(setting)
    .where(eq(setting.key, 'samples'));
  // 1 statement per table: `json_each` keeps clear of the parameter limit.
  await db.batch([
    db.run(sql`insert into room (id, name, sort)
      select value ->> 'id', value ->> 'name', value ->> 'sort' from json_each(${rooms}) where true
      on conflict (id) do update set name = excluded.name, sort = excluded.sort`),
    db.run(sql`insert into speaker (id, name, role, place, bio, photo, photo_alt)
      select value ->> 'id', value ->> 'name', value ->> 'role', value ->> 'place', value ->> 'bio', value ->> 'photo', value ->> 'photoAlt'
      from json_each(${people}) where true
      on conflict (id) do update set name = excluded.name, role = excluded.role, place = excluded.place, bio = excluded.bio, photo = excluded.photo, photo_alt = excluded.photo_alt`),
    db.run(sql`insert into program_session (id, kind, title, summary, description, topic, level, room_id, starts_at, ends_at, seats, photo, updated_at)
      select value ->> 'id', value ->> 'kind', value ->> 'title', coalesce(value ->> 'summary', ''), coalesce(value ->> 'description', ''),
        value ->> 'topic', coalesce(value ->> 'level', 'everyone'), value ->> 'room', value ->> 'startsAt', value ->> 'endsAt', value ->> 'seats', coalesce(value ->> 'photo', ''), ${now}
      from json_each(${list}) where true
      on conflict (id) do update set kind = excluded.kind, title = excluded.title, summary = excluded.summary, description = excluded.description,
        topic = excluded.topic, level = excluded.level, room_id = excluded.room_id, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
        seats = excluded.seats, photo = excluded.photo, updated_at = excluded.updated_at`),
    db.run(sql`delete from program_session
      where id not in (select value ->> 'id' from json_each(${list}))
        and id not in (select session_id from choice)`),
    db.run(sql`delete from session_speaker where session_id in (select value ->> 'id' from json_each(${list}))`),
    db.run(sql`delete from speaker where id not in (select value ->> 'id' from json_each(${people})) and id not in (select speaker_id from session_speaker)`),
    db.run(sql`insert or ignore into session_speaker (session_id, speaker_id, sort)
      select value ->> 's', value ->> 'p', value ->> 'i' from json_each(${links})`),
    db.run(sql`insert into setting (key, value) values ('program', ${String(now)})
      on conflict (key) do update set value = excluded.value`)
  ]);
  if (!first && event.parts.samplePeople) await addSamplePeople(now);
}

async function addSamplePeople(now: number) {
  const people = samplePeople(sessionFiles, Math.min(now, eventStart));
  const rows = JSON.stringify(
    people.map((p) => ({ ...p, choices: undefined, token: secret(), code: secret() }))
  );
  const choices = JSON.stringify(
    people.flatMap((p) => p.choices.map((c) => ({ ...c, r: p.id })))
  );
  await db.batch([
    db.run(sql`insert or ignore into registration
      (id, group_id, token, code, name, badge_name, email, contact_email, ticket_type, status, diet, diet_note, access, access_note, notes, source, sample, canceled_at, created_at, updated_at)
      select value ->> 'id', value ->> 'group', value ->> 'token', value ->> 'code', value ->> 'name', value ->> 'badgeName', value ->> 'email', value ->> 'email',
        value ->> 'ticketType', value ->> 'status', value -> 'diet', value ->> 'dietNote', value -> 'access', value ->> 'accessNote', value ->> 'notes', value ->> 'source', 1,
        value ->> 'canceledAt', value ->> 'createdAt', value ->> 'createdAt'
      from json_each(${rows})`),
    db.run(sql`insert or ignore into choice (registration_id, session_id, state, moved_up_at, created_at)
      select value ->> 'r', value ->> 'session', value ->> 'state', value ->> 'movedUpAt', value ->> 'createdAt' from json_each(${choices})`),
    db.run(sql`insert or ignore into setting (key, value) values ('samples', 'added')`)
  ]);
}

export async function removeSamplePeople() {
  await db.batch([
    db.run(sql`delete from choice where registration_id in (select id from registration where sample = 1)`),
    db.run(sql`delete from check_in where registration_id in (select id from registration where sample = 1)`),
    db.delete(registration).where(eq(registration.sample, true)),
    db.run(sql`insert into setting (key, value) values ('samples', 'removed') on conflict (key) do update set value = 'removed'`)
  ]);
}

/** Seats taken per session. Shadows and canceled tickets hold none. */
export const takenSeats = sql<number>`(select count(*) from choice c where c.session_id = program_session.id and c.state = 'seat' and c.shadow = 0)`;

const cardColumns = {
  id: programSession.id,
  kind: programSession.kind,
  title: programSession.title,
  summary: programSession.summary,
  topic: programSession.topic,
  level: programSession.level,
  room: programSession.roomId,
  startsAt: programSession.startsAt,
  endsAt: programSession.endsAt,
  seats: programSession.seats,
  photo: programSession.photo,
  taken: takenSeats
};

type Row = {
  id: string;
  kind: string;
  topic: string | null;
  level: string;
  seats: number | null;
  taken: number;
  title: string;
  summary: string;
  room: string;
  startsAt: number;
  endsAt: number;
  photo: string;
};

function card(row: Row, who: { id: string; name: string }[]): SessionCard {
  const { taken, ...rest } = row;
  const left = row.seats === null ? null : Math.max(0, row.seats - taken);
  return {
    ...rest,
    kind: row.kind as KindId,
    topic: row.topic as TopicId | null,
    level: row.level as LevelId,
    left: left !== null && left < 10 ? left : null,
    full: left === 0,
    speakers: who
  };
}

export async function getProgram(): Promise<{
  sessions: SessionCard[];
  speakers: SpeakerCard[];
}> {
  await ensureProgram();
  const [rows, links, people] = await db.batch([
    db.select(cardColumns).from(programSession).orderBy(programSession.startsAt),
    db
      .select({
        session: sessionSpeaker.sessionId,
        id: speaker.id,
        name: speaker.name
      })
      .from(sessionSpeaker)
      .innerJoin(speaker, eq(speaker.id, sessionSpeaker.speakerId))
      .orderBy(sessionSpeaker.sort),
    db
      .select({
        id: speaker.id,
        name: speaker.name,
        role: speaker.role,
        place: speaker.place,
        photo: speaker.photo,
        photoAlt: speaker.photoAlt
      })
      .from(speaker)
      .orderBy(speaker.name)
  ]);
  return {
    sessions: rows.map((r) =>
      card(
        r,
        links.filter((l) => l.session === r.id).map(({ id, name }) => ({ id, name }))
      )
    ),
    speakers: people
  };
}

export async function getSession(id: string): Promise<SessionDetail | null> {
  const [more] = await db
    .select({
      description: programSession.description,
      link: programSession.link,
      linkLabel: programSession.linkLabel
    })
    .from(programSession)
    .where(eq(programSession.id, id));
  if (!more) return null;
  const { sessions } = await getProgram();
  const found = sessions.find((s) => s.id === id);
  return found ? { ...found, ...more } : null;
}

export async function getSpeaker(id: string) {
  await ensureProgram();
  const [row] = await db.select().from(speaker).where(eq(speaker.id, id));
  return row ?? null;
}

/** Everyone who counts: no shadows. */
export const real = sql`shadow_of is null`;

export async function countConfirmed() {
  await ensureProgram();
  const [row] = await db.all<{ n: number }>(
    sql`select count(*) as n from registration where status = 'confirmed' and shadow_of is null`
  );
  return row?.n ?? 0;
}

export async function readSettings() {
  const rows = await db.select().from(setting);
  const get = (key: string) => rows.find((r) => r.key === key)?.value;
  return {
    publicTotal: event.parts.publicTotal && get('publicTotal') !== 'off',
    registration: event.parts.registration && get('registration') !== 'closed',
    archive: get('archive') === 'on',
    samples: get('samples') === 'added'
  };
}

export type Site = {
  /** Rounded down to the nearest 10, or null when it is turned off. */
  total: number | null;
  /** 0 to 1, from the rounded total, so the jar gives nothing away either. */
  level: number;
  open: boolean;
  full: boolean;
  archive: boolean;
  at: number;
};

/** What every public page needs to know about the state of the event. */
export async function getSite(): Promise<Site> {
  const [count, settings] = [await countConfirmed(), await readSettings()];
  const at = clock.now();
  const rounded = Math.floor(count / 10) * 10;
  const total = settings.publicTotal ? rounded : null;
  const archive = settings.archive || at > eventEnd;
  return {
    total,
    level: total === null ? 0.62 : Math.min(1, total / event.capacity),
    open: settings.registration && !archive && at < eventStart,
    full: count >= event.capacity,
    archive,
    at
  };
}
