import type { ColorName } from '~/event.config';
import { hash, rng } from './rng';

/**
 * A ticket's colony. The name grows from the middle to the rim, and every
 * chosen session adds a colony of its topic, tied to the middle with threads.
 * Nothing depends on the order of clicks, so the same name and choices always
 * make the same drawing. All of it stays inside the dish.
 */
export type CultureMark = {
  id: string;
  at: [number, number];
  threads: { d: string; width: number }[];
  shapes: {
    x: number;
    y: number;
    r: number;
    /** 0 fills the circle; more draws a ring this wide. */
    ring: number;
    ink: 'ink' | 'second' | 'agar';
  }[];
};
export type Culture = {
  agar: ColorName;
  ink: ColorName;
  second: ColorName;
  marks: CultureMark[];
};

const palettes: [ColorName, ColorName, ColorName][] = [
  ['mustard', 'rye', 'beet'],
  ['beet', 'milk', 'mustard'],
  ['pickle', 'rye', 'milk'],
  ['milk', 'beet', 'rye'],
  ['rye', 'mustard', 'milk']
];

const round = (n: number) => Math.round(n * 10) / 10;
const TURN = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** Letters that get a dot in the middle. Longer names grow more threads. */
const CORE = 18;

/** Same person, same letters: case, accents, and spaces don't count. */
export const cultureName = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
    .slice(0, 48);

export function culture(
  name: string,
  sessions: { id: string; topic?: string | null }[]
): Culture {
  const letters = cultureName(name);
  const [agar, ink, second] =
    palettes[hash(letters.slice(0, 1) || '?') % palettes.length]!;
  const start = (hash(letters.slice(0, 1)) % 360) * (TURN / 360);
  const marks: CultureMark[] = [];

  // The name fills the dish. Every letter is a dot in the middle, and from it
  // threads grow to the rim, fork, and end in spores. The first letters grow
  // more of them, so a short name fills its dish as well. A letter only
  // depends on the letters before it: typing on never moves what has grown.
  const dots: CultureMark[] = [];
  const at = (r: number, a: number): [number, number] => [
    round(500 + Math.cos(a) * r),
    round(500 + Math.sin(a) * r)
  ];
  for (let i = 0; i < letters.length; i++) {
    const code = letters.charCodeAt(i);
    const grow = rng(letters.slice(0, i + 1));
    const home = at(i < CORE ? 41 * Math.sqrt(i + 0.3) : 150, start + i * GOLDEN);
    if (i < CORE) {
      const r = round(15 + (code % 9) * 1.7);
      const ring = code % 4 === 0 ? 8 : 0;
      const [x, y] = home;
      dots.push({
        id: `dot${i}`,
        at: home,
        threads: [],
        shapes: [
          { x, y, r: r + 8, ring: 0, ink: 'agar' },
          { x, y, r, ring, ink: code % 5 === 0 ? 'second' : 'ink' }
        ]
      });
    }
    const mark: CultureMark = { id: `thread${i}`, at: home, threads: [], shapes: [] };
    const branches = i < 5 ? 4 : i < 22 ? 1 : 0;
    for (let k = 0; k < branches; k++) {
      const n = i + k * 5;
      const toward = branches > 1 ? ((((i * 0.618) % 1) + k) / branches) * TURN : i * GOLDEN;
      const angle = start + toward + (grow() - 0.5) * 0.16;
      const reach = 320 + ((code * 7 + n * 53) % 110);
      const bend = (grow() - 0.5) * 0.6;
      const tip = at(reach, angle);
      const c1 = at(190, angle + bend);
      const c2 = at(reach * 0.78, angle - bend * 0.4);
      mark.threads.push({
        d: `M${home.join(' ')}C${c1.join(' ')} ${c2.join(' ')} ${tip.join(' ')}`,
        width: 5 + (code % 4)
      });
      mark.shapes.push({
        x: tip[0],
        y: tip[1],
        r: round(11 + ((code + n) % 6) * 2.4),
        ring: (code + n) % 3 === 0 ? 6 : 0,
        ink: (code + n) % 4 === 0 ? 'second' : 'ink'
      });
      // 2 short forks near the end, each with a smaller spore.
      for (const side of [-1, 1]) {
        const fork = at(
          Math.min(466, reach + 6 + grow() * 34),
          angle + side * (0.12 + grow() * 0.08)
        );
        const from = at(reach - 58, angle);
        mark.threads.push({ d: `M${from.join(' ')}L${fork.join(' ')}`, width: 4.5 });
        mark.shapes.push({
          x: fork[0],
          y: fork[1],
          r: round(7 + grow() * 6),
          ring: 0,
          ink: side > 0 ? 'ink' : 'second'
        });
      }
    }
    if (branches) marks.push(mark);
  }

  // Each session looks for its own place and gives way only to a session that
  // is already there, so nothing overlaps and nearly nothing moves.
  const placed: { x: number; y: number; size: number }[] = [];
  const colonies = [...new Map(sessions.map((s) => [s.id, s])).values()].sort(
    (a, b) => hash(a.id) - hash(b.id) || (a.id < b.id ? -1 : 1)
  );

  for (const s of colonies) {
    const next = rng(`${letters}|${s.id}`);
    const wish = 66 + next() * 30;
    let best = { x: 0, y: 0, angle: 0, away: 0, size: 0 };
    for (let i = 0; i < 40 && best.size < wish; i++) {
      const angle = next() * TURN;
      const away = 205 + wish * 0.9 + next() * (239 - wish * 1.9);
      const x = 500 + Math.cos(angle) * away;
      const y = 500 + Math.sin(angle) * away;
      const room = Math.min(...placed.map((p) => Math.hypot(p.x - x, p.y - y) - p.size - 20), wish);
      if (room > best.size) best = { x, y, angle, away, size: room };
    }
    const size = Math.max(26, best.size);
    const { x, y, angle, away } = best.size ? best : { ...best, x: 500, y: 190, away: 310, angle: -TURN / 4 };
    placed.push({ x, y, size });
    const main = next() > 0.42 ? 'ink' : 'second';
    const other = main === 'ink' ? 'second' : 'ink';
    const mark: CultureMark = {
      id: s.id,
      at: [round(x), round(y)],
      threads: [],
      shapes: []
    };
    const add = (
      dx: number,
      dy: number,
      r: number,
      ring: number,
      color: 'ink' | 'second' | 'agar'
    ) =>
      mark.shapes.push({
        x: round(x + dx),
        y: round(y + dy),
        r: round(r),
        ring: round(ring),
        ink: color
      });

    const threads = 2 + Math.floor(next() * 2);
    for (let t = 0; t < threads; t++) {
      const spread = (t - (threads - 1) / 2) * 0.42;
      const a = angle + Math.PI + spread;
      const fromX = x + Math.cos(a) * size * 0.8;
      const fromY = y + Math.sin(a) * size * 0.8;
      const reach = away - size * 0.8 - 60 - next() * 50;
      const toX = x + Math.cos(a - spread * 0.7) * reach;
      const toY = y + Math.sin(a - spread * 0.7) * reach;
      const bend = (next() - 0.5) * 60;
      const side = a + Math.PI / 2;
      mark.threads.push({
        d: `M${round(fromX)} ${round(fromY)}C${round(fromX + Math.cos(a) * reach * 0.3 + Math.cos(side) * bend)} ${round(fromY + Math.sin(a) * reach * 0.3 + Math.sin(side) * bend)} ${round(toX - Math.cos(a) * reach * 0.3 - Math.cos(side) * bend)} ${round(toY - Math.sin(a) * reach * 0.3 - Math.sin(side) * bend)} ${round(toX)} ${round(toY)}`,
        width: round(5 + next() * 4)
      });
    }

    switch (s.topic) {
      case 'bread':
        // Rings, like the cut face of a coiled loaf.
        add(0, 0, size, 0, main);
        for (let r = size - 9; r > 6; r -= 15) add(0, 0, r, 5, 'agar');
        break;
      case 'cheese':
        // A solid wheel with holes.
        add(0, 0, size, 0, main);
        for (let i = 0; i < 6; i++) {
          const a = next() * TURN;
          const d = next() * size * 0.62;
          add(Math.cos(a) * d, Math.sin(a) * d, 5 + next() * size * 0.17, 0, 'agar');
        }
        break;
      case 'beer':
        // A head of bubbles.
        for (let i = 0; i < 17; i++) {
          const a = i * GOLDEN;
          const d = size * 0.25 * Math.sqrt(i);
          add(
            Math.cos(a) * d,
            Math.sin(a) * d,
            size * (0.12 + next() * 0.13),
            i % 3 === 0 ? 0 : 4.5,
            i % 5 === 0 ? other : main
          );
        }
        break;
      case 'pickles': {
        // A slice: skin, flesh, and seeds.
        add(0, 0, size, 9, main);
        add(0, 0, size * 0.74, 3, main);
        const seeds = 9;
        for (let i = 0; i < seeds; i++) {
          const a = (i / seeds) * TURN + angle;
          add(Math.cos(a) * size * 0.42, Math.sin(a) * size * 0.42, 5.5, 0, other);
        }
        break;
      }
      default: {
        // A burst of spores.
        add(0, 0, size * 0.34, 0, main);
        const rays = 15;
        for (let i = 0; i < rays; i++) {
          const a = (i / rays) * TURN + angle;
          for (let k = 1; k <= 3; k++) {
            const d = size * (0.34 + k * 0.22);
            add(Math.cos(a) * d, Math.sin(a) * d, 7.5 - k * 1.7, 0, k === 2 ? other : main);
          }
        }
      }
    }
    // The colony clears the ground it grows on.
    mark.shapes.unshift({ x: round(x), y: round(y), r: round(size + 17), ring: 0, ink: 'agar' });
    // Strays around the edge.
    for (let i = 0; i < 5; i++) {
      const a = next() * TURN;
      const d = size + 8 + next() * 14;
      add(Math.cos(a) * d, Math.sin(a) * d, 4 + next() * 4, 0, next() > 0.5 ? main : other);
    }
    marks.push(mark);
  }
  // A spore that a colony would cut in half gives way completely.
  for (const m of marks)
    if (m.id.startsWith('thread'))
      m.shapes = m.shapes.filter((s) =>
        placed.every((p) => Math.hypot(p.x - s.x, p.y - s.y) > p.size + 17 + s.r)
      );
  // The letters lie on top of everything that grows from them.
  return { agar, ink, second, marks: [...marks, ...dots] };
}

/** The same drawing as an SVG file, for pictures and printing. */
export function cultureSvg(c: Culture, colors: Record<ColorName, string>) {
  const pick = { ink: colors[c.ink], second: colors[c.second], agar: colors[c.agar] };
  // Mark by mark, in the same order as on the page.
  const parts = c.marks.flatMap((m) => [
    ...m.threads.map(
      (t) => `<path d="${t.d}" fill="none" stroke="${pick.ink}" stroke-width="${t.width}" stroke-linecap="round"/>`
    ),
    ...m.shapes.map((s) =>
      s.ring
        ? `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="none" stroke="${pick[s.ink]}" stroke-width="${s.ring}"/>`
        : `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="${pick[s.ink]}"/>`
    )
  ]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000"><circle cx="500" cy="500" r="498" fill="${pick.agar}"/>${parts.join('')}</svg>`;
}
