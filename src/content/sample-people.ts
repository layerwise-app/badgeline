import { event } from '~/event.config';
import { hash, rng } from '~/lib/rng';
import type { SessionFile } from './types';

/**
 * 312 made-up registrations over 9 weeks, always the same ones. They fill the
 * demo at /demo, and an empty database when `parts.samplePeople` is on.
 */
export type SamplePerson = {
  id: string;
  group: string;
  code: string;
  name: string;
  badgeName: string;
  email: string;
  ticketType: string;
  status: 'confirmed' | 'waiting' | 'canceled';
  diet: string[];
  dietNote: string;
  access: string[];
  accessNote: string;
  notes: string;
  source: string;
  createdAt: number;
  canceledAt: number | null;
  choices: {
    session: string;
    state: 'going' | 'seat' | 'waiting';
    movedUpAt: number | null;
    createdAt: number;
  }[];
};

const first =
  'Ada Amara Ana Anders Aisha Arlo Astrid Beatriz Ben Bo Brigid Callum Carmen Cedric Chidi Clara Cole Dana Darius Delia Desmond Dina Eamon Edith Elias Elif Emil Esther Farid Fern Fiona Gao Gloria Grant Greta Hana Harold Hector Helen Ibrahim Ida Imani Ines Isaac Ivy Jamal Jana Jonas Josefa Joyce Kai Kamala Keiko Kenji Lars Layla Leon Lin Lola Lucia Luther Mabel Magnus Mai Malik Marta Mei Milo Mina Mohan Nadia Nia Nils Noor Olive Omar Opal Oscar Paloma Pavel Petra Phoebe Quinn Rafael Rosa Ruben Ruth Sabine Salma Sanjay Selma Silas Sofia Sven Tamar Theo Thuy Tomas Una Vera Viktor Wanda Wes Yara Yusuf Zadie Zora'.split(
    ' '
  );
const last =
  'Abara Acosta Adler Alvarez Andersen Aziz Baker Banerjee Becker Bell Bianchi Bishop Blum Boateng Brandt Calder Castillo Chen Clarke Cohen Crane Cruz Dahl Desai Diaz Doyle Eze Farrow Fischer Flores Fontaine Fuchs Gallo Garner Gupta Haas Hale Hansen Hoang Holt Ito Jablonski Jensen Johar Kane Kaplan Kaur Keller Khan Kim Klein Kruger Lam Larsen Lee Lind Lopez Lutz Malone Marsh Mbeki Mendez Meyer Mills Moreau Nakamura Ndiaye Nguyen Nowak Oduya Okafor Olsen Ortiz Osei Park Patel Perez Pham Pike Porter Quist Rahman Ramos Reyes Rossi Rowe Ruiz Sato Schultz Shah Sharif Silva Singh Sokolov Stone Suzuki Tanaka Tate Thorne Torres Tran Vance Vega Vogel Voss Walsh Weiss Wells Wolf Wong Yang York Zapata Ziegler'.split(
    ' '
  );

const WEEK = 7 * 86_400_000;

export function samplePeople(files: SessionFile[], end: number): SamplePerson[] {
  const next = rng('ferment-sample-2027');
  const pick = <T,>(list: T[]) => list[Math.floor(next() * list.length)]!;
  const sessions = files.filter((s) => s.kind !== 'break');
  const start = end - 9 * WEEK;
  const seats = new Map(sessions.map((s) => [s.id, s.seats ?? Infinity]));
  // Weeks 1, 2, 8, and 9 are the busy ones: the opening and the reminder.
  const weights = [1.8, 1.2, 0.8, 0.6, 0.6, 0.8, 1, 1.5, 1.7];
  const total = weights.reduce((a, b) => a + b);
  const times = Array.from({ length: 312 }, () => {
    let at = next() * total;
    let week = 0;
    while (at > weights[week]!) at -= weights[week++]!;
    const day = Math.floor((at / weights[week]!) * 7);
    const hour = 13 + Math.floor((next() + next()) * 6.5);
    return start + week * WEEK + day * 86_400_000 + (hour + next()) * 3_600_000 - 13 * 3_600_000;
  }).sort((a, b) => a - b);

  const pull: Record<string, number> = {
    'shape-score-repeat': 0.082,
    'one-cabbage-four-krauts': 0.062,
    'six-ages-of-one-cheese': 0.095,
    'look-closer': 0.065,
    'miso-for-december': 0.085,
    'fresh-curd-in-75-minutes': 0.034,
    'rye-in-a-loaf-pan': 0.078,
    'bottle-a-small-beer': 0.03,
    'the-long-table': 0.585
  };
  const used = new Set<string>();
  const people: SamplePerson[] = [];
  let group = '';
  let left = 0;
  times.forEach((at, i) => {
    let name = '';
    do name = `${pick(first)} ${pick(last)}`;
    while (used.has(name));
    if (i === 47) name = 'Maximiliana Fotheringay-Oyelowo II';
    if (i === 130) name = 'Bo Li';
    used.add(name);
    if (left > 0) left--;
    else {
      group = `sample-group-${i}`;
      left = next() < 0.16 ? 1 + Math.floor(next() * 3) : 0;
    }
    const diet: string[] = [];
    if (next() < 0.24) diet.push('vegetarian');
    else if (next() < 0.11) diet.push('vegan');
    if (next() < 0.08) diet.push('gluten-free');
    if (next() < 0.06) diet.push('dairy-free');
    if (next() < 0.045) diet.push('nut-allergy');
    if (next() < 0.05) diet.push('halal');
    if (next() < 0.02) diet.push('kosher');
    if (next() < 0.09) diet.push('no-alcohol');
    const access: string[] = [];
    if (next() < 0.045) access.push('step-free');
    if (next() < 0.03) access.push('seat');
    if (next() < 0.03) access.push('captions');
    if (next() < 0.012) access.push('asl');
    if (next() < 0.03) access.push('quiet');
    if (next() < 0.02) access.push('companion');
    const type = next();
    const id = `sample-${String(i + 1).padStart(3, '0')}`;
    people.push({
      id,
      group,
      code: [0, 1, 2, 3]
        .map((n) => hash(`${id}/${n}`).toString(16).padStart(8, '0'))
        .join(''),
      name,
      badgeName: name,
      email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`,
      ticketType: type < 0.78 ? 'regular' : type < 0.94 ? 'student' : 'speaker',
      status: 'confirmed',
      diet,
      dietNote:
        i % 61 === 7
          ? 'Severe peanut allergy, carries an EpiPen.'
          : i % 83 === 5
            ? 'No mushrooms, please.'
            : '',
      access,
      accessNote:
        i % 97 === 11
          ? 'Uses a power wheelchair, 27 inches wide.'
          : i % 101 === 3
            ? 'Service dog, medium size.'
            : '',
      notes: i % 90 === 20 ? 'Offered to help at the swap table.' : '',
      source: i % 26 === 9 ? 'hand' : 'site',
      createdAt: Math.round(at),
      canceledAt: null,
      choices: []
    });
    const person = people[i]!;
    const mine: SessionFile[] = [];
    for (const s of sessions) {
      const chance = pull[s.id] ?? 0.34;
      const boost = s.day === '2027-05-14' ? 1 : 0.95;
      if (next() > chance * boost) continue;
      if (
        mine.some((m) => m.day === s.day && m.from < s.to && s.from < m.to)
      )
        continue;
      mine.push(s);
      let state: 'going' | 'seat' | 'waiting' = 'going';
      if (s.seats) {
        const free = seats.get(s.id)!;
        state = free > 0 ? 'seat' : 'waiting';
        if (free > 0) seats.set(s.id, free - 1);
      }
      person.choices.push({
        session: s.id,
        state,
        movedUpAt: null,
        createdAt: person.createdAt
      });
    }
    // Now and then someone earlier cancels, and the first in line moves up.
    if (i > 20 && i % 17 === 0) {
      const gone = people[Math.floor(next() * (i - 10))]!;
      if (gone.status === 'confirmed' && gone.name.length < 30) {
        gone.status = 'canceled';
        gone.canceledAt = Math.round(at + 3_600_000);
        for (const c of gone.choices) {
          if (c.state !== 'seat') continue;
          const up = people
            .filter((p) => p.status === 'confirmed')
            .flatMap((p) => p.choices)
            .find((o) => o.session === c.session && o.state === 'waiting');
          if (up) {
            up.state = 'seat';
            up.movedUpAt = gone.canceledAt;
          } else seats.set(c.session, seats.get(c.session)! + 1);
        }
        gone.choices = [];
      }
    }
  });
  return people.map((p) => ({
    ...p,
    ticketType: event.ticketTypes.some((t) => t.id === p.ticketType)
      ? p.ticketType
      : event.ticketTypes[0]!.id
  }));
}

/** The day the demo pretends to be looked at: 11 days before the event. */
export const DEMO_NOW = Date.UTC(2027, 4, 3, 17, 0);
