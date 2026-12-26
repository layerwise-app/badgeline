import { getRequest } from '@tanstack/react-start/server';
import { auth } from '~/lib/auth';
import { site } from '~/lib/site';
import { isSameOrigin } from './origin';
import { roleOf, type Actor } from './team.server';

/** Address for links in emails. */
export function originOf(request: Request = getRequest()) {
  return (site.url || new URL(request.url).origin).replace(/\/$/, '');
}

/** Who is asking, with the role they have right now. */
export async function getActor(request: Request = getRequest()): Promise<Actor | null> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return null;
  const role = await roleOf(session.user.email);
  return role ? { id: session.user.id, email: session.user.email, role } : null;
}

export const sameOrigin = (request: Request = getRequest()) => isSameOrigin(request);
