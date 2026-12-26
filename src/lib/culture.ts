import type { ColorName } from '~/event.config';
import { hash, rng } from './rng';

/**
 * A ticket's colony. The name grows as a spiral of dots in the middle, 1 per
 * letter, and every chosen session adds a colony of its topic around it, tied
 * to the middle with threads. Nothing depends on the order of clicks, so the
 * same name and choices always make the same drawing, and adding 1 thing never
 * moves the rest.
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

  for (let i = 0; i < letters.length; i++) {
    const code = letters.charCodeAt(i);
    const angle = start + i * GOLDEN;
    const away = 31 * Math.sqrt(i + 0.35);
    const r = 9 + (code % 9) * 1.7;
    const x = 500 + Math.cos(angle) * away;
    const y = 500 + Math.sin(angle) * away;
    marks.push({
      id: `n${i}`,
      at: [round(x), round(y)],
      threads: [],
      shapes: [
        {
          x: round(x),
          y: round(y),
          r: round(r),
          ring: code % 4 === 0 ? 5 : 0,
          ink: code % 5 === 0 ? 'second' : 'ink'
        }
      ]
    });
  }

  const colonies = [...new Map(sessions.map((s) => [s.id, s])).values()]
    .map((s) => {
      const next = rng(`${letters}|${s.id}`);
      return {
        s,
        next,
        angle: next() * TURN,
        away: 250 + next() * 105,
        size: 42 + next() * 48
      };
    })
    .sort((a, b) => b.size - a.size || (a.s.id < b.s.id ? -1 : 1));

  for (const { s, next, angle, away, size } of colonies) {
    const x = 500 + Math.cos(angle) * away;
    const y = 500 + Math.sin(angle) * away;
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

    const threads = 3 + Math.floor(next() * 3);
    for (let t = 0; t < threads; t++) {
      const spread = (t - (threads - 1) / 2) * 0.42;
      const a = angle + Math.PI + spread;
      const fromX = x + Math.cos(a) * size * 0.8;
      const fromY = y + Math.sin(a) * size * 0.8;
      const reach = away * (0.45 + next() * 0.45);
      const toX = x + Math.cos(a - spread * 0.7) * reach;
      const toY = y + Math.sin(a - spread * 0.7) * reach;
      const bend = (next() - 0.5) * 130;
      const side = a + Math.PI / 2;
      mark.threads.push({
        d: `M${round(fromX)} ${round(fromY)}C${round(fromX + Math.cos(a) * reach * 0.3 + Math.cos(side) * bend)} ${round(fromY + Math.sin(a) * reach * 0.3 + Math.sin(side) * bend)} ${round(toX - Math.cos(a) * reach * 0.3 - Math.cos(side) * bend)} ${round(toY - Math.sin(a) * reach * 0.3 - Math.sin(side) * bend)} ${round(toX)} ${round(toY)}`,
        width: round(2.5 + next() * 3)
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
    // Strays around the edge.
    for (let i = 0; i < 5; i++) {
      const a = next() * TURN;
      const d = size + 10 + next() * 26;
      add(Math.cos(a) * d, Math.sin(a) * d, 2.5 + next() * 4, 0, next() > 0.5 ? main : other);
    }
    marks.push(mark);
  }
  return { agar, ink, second, marks };
}

/** The same drawing as an SVG file, for pictures and printing. */
export function cultureSvg(c: Culture, colors: Record<ColorName, string>) {
  const pick = { ink: colors[c.ink], second: colors[c.second], agar: colors[c.agar] };
  const threads = c.marks.flatMap((m) =>
    m.threads.map(
      (t) => `<path d="${t.d}" fill="none" stroke="${pick.ink}" stroke-width="${t.width}" stroke-linecap="round"/>`
    )
  );
  const shapes = c.marks.flatMap((m) =>
    m.shapes.map((s) =>
      s.ring
        ? `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="none" stroke="${pick[s.ink]}" stroke-width="${s.ring}"/>`
        : `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="${pick[s.ink]}"/>`
    )
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000"><circle cx="500" cy="500" r="498" fill="${pick.agar}"/>${threads.join('')}${shapes.join('')}</svg>`;
}
