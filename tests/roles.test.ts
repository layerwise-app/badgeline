import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { db } from '~/db';
import { event } from '~/event.config';
import { doorAccessEnds } from '~/lib/time';
import { clock } from '~/server/clock';
import { ops, runOp, type OpName } from '~/server/dashboard.server';
import {
  acceptInvitation,
  invite,
  readInvitation,
  roleOf
} from '~/server/team.server';
import { close, inbox } from './cloudflare';
import { actor, freshEvent, join, MARCH, ORIGIN, rows } from './helpers';

beforeEach(() => freshEvent());
afterAll(close);

describe('roles', () => {
  const allowed: Record<string, OpName[]> = {
    door: ['door.choices', 'door.list', 'door.sync'],
    owner: ['team.list', 'team.invite', 'team.revoke', 'team.remove', 'setup.set', 'setup.removeSamples', 'setup.reloadProgram', 'setup.clearCheckIns']
  };
  const names = Object.keys(ops) as OpName[];

  test.each(names)('%s refuses strangers and the wrong roles', async (name) => {
    const { write } = ops[name];
    await expect(runOp(name, {}, null, ORIGIN, write)).rejects.toThrow('Sign in first');
    if (!allowed.door!.includes(name))
      await expect(runOp(name, {}, actor('door'), ORIGIN, write)).rejects.toThrow('Your role');
    if (allowed.owner!.includes(name))
      await expect(runOp(name, {}, actor('organizer'), ORIGIN, write)).rejects.toThrow('Your role');
    else expect(ops[name].roles).toContain('organizer');
    // A write can't be reached through the read endpoint.
    await expect(runOp(name, {}, actor('owner'), ORIGIN, !write)).rejects.toThrow('Unknown');
  });

  test('door staff never receive an email address', async () => {
    await join('Door Guest', ['look-closer'], { access: ['step-free'] });
    const [reg] = await rows<{ id: string }>(sql`select id from registration`);
    const choices = (await runOp('door.choices', {}, actor('door'), ORIGIN, false)) as {
      choices: { list: string }[];
    };
    expect(choices.choices).toHaveLength(2 + 9);
    for (const { list } of choices.choices) {
      const scan = { id: `s-${list}`, registrationId: reg!.id, list, door: 'Front door', scannedAt: MARCH, undone: false };
      const out = JSON.stringify([
        await runOp('door.list', { list }, actor('door'), ORIGIN, false),
        await runOp('door.sync', { list, scans: [scan] }, actor('door'), ORIGIN, true)
      ]);
      expect(out).toContain('Door Guest');
      expect(out).not.toContain('@');
      expect(out).not.toContain('token');
    }
  });

  test('no dashboard function ever returns a private ticket token', async () => {
    const token = await join('Token Owner', ['look-closer']);
    for (const name of ['overview.get', 'people.list', 'people.export', 'badges.list', 'messages.list', 'program.get'] as const)
      expect(JSON.stringify(await runOp(name, {}, actor('owner'), ORIGIN, false))).not.toContain(token);
  });

  test('door access ends the day after the event', async () => {
    await db.run(sql`insert into member (email, role, created_at) values ('door@team.test', 'door', 0), ('org@team.test', 'organizer', 0)`);
    clock.now = () => doorAccessEnds - 1;
    expect(new Date(doorAccessEnds).toISOString()).toBe('2027-05-17T05:00:00.000Z');
    expect(await roleOf('Door@team.test')).toBe('door');
    clock.now = () => doorAccessEnds;
    expect(await roleOf('door@team.test')).toBeNull();
    expect(await roleOf('org@team.test')).toBe('organizer');
    expect(await roleOf(event.owners[0]!)).toBe('owner');
    expect(await roleOf('stranger@mail.test')).toBeNull();
  });

  test('an invitation works once and expires in 7 days', async () => {
    await invite('new@team.test', 'door', actor('owner'), ORIGIN);
    const token = /invite\/([0-9a-f]{32})/.exec(inbox[0]!.text)![1]!;
    expect(await readInvitation(token)).toEqual({ email: 'new@team.test', role: 'door' });
    expect(await readInvitation(token)).not.toBeNull();
    const tries = await Promise.all(Array.from({ length: 6 }, () => acceptInvitation(token)));
    expect(tries.filter(Boolean)).toHaveLength(1);
    await invite('slow@team.test', 'organizer', actor('owner'), ORIGIN);
    const slow = /invite\/([0-9a-f]{32})/.exec(inbox[1]!.text)![1]!;
    clock.now = () => MARCH + 7 * 86_400_000;
    expect(await acceptInvitation(slow)).toBeNull();
    expect(await roleOf('slow@team.test')).toBeNull();
  });
});

