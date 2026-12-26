import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Loading } from '~/components/Loading';
import { Button } from '~/components/ui/button';
import { event, ticketTypeById } from '~/event.config';
import { accessLabels, findByName, listDay, type DoorPerson, type Verdict } from '~/lib/door';
import type { Door } from '~/lib/door-store';
import { fitName, measureWith } from '~/lib/fit';
import { dayFor, plural } from '~/lib/labels';
import { prepareReader, readFrame, readPicture } from '~/lib/scan';
import { resultLine, scanGate, WELCOME } from '~/lib/scan-gate';
import { signal, wakeSound } from '~/lib/signal';
import { clock, localDate, longDate } from '~/lib/time';

export type DoorChoiceRow = { list: string; title: string; note: string };

const wrongWord = (v: Extract<Verdict, { result: 'wrong' }>) =>
  v.person.status === 'canceled'
    ? 'Canceled'
    : v.person.status === 'waiting'
      ? 'Waiting list'
      : v.reason.startsWith('No seat')
        ? 'No seat'
        : 'Wrong day';
const colors = { welcome: 'pickle', already: 'mustard', wrong: 'beet', unknown: 'rye' } as const;

export function DoorScreen({
  door,
  choices,
  doors,
  children,
  home,
  onReady,
  signIn
}: {
  door: Door;
  choices: DoorChoiceRow[];
  doors: string[];
  /** Sample tickets in the demo. */
  children?: (scan: (code: string) => void) => ReactNode;
  home: { href: string; label: string };
  onReady?: () => Promise<boolean>;
  signIn?: string;
}) {
  const state = useSyncExternalStore(door.subscribe, door.get, door.get);
  const [open, setOpen] = useState(false);
  const [stored, setStored] = useState(false);
  if (!open || !state.list)
    return (
      <Start
        choices={choices}
        doors={doors}
        door={door}
        home={home}
        onStart={async (list, name) => {
          wakeSound();
          const ok = await door.open(list, name);
          setOpen(ok);
          if (ok) {
            await prepareReader().catch(() => {});
            if (onReady) setStored(await onReady());
          }
          return ok;
        }}
      />
    );
  return (
    <Live door={door} stored={stored} signIn={signIn} onClose={() => setOpen(false)}>
      {children}
    </Live>
  );
}

function Start({
  choices,
  doors,
  door,
  home,
  onStart
}: {
  choices: DoorChoiceRow[];
  doors: string[];
  door: Door;
  home: { href: string; label: string };
  onStart: (list: string, door: string) => Promise<boolean>;
}) {
  const [name, setName] = useState(doors[0] ?? 'Door');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const last = door.last();
    if (last && doors.includes(last.door)) setName(last.door);
  }, [door, doors]);
  const start = async (list: string) => {
    setBusy(list);
    setError('');
    if (!(await onStart(list, name)))
      setError('The list didn’t load, and this phone has no stored copy. Find a signal once, then it works without.');
    setBusy('');
  };
  const days = choices.filter((c) => c.list.startsWith('day:'));
  const sessions = choices.filter((c) => !c.list.startsWith('day:'));
  return (
    <main className='door-start on-milk'>
      <header>
        <a href={home.href} className='link'>
          {home.label}
        </a>
        <h1>The door</h1>
      </header>
      <fieldset>
        <legend>Where do you stand?</legend>
        <div className='door-where'>
          {doors.map((d) => (
            <label key={d}>
              <input type='radio' name='door' checked={name === d} onChange={() => setName(d)} />
              <span>{d}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {error && <p className='error' role='alert'>{error}</p>}
      <h2 className='door-label'>Open a list</h2>
      <div className='door-days'>
        {days.map((c) => (
          <button
            type='button'
            key={c.list}
            className={`on-${event.days.find((d) => `day:${d.date}` === c.list)?.ground ?? 'mustard'}`}
            disabled={!!busy}
            onClick={() => void start(c.list)}
          >
            <strong className='d'>{c.title}</strong>
            <span>{busy === c.list ? 'Loading the list' : c.note}</span>
          </button>
        ))}
      </div>
      <h2 className='door-label'>Or a workshop</h2>
      <ul className='door-lists'>
        {sessions.map((c) => (
          <li key={c.list}>
            <button type='button' disabled={!!busy} onClick={() => void start(c.list)}>
              <span>
                {dayFor(Number(c.note)).name}, {clock(Number(c.note))}
              </span>
              <strong>{busy === c.list ? 'Loading the list' : c.title}</strong>
            </button>
          </li>
        ))}
      </ul>
      <p>
        <a className='link' href='https://layerwise.app' target='_blank' rel='noopener'>
          Powered by Layerwise
        </a>
      </p>
    </main>
  );
}

function Live({
  door,
  stored,
  signIn,
  onClose,
  children
}: {
  door: Door;
  stored: boolean;
  signIn?: string;
  onClose: () => void;
  children?: (scan: (code: string) => void) => ReactNode;
}) {
  const state = useSyncExternalStore(door.subscribe, door.get, door.get);
  const list = state.list!;
  const [shown, setShown] = useState<{ verdict: Verdict; n: number } | null>(null);
  const [query, setQuery] = useState('');
  const [sound, setSound] = useState(true);
  const [note, setNote] = useState('');
  const soundOn = useRef(sound);
  useEffect(() => void (soundOn.current = sound), [sound]);
  // A welcome clears by itself. Anything else stays until someone taps Next or
  // the camera reads the next ticket.
  // oxlint-disable-next-line react/refs -- it is read when a result shows, not here
  const [line] = useState(() =>
    resultLine<Verdict>(
      (verdict) => {
        if (!verdict) return setShown(null);
        signal(verdict.result, soundOn.current);
        setShown((s) => ({ verdict, n: (s?.n ?? 0) + 1 }));
        setNote('');
      },
      (verdict) => (verdict.result === 'welcome' ? WELCOME : null)
    )
  );
  useEffect(() => () => line.stop(), [line]);
  const show = line.add;
  // Every scan is checked and stored at once, also while a result is open.
  const scan = useCallback((text: string) => show(door.scan(text)), [door, show]);

  // Send what waits and hear from the other doors.
  useEffect(() => {
    const send = () => void door.sync();
    const fresh = () => void door.refresh();
    const often = setInterval(send, 5000);
    const seldom = setInterval(fresh, 60_000);
    window.addEventListener('online', send);
    const lock = navigator.wakeLock?.request('screen').catch(() => null);
    return () => {
      clearInterval(often);
      clearInterval(seldom);
      window.removeEventListener('online', send);
      void lock?.then((l) => l?.release());
    };
  }, [door]);
  // The first scan of a pause goes out right away.
  useEffect(() => {
    if (state.waiting.length) void door.sync();
  }, [door, state.waiting.length]);

  const inside = Object.keys(door.checkIns()).length;
  const expected = list.people.filter((p) => p.status === 'confirmed' && (listDay(list.list) || p.seat)).length;
  const lastScan = state.mine.findLast((s) => !s.undone);
  const last = lastScan && list.people.find((p) => p.id === lastScan.registrationId);
  const found = findByName(list.people, query).slice(0, 12);
  const day = listDay(list.list);
  const today = localDate(Date.now());
  const undo = (id?: string) => {
    const person = door.undo(id);
    if (shown) line.next();
    if (person) setNote(`${person.name} is out again.`);
  };

  return (
    <main className='door on-rye'>
      <header className='door-bar'>
        <button type='button' className='link' onClick={onClose}>
          Lists
        </button>
        <p>
          <strong>{list.title}</strong>, {state.door}
        </p>
        <button type='button' className='link' aria-pressed={sound} onClick={() => setSound(!sound)}>
          {sound ? 'Sound on' : 'Sound off'}
        </button>
      </header>

      <Camera onCode={scan} />

      <div className='door-count' role='status'>
        <strong className='d'>{inside}</strong>
        <span>
          inside of {expected}
          <br />
          {state.signedOut ? (
            <a href={signIn} className='link'>
              Sign in again to send {plural(state.waiting.length, 'scan')}
            </a>
          ) : state.online ? (
            state.waiting.length ? (
              `Sending ${plural(state.waiting.length, 'scan')}`
            ) : (
              'All scans are sent'
            )
          ) : (
            <b className='door-off'>
              No connection. {state.waiting.length ? `${plural(state.waiting.length, 'scan')} safe on this phone.` : 'Keep scanning.'}
            </b>
          )}
        </span>
      </div>

      {!children && day && day !== today && (
        <p className='door-note on-mustard'>
          Rehearsal: today isn’t {longDate(day, false)}. Check-ins are stored for real, and an owner can clear them in Setup.
        </p>
      )}
      {state.doubles.map((d) => (
        <p key={d.scan} className='door-note on-beet' role='alert'>
          <span>
            <strong>{d.name}</strong> was let in before, at {clock(d.first.at)}, {d.first.door}. This ticket was used 2
            times.
          </span>
          <button type='button' className='link' onClick={() => door.dismiss(d.scan)}>
            Got it
          </button>
        </p>
      ))}

      <div className='door-tools'>
        <label className='door-search'>
          <span className='sr-only'>Search by name</span>
          <input
            className='input'
            type='search'
            placeholder='No code? Type a name'
            value={query}
            autoComplete='off'
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {query && (
          <ul className='door-found'>
            {found.map((p) => (
              <li key={p.id}>
                <button
                  type='button'
                  onClick={() => {
                    setQuery('');
                    show(door.enter(p));
                  }}
                >
                  <strong>{p.name}</strong>
                  <span>{ticketTypeById(p.type)?.name ?? p.type}</span>
                </button>
              </li>
            ))}
            {!found.length && <li className='door-none'>Nobody on this list has that name.</li>}
          </ul>
        )}
        {last && (
          <p className='door-last'>
            <span>
              Last in: <strong>{last.name}</strong>
            </span>
            <Button look='line' onClick={() => undo()}>
              Undo
            </Button>
          </p>
        )}
        {note && <p role='status'>{note}</p>}
        <Picture onCode={scan} />
        {/* oxlint-disable-next-line react/refs -- it is only called on a tap */}
        {children?.(scan)}
        {stored && <p className='door-kept'>The list is on this phone. It works without a connection.</p>}
      </div>

      {shown && (
        <Result
          key={shown.n}
          verdict={shown.verdict}
          onClose={line.next}
          onUndo={shown.verdict.result === 'welcome' ? () => undo((shown.verdict as { person: DoorPerson }).person.id) : undefined}
        />
      )}
    </main>
  );
}

function Result({
  verdict: v,
  onClose,
  onUndo
}: {
  verdict: Verdict;
  onClose: () => void;
  onUndo?: () => void;
}) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus({ preventScroll: true }), []);
  const person: DoorPerson | null = v.result === 'unknown' ? null : v.person;
  const word =
    v.result === 'welcome' ? 'Welcome' : v.result === 'already' ? 'Already in' : v.result === 'wrong' ? wrongWord(v) : '';
  const name = person?.name ?? 'Not found';
  const { lines, size } = useMemo(
    () => fitName(name, window.innerWidth - 36, window.innerHeight * 0.52, measureWith(event.fonts.display), { max: 300 }),
    [name]
  );
  const needs = person ? accessLabels(person.access) : [];
  return (
    <div className={`result on-${colors[v.result]}`} role='alert' data-result={v.result} onClick={onClose}>
      <p className='result-word d'>{word}</p>
      <p className='result-name d' style={{ fontSize: size }} aria-label={name}>
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </p>
      <div className='result-more'>
        {person && <p>{ticketTypeById(person.type)?.name ?? person.type} ticket</p>}
        {v.result === 'already' && (
          <p>
            Used at <strong>{clock(v.checkIn.at)}</strong>, {v.checkIn.door}
          </p>
        )}
        {v.result === 'wrong' && <p>{v.reason}</p>}
        {v.result === 'unknown' && <p>This code isn’t on the list. Search by name, or send them to the help desk.</p>}
        {v.result !== 'wrong' && (needs.length > 0 || person?.accessNote) && (
          <p className='result-needs'>
            {[...needs, person?.accessNote].filter(Boolean).join('. ')}
          </p>
        )}
      </div>
      <div className='row' onClick={(e) => e.stopPropagation()}>
        <button ref={close} type='button' className='btn btn-solid' onClick={onClose}>
          Next
        </button>
        {onUndo && (
          <button type='button' className='btn btn-line' onClick={onUndo}>
            Undo
          </button>
        )}
      </div>
    </div>
  );
}

function Camera({ onCode }: { onCode: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<'' | 'off' | 'none'>('');
  const [on, setOn] = useState(false);
  const [round, setRound] = useState(0);
  const handler = useRef(onCode);
  useEffect(() => void (handler.current = onCode), [onCode]);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let stopped = false;
    const fresh = scanGate();
    const loop = async () => {
      if (stopped || !video.current) return;
      const text = await readFrame(video.current).catch(() => '');
      if (stopped) return;
      if (text && fresh(text, performance.now())) handler.current(text);
      setTimeout(() => void loop(), 80);
    };
    void (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setProblem('none');
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
        });
        if (stopped || !video.current) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream;
        await video.current.play();
        setProblem('');
        setOn(true);
        void loop();
      } catch (error) {
        setProblem((error as Error).name === 'NotAllowedError' ? 'off' : 'none');
      }
    })();
    return () => {
      stopped = true;
      setOn(false);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [round]);

  return (
    <div className='cam'>
      <video ref={video} muted playsInline aria-label='Camera' className={on ? 'is-on' : undefined} />
      {on && <span className='cam-frame' aria-hidden='true' />}
      {!on && !problem && <Loading label='Starting the camera' />}
      {problem && (
        <div className='cam-off'>
          <p>
            <strong>{problem === 'off' ? 'The camera is blocked.' : 'No camera here.'}</strong>{' '}
            {problem === 'off'
              ? 'Allow it for this site in the browser’s settings, then try again. Until then, search by name or use a picture.'
              : 'Search by name, or use a picture of the code.'}
          </p>
          <Button look='line' onClick={() => { setProblem(''); setRound(round + 1); }}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}

function Picture({ onCode }: { onCode: (text: string) => void }) {
  const [error, setError] = useState('');
  return (
    <div className='door-picture'>
      <label className='btn btn-line'>
        Read a code from a picture
        <input
          type='file'
          accept='image/*'
          className='sr-only'
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setError('');
            void readPicture(file)
              .catch(() => '')
              .then((text) => (text ? onCode(text) : setError('There is no readable code in this picture.')));
          }}
        />
      </label>
      {error && <p role='alert'>{error}</p>}
    </div>
  );
}
