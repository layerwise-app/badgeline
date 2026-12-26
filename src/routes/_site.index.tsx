import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Jar } from '~/components/site/Jar';
import { NowNext } from '~/components/site/NowNext';
import { Photo, Portrait } from '~/components/site/Photo';
import { event } from '~/event.config';
import { dayFor, plural, roomName, seatsText } from '~/lib/labels';
import type { SessionCard } from '~/lib/program';
import { site, siteUrl } from '~/lib/site';
import {
  clock,
  eventDates,
  eventEnd,
  eventStart,
  longDate,
  phaseAt
} from '~/lib/time';
import { useNow } from '~/lib/use-now';
import { programQuery, siteQuery } from '~/lib/use-program';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/_site/')({
  loader: async ({ context }) => {
    const [state] = await Promise.all([
      context.queryClient.ensureQueryData(siteQuery),
      context.queryClient.ensureQueryData(programQuery)
    ]);
    return state;
  },
  head: ({ loaderData }) =>
    seo({
      title: `${event.name}: ${event.venue.city}, ${eventDates}`,
      description: site.description,
      path: '/',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Event',
        name: event.name,
        description: event.description,
        startDate: new Date(eventStart).toISOString(),
        endDate: new Date(eventEnd).toISOString(),
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        image: [siteUrl(site.image)],
        url: siteUrl('/'),
        isAccessibleForFree: true,
        maximumAttendeeCapacity: event.capacity,
        location: {
          '@type': 'Place',
          name: event.venue.name,
          address: {
            '@type': 'PostalAddress',
            streetAddress: event.venue.street,
            addressLocality: event.venue.city,
            addressRegion: event.venue.region,
            postalCode: event.venue.postalCode,
            addressCountry: event.venue.country
          }
        },
        organizer: { '@type': 'Organization', name: event.organizer, url: siteUrl('/') },
        offers: event.ticketTypes.map((t) => ({
          '@type': 'Offer',
          name: t.name,
          price: 0,
          priceCurrency: 'USD',
          url: siteUrl('/register'),
          availability: !loaderData?.open
            ? 'https://schema.org/Discontinued'
            : loaderData.full
              ? 'https://schema.org/SoldOut'
              : 'https://schema.org/InStock'
        }))
      }
    }),
  component: Home
});

function Home() {
  const { data: state } = useSuspenseQuery({
    ...siteQuery,
    refetchInterval: 45_000
  });
  const { data } = useSuspenseQuery(programQuery);
  const now = useNow(state.at);
  const real = data.sessions.filter((s) => s.kind !== 'break');
  const workshops = real.filter((s) => s.kind === 'workshop');
  const dinner = real.find((s) => s.kind === 'dinner');
  const live = phaseAt(now) === 'during';

  return (
    <div className={live ? 'home home-live' : 'home'}>
      {live && <NowNext sessions={data.sessions} now={now} />}
      <Jar level={state.level} total={state.total}>
        <p className='jar-tag'>{event.tagline}</p>
        <p className='jar-when'>
          <strong>{eventDates}</strong>
          <br />
          {event.venue.name}, {event.venue.city}
        </p>
        <div className='jar-act'>
          {state.archive ? (
            <Link to='/program' className='btn btn-solid'>
              See slides and recordings
            </Link>
          ) : state.open ? (
            <Link to='/register' className='btn btn-loud'>
              {state.full ? 'Join the waiting list' : 'Get a free ticket'}
            </Link>
          ) : (
            <Link to='/program' className='btn btn-solid'>
              See the program
            </Link>
          )}
          {state.total !== null && (
            <p className='jar-total'>
              {state.archive
                ? `${state.total} people came.`
                : state.full
                  ? `The jar is full at ${event.capacity} people.`
                  : state.total === 0
                    ? `The jar holds ${event.capacity} people. Be the first bubble.`
                    : `${state.total} people are in. The jar holds ${event.capacity}.`}
            </p>
          )}
        </div>
      </Jar>

      <section className='mani'>
        <h2>
          <span>{real.length} sessions,</span>{' '}
          <span>
            {event.rooms.filter((r) => r.kind === 'stage').length} stages,
          </span>{' '}
          <span>1 kitchen,</span> <span>1 long table</span>
        </h2>
        <Photo
          name='hands-dough'
          className='mani-a'
          sizes='(min-width: 900px) 58vw, 100vw'
        />
        <Photo
          name='blue-mold-macro'
          className='mani-b'
          sizes='(min-width: 900px) 25vw, 50vw'
        />
        <div className='mani-text'>
          <p>
            Bread, cheese, beer, and pickles have the same author. It has no
            hands and no name on the door, and there are a few billion of it in
            every spoon.
          </p>
          <p>
            For 2 days in May, the people who work with it come to a former
            tannery in Milwaukee: bakers, brewers, cheesemakers, picklers, and
            the scientists who read their jars. They show how they do it, what
            it costs, and what went wrong. You taste most of it.
          </p>
          <Link to='/program' className='btn btn-solid'>
            Read the program
          </Link>
        </div>
      </section>

      <section className='days' aria-label='The 2 days'>
        {event.days.map((d, i) => (
          <DayList
            key={d.date}
            index={i}
            sessions={real.filter((s) => dayFor(s.startsAt).date === d.date)}
          />
        ))}
      </section>

      <section className='cast'>
        <h2>
          {data.speakers.length} people
          <br />
          who do the work
        </h2>
        <ul>
          {data.speakers.map((p, i) => (
            <li key={p.id}>
              <Link to='/speakers/$id' params={{ id: p.id }}>
                <Portrait
                  photo={p.photo}
                  alt=''
                  index={(i * 3 + Math.floor(i / 6)) % 4}
                  sizes='(min-width: 1100px) 17vw, (min-width: 600px) 25vw, 50vw'
                />
                <strong className='d'>{p.name}</strong>
                <span>{p.role}</span>
              </Link>
            </li>
          ))}
          <li className='cast-more'>
            <Link to='/program'>
              <Photo name='proofing-baskets' sizes='(min-width: 1100px) 84vw, 100vw' alt='' />
              <span className='btn btn-solid'>See when they are on</span>
            </Link>
          </li>
        </ul>
      </section>

      <section className='bench on-rye'>
        <div className='bench-head'>
          <h2>{workshops.length} workshops</h2>
          <p>
            All of them are in the {roomName('kitchen')}, with {Math.min(...workshops.map((w) => w.seats ?? 0))} to{' '}
            {Math.max(...workshops.map((w) => w.seats ?? 0))} seats. You use your
            hands, and you take something home.
          </p>
          <Link to='/workshops' className='btn btn-solid'>
            Compare the workshops
          </Link>
        </div>
        <Photo
          name='hands-kraut'
          className='bench-photo'
          sizes='(min-width: 900px) 40vw, 100vw'
        />
        <ol>
          {workshops.map((w) => (
            <li key={w.id}>
              <Link to='/sessions/$id' params={{ id: w.id }}>
                <span className='num'>
                  {dayFor(w.startsAt).name}, {clock(w.startsAt)}
                </span>
                <strong className='d'>{w.title}</strong>
                <span className={w.full ? 'seat seat-full' : w.left !== null ? 'seat seat-few' : 'seat'}>
                  {seatsText(w)}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {dinner && (
        <section className='feast'>
          <Photo name='long-table-sunset' sizes='100vw' />
          <div className='on-beet'>
            <h2>
              <Link to='/sessions/$id' params={{ id: dinner.id }}>
                {dinner.title}
              </Link>
            </h2>
            <p>{dinner.summary}</p>
            <p>
              <strong>
                {dayFor(dinner.startsAt).name}, {clock(dinner.startsAt)}, {roomName(dinner.room)}.{' '}
                {seatsText(dinner)}.
              </strong>
            </p>
          </div>
        </section>
      )}

      <section className='know'>
        <h2>Good to know</h2>
        <div>
          <h3>Getting here</h3>
          <p>
            {event.venue.street}. It’s a 12-minute walk from the train station,
            and there are 80 spaces for bikes.
          </p>
          <Link to='/venue' className='link'>
            Venue and travel
          </Link>
        </div>
        <div>
          <h3>Access</h3>
          <p>
            Every room is step-free. Both stages have live captions, and there
            is a quiet room with a door that closes.
          </p>
          <Link to='/access' className='link'>
            Access in detail
          </Link>
        </div>
        <div>
          <h3>Free, with food</h3>
          <p>
            A ticket costs nothing and includes breakfast, lunch, and coffee.
            You need no account.
          </p>
          <Link to='/questions' className='link'>
            14 questions, answered
          </Link>
        </div>
      </section>
    </div>
  );
}

const crops = ['cheese-cave-wide', 'copper-kettle'];

function DayList({ sessions, index }: { sessions: SessionCard[]; index: number }) {
  const day = event.days[index]!;
  return (
    <div className={`day on-${day.ground}`}>
      <h2>
        {day.name} <small>{longDate(day.date, false)}</small>
      </h2>
      <Photo name={crops[index % crops.length]!} sizes='(min-width: 900px) 40vw, 100vw' />
      <ul>
        {sessions
          .filter((s) => s.kind !== 'workshop')
          .map((s) => (
            <li key={s.id}>
              <Link to='/sessions/$id' params={{ id: s.id }}>
                <span className='num'>{clock(s.startsAt, false)}</span>
                <strong className='d'>{s.title}</strong>
              </Link>
            </li>
          ))}
      </ul>
      <Link to='/program' search={{ day: day.date }} className='btn btn-solid'>
        {day.name}: {plural(sessions.length, 'session')}
      </Link>
    </div>
  );
}
