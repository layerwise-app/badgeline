import { sql } from 'drizzle-orm';
import { db } from '~/db';
import { event } from '~/event.config';
import { emptyPerson, type PersonInput } from '~/lib/form';
import { clock } from '~/server/clock';
import { ensureProgram, forgetProgram } from '~/server/program.server';
import { register } from '~/server/registration.server';
import type { Actor, Role } from '~/server/team.server';
import { inbox, mailbox } from './cloudflare';

export const ORIGIN = 'https://ferment.test';
export const MARCH = Date.UTC(2027, 2, 20, 15);

/** An empty event: the program is in, and nobody has registered. */
export async function freshEvent(options: { samples?: boolean } = {}) {
  const [first, ...rest] = [
    'check_in',
    'choice',
    'registration',
    'session_speaker',
    'program_session',
    'speaker',
    'room',
    'email',
    'email_day',
    'message',
    'setting',
    'member',
    'invitation',
    'rate_limit'
  ].map((table) => db.run(sql.raw(`delete from ${table}`)));
  await db.batch([first!, ...rest]);
  event.parts.samplePeople = !!options.samples;
  clock.now = () => MARCH;
  mailbox.error = null;
  inbox.length = 0;
  forgetProgram();
  await ensureProgram();
}

export const person = (name: string, more: Partial<PersonInput> = {}): PersonInput => ({
  ...emptyPerson(),
  name,
  badgeName: name,
  email: `${name.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@mail.test`,
  ...more
});

/** Registers 1 person and returns their private token. */
export async function join(name: string, sessions: string[] = [], more: Partial<PersonInput> = {}) {
  const result = await register(
    { people: [person(name, more)], sessions, website: '' },
    ORIGIN
  );
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return /ticket\/([0-9a-f]{32})/.exec(result.next)![1]!;
}

export const rows = <T>(query: ReturnType<typeof sql>) => db.all<T>(query);

export const actor = (role: Role): Actor => ({
  id: `user-${role}`,
  email: role === 'owner' ? event.owners[0]! : `${role}@team.test`,
  role
});
