import { useEffect, useMemo, useRef, useState } from 'react';
import { levels, topics } from '~/content/types';
import { Button } from '~/components/ui/button';
import { Dialog } from '~/components/ui/dialog';
import { event } from '~/event.config';
import { dayFor, plural, roomColor, roomName } from '~/lib/labels';
import { lanes, minutes, programProblems } from '~/lib/program';
import { clock, clockRange, localDate, localTime, longDate, minuteOfDay, toUtc } from '~/lib/time';
import { cn } from '~/lib/utils';
import type { ProgramRow, SessionEdit } from '~/server/dashboard.server';
import { Head, useDash, useDo, useOp } from './dash';

const ROW = 12;
const STEP = 5 * 60_000;
type Place = Pick<ProgramRow, 'startsAt' | 'endsAt' | 'room'>;
const place = (s: Place): Place => ({ startsAt: s.startsAt, endsAt: s.endsAt, room: s.room });
const same = (a: Place, b: Place) =>
  a.startsAt === b.startsAt && a.endsAt === b.endsAt && a.room === b.room;

const toEdit = (s: ProgramRow): SessionEdit => ({
  id: s.id,
  title: s.title,
  summary: s.summary,
  description: s.description,
  topic: s.topic,
  level: s.level,
  room: s.room,
  startsAt: s.startsAt,
  endsAt: s.endsAt,
  seats: s.seats,
  link: s.link,
  linkLabel: s.linkLabel,
  speakers: s.speakers.map((p) => p.id)
});

export function ProgramEditor() {
  const { call, demo, say } = useDash();
  const { run, busy } = useDo();
  const { sessions: saved, speakers } = useOp('program.get');
  const [day, setDay] = useState(event.days[0]!.date);
  const [drafts, setDrafts] = useState<Record<string, Place>>({});
  /** Where each session was before this visit moved it. */
  const [before, setBefore] = useState<Record<string, Place>>({});
  const [told, setTold] = useState<Record<string, Place>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const pending = useRef<ReturnType<typeof setTimeout>>(undefined);

  const sessions = useMemo(
    () => saved.map((s) => (drafts[s.id] ? { ...s, ...drafts[s.id] } : s)),
    [saved, drafts]
  );
  const problems = programProblems(sessions);
  const bad = new Set(problems.flatMap((p) => p.sessions));
  const changed = sessions.filter(
    (s) => before[s.id] && !same(before[s.id]!, s) && !(told[s.id] && same(told[s.id]!, s))
  );
  const list = sessions.filter((s) => localDate(s.startsAt) === day);

  const draft = (id: string, to: Place) => setDrafts((d) => ({ ...d, [id]: to }));
  const commit = async (id: string, to: Place) => {
    const s = saved.find((x) => x.id === id)!;
    if (same(s, to)) return;
    setBefore((b) => (b[id] ? b : { ...b, [id]: place(s) }));
    if (demo) return;
    const done = await run(() => call('program.save', { ...toEdit(s), ...to }));
    setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([key]) => key !== id)));
    if (!done) say(`“${s.title}” stayed where it was.`, true);
  };
  /** Key presses add up, and are saved after a short pause. */
  const nudge = (s: ProgramRow, to: Place) => {
    if (to.endsAt - to.startsAt < STEP) return;
    draft(s.id, to);
    clearTimeout(pending.current);
    pending.current = setTimeout(() => void commit(s.id, to), 900);
    say(`${s.title}: ${clockRange(to.startsAt, to.endsAt)}, ${roomName(to.room)}`);
  };
  const undo = (s: ProgramRow) => {
    const to = before[s.id]!;
    draft(s.id, to);
    if (!demo) void commit(s.id, to);
  };

  const edited = sessions.find((s) => s.id === editing);
  return (
    <>
      <Head title='Program'>
        <div className='switch' role='group' aria-label='Day'>
          {event.days.map((d) => (
            <button
              type='button'
              key={d.date}
              aria-pressed={day === d.date}
              className={day === d.date ? `on-${d.ground}` : undefined}
              onClick={() => setDay(d.date)}
            >
              {d.name}
            </button>
          ))}
        </div>
      </Head>
      <p className='ed-help'>
        Drag a session to move it, and its lower edge to change its length. With the keyboard: arrows move it, Shift with
        up or down changes the length, and Enter opens it.
      </p>
      {problems.length > 0 && (
        <ul className='ed-problems on-beet' role='alert'>
          {problems.map((p) => (
            <li key={p.text}>{p.text}</li>
          ))}
        </ul>
      )}
      <Sheet
        list={list}
        day={day}
        bad={bad}
        onDraft={draft}
        onCommit={(id, to) => void commit(id, to)}
        onNudge={nudge}
        onOpen={setEditing}
      />
      {changed.length > 0 && (
        <div className='ed-changes on-rye' role='region' aria-label='Changes'>
          {changed.map((s) => (
            <div key={s.id}>
              <p>
                <strong>{s.title}</strong> is now on {dayFor(s.startsAt).name}, {clockRange(s.startsAt, s.endsAt)}, in{' '}
                {roomName(s.room)}.{' '}
                {s.chosen ? `${plural(s.chosen, 'person', 'people')} chose it.` : 'Nobody has chosen it yet.'}
              </p>
              <div className='row'>
                {s.chosen > 0 && (
                  <Button
                    className='btn-small'
                    busy={busy}
                    onClick={() =>
                      void run(
                        () => call('program.tell', { id: s.id }),
                        (r) =>
                          r.ok
                            ? r.people
                              ? `${plural(r.result.sent, 'email')} sent, ${r.result.waiting} waiting.${r.skipped ? ` ${plural(r.skipped, 'made-up person', 'made-up people')} skipped.` : ''}`
                              : 'Only made-up people chose it, so no email went out.'
                            : ''
                      ).then((r) => r && setTold((t) => ({ ...t, [s.id]: place(s) })))
                    }
                  >
                    Email only them
                  </Button>
                )}
                <Button look='line' className='btn-small' busy={busy} onClick={() => undo(s)}>
                  Put it back
                </Button>
                <Button look='plain' className='btn-small' onClick={() => setTold((t) => ({ ...t, [s.id]: place(s) }))}>
                  Tell nobody
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Dialog open={!!edited} onClose={() => setEditing(null)} title={edited?.title ?? ''} className='dialog-wide'>
        {edited && (
          <SessionForm
            key={edited.id}
            session={edited}
            speakers={speakers}
            onSave={async (edit) => {
              const s = saved.find((x) => x.id === edit.id)!;
              const done = await run(() => call('program.save', edit), 'Saved.');
              if (!done) return;
              if (!same(s, edit)) setBefore((b) => (b[s.id] ? b : { ...b, [s.id]: place(s) }));
              setEditing(null);
            }}
            busy={busy}
          />
        )}
      </Dialog>
    </>
  );
}

function Sheet({
  list,
  day,
  bad,
  onDraft,
  onCommit,
  onNudge,
  onOpen
}: {
  list: ProgramRow[];
  day: string;
  bad: Set<string>;
  onDraft: (id: string, to: Place) => void;
  onCommit: (id: string, to: Place) => void;
  onNudge: (s: ProgramRow, to: Place) => void;
  onOpen: (id: string) => void;
}) {
  const grid = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    id: string;
    size: boolean;
    from: Place;
    x: number;
    y: number;
    to: Place;
    moved: boolean;
  } | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const starts = list.map((s) => minuteOfDay(s.startsAt));
  const now = [
    Math.min(480, ...starts.map((m) => Math.floor(m / 60) * 60)),
    Math.max(1080, ...list.map((s, i) => Math.ceil((starts[i]! + minutes(s)) / 60) * 60))
  ] as const;
  // Stays put while a session is dragged, so the sheet doesn't jump.
  const [held, setHeld] = useState<readonly [number, number] | null>(null);
  const [from, until] = held ?? now;
  const rooms = event.rooms;
  const places = lanes(list);
  const colOf = (room: string) => Math.max(0, rooms.findIndex((r) => r.id === room));

  // A finger that starts on a session can still scroll the page: a drag with
  // touch starts from the handle in the corner.
  const start = (e: React.PointerEvent, s: ProgramRow, size: boolean) => {
    if (e.button !== 0) return;
    if (e.pointerType === 'touch' && !(e.target as HTMLElement).closest('[data-grip]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: s.id, size, from: place(s), to: place(s), x: e.clientX, y: e.clientY, moved: false };
    setActive(s.id);
    setHeld([from, until]);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !grid.current) return;
    const steps = Math.round((e.clientY - d.y) / ROW) * STEP;
    if (Math.abs(e.clientY - d.y) > 4 || Math.abs(e.clientX - d.x) > 4) d.moved = true;
    if (!d.moved) return;
    let to: Place;
    if (d.size) to = { ...d.from, endsAt: Math.max(d.from.startsAt + 2 * STEP, d.from.endsAt + steps) };
    else {
      const box = grid.current.getBoundingClientRect();
      const width = (box.width - 60) / rooms.length;
      const col = Math.max(0, Math.min(rooms.length - 1, Math.floor((e.clientX - box.left - 60) / width)));
      to = { startsAt: d.from.startsAt + steps, endsAt: d.from.endsAt + steps, room: rooms[col]!.id };
    }
    if (localDate(to.startsAt) !== day || localDate(to.endsAt) !== day || same(to, d.to)) return;
    d.to = to;
    onDraft(d.id, to);
  };
  const end = (canceled: boolean) => {
    const d = drag.current;
    drag.current = null;
    setActive(null);
    setHeld(null);
    if (!d) return;
    if (canceled) onDraft(d.id, d.from);
    else if (d.moved) onCommit(d.id, d.to);
    else if (!d.size) onOpen(d.id);
  };
  useEffect(() => {
    if (!active) return;
    const cancel = (e: KeyboardEvent) => e.key === 'Escape' && end(true);
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  });

  const key = (e: React.KeyboardEvent, s: ProgramRow) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      return onOpen(s.id);
    }
    const step = { ArrowUp: -STEP, ArrowDown: STEP }[e.key];
    const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step === undefined && side === undefined) return;
    e.preventDefault();
    let to = place(s);
    if (side) {
      const next = rooms[colOf(s.room) + side];
      if (!next) return;
      to.room = next.id;
    } else if (e.shiftKey) to.endsAt += step!;
    else to = { ...to, startsAt: to.startsAt + step!, endsAt: to.endsAt + step! };
    if (localDate(to.startsAt) !== day || localDate(to.endsAt) !== day) return;
    onNudge(s, to);
  };

  const ground = event.days.find((d) => d.date === day)!;
  return (
    <div className={`ed-scroll on-${ground.ground}`} tabIndex={-1}>
      <div className='ed-rooms' style={{ '--cols': rooms.length } as React.CSSProperties}>
        <span />
        {rooms.map((r) => (
          <strong key={r.id} className={`on-${r.color}`}>
            {r.name}
          </strong>
        ))}
      </div>
      <div
        ref={grid}
        className='ed'
        style={{ height: ((until - from) / 5) * ROW, '--cols': rooms.length } as React.CSSProperties}
        aria-label={`${ground.name}, ${longDate(day)}`}
        role='group'
      >
        {Array.from({ length: (until - from) / 60 }, (_, i) => (
          <span key={i} className='ed-hour' style={{ top: i * 12 * ROW }}>
            {clock(toUtc(day, `${String(from / 60 + i).padStart(2, '0')}:00`), false)}
          </span>
        ))}
        {list.map((s) => {
          const length = minutes(s);
          const { lane, of } = places.get(s.id)!;
          return (
            <div
              key={s.id}
              role='button'
              tabIndex={0}
              aria-label={`${s.title}, ${clockRange(s.startsAt, s.endsAt)}, ${roomName(s.room)}, ${plural(s.chosen, 'person', 'people')}${bad.has(s.id) ? ', has a problem' : ''}`}
              className={cn(
                'ed-block',
                s.kind === 'break' ? 'ed-break' : `on-${s.kind === 'dinner' ? 'beet' : roomColor(s.room)}`,
                bad.has(s.id) && 'is-bad',
                active === s.id && 'is-held',
                length < 40 && 'is-short',
                of > 1 && 'ed-split'
              )}
              style={
                {
                  top: ((minuteOfDay(s.startsAt) - from) / 5) * ROW,
                  height: (length / 5) * ROW,
                  '--col': colOf(s.room),
                  '--lane': lane,
                  '--of': of
                } as React.CSSProperties
              }
              onPointerDown={(e) => start(e, s, false)}
              onPointerMove={move}
              onPointerUp={() => end(false)}
              onPointerCancel={() => end(true)}
              onClick={(e) => (e.nativeEvent as PointerEvent).pointerType === 'touch' && onOpen(s.id)}
              onKeyDown={(e) => key(e, s)}
            >
              <span className='ed-time'>{clockRange(s.startsAt, s.endsAt)}</span>
              <strong>{s.title}</strong>
              {s.kind !== 'break' && (
                <span className='ed-n'>
                  {plural(s.chosen, 'person', 'people')}
                  {s.seats !== null && `, ${s.taken} of ${s.seats} seats`}
                </span>
              )}
              {bad.has(s.id) && <span className='ed-flag'>Check</span>}
              <span data-grip className='ed-grip' aria-hidden='true' />
              <span
                data-grip
                className='ed-size'
                aria-hidden='true'
                onPointerDown={(e) => {
                  e.stopPropagation();
                  start(e, s, true);
                }}
                onPointerMove={(e) => {
                  e.stopPropagation();
                  move(e);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  end(false);
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SessionForm({
  session: s,
  speakers,
  onSave,
  busy
}: {
  session: ProgramRow;
  speakers: { id: string; name: string }[];
  onSave: (edit: SessionEdit) => Promise<void>;
  busy: boolean;
}) {
  const [v, setV] = useState(() => toEdit(s));
  const [date, setDate] = useState(localDate(s.startsAt));
  const [from, setFrom] = useState(localTime(s.startsAt));
  const [to, setTo] = useState(localTime(s.endsAt));
  const set = (more: Partial<SessionEdit>) => setV((x) => ({ ...x, ...more }));
  const text = (key: 'title' | 'summary' | 'link' | 'linkLabel', label: string, wide = true, placeholder?: string) => (
    <label className={cn('field', wide && 'pfields-wide')}>
      <span className='label'>{label}</span>
      <input className='input input-small' value={v[key]} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );
  return (
    <form
      className='person'
      onSubmit={(e) => {
        e.preventDefault();
        void onSave({ ...v, startsAt: toUtc(date, from), endsAt: toUtc(date, to) });
      }}
    >
      <p>
        {s.chosen ? `${plural(s.chosen, 'person', 'people')} chose this session` : 'Nobody has chosen this session yet'}
        {s.waiting > 0 && `, ${s.waiting} of them on the waiting list`}. Times are {event.timeZoneName}.
      </p>
      <div className='pfields'>
        {text('title', 'Title')}
        <label className='field'>
          <span className='label'>Day</span>
          <select className='input input-small' value={date} onChange={(e) => setDate(e.target.value)}>
            {event.days.map((d) => (
              <option key={d.date} value={d.date}>
                {d.name}, {longDate(d.date, false)}
              </option>
            ))}
          </select>
        </label>
        <label className='field'>
          <span className='label'>Room</span>
          <select className='input input-small' value={v.room} onChange={(e) => set({ room: e.target.value })}>
            {event.rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <label className='field'>
          <span className='label'>From</span>
          <input className='input input-small' type='time' step={300} value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className='field'>
          <span className='label'>To</span>
          <input className='input input-small' type='time' step={300} value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <label className='field'>
          <span className='label'>Topic</span>
          <select className='input input-small' value={v.topic ?? ''} onChange={(e) => set({ topic: e.target.value || null })}>
            <option value=''>None</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className='field'>
          <span className='label'>Level</span>
          <select className='input input-small' value={v.level} onChange={(e) => set({ level: e.target.value })}>
            {levels.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <label className='field'>
          <span className='label'>Seats</span>
          <input
            className='input input-small'
            type='number'
            min={0}
            placeholder='Open to everyone'
            value={v.seats ?? ''}
            onChange={(e) => set({ seats: e.target.value === '' ? null : Math.round(Number(e.target.value)) })}
          />
        </label>
        <div className='field'>
          <span className='label' id='sp'>Speakers</span>
          <select
            className='input input-small'
            aria-labelledby='sp'
            value=''
            onChange={(e) => e.target.value && set({ speakers: [...v.speakers, e.target.value] })}
          >
            <option value=''>Add a speaker</option>
            {speakers
              .filter((p) => !v.speakers.includes(p.id))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
          {v.speakers.map((id) => (
            <span key={id} className='ed-speaker'>
              {speakers.find((p) => p.id === id)?.name}{' '}
              <button type='button' className='link' onClick={() => set({ speakers: v.speakers.filter((x) => x !== id) })}>
                Remove
              </button>
            </span>
          ))}
        </div>
        {text('summary', 'In 1 sentence')}
        <label className='field pfields-wide'>
          <span className='label'>Description</span>
          <textarea className='input' value={v.description} onChange={(e) => set({ description: e.target.value })} />
        </label>
        {text('link', 'Slides or recording, after the event', false, 'https://')}
        {text('linkLabel', 'What the link says', false, 'Watch the recording')}
      </div>
      <div className='row'>
        <Button type='submit' look='loud' busy={busy}>
          Save
        </Button>
        <a className='link' href={`/sessions/${s.id}`} target='_blank' rel='noopener'>
          See its page
        </a>
      </div>
    </form>
  );
}
