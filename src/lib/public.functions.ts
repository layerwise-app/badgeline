import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { getRequest, setResponseHeaders } from '@tanstack/react-start/server';
import { readDraftCookie } from '~/server/draft.server';
import { allow, visitorOf } from '~/server/limits.server';
import {
  getProgram,
  getSession,
  getSite,
  getSpeaker
} from '~/server/program.server';
import {
  cancelTicket,
  changeTicket,
  getGroup,
  getTicket,
  giveBack,
  register,
  type RegisterResult
} from '~/server/registration.server';
import { originOf, sameOrigin } from '~/server/request.server';

const id = (value: unknown) => (typeof value === 'string' ? value.slice(0, 200) : '');

export const fetchSite = createServerFn({ method: 'GET' }).handler(() => getSite());

export const fetchProgram = createServerFn({ method: 'GET' }).handler(() =>
  getProgram()
);

export const fetchSession = createServerFn({ method: 'GET' })
  .validator(id)
  .handler(async ({ data }) => {
    const session = await getSession(data);
    if (!session || session.kind === 'break') throw notFound();
    const { sessions, speakers } = await getProgram();
    return { session, sessions, speakers };
  });

export const fetchSpeaker = createServerFn({ method: 'GET' })
  .validator(id)
  .handler(async ({ data }) => {
    const speaker = await getSpeaker(data);
    if (!speaker) throw notFound();
    const { sessions } = await getProgram();
    return {
      speaker,
      sessions: sessions.filter((s) => s.speakers.some((p) => p.id === data))
    };
  });

export const TOO_MANY =
  'That was a lot of forms from 1 connection. Wait 10 minutes and try again, or write to us.';

/** The door to `register` for the page and for browsers without JavaScript. */
export const submitRegistration = createServerFn({ method: 'POST' })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<RegisterResult> => {
    const request = getRequest();
    if (!sameOrigin(request) || !(await allow(visitorOf(request), 'register', 12, 10)))
      return { ok: false, errors: { form: TOO_MANY } };
    const { open } = await getSite();
    if (!open)
      return { ok: false, errors: { form: 'Registration is closed.' } };
    return register(data, originOf(request));
  });

/** Private pages stay out of search, caches, and the address other sites see. */
function keepPrivate() {
  setResponseHeaders(
    new Headers({
      'cache-control': 'private, no-store',
      'x-robots-tag': 'noindex, nofollow',
      'referrer-policy': 'same-origin'
    })
  );
}

export const fetchTicket = createServerFn({ method: 'GET' })
  .validator(id)
  .handler(async ({ data }) => {
    keepPrivate();
    const ticket = await getTicket(data);
    if (!ticket) throw notFound();
    return ticket;
  });

export const fetchGroup = createServerFn({ method: 'GET' })
  .validator(id)
  .handler(async ({ data }) => {
    keepPrivate();
    const tickets = await getGroup(data);
    if (!tickets) throw notFound();
    return tickets;
  });

export const updateTicket = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      token: string;
      sessions?: string[];
      name?: string;
      badgeName?: string;
    }) => ({
      token: id(data.token),
      sessions: Array.isArray(data.sessions)
        ? data.sessions.map(id).slice(0, 60)
        : undefined,
      name: data.name,
      badgeName: data.badgeName
    })
  )
  .handler(async ({ data }) => {
    const request = getRequest();
    if (!sameOrigin(request) || !(await allow(visitorOf(request), 'ticket', 60, 10)))
      return { ok: false, error: TOO_MANY };
    const { token, ...change } = data;
    return changeTicket(token, change, originOf(request));
  });

export const endTicket = createServerFn({ method: 'POST' })
  .validator((data: { token: string }) => ({ token: id(data.token) }))
  .handler(async ({ data }) =>
    sameOrigin() ? cancelTicket(data.token, originOf()) : { ok: false }
  );

export const returnSeat = createServerFn({ method: 'POST' })
  .validator((data: { token: string; session: string }) => ({
    token: id(data.token),
    session: id(data.session)
  }))
  .handler(async ({ data }) =>
    sameOrigin() ? giveBack(data.token, data.session, originOf()) : { ok: false }
  );

/** What was typed before, when the plain form came back with a problem. */
export const fetchDraft = createServerFn({ method: 'GET' }).handler(() =>
  readDraftCookie(getRequest())
);
