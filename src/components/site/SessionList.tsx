import { Link } from '@tanstack/react-router';
import { dayFor, roomColor, roomName } from '~/lib/labels';
import { clock } from '~/lib/time';
import { cn } from '~/lib/utils';

export function SessionList({
  list
}: {
  list: { id: string; title: string; startsAt: number; room: string }[];
}) {
  return (
    <ul className='slist'>
      {list.map((o) => (
        <li key={o.id}>
          <span className={cn('slist-dot', `on-${roomColor(o.room)}`)} />
          <Link to='/sessions/$id' params={{ id: o.id }}>
            <strong className='d'>{o.title}</strong>
            <span>
              {dayFor(o.startsAt).name}, {clock(o.startsAt)}, {roomName(o.room)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
