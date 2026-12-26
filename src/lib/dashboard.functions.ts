import { createServerFn } from '@tanstack/react-start';
import { setResponseHeaders, setResponseStatus } from '@tanstack/react-start/server';
import {
  NotAllowed,
  runOp,
  type OpInput,
  type OpName,
  type OpOutput
} from '~/server/dashboard.server';
import { getActor, originOf, sameOrigin } from '~/server/request.server';
import { acceptInvitation, readInvitation } from '~/server/team.server';

type Call = { name: string; input?: unknown };
type Answer = { ok: true; json: string } | { ok: false; error: string; signedIn: boolean };

const check = (data: Call): Call => ({ name: String(data.name), input: data.input });

/** Checks the session and the role for every call, whatever page made it. */
async function handle(data: Call, write: boolean): Promise<Answer> {
  setResponseHeaders(new Headers({ 'cache-control': 'private, no-store' }));
  if (write && !sameOrigin()) {
    setResponseStatus(403);
    return { ok: false, error: 'Wrong origin', signedIn: true };
  }
  try {
    const result = await runOp(data.name, data.input, await getActor(), originOf(), write);
    return { ok: true, json: JSON.stringify(result) };
  } catch (error) {
    if (!(error instanceof NotAllowed)) throw error;
    setResponseStatus(error.signedIn ? 403 : 401);
    return { ok: false, error: error.message, signedIn: error.signedIn };
  }
}

export const readOp = createServerFn({ method: 'GET' })
  .validator(check)
  .handler(({ data }) => handle(data, false));
export const writeOp = createServerFn({ method: 'POST' })
  .validator(check)
  .handler(({ data }) => handle(data, true));

export type { OpInput, OpName, OpOutput };

export const whoAmI = createServerFn({ method: 'GET' }).handler(() => getActor());

export const fetchInvitation = createServerFn({ method: 'GET' })
  .validator((token: string) => String(token))
  .handler(({ data }) => readInvitation(data));

export const takeInvitation = createServerFn({ method: 'POST' })
  .validator((token: string) => String(token))
  .handler(async ({ data }) => (sameOrigin() ? acceptInvitation(data) : null));
