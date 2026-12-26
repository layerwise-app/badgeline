import { event } from '~/event.config';
import { dayFor, roomColor, roomName, seatsText } from '~/lib/labels';
import { clashesWith, otherTimes, type SessionCard } from '~/lib/program';
import { clock, clockRange, longDate } from '~/lib/time';
import { cn } from '~/lib/utils';

/**
 * The list of sessions as checkboxes, for the form and for the ticket. It is
 * plain HTML first. `onChange` adds the clash notes and the swaps.
 */
export function Picker({
  sessions,
  chosen,
  onChange,
  held = []
}: {
  sessions: SessionCard[];
  chosen: string[];
  onChange: (next: string[]) => void;
  /** Seats this ticket holds already, so they never read as full. */
  held?: string[];
}) {
  const real = sessions.filter((s) => s.kind !== 'break');
  const mine = real.filter((s) => chosen.includes(s.id));
  const toggle = (id: string) =>
    onChange(chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id]);
  const row = (s: SessionCard) => {
    const on = chosen.includes(s.id);
    const clash = on ? clashesWith(s, mine)[0] : undefined;
    // The note goes to the later of the 2, so it shows up once.
    const tell = clash && (s.startsAt > clash.startsAt || (s.startsAt === clash.startsAt && s.id > clash.id));
    const other = tell ? otherTimes(s, real, mine)[0] : undefined;
    return (
      <li key={s.id} className={cn(on && 'is-on', clash && 'is-clash')}>
        <label>
          <input
            type='checkbox'
            className='box'
            name='session'
            value={s.id}
            checked={on}
            onChange={() => toggle(s.id)}
          />
          <span className={cn('pick-room', `on-${s.kind === 'dinner' ? 'beet' : roomColor(s.room)}`)} />
          <span className='pick-text'>
            <strong>{s.title}</strong>
            <span>
              {clockRange(s.startsAt, s.endsAt)}, {roomName(s.room)}
            </span>
          </span>
          {s.seats !== null && (
            <span
              className={cn(
                'seat',
                !held.includes(s.id) && (s.full ? 'seat-full' : s.left !== null && 'seat-few')
              )}
            >
              {held.includes(s.id) ? 'Your seat' : s.full && on ? 'Waiting list' : seatsText(s)}
            </span>
          )}
        </label>
        {tell && (
          <p className='pick-clash' role='status'>
            Same time as “{clash.title}”.{' '}
            {other && (
              <button
                type='button'
                className='link'
                onClick={() =>
                  onChange([...chosen.filter((c) => c !== s.id), other.id])
                }
              >
                Take “{other.title}” on {dayFor(other.startsAt).name} at{' '}
                {clock(other.startsAt)} instead
              </button>
            )}
          </p>
        )}
      </li>
    );
  };
  return (
    <div className='pick'>
      {event.days.map((d) => {
        const list = real.filter((s) => dayFor(s.startsAt).date === d.date);
        if (!list.length) return null;
        return (
          <fieldset key={d.date}>
            <legend className={`on-${d.ground}`}>
              <span className='d'>{d.name}</span> {longDate(d.date, false)}
            </legend>
            <h3>Limited seats</h3>
            <ul>{list.filter((s) => s.seats !== null).map(row)}</ul>
            <h3>Open to everyone</h3>
            <ul>{list.filter((s) => s.seats === null).map(row)}</ul>
          </fieldset>
        );
      })}
    </div>
  );
}
