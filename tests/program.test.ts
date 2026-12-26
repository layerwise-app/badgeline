import { afterAll, beforeEach, expect, test } from 'vitest';
import { sessions } from '~/content/sessions';
import { speakers } from '~/content/speakers';
import { questions } from '~/content/questions';
import { samplePeople, DEMO_NOW } from '~/content/sample-people';
import { event } from '~/event.config';
import { parseCsv, toCsv } from '~/lib/csv';
import { culture } from '~/lib/culture';
import { clashesWith, lanes, otherTimes, programProblems } from '~/lib/program';
import { clock as clockText, clockRange, localDate, toUtc, visitorZoneNote, zoneOffset } from '~/lib/time';
import { runOp } from '~/server/dashboard.server';
import { getProgram } from '~/server/program.server';
import { changeTicket, getTicket, register } from '~/server/registration.server';
import { close, inbox } from './cloudflare';
import { actor, freshEvent, join, ORIGIN, person } from './helpers';

beforeEach(() => freshEvent());
afterAll(close);

test('the sample program is possible and complete', async () => {
  const placed = sessions.map((s) => ({
    ...s,
    startsAt: toUtc(s.day, s.from),
    endsAt: toUtc(s.day, s.to),
    speakers: (s.speakers ?? []).map((id) => ({ id, name: id }))
  }));
  expect(programProblems(placed)).toEqual([]);
  const real = sessions.filter((s) => s.kind !== 'break');
  expect(real).toHaveLength(26);
  for (const s of real) {
    const words = s.description!.split(/\s+/).length;
    expect(words, s.id).toBeGreaterThanOrEqual(60);
    expect(words, s.id).toBeLessThanOrEqual(140);
    expect(s.speakers!.length, s.id).toBeGreaterThan(0);
  }
  const workshops = real.filter((s) => s.kind === 'workshop');
  expect(workshops).toHaveLength(8);
  for (const w of workshops) expect(w.seats! >= 12 && w.seats! <= 24, w.id).toBe(true);
  expect(real.filter((s) => s.kind === 'dinner')).toHaveLength(1);
  expect(speakers).toHaveLength(22);
  expect(new Set(real.flatMap((s) => s.speakers)).size).toBe(22);
  expect(questions).toHaveLength(14);
  // Everyone gets time to eat: lunch is an hour or more on both days.
  for (const d of event.days)
    expect(sessions.some((s) => s.day === d.date && s.kind === 'break' && s.from < '13:00' && s.to >= '13:00')).toBe(true);
});

test('the check finds a speaker and a room used twice', () => {
  const at = (from: string, to: string) => ({ startsAt: toUtc('2027-05-14', from), endsAt: toUtc('2027-05-14', to) });
  const s = (id: string, room: string, who: string, from: string, to: string) => ({ id, title: id, kind: 'talk', room, speakers: [{ id: who, name: who }], ...at(from, to) });
  const kinds = (list: ReturnType<typeof s>[]) => programProblems(list).map((p) => p.kind);
  expect(kinds([s('a', 'loft', 'x', '10:00', '11:00'), s('b', 'beamhouse', 'x', '10:30', '11:30')])).toEqual(['speaker']);
  expect(kinds([s('a', 'loft', 'x', '10:00', '11:00'), s('b', 'loft', 'y', '10:30', '11:30')])).toEqual(['room']);
  expect(kinds([s('a', 'loft', 'x', '10:00', '11:00'), s('b', 'loft', 'y', '11:05', '11:30')])).toEqual(['walk']);
  expect(kinds([s('a', 'loft', 'x', '10:00', '11:00'), s('b', 'loft', 'y', '11:15', '11:30')])).toEqual([]);
});

test('times survive a clock change and a visitor in Tokyo', () => {
  // The clocks in Milwaukee go forward on March 14, 2027, and back on November 7.
  expect(new Date(toUtc('2027-03-13', '09:00')).toISOString()).toBe('2027-03-13T15:00:00.000Z');
  expect(new Date(toUtc('2027-03-14', '09:00')).toISOString()).toBe('2027-03-14T14:00:00.000Z');
  expect(new Date(toUtc('2027-03-14', '01:30')).toISOString()).toBe('2027-03-14T07:30:00.000Z');
  expect(new Date(toUtc('2027-11-07', '09:00')).toISOString()).toBe('2027-11-07T15:00:00.000Z');
  const across = [toUtc('2027-11-06', '22:00'), toUtc('2027-11-07', '03:00')] as const;
  expect(clockRange(...across)).toBe('10:00 p.m.–3:00 a.m.');
  expect(across[1] - across[0]).toBe(6 * 3_600_000);

  const start = toUtc('2027-05-14', '09:15');
  expect(new Date(start).toISOString()).toBe('2027-05-14T14:15:00.000Z');
  expect(clockText(start)).toBe('9:15 a.m.');
  expect(zoneOffset(start, 'Asia/Tokyo')).toBe(9 * 3_600_000);
  expect(visitorZoneNote(start, 'Asia/Tokyo')).toEqual({ city: 'Tokyo', here: '9:15 a.m.', there: '11:15 p.m.' });
  const evening = toUtc('2027-05-14', '19:00');
  expect(visitorZoneNote(evening, 'Asia/Tokyo')!.there).toBe('9:00 a.m. on May 15');
  expect(localDate(evening)).toBe('2027-05-14');
  // Chicago and Winnipeg share a clock, so there is nothing to say.
  expect(visitorZoneNote(start, 'America/Winnipeg')).toBeNull();
});

test('a clash is named, and the other times fit', async () => {
  const { sessions: all } = await getProgram();
  const get = (id: string) => all.find((s) => s.id === id)!;
  const chosen = [get('forty-one-years-of-rye'), get('shape-score-repeat')];
  expect(clashesWith(chosen[1]!, chosen).map((s) => s.id)).toEqual(['forty-one-years-of-rye']);
  const other = otherTimes(chosen[1]!, all, chosen);
  expect(other.map((s) => s.id)).toEqual(['rye-in-a-loaf-pan', 'bread-for-900-children']);
});

test('2 seats at the same time are refused, on the form and on the ticket', async () => {
  const both = ['the-long-table', 'look-closer'];
  await runOp('program.save', { ...((await runOp('program.get', {}, actor('owner'), ORIGIN, false)) as { sessions: { id: string; speakers: { id: string }[]; startsAt: number; endsAt: number }[] }).sessions.filter((s) => s.id === 'look-closer').map((s) => ({ ...s, speakers: s.speakers.map((p) => p.id), startsAt: toUtc('2027-05-14', '19:30'), endsAt: toUtc('2027-05-14', '20:30') }))[0] }, actor('owner'), ORIGIN, true);
  const result = await register({ people: [person('Greedy Guest')], sessions: both, website: '' }, ORIGIN);
  expect(result).toMatchObject({ ok: false, errors: { sessions: expect.stringContaining('at the same time') } });
  const token = await join('Greedy Guest', ['look-closer']);
  expect((await changeTicket(token, { sessions: both }, ORIGIN)).ok).toBe(false);
  expect((await getTicket(token))!.sessions.map((s) => s.id)).toEqual(['look-closer']);
});

test('only people who chose a session hear that it moved', async () => {
  await join('Chose It', ['koji-is-not-a-shortcut']);
  await join('Did Not');
  inbox.length = 0;
  const { sessions: list } = (await runOp('program.get', {}, actor('organizer'), ORIGIN, false)) as { sessions: { id: string; speakers: { id: string }[]; startsAt: number; endsAt: number }[] };
  const s = list.find((x) => x.id === 'koji-is-not-a-shortcut')!;
  const saved = await runOp('program.save', { ...s, speakers: s.speakers.map((p) => p.id), room: 'loft', startsAt: s.startsAt + 3 * 3_600_000, endsAt: s.endsAt + 3 * 3_600_000 }, actor('organizer'), ORIGIN, true);
  expect(saved).toMatchObject({ ok: true, moved: true, chosen: 1 });
  expect(inbox).toHaveLength(0);
  await runOp('program.tell', { id: s.id }, actor('organizer'), ORIGIN, true);
  expect(inbox.map((m) => m.to)).toEqual(['chose.it@mail.test']);
  expect(inbox[0]!.text).toContain('Drying Loft');
});

test('CSV goes out safe and comes back whole', async () => {
  const nasty = ['=HYPERLINK("http://x.test","hi")', '+1 414 555 0100', '-2+3', '@SUM(A1)', '\t=1', 'plain, "quoted"', 'two\nlines'];
  const csv = toCsv([['Text'], ...nasty.map((n) => [n])]);
  for (const cell of csv.split('\r\n').slice(1)) expect(cell.replace(/^"/, '')).not.toMatch(/^[=+\-@\t]/);
  expect(parseCsv(csv).slice(1).flat()).toEqual(nasty);

  const file = 'Name;Email;Ticket type;Notes\r\n"=cmd|\' /C calc\'!A0 Person";f1@mail.test;Student;+49 30\r\nNo Address;;;\r\nTwice;f1@mail.test;;\r\n';
  const preview = (await runOp('people.importPreview', { csv: file }, actor('organizer'), ORIGIN, true)) as { rows: { problem: string }[] };
  expect(preview.rows.map((r) => !!r.problem)).toEqual([false, true, true]);
  expect(await runOp('people.import', { csv: file, send: false }, actor('organizer'), ORIGIN, true)).toMatchObject({ added: 1, skipped: 2 });
  const out = (await runOp('people.export', {}, actor('organizer'), ORIGIN, false)) as string;
  expect(out).toContain("'=cmd|");
  expect(out).toContain("'+49 30");
  expect(out).not.toMatch(/(^|,|\n)"?[=+@]/);
});

test('the same name and choices always grow the same culture', () => {
  const a = [{ id: 'one', topic: 'bread' }, { id: 'two', topic: 'beer' }];
  const drawing = culture('Zoë  Müller', a);
  expect(culture('zoe muller', [...a].reverse())).toEqual(drawing);
  expect(culture('Zoë Müller', a.slice(0, 1))).not.toEqual(drawing);
  expect(culture('Zoe Mueller', a)).not.toEqual(drawing);
  // Growing keeps what is there: neither a session nor another letter moves the
  // threads and dots of the name.
  const name = (c: typeof drawing) =>
    c.marks.filter((m) => /^(thread|dot)\d/.test(m.id)).map(({ id, at, threads }) => ({ id, at, threads }));
  const more = culture('Zoë Müller', [...a, { id: 'three', topic: 'cheese' }]);
  expect(name(more)).toEqual(name(drawing));
  const longer = culture('Zoë Müllerin', a);
  for (const mark of name(drawing)) expect(name(longer)).toContainEqual(mark);
});

test('every culture fills its dish and stays inside it, with or without sessions', () => {
  const people = samplePeople(sessions, DEMO_NOW);
  const topics = new Map(sessions.map((s) => [s.id, s.topic]));
  const names = [...people.map((p) => p.name), 'Bo Li', 'Maximiliana Fotheringay-Vandersteen'];
  for (const [i, name] of names.entries()) {
    const chosen = (people[i]?.choices ?? []).map((c) => ({
      id: c.session,
      topic: topics.get(c.session)
    }));
    for (const picks of [[], chosen]) {
      const spots = culture(name, picks).marks.flatMap((m) => m.shapes);
      for (const s of spots) {
        expect(Math.hypot(s.x - 500, s.y - 500) + s.r + s.ring / 2).toBeLessThanOrEqual(498);
      }
      // Something grows far from the middle in each eighth of the dish.
      const eighths = new Set(
        spots
          .filter((s) => Math.hypot(s.x - 500, s.y - 500) > 280)
          .map((s) => Math.floor(((Math.atan2(s.y - 500, s.x - 500) + Math.PI) / Math.PI) * 4) % 8)
      );
      expect(eighths.size, `${name}, ${picks.length} sessions`).toBe(8);
    }
  }
});

test('312 sample registrations, always the same, with full workshops', async () => {
  const people = samplePeople(sessions, DEMO_NOW);
  expect(people).toHaveLength(312);
  expect(samplePeople(sessions, DEMO_NOW)).toEqual(people);
  expect(new Set(people.map((p) => p.email)).size).toBe(312);
  const span = people.at(-1)!.createdAt - people[0]!.createdAt;
  expect(span).toBeGreaterThan(8 * 7 * 86_400_000);
  expect(span).toBeLessThanOrEqual(9 * 7 * 86_400_000);
  const states = people.flatMap((p) => p.choices);
  let full = 0;
  for (const s of sessions.filter((x) => x.seats)) {
    const taken = states.filter((c) => c.session === s.id && c.state === 'seat').length;
    expect(taken).toBeLessThanOrEqual(s.seats!);
    if (taken === s.seats) full++;
  }
  expect(full).toBeGreaterThanOrEqual(3);
  expect(states.some((c) => c.state === 'waiting')).toBe(true);
  expect(people.some((p) => p.status === 'canceled')).toBe(true);
  expect(people.find((p) => p.name.length === 34)).toBeTruthy();
  await freshEvent({ samples: true });
  const { people: stored } = (await runOp('people.list', {}, actor('owner'), ORIGIN, false)) as { people: unknown[] };
  expect(stored).toHaveLength(312);
  await runOp('messages.send', { audience: 'all', subject: 'Hello', body: 'Hello' }, actor('owner'), ORIGIN, true);
  expect(inbox).toHaveLength(0);
});

test('sessions that overlap in 1 room get lanes, and all others keep the full width', () => {
  const at = (id: string, room: string, startsAt: number, endsAt: number) => ({ id, room, startsAt, endsAt });
  const side = lanes([
    at('long', 'beamhouse', 0, 60),
    at('late', 'beamhouse', 40, 80),
    at('third', 'beamhouse', 60, 90),
    at('after', 'beamhouse', 90, 120),
    at('else', 'cellar', 0, 60)
  ]);
  expect(Object.fromEntries(side)).toEqual({
    long: { lane: 0, of: 2 },
    late: { lane: 1, of: 2 },
    // The first lane is free again when the long one ends.
    third: { lane: 0, of: 2 },
    after: { lane: 0, of: 1 },
    else: { lane: 0, of: 1 }
  });
});
