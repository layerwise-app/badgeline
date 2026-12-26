import { DEMO_NOW, samplePeople } from '~/content/sample-people';
import { sessions as files } from '~/content/sessions';
import { speakers } from '~/content/speakers';
import { event } from '~/event.config';
import { toCsv } from '~/lib/csv';
import type { DoorList } from '~/lib/door';
import { longDate, toUtc } from '~/lib/time';
import { DemoOnly, type Caller } from '~/screens/dash';
import type { PersonRow, ProgramRow } from '~/server/dashboard.server';

/**
 * The demo: the same screens on sample data that lives in the browser. There
 * is no import of a server function here, so nothing can be written. A test
 * checks that.
 */
const people = samplePeople(files, DEMO_NOW);

const rows: PersonRow[] = people
  .map((p) => ({
    id: p.id,
    name: p.name,
    badgeName: p.badgeName,
    email: p.email,
    ownEmail: true,
    ticketType: p.ticketType,
    status: p.status,
    diet: p.diet,
    dietNote: p.dietNote,
    access: p.access,
    accessNote: p.accessNote,
    notes: p.notes,
    source: p.source,
    sample: true,
    // The badges were printed 5 days ago, and some people came later.
    printed: p.createdAt < DEMO_NOW - 5 * 86_400_000,
    createdAt: p.createdAt,
    canceledAt: p.canceledAt,
    choices: p.choices.map((c) => ({ session: c.session, state: c.state })),
    checkIns: [] as PersonRow['checkIns']
  }))
  .reverse();

const program: ProgramRow[] = files.map((s) => {
  const chosen = people.flatMap((p) => p.choices).filter((c) => c.session === s.id);
  return {
    id: s.id,
    kind: s.kind,
    title: s.title,
    summary: s.summary ?? '',
    description: s.description ?? '',
    topic: s.topic ?? null,
    level: s.level ?? 'everyone',
    room: s.room,
    startsAt: toUtc(s.day, s.from),
    endsAt: toUtc(s.day, s.to),
    seats: s.seats ?? null,
    link: '',
    linkLabel: '',
    photo: s.photo ?? '',
    speakers: (s.speakers ?? []).map((id) => ({
      id,
      name: speakers.find((p) => p.id === id)?.name ?? id
    })),
    chosen: chosen.length,
    taken: chosen.filter((c) => c.state === 'seat').length,
    waiting: chosen.filter((c) => c.state === 'waiting').length
  };
});

const outbox = { queued: 34, urgent: 0, failed: 1, today: 80, perDay: event.email.perDay };
const live = people.filter((p) => p.status === 'confirmed');
const DAY = `day:${event.days[0]!.date}`;

export function demoDoorList(list: string): DoorList {
  const session = list.startsWith('session:') ? list.slice(8) : '';
  // It is 8:40 on the first morning, and a few people are inside.
  const inside = live.filter((_, i) => i % 3 === 0).slice(0, 86);
  const at = toUtc(event.days[0]!.date, '08:30');
  return {
    list,
    title:
      event.days.find((d) => `day:${d.date}` === list)?.name ??
      files.find((s) => s.id === session)?.title ??
      list,
    at: at + 10 * 60_000,
    people: people
      .map((p) => ({
        id: p.id,
        codes: [p.code],
        name: p.name,
        type: p.ticketType,
        access: p.access,
        accessNote: p.accessNote,
        status: p.status,
        seat: p.choices.some((c) => c.session === session && c.state === 'seat')
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    checkIns:
      list === DAY
        ? Object.fromEntries(
            inside.map((p, i) => [
              p.id,
              { scan: `demo-${i}`, at: at + i * 6500, door: event.doors[i % event.doors.length]! }
            ])
          )
        : {}
  };
}

export const demoDoorChoices = [
  ...event.days.map((d) => ({
    list: `day:${d.date}`,
    title: d.name,
    note: longDate(d.date, false)
  })),
  ...program
    .filter((s) => s.seats !== null)
    .map((s) => ({ list: `session:${s.id}`, title: s.title, note: String(s.startsAt) }))
];

const audiences: Record<string, number> = { all: live.length };
for (const t of event.ticketTypes)
  audiences[`ticket:${t.id}`] = live.filter((p) => p.ticketType === t.id).length;
for (const s of program) audiences[`session:${s.id}`] = s.chosen;

const reads = {
  'overview.get': () => ({
    people: rows,
    program,
    outbox,
    settings: { publicTotal: true, registration: true, archive: false, samples: false },
    at: DEMO_NOW
  }),
  'people.list': () => ({ people: rows, program, at: DEMO_NOW }),
  'program.get': () => ({
    sessions: program,
    speakers: speakers.map((s) => ({ id: s.id, name: s.name })).sort((a, b) => a.name.localeCompare(b.name))
  }),
  'badges.list': () => ({
    people: live.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      badgeName: p.badgeName,
      ticketType: p.ticketType,
      printed: p.createdAt < DEMO_NOW - 5 * 86_400_000,
      createdAt: p.createdAt,
      sessions: p.choices.map((c) => c.session)
    })),
    sessions: program.map(({ id, title, topic, startsAt, room, seats }) => ({
      id,
      title,
      topic,
      startsAt,
      room,
      seats
    }))
  }),
  'messages.list': () => ({
    messages: [
      {
        id: 'demo-2',
        audience: 'session:look-closer',
        subject: 'Bring something alive in a small jar',
        body: 'Hello {name},\n\nHanna has 6 microscopes ready for you. Bring a spoonful of a starter, a brine, or a rind in a small sealed jar.',
        createdBy: 'maya@ferment.example',
        createdAt: DEMO_NOW - 3 * 86_400_000,
        sent: 11,
        waiting: 0,
        failed: 1
      },
      {
        id: 'demo-1',
        audience: 'all',
        subject: 'The program is final',
        body: 'Hello {name},\n\nAll 26 sessions have their time and room now. Look at your ticket and change what doesn’t fit.',
        createdBy: 'owner@ferment.example',
        createdAt: DEMO_NOW - 2 * 3_600_000,
        sent: live.length - 34,
        waiting: 34,
        failed: 0
      }
    ],
    automatic: [
      { kind: 'ticket', state: 'sent', n: 312 },
      { kind: 'change', state: 'sent', n: 57 },
      { kind: 'seat', state: 'sent', n: 9 },
      { kind: 'canceled', state: 'sent', n: people.length - live.length }
    ],
    failed: [
      {
        id: 'demo-failed',
        to: 'someone@example.com',
        subject: 'Bring something alive in a small jar',
        error: 'The address doesn’t exist.'
      }
    ],
    audiences,
    sessions: program.filter((s) => s.kind !== 'break').map((s) => ({ id: s.id, title: s.title })),
    outbox,
    samples: false
  }),
  'door.choices': () => ({ choices: demoDoorChoices, doors: event.doors })
};

const label = (id: 'diet' | 'access', ids: string[]) =>
  ids
    .map((v) => event.questions.find((q) => q.id === id)?.options.find((o) => o.id === v)?.label ?? v)
    .join('; ');
const exported = () =>
  toCsv([
    ['Name', 'Email', 'Ticket type', 'Status', 'Diet', 'Access', 'Sessions'],
    ...rows.map((p) => [
      p.name,
      p.email,
      p.ticketType,
      p.status,
      label('diet', p.diet),
      label('access', p.access),
      p.choices.map((c) => files.find((s) => s.id === c.session)?.title).join('; ')
    ])
  ]);

/** Answers reads from the sample data, and refuses every write. */
export const demoCall = (async (name: string) => {
  const read = (reads as Record<string, (() => unknown) | undefined>)[name];
  if (read) return read();
  if (name === 'people.export') return exported();
  throw new DemoOnly('This is the sample dashboard, so nothing is saved or sent.');
}) as unknown as Caller;
