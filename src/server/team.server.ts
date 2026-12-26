import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '~/db';
import { invitation, member } from '~/db/schema';
import { event } from '~/event.config';
import { cleanEmail, isEmail } from '~/lib/form';
import { doorAccessEnds } from '~/lib/time';
import { clock, secret, sha256 } from './clock';
import { mails } from './emails';
import { enqueue, trySending } from './outbox.server';

export type Role = 'owner' | 'organizer' | 'door';
export type Actor = { id: string; email: string; role: Role };

const WEEK = 7 * 86_400_000;
const isOwner = (email: string) =>
  event.owners.some((o) => o.toLowerCase() === email);

/** The role of an address right now, or null. Door access ends by itself. */
export async function roleOf(address: string): Promise<Role | null> {
  const email = address.toLowerCase();
  if (isOwner(email)) return 'owner';
  const [row] = await db.select().from(member).where(eq(member.email, email));
  if (!row) return null;
  if (row.role === 'door' && clock.now() >= doorAccessEnds) return null;
  return row.role;
}

export async function listTeam() {
  const now = clock.now();
  const [members, invites] = await db.batch([
    db.select().from(member).orderBy(member.createdAt),
    db
      .select({
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        expiresAt: invitation.expiresAt
      })
      .from(invitation)
      .where(and(isNull(invitation.acceptedAt), gt(invitation.expiresAt, now)))
      .orderBy(desc(invitation.createdAt))
  ]);
  return { owners: event.owners, members, invites };
}

export async function invite(
  rawEmail: unknown,
  role: unknown,
  by: Actor,
  origin: string
) {
  const email = cleanEmail(rawEmail);
  if (!isEmail(email)) return { ok: false, error: 'Check the address.' };
  if (role !== 'organizer' && role !== 'door')
    return { ok: false, error: 'Choose a role.' };
  if (isOwner(email)) return { ok: false, error: 'This person is an owner already.' };
  const token = secret();
  const now = clock.now();
  await db.batch([
    // A new invitation replaces an open one.
    db.run(sql`delete from invitation where email = ${email} and accepted_at is null`),
    db.insert(invitation).values({
      id: crypto.randomUUID(),
      tokenHash: await sha256(token),
      email,
      role,
      invitedBy: by.email,
      createdAt: now,
      expiresAt: now + WEEK
    })
  ]);
  await enqueue([
    {
      kind: 'invitation',
      to: email,
      mail: mails.invitation(origin, token, role, by.email)
    }
  ]);
  await trySending();
  return { ok: true };
}

const open = async (token: string) =>
  and(
    eq(invitation.tokenHash, await sha256(token)),
    isNull(invitation.acceptedAt),
    gt(invitation.expiresAt, clock.now())
  );

/** Looking at an invitation doesn't use it up. */
export async function readInvitation(token: string) {
  const [row] = await db
    .select({ email: invitation.email, role: invitation.role })
    .from(invitation)
    .where(await open(token));
  return row ?? null;
}

/** Works once: only 1 request can mark it as accepted. */
export async function acceptInvitation(token: string) {
  const now = clock.now();
  const [row] = await db
    .update(invitation)
    .set({ acceptedAt: now })
    .where(await open(token))
    .returning({ email: invitation.email, role: invitation.role });
  if (!row) return null;
  await db
    .insert(member)
    .values({ email: row.email, role: row.role, createdAt: now })
    .onConflictDoUpdate({ target: member.email, set: { role: row.role } });
  return row;
}

export async function removeMember(email: string) {
  await db.batch([
    db.delete(member).where(eq(member.email, email)),
    db.run(sql`delete from session where user_id in (select id from user where email = ${email})`)
  ]);
}
export const revokeInvitation = (id: string) =>
  db.delete(invitation).where(eq(invitation.id, id));
