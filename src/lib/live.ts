import { readOp, writeOp } from '~/lib/dashboard.functions';
import type { Caller } from '~/screens/dash';
import type { OpName } from '~/server/dashboard.server';

const reads: OpName[] = [
  'overview.get',
  'setup.samples',
  'people.list',
  'people.export',
  'program.get',
  'badges.list',
  'messages.list',
  'team.list',
  'door.choices',
  'door.list'
];

export class CallError extends Error {
  constructor(
    message: string,
    public signedOut: boolean
  ) {
    super(message);
  }
}

/** Calls a dashboard function on the server, which checks the role. */
export const liveCall = (async (name: OpName, input: unknown = {}) => {
  const data = { name, input };
  const answer = await (reads.includes(name) ? readOp({ data }) : writeOp({ data }));
  if (!answer.ok) throw new CallError(answer.error, !answer.signedIn);
  return JSON.parse(answer.json);
}) as unknown as Caller;
