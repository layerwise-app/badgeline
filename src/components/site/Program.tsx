import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { levels, topics } from '~/content/types';
import { event, type RoomConfig } from '~/event.config';
import {
  dayColor,
  dayFor,
  levelName,
  plural,
  roomColor,
  roomName,
  seatsText,
  topicName
} from '~/lib/labels';
import {
  clashesWith,
  clashPairs,
  lanes,
  minutes,
  otherTimes,
  type SessionCard
} from '~/lib/program';
import { stars, useStars } from '~/lib/stars';
import { clock, clockRange, longDate, minuteOfDay } from '~/lib/time';
import { cn } from '~/lib/utils';

export type ProgramSearch = {
  day?: string;
  stage?: string;
  topic?: string;
  level?: string;
  q?: string;
};

const plain = (text: string) =>
  text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

export function matches(s: SessionCard, f: ProgramSearch) {
  if (f.topic && s.topic !== f.topic) return false;
  if (f.level && s.level !== f.level) return false;
  if (f.q) {
    const text = plain(
      [s.title, s.summary, topicName(s.topic), roomName(s.room), ...s.speakers.map((p) => p.name)].join(' ')
    );
    if (!plain(f.q).split(/\s+/).filter(Boolean).every((w) => text.includes(w))) return false;
  }
  return true;
}

/**
 * Rooms that get a column. The yard's breaks run across, so it only gets one
 * when a session is held there.
 */
export const stageRooms = (sessions: SessionCard[]): RoomConfig[] =>
  event.rooms.filter(
    (r) =>
      r.kind !== 'yard' ||
      sessions.some((s) => s.room === r.id && s.kind !== 'break' && s.kind !== 'dinner')
  );

/** 1 day of the sheet: times run down, stages run across, height is length. */
export function DaySheet({
  date,
  sessions,
  filter,
  now,
  chosen,
  stage
}: {
  date: string;
  sessions: SessionCard[];
  filter: ProgramSearch;
  now: number;
  chosen: string[];
  /** The column a phone shows. */
  stage: string;
}) {
  const day = event.days.find((d) => d.date === date)!;
  const list = sessions.filter((s) => dayFor(s.startsAt).date === date);
  if (!list.length) return null;
  const first = Math.min(...list.map((s) => minuteOfDay(s.startsAt)));
  const from = Math.floor(first / 30) * 30;
  // The dinner is long and late, so the sheet closes the gap before it.
  const late = list.filter((s) => s.kind === 'dinner');
  const daytime = list.filter((s) => s.kind !== 'dinner');
  const until = Math.max(...daytime.map((s) => minuteOfDay(s.startsAt) + minutes(s)));
  const columns = stageRooms(sessions);
  const side = lanes(daytime);
  const line = (at: number) => Math.round((minuteOfDay(at) - from) / 5) + 2;
  const hours = Array.from(
    { length: Math.floor((until - from) / 30) + 1 },
    (_, i) => from + i * 30
  );
  const nowMinute = minuteOfDay(now);
  const live =
    dayFor(now).date === date &&
    now >= list[0]!.startsAt - 30 * 60_000 &&
    now <= Math.max(...daytime.map((s) => s.endsAt));
  const active = !!(filter.topic || filter.level || filter.q);

  return (
    <section className={cn('sheet-day', `on-${day.ground}`)} aria-labelledby={`day-${date}`}>
      <h2 id={`day-${date}`}>
        {day.name} <small>{longDate(day.date)}</small>
      </h2>
      <div
        className='sheet'
        data-stage={stage}
        style={
          {
            '--rows': Math.ceil((until - from) / 5),
            '--cols': columns.length
          } as React.CSSProperties
        }
      >
        {columns.map((r, i) => (
          <div
            key={r.id}
            className={cn('sheet-room', `on-${r.color}`, r.id !== stage && 'off-phone')}
            style={{ '--col': i + 2 } as React.CSSProperties}
          >
            {r.name}
          </div>
        ))}
        {hours.map((m) => (
          <div
            key={m}
            className={cn('sheet-hour', m % 60 !== 0 && 'sheet-half')}
            style={{ gridRow: (m - from) / 5 + 2 }}
            aria-hidden='true'
          >
            <span>{`${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')}`}</span>
          </div>
        ))}
        {live && (
          <div
            className='sheet-now'
            role='note'
            style={{ '--now': (nowMinute - from) / 5 } as React.CSSProperties}
          >
            <span>Now, {clock(now)}</span>
          </div>
        )}
        {daytime.map((s) => {
          const col = columns.findIndex((r) => r.id === s.room);
          const style = {
            gridRow: `${line(s.startsAt)} / ${line(s.endsAt)}`,
            '--col': col < 0 ? undefined : col + 2,
            '--lane': side.get(s.id)!.lane,
            '--of': side.get(s.id)!.of
          } as React.CSSProperties;
          const split = side.get(s.id)!.of > 1;
          return s.kind === 'break' ? (
            <div key={s.id} className={cn('sheet-break', split && 'block-split')} style={style}>
              <strong>{s.title}</strong>
              <span>
                {clockRange(s.startsAt, s.endsAt)}, {roomName(s.room)}
              </span>
            </div>
          ) : (
            <Block
              key={s.id}
              s={s}
              style={style}
              chosen={chosen.includes(s.id)}
              clash={
                chosen.includes(s.id) &&
                clashesWith(s, sessions.filter((c) => chosen.includes(c.id))).length > 0
              }
              dim={active && !matches(s, filter)}
              hidden={active ? !matches(s, filter) : s.room !== stage}
              listed={active}
              split={split}
            />
          );
        })}
      </div>
      {late.map((s) => (
        <Block
          key={s.id}
          s={s}
          chosen={chosen.includes(s.id)}
          clash={false}
          dim={active && !matches(s, filter)}
          hidden={active && !matches(s, filter)}
          listed={active}
          wide
        />
      ))}
    </section>
  );
}

function Block({
  s,
  style,
  chosen,
  clash,
  dim,
  hidden,
  listed,
  wide,
  split
}: {
  s: SessionCard;
  style?: React.CSSProperties;
  chosen: boolean;
  clash: boolean;
  dim: boolean;
  hidden: boolean;
  listed: boolean;
  wide?: boolean;
  /** Shares the column with another session at the same time. */
  split?: boolean;
}) {
  const length = minutes(s);
  return (
    <article
      className={cn(
        'block',
        `on-${wide ? 'beet' : roomColor(s.room)}`,
        chosen && 'block-chosen',
        clash && 'block-clash',
        dim && 'block-dim',
        hidden && 'off-phone',
        listed && 'block-listed',
        wide && 'block-wide',
        split && 'block-split',
        length <= 45 && 'block-short'
      )}
      style={style}
      id={`s-${s.id}`}
    >
      <p className='block-time'>
        {clockRange(s.startsAt, s.endsAt)}
        <span className='block-room'>, {roomName(s.room)}</span>
      </p>
      <h3>
        <Link to='/sessions/$id' params={{ id: s.id }}>
          {s.title}
        </Link>
      </h3>
      <p className='block-who'>{s.speakers.map((p) => p.name).join(', ')}</p>
      <p className='block-tags'>
        <span>{s.topic ? topicName(s.topic) : 'Dinner'}</span>
        <span>{levelName(s.level)}</span>
        {s.seats !== null && (
          <span className={s.full ? 'tag-full' : s.left !== null ? 'tag-few' : ''}>
            {seatsText(s)}
          </span>
        )}
      </p>
      <StarButton s={s} chosen={chosen} />
    </article>
  );
}

export function StarButton({
  s,
  chosen,
  wide
}: {
  s: Pick<SessionCard, 'id' | 'title'>;
  chosen: boolean;
  wide?: boolean;
}) {
  return (
    <button
      type='button'
      className={cn('star', wide && 'star-wide')}
      aria-pressed={chosen}
      aria-label={wide ? undefined : `${chosen ? 'Remove' : 'Add'} “${s.title}”`}
      onClick={() => stars.toggle(s.id)}
    >
      <svg viewBox='0 0 24 24' width='22' height='22' aria-hidden='true'>
        {chosen ? (
          <path d='M3 12.5 9.5 19 21 5' />
        ) : (
          <path d='M12 3v18M3 12h18' />
        )}
      </svg>
      {wide && <span>{chosen ? 'In your program' : 'Add to your program'}</span>}
    </button>
  );
}

/**
 * The visitor's own program. Clashes show up the moment a session is added,
 * with the same topic at another time.
 */
export function MyProgram({ sessions, open: canRegister }: { sessions: SessionCard[]; open: boolean }) {
  const ids = useStars();
  const [open, setOpen] = useState(false);
  const mine = sessions.filter((s) => ids.includes(s.id));
  const pairs = clashPairs(mine);
  const count = useRef<number | null>(null);
  // A new clash opens the panel; anything else leaves it alone.
  useEffect(() => {
    if (count.current !== null && pairs.length > count.current) setOpen(true);
    count.current = pairs.length;
  }, [pairs.length, setOpen]);
  if (!mine.length) return null;

  return (
    <aside className={cn('mine on-rye', open && 'mine-open')} aria-label='Your program'>
      <div className='mine-bar'>
        <button
          type='button'
          className='mine-toggle'
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <strong className='d'>{plural(mine.length, 'session')}</strong>
          {pairs.length > 0 ? (
            <span className='mine-warn'>{plural(pairs.length, 'clash', 'clashes')}</span>
          ) : (
            <span>No clashes</span>
          )}
          <span className='link'>{open ? 'Close' : 'Show'}</span>
        </button>
        {canRegister && (
          <Link to='/register' className='btn btn-solid'>
            Register with these
          </Link>
        )}
      </div>
      {open && (
        <div className='mine-in'>
          <div aria-live='polite'>
            {pairs.map(([a, b]) => (
              <Clash key={`${a.id}+${b.id}`} a={a} b={b} sessions={sessions} mine={mine} last={ids.at(-1)} />
            ))}
          </div>
          <ul>
            {mine.map((s) => (
              <li key={s.id}>
                <span className={cn('mine-dot', `on-${dayColor(s.startsAt)}`)} />
                <span>
                  {dayFor(s.startsAt).name}, {clock(s.startsAt)}
                </span>
                <Link to='/sessions/$id' params={{ id: s.id }}>
                  {s.title}
                </Link>
                <button
                  type='button'
                  className='link'
                  onClick={() => stars.toggle(s.id)}
                  aria-label={`Remove “${s.title}”`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}

function Clash({
  a,
  b,
  sessions,
  mine,
  last
}: {
  a: SessionCard;
  b: SessionCard;
  sessions: SessionCard[];
  mine: SessionCard[];
  last?: string;
}) {
  // Offers to move the session that was added last.
  const [move, keep] = b.id === last ? [b, a] : a.id === last ? [a, b] : [b, a];
  const others = useMemo(() => {
    const first = otherTimes(move, sessions, mine);
    return (first.length ? first : otherTimes(keep, sessions, mine)).slice(0, 2);
  }, [move, keep, sessions, mine]);
  const from = others[0]?.topic === move.topic ? move : keep;
  return (
    <div className='clash on-beet'>
      <p>
        <strong>{move.title}</strong> is at the same time as <strong>{keep.title}</strong>
        {' '}({dayFor(move.startsAt).name}, {clockRange(move.startsAt, move.endsAt)} and{' '}
        {clockRange(keep.startsAt, keep.endsAt)}).
      </p>
      {others.length > 0 && (
        <p>{topicName(from.topic)} at another time, in place of “{from.title}”:</p>
      )}
      <div className='clash-swap'>
        {others.map((o) => (
          <button key={o.id} type='button' onClick={() => stars.swap(from.id, o.id)}>
            <strong className='d'>{o.title}</strong>
            <span>
              {dayFor(o.startsAt).name}, {clock(o.startsAt)}, {roomName(o.room)}
              {o.full ? ' (waiting list)' : ''}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export { levels, topics };
