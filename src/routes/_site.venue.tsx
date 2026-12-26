import { createFileRoute, Link } from '@tanstack/react-router';
import { Photo } from '~/components/site/Photo';
import { event } from '~/event.config';
import { clock, eventDates, longDate, toUtc } from '~/lib/time';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/_site/venue')({
  head: () =>
    seo({
      title: `Venue and travel: ${event.name}`,
      description: `${event.venue.name}, ${event.venue.street}, ${event.venue.city}. How to get there by train, bus, bike, and car, and where to sleep.`,
      path: '/venue'
    }),
  component: Venue
});

function Venue() {
  return (
    <>
      <header className='page-head on-mustard'>
        <h1>The tannery</h1>
      </header>
      <div className='info'>
        <aside>
          <Photo name='brick-arches-milwaukee' sizes='(min-width: 900px) 42vw, 100vw' eager />
          <Photo name='milwaukee-river' sizes='30vw' />
        </aside>
        <section>
          <h2>{event.venue.name}</h2>
          <p>
            <strong>
              {event.venue.street}, {event.venue.city}, {event.venue.region} {event.venue.postalCode}
            </strong>
          </p>
          <p>
            For 90 years this building turned hides into shoe leather with oak
            bark, water, and a great deal of patience. The vats are dry now, and
            the brick still smells faintly of bark when it rains. It’s the right
            place to talk about slow work.
          </p>
          <dl className='facts'>
            {event.days.map((d) => (
              <div key={d.date} style={{ display: 'contents' }}>
                <dt>
                  {d.name}, {longDate(d.date, false)}
                </dt>
                <dd>
                  Doors open at {clock(toUtc(d.date, d.opens))} and close at{' '}
                  {clock(toUtc(d.date, d.closes))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h2>The rooms</h2>
          {event.rooms.map((r) => (
            <div key={r.id} className='room-row'>
              <span className={`on-${r.color}`} />
              <p>
                <strong>{r.name}.</strong> {r.about}
              </p>
            </div>
          ))}
        </section>
        <section>
          <h2>Getting here</h2>
          <h3>By train</h3>
          <p>
            Milwaukee’s Intermodal Station is a 12-minute walk away, on level
            sidewalks. Trains from Chicago take about 90 minutes and run several
            times a day.
          </p>
          <h3>By bus and streetcar</h3>
          <p>
            Several bus lines stop within 2 blocks. The streetcar’s southern end
            is 9 minutes away on foot.
          </p>
          <h3>By bike</h3>
          <p>
            There are 80 covered bike spaces in the Tan Yard, and a pump and a
            set of tools at the front door.
          </p>
          <h3>By car</h3>
          <p>
            Please don’t, if you can help it. The building has 6 spaces, and all
            of them are kept for people who need one. A public garage is 3 blocks
            north. Write to{' '}
            <a className='link' href={`mailto:${event.contactEmail}`}>
              {event.contactEmail}
            </a>{' '}
            for an accessible space.
          </p>
          <h3>By plane</h3>
          <p>
            Mitchell International Airport is 15 minutes away by car and about 40
            by bus.
          </p>
        </section>
        <section>
          <h2>Where to sleep</h2>
          <p>
            Hotels within a 15-minute walk run from simple to fancy, and mid-May
            fills up early. Book before April. If a hotel is too much, 20 members
            of {event.organizer} offer a guest room for free. Write to us by April
            16, 2027, and we’ll match you with a host.
          </p>
          <p>
            <Link to='/access' className='link'>
              Step-free routes, quiet room, and captions
            </Link>
          </p>
        </section>
      </div>
      <p className='sr-only'>{eventDates}</p>
    </>
  );
}
