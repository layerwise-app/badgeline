import { event } from '~/event.config';
import { visitorZoneNote } from '~/lib/time';
import { useVisitorZone } from '~/lib/use-now';

/** Names the zone of the event, and says so when the visitor is elsewhere. */
export function ZoneNote({ at, example }: { at: number; example?: string }) {
  const zone = useVisitorZone();
  const note = zone ? visitorZoneNote(at, zone) : null;
  return (
    <p className='zone'>
      All times are {event.timeZoneName}.
      {note && (
        <strong>
          {' '}
          Your clock is set to {note.city}.{' '}
          {example ? `${example} at ${note.here}` : `${note.here} in ${event.venue.city}`}{' '}
          is {note.there} for you.
        </strong>
      )}
    </p>
  );
}
