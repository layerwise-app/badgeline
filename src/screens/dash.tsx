import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Button } from '~/components/ui/button';
import { createContext, use, useCallback, useRef, useState, type ReactNode } from 'react';
import type { OpInput, OpName, OpOutput } from '~/server/dashboard.server';
import type { Role } from '~/server/team.server';

/**
 * The dashboard's screens don't know where their data comes from. The real
 * dashboard passes the server functions in, and the demo passes sample data.
 */
export type Caller = <K extends OpName>(
  name: K,
  ...input: Record<string, never> extends OpInput<K> ? [input?: OpInput<K>] : [input: OpInput<K>]
) => Promise<OpOutput<K>>;

export class DemoOnly extends Error {}

type Dash = {
  demo: boolean;
  role: Role;
  /** `/dashboard` or `/demo` */
  base: string;
  call: Caller;
};
const Context = createContext<Dash & { say: (text: string, bad?: boolean) => void }>(null!);
export const useDash = () => use(Context);

export function DashProvider({ children, ...dash }: Dash & { children: ReactNode }) {
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = useCallback((text: string, bad = false) => {
    clearTimeout(timer.current);
    setNote({ text, bad });
    timer.current = setTimeout(() => setNote(null), bad ? 9000 : 5000);
  }, []);
  return (
    <Context value={{ ...dash, say }}>
      {children}
      <div className='say' role='status' aria-live='polite'>
        {note && (
          <p className={note.bad ? 'on-beet' : 'on-rye'}>
            {note.text}
            <button type='button' className='link' onClick={() => setNote(null)}>
              Close
            </button>
          </p>
        )}
      </div>
    </Context>
  );
}

/** Reads 1 dashboard function. */
export function useOp<K extends OpName>(name: K) {
  const { call, demo } = useDash();
  return useSuspenseQuery({
    queryKey: ['dash', demo, name],
    queryFn: () => (call as (n: K) => Promise<OpOutput<K>>)(name),
    staleTime: demo ? Infinity : 5000
  }).data;
}

/**
 * Runs something that writes, refreshes the screens, and says what happened.
 * In the demo every write stops here with a friendly line.
 */
export function useDo() {
  const { say } = useDash();
  const client = useQueryClient();
  const { mutateAsync, isPending } = useMutation({
    mutationFn: (work: () => Promise<unknown>) => work()
  });
  const run = async <T,>(work: () => Promise<T>, done?: string | ((r: T) => string)) => {
    try {
      const result = (await mutateAsync(work)) as T;
      await client.invalidateQueries({ queryKey: ['dash'] });
      const failed = result as { ok?: boolean; error?: string } | null;
      if (failed && failed.ok === false) {
        say(failed.error || 'That didn’t work. Try again.', true);
        return null;
      }
      const text = typeof done === 'function' ? done(result) : done;
      if (text) say(text);
      return result;
    } catch (error) {
      if (error instanceof DemoOnly) say(error.message);
      else say(error instanceof Error && error.message ? error.message : 'No connection. Nothing was changed.', true);
      return null;
    }
  };
  return { run, busy: isPending };
}

export function Head({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className='dash-head'>
      <h1>{title}</h1>
      {children && <div className='row'>{children}</div>}
    </header>
  );
}

/** Asks 1 time before something that can't be taken back. */
export function Confirm({ label, yes, onYes }: { label: string; yes: string; onYes: () => void }) {
  const [sure, setSure] = useState(false);
  return sure ? (
    <span className='row'>
      <Button className='btn-small' look='loud' onClick={() => { setSure(false); onYes(); }}>
        {yes}
      </Button>
      <Button className='btn-small' look='plain' onClick={() => setSure(false)}>
        No
      </Button>
    </span>
  ) : (
    <Button className='btn-small' look='line' onClick={() => setSure(true)}>
      {label}
    </Button>
  );
}
