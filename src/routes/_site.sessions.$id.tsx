import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { StarButton, MyProgram } from '~/components/site/Program';
import { Photo, Portrait } from '~/components/site/Photo';
import { SessionList } from '~/components/site/SessionList';
import { ZoneNote } from '~/components/site/ZoneNote';
import { event } from '~/event.config';
import {
  dayColor,
  dayFor,
  levelName,
  roomColor,
  roomName,
  seatsText,
  topicName
} from '~/lib/labels';
import { clashesWith, minutes, otherTimes } from '~/lib/program';
import { fetchSession } from '~/lib/public.functions';
import { shareKey, sharePicture } from '~/lib/share';
import { siteUrl } from '~/lib/site';
import { useStars } from '~/lib/stars';
import { clockRange, longDate } from '~/lib/time';
import { siteQuery } from '~/lib/use-program';
import { cn } from '~/lib/utils';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/_site/sessions/$id')({
  loader: ({ params }) => fetchSession({ data: params.id }),
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const s = loaderData.session;
    return seo({
      title: `${s.title}: ${event.name}`,
      description: s.summary,
      path: `/sessions/${s.id}`,
      image: sharePicture('session', s.id, shareKey(s.title, clockRange(s.startsAt, s.endsAt), s.room)),
      imageAlt: `${s.title}, at ${event.name}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Event',
        name: s.title,
        description: s.summary,
        startDate: new Date(s.startsAt).toISOString(),
        endDate: new Date(s.endsAt).toISOString(),
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        superEvent: { '@type': 'Event', name: event.name, url: siteUrl('/') },
        performer: s.speakers.map((p) => ({
          '@type': 'Person',
          name: p.name,
          url: siteUrl(`/speakers/${p.id}`)
        })),
        location: {
          '@type': 'Place',
          name: `${roomName(s.room)}, ${event.venue.name}`,
          address: {
            '@type': 'PostalAddress',
            streetAddress: event.venue.street,
            addressLocality: event.venue.city,
            addressRegion: event.venue.region,
            postalCode: event.venue.postalCode,
            addressCountry: event.venue.country
          }
        }
      }
    });
  },
  component: SessionPage
});

function SessionPage() {
  const { session: s, sessions, speakers } = Route.useLoaderData();
  const { data: state } = useSuspenseQuery(siteQuery);
  const ids = useStars();
  const chosen = ids.includes(s.id);
  const mine = sessions.filter((o) => ids.includes(o.id));
  const clashes = clashesWith(s, mine);
  const others = otherTimes(s, sessions, mine).slice(0, 3);
  const beside = sessions.filter(
    (o) => o.id !== s.id && o.kind !== 'break' && o.startsAt < s.endsAt && s.startsAt < o.endsAt
  );
  const room = s.kind === 'dinner' ? 'beet' : roomColor(s.room);
  return (
    <article className='sess'>
      <header className={cn('sess-head', `on-${room}`)}>
        <p className='sess-where'>
          <Link to='/program' search={{ day: dayFor(s.startsAt).date, stage: s.kind === 'dinner' ? undefined : s.room }}>
            {roomName(s.room)}
          </Link>
          <span>{s.topic ? topicName(s.topic) : 'Dinner'}</span>
          <span>{levelName(s.level)}</span>
        </p>
        <h1>{s.title}</h1>
        <p className='sess-sum'>{s.summary}</p>
      </header>
      <div className={cn('sess-time', `on-${dayColor(s.startsAt)}`)}>
        <strong className='d'>{dayFor(s.startsAt).name}</strong>
        <div>
          <p>
            <strong>
              {longDate(dayFor(s.startsAt).date)}, {clockRange(s.startsAt, s.endsAt)}
            </strong>
            , {minutes(s)} minutes
          </p>
          <ZoneNote at={s.startsAt} />
        </div>
      </div>
      {s.photo && (
        <Photo name={s.photo} className='sess-photo' sizes='(min-width: 900px) 58vw, 100vw' eager />
      )}
      <div className='sess-body'>
        {s.link && (
          <a className='btn btn-loud' href={s.link} rel='noopener'>
            {s.linkLabel || 'Slides and recording'}
          </a>
        )}
        {s.description.split(/\n{2,}/).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {!state.archive && (
          <div className='row sess-act'>
            <StarButton s={s} chosen={chosen} wide />
            <span
              className={cn('seat', s.full && 'seat-full', s.left !== null && !s.full && 'seat-few')}
            >
              {seatsText(s)}
            </span>
          </div>
        )}
        {clashes.length > 0 && (
          <p className='notice' role='status'>
            At the same time as {clashes.map((c) => `“${c.title}”`).join(' and ')}, which{' '}
            {clashes.length === 1 ? 'is' : 'are'} in your program.
          </p>
        )}
        <a className='link' href={`/calendar/${s.id}.ics`}>
          Add to your calendar
        </a>
      </div>
      {s.speakers.length > 0 && (
        <section className='sess-who' aria-label='Speakers'>
          {s.speakers.map((p, i) => {
            const who = speakers.find((o) => o.id === p.id);
            return (
              <Link key={p.id} to='/speakers/$id' params={{ id: p.id }}>
                <Portrait photo={who?.photo ?? ''} alt='' index={i} sizes='(min-width: 900px) 24vw, 50vw' />
                <strong className='d'>{p.name}</strong>
                <span>{who?.role}</span>
              </Link>
            );
          })}
        </section>
      )}
      <section className='sess-more'>
        {others.length > 0 && (
          <div>
            <h2>More on {topicName(s.topic)}</h2>
            <SessionList list={others} />
          </div>
        )}
        {beside.length > 0 && (
          <div>
            <h2>At the same time</h2>
            <SessionList list={beside} />
          </div>
        )}
      </section>
      {!state.archive && <MyProgram sessions={sessions} open={state.open} />}
    </article>
  );
}
