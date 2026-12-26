import { Link } from '@tanstack/react-router';
import { nowAndNext, type SessionCard } from '~/lib/program';
import { clock, clockRange } from '~/lib/time';
import { roomColor, roomName } from '~/lib/labels';

/** During the event this is the first thing on the page. */
export function NowNext({ sessions, now }: { sessions: SessionCard[]; now: number }) {
  const { now: current, next } = nowAndNext(sessions, now);
  if (!current.length && !next.length) return null;
  return (
    <section className='nownext' aria-label='Now and next'>
      <div className='nownext-part'>
        <h2>
          Now <small className='num'>{clock(now)}</small>
        </h2>
        {current.length ? (
          <ul>
            {current.map((s) => (
              <Item key={s.id} s={s} text={`until ${clock(s.endsAt)}`} />
            ))}
          </ul>
        ) : (
          <p className='nownext-none'>Between sessions. Get some bread.</p>
        )}
      </div>
      {next.length > 0 && (
        <div className='nownext-part'>
          <h2>Next</h2>
          <ul>
            {next.map((s) => (
              <Item key={s.id} s={s} text={clockRange(s.startsAt, s.endsAt)} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Item({ s, text }: { s: SessionCard; text: string }) {
  const inside = (
    <>
      <strong className='d'>{s.title}</strong>
      <span>
        {roomName(s.room)}, {text}
      </span>
    </>
  );
  return (
    <li className={`on-${roomColor(s.room)}`}>
      {s.kind === 'break' ? (
        <div>{inside}</div>
      ) : (
        <Link to='/sessions/$id' params={{ id: s.id }}>
          {inside}
        </Link>
      )}
    </li>
  );
}
