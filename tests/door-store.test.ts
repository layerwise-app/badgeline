import { expect, test } from 'vitest';
import type { DoorList, Scan } from '~/lib/door';
import { winners } from '~/lib/door';
import { createDoor, memoryKeep } from '~/lib/door-store';
import { fitName } from '~/lib/fit';

const LIST = 'day:2027-05-14';
const person = (id: string) => ({
  id,
  codes: [id.repeat(32).slice(0, 32)],
  name: `Person ${id}`,
  type: 'regular',
  access: [],
  accessNote: '',
  status: 'confirmed' as const,
  seat: false
});

/** A small server that 2 phones share. */
function server() {
  const scans = new Map<string, Scan>();
  let on = true;
  let time = 1000;
  const checkIns = () => winners([...scans.values()]);
  const guard = () => {
    if (!on) throw new Error('No connection');
  };
  return {
    scans,
    offline: () => (on = false),
    online: () => (on = true),
    now: () => time,
    pass: (ms: number) => (time += ms),
    source: {
      load: async (list: string): Promise<DoorList> => {
        guard();
        return { list, title: 'Friday', people: [person('a'), person('b')], checkIns: checkIns(), at: time };
      },
      sync: async (_: string, sent: Scan[]) => {
        guard();
        for (const s of sent) scans.set(s.id, { ...s, undone: s.undone || !!scans.get(s.id)?.undone });
        return { at: time, stored: sent.map((s) => s.id), checkIns: checkIns() };
      }
    }
  };
}
const A = 'a'.repeat(32);

test('2 offline doors let the same person in; the later one learns it after the sync', async () => {
  for (const order of ['first door first', 'second door first']) {
    const s = server();
    const front = createDoor(s.source, memoryKeep(), s.now, () => 'front-scan');
    const yard = createDoor(s.source, memoryKeep(), s.now, () => 'yard-scan');
    await front.open(LIST, 'Front door');
    await yard.open(LIST, 'Yard door');
    s.offline();
    expect(front.scan(A).result).toBe('welcome');
    s.pass(60_000);
    expect(yard.scan(A).result).toBe('welcome');
    expect(front.scan(A).result).toBe('already');
    await front.sync();
    expect(front.get()).toMatchObject({ online: false, waiting: ['front-scan'] });
    s.online();
    for (const d of order === 'first door first' ? [front, yard, front] : [yard, front, yard]) await d.sync();
    expect(s.scans.size).toBe(2);
    expect(front.get().doubles).toEqual([]);
    expect(yard.get().doubles).toMatchObject([{ name: 'Person a', first: { door: 'Front door', at: 1000 } }]);
    expect(yard.scan(A)).toMatchObject({ result: 'already', checkIn: { door: 'Front door' } });
  }
});

test('scans and the list survive a reload without a connection', async () => {
  const s = server();
  const keep = memoryKeep();
  const door = createDoor(s.source, keep, s.now);
  await door.open(LIST, 'Front door');
  s.offline();
  door.scan(A);
  const again = createDoor(s.source, keep, s.now);
  expect(await again.open(LIST, 'Front door')).toBe(true);
  expect(again.scan(A).result).toBe('already');
  s.online();
  await again.sync();
  await again.sync();
  expect(s.scans.size).toBe(1);
  expect(again.get().waiting).toEqual([]);
});

test('undo reaches the server, and the ticket works again', async () => {
  const s = server();
  let n = 0;
  const door = createDoor(s.source, memoryKeep(), s.now, () => `scan-${n++}`);
  await door.open(LIST, 'Front door');
  door.scan(A);
  await door.sync();
  expect(door.undo()?.id).toBe('a');
  await door.sync();
  expect(winners([...s.scans.values()])).toEqual({});
  expect(door.scan(A).result).toBe('welcome');
});

test('a phone with a wrong clock stores the right time', async () => {
  const s = server();
  s.pass(5_000_000);
  const door = createDoor(s.source, memoryKeep(), () => s.now() - 3_600_000);
  await door.open(LIST, 'Front door');
  door.scan(A);
  await door.sync();
  expect([...s.scans.values()][0]!.scannedAt).toBe(s.now());
});

test('long names always fit a badge', () => {
  const measure = (t: string) => t.length * 0.4;
  for (const name of ['Bo Li', 'Maximiliana Fotheringay-Oyelowo II', 'X'.repeat(60), 'A B C D E F G H I J K L']) {
    const { lines, size } = fitName(name, 60, 30, measure);
    expect(Math.max(...lines.map(measure)) * size).toBeLessThanOrEqual(60.001);
    expect(lines.length * size * 0.8).toBeLessThanOrEqual(30.001);
    expect(lines.join(' ').replaceAll('- ', '-')).toBe(name);
  }
});
