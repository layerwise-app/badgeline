import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { resultLine, scanGate } from '~/lib/scan-gate';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test('a code in view counts once, also with missed frames and a second code', () => {
  const gate = scanGate();
  expect(gate('a', 0)).toBe(true);
  for (let t = 100; t < 20_000; t += 100) expect(gate('a', t)).toBe(false);
  // 2 seconds without a reading are still the same visit.
  expect(gate('a', 21_900)).toBe(false);
  // 2 tickets in view take turns, and neither counts twice.
  expect(gate('b', 22_000)).toBe(true);
  for (let t = 22_100; t < 26_000; t += 200) {
    expect(gate('a', t)).toBe(false);
    expect(gate('b', t + 100)).toBe(false);
  }
  // Gone for longer, it counts again.
  expect(gate('a', 40_000)).toBe(true);
});

test('the next result takes over by itself, after 1.5 seconds at the earliest', () => {
  const shown: (string | null)[] = [];
  const line = resultLine<string>((r) => shown.push(r), (r) => (r === 'welcome' ? 2200 : null));
  line.add('already');
  vi.advanceTimersByTime(60_000);
  expect(shown).toEqual(['already']);
  // It was up long enough, so the next one shows at once.
  line.add('wrong');
  vi.advanceTimersByTime(0);
  expect(shown).toEqual(['already', 'wrong']);
  vi.advanceTimersByTime(300);
  line.add('welcome');
  line.add('unknown');
  vi.advanceTimersByTime(1199);
  expect(shown.at(-1)).toBe('wrong');
  vi.advanceTimersByTime(1);
  expect(shown.at(-1)).toBe('welcome');
  vi.advanceTimersByTime(1499);
  expect(shown.at(-1)).toBe('welcome');
  vi.advanceTimersByTime(1);
  expect(shown.at(-1)).toBe('unknown');
  // Nothing follows, so it waits for a tap.
  vi.advanceTimersByTime(60_000);
  expect(shown.at(-1)).toBe('unknown');
  line.next();
  expect(shown.at(-1)).toBeNull();
  line.add('welcome');
  vi.advanceTimersByTime(2200);
  expect(shown.at(-1)).toBeNull();
});

test('a tap for the result before never closes the one that just took over', () => {
  const shown: (string | null)[] = [];
  const line = resultLine<string>((r) => shown.push(r), () => null);
  line.add('already');
  line.add('wrong');
  vi.advanceTimersByTime(1500);
  line.next();
  expect(shown.at(-1)).toBe('wrong');
  vi.advanceTimersByTime(500);
  line.next();
  expect(shown.at(-1)).toBeNull();
});
