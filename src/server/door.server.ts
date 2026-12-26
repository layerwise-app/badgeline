import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '~/db';
import { checkIn, programSession } from '~/db/schema';
import { event } from '~/event.config';
import { winners, type DoorList, type DoorPerson, type Scan } from '~/lib/door';
import { longDate } from '~/lib/time';
import { clock } from './clock';
import { ensureProgram } from './program.server';

export type DoorChoice = { list: string; title: string; note: string };

/** Every list a door can work with: 1 per day, and 1 per workshop. */
export async function doorChoices(): Promise<DoorChoice[]> {
  await ensureProgram();
  const limited = await db
    .select({
      id: programSession.id,
      title: programSession.title,
      startsAt: programSession.startsAt
    })
    .from(programSession)
    .where(sql`${programSession.seats} is not null`)
    .orderBy(programSession.startsAt);
  return [
    ...event.days.map((d) => ({
      list: `day:${d.date}`,
      title: d.name,
      note: longDate(d.date, false)
    })),
    ...limited.map((s) => ({
      list: `session:${s.id}`,
      title: s.title,
      note: String(s.startsAt)
    }))
  ];
}

async function checkInsOf(list: string) {
  const scans = await db
    .select({
      id: checkIn.id,
      registrationId: checkIn.registrationId,
      door: checkIn.door,
      scannedAt: checkIn.scannedAt,
      undoneAt: checkIn.undoneAt
    })
    .from(checkIn)
    .where(eq(checkIn.list, list));
  return winners(scans.map((s) => ({ ...s, undone: s.undoneAt !== null })));
}

/** Name, ticket type, and access needs. No email address leaves the server. */
export async function doorList(list: string): Promise<DoorList | null> {
  const choices = await doorChoices();
  const found = choices.find((c) => c.list === list);
  if (!found) return null;
  const session = list.startsWith('session:') ? list.slice(8) : '';
  const rows = await db.all<{
    id: string;
    code: string;
    name: string;
    ticket_type: string;
    access: string;
    access_note: string;
    status: DoorPerson['status'];
    seat: number;
    more: string | null;
  }>(sql`
    select r.id, r.code, r.name, r.ticket_type, r.access, r.access_note, r.status,
      exists (select 1 from choice c where c.registration_id = r.id and c.session_id = ${session} and c.state = 'seat') as seat,
      (select group_concat(s.code) from registration s where s.shadow_of = r.id) as more
    from registration r where r.shadow_of is null order by r.name collate nocase`);
  return {
    list,
    title: found.title,
    at: clock.now(),
    people: rows.map((r) => ({
      id: r.id,
      codes: [r.code, ...(r.more ? r.more.split(',') : [])],
      name: r.name,
      type: r.ticket_type,
      access: JSON.parse(r.access) as string[],
      accessNote: r.access_note,
      status: r.status,
      seat: !!r.seat
    })),
    checkIns: await checkInsOf(list)
  };
}

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.slice(0, max) : '';

/**
 * Stores scans that waited on a phone, and answers with who is in. A scan has
 * its own id, so sending it again changes nothing. An undo sticks.
 */
export async function syncScans(list: string, raw: unknown, staffId: string) {
  const now = clock.now();
  if (!(await doorChoices()).some((c) => c.list === list)) return null;
  const scans = (Array.isArray(raw) ? raw : []).slice(0, 500).flatMap((s: Partial<Scan>) => {
    const id = text(s.id, 64);
    const registrationId = text(s.registrationId, 64);
    const at = Number(s.scannedAt);
    if (!id || !registrationId || !Number.isFinite(at)) return [];
    return [
      {
        id,
        registrationId,
        door: text(s.door, 60),
        // A phone with a wrong clock can't check people in tomorrow.
        at: Math.min(Math.round(at), now),
        undone: s.undone === true ? 1 : 0
      }
    ];
  });
  if (scans.length)
    await db.run(sql`
      insert into check_in (id, registration_id, list, door, scanned_at, received_at, staff_id, undone_at)
      select value ->> 'id', r.id, ${list}, value ->> 'door', value ->> 'at', ${now}, ${staffId},
        case when value ->> 'undone' = 1 then ${now} end
      from json_each(${JSON.stringify(scans)}) join registration r on r.id = value ->> 'registrationId'
      where true
      on conflict (id) do update set undone_at = coalesce(check_in.undone_at, excluded.undone_at)`);
  return {
    at: now,
    stored: scans.map((s) => s.id),
    checkIns: await checkInsOf(list)
  };
}

/** Undo from the dashboard: takes back every scan of 1 person on a list. */
export async function undoCheckIn(list: string, registrationId: string) {
  await db
    .update(checkIn)
    .set({ undoneAt: clock.now() })
    .where(
      and(
        eq(checkIn.list, list),
        inArray(checkIn.registrationId, [registrationId]),
        sql`${checkIn.undoneAt} is null`
      )
    );
}
