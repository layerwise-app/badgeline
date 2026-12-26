import { createFileRoute } from '@tanstack/react-router';
import { event, roomById } from '~/event.config';
import { siteUrl } from '~/lib/site';
import { eventEnd, eventStart } from '~/lib/time';
import { getSession } from '~/server/program.server';

const stamp = (at: number) =>
  new Date(at).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
const escape = (text: string) =>
  text.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

/** Calendar lines hold at most 75 bytes, and a new line starts with a space. */
function fold(line: string) {
  const out: string[] = [];
  let part = '';
  for (const char of line) {
    if (new TextEncoder().encode(part + char).length > 73) {
      out.push(part);
      part = ' ';
    }
    part += char;
  }
  return [...out, part].join('\r\n');
}

/** `/calendar/event.ics` and `/calendar/<session>.ics` */
export const Route = createFileRoute('/calendar/$file')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = params.file.replace(/\.ics$/, '');
        const session = id === 'event' ? null : await getSession(id);
        if (id !== 'event' && (!session || session.kind === 'break'))
          return new Response('Not found', { status: 404 });
        const place = `${event.venue.name}, ${event.venue.street}, ${event.venue.city}, ${event.venue.region} ${event.venue.postalCode}`;
        const url = siteUrl(session ? `/sessions/${session.id}` : '/');
        const lines = [
          'BEGIN:VCALENDAR',
          'VERSION:2.0',
          'PRODID:-//Badgeline//EN',
          'METHOD:PUBLISH',
          'BEGIN:VEVENT',
          `UID:${id}@${new URL(url).host}`,
          `DTSTAMP:${stamp(eventStart - 86_400_000 * 100)}`,
          `DTSTART:${stamp(session?.startsAt ?? eventStart)}`,
          `DTEND:${stamp(session?.endsAt ?? eventEnd)}`,
          `SUMMARY:${escape(session ? `${session.title} (${event.name})` : event.name)}`,
          `LOCATION:${escape(session ? `${roomById(session.room)?.name ?? ''}, ${place}` : place)}`,
          `DESCRIPTION:${escape(`${session?.summary ?? event.tagline}\n${url}`)}`,
          `URL:${url}`,
          'END:VEVENT',
          'END:VCALENDAR'
        ];
        return new Response(`${lines.map(fold).join('\r\n')}\r\n`, {
          headers: {
            'content-type': 'text/calendar; charset=utf-8',
            'content-disposition': `attachment; filename="${id}.ics"`
          }
        });
      }
    }
  }
});
