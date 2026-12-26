import { createFileRoute, Link } from '@tanstack/react-router';
import { Photo } from '~/components/site/Photo';
import { event } from '~/event.config';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/_site/access')({
  head: () =>
    seo({
      title: `Access: ${event.name}`,
      description:
        'Step-free rooms, live captions, ASL on request, a quiet room, seated benches in the kitchen, and what we can’t offer yet.',
      path: '/access'
    }),
  component: Access
});

function Access() {
  return (
    <>
      <header className='page-head on-pickle'>
        <h1>Access</h1>
        <p style={{ paddingBottom: 26 }}>
          Tell us what you need when you register, and we’ll have it ready. You
          don’t have to explain why. If something here isn’t enough, write to{' '}
          <a className='link' href={`mailto:${event.contactEmail}`}>
            {event.contactEmail}
          </a>
          , and a person answers within 2 days.
        </p>
      </header>
      <div className='info'>
        <aside>
          <Photo name='loft-hall' sizes='(min-width: 900px) 42vw, 100vw' eager />
        </aside>
        <section>
          <h2>Moving around</h2>
          <ul className='plain'>
            <li>The front door and the yard door are level, and both open by button.</li>
            <li>Every room is step-free. The elevator to the Drying Loft is 43 inches wide.</li>
            <li>The floor in the Beamhouse is old brick, sealed and flat, with 1 ramp at 1:14.</li>
            <li>There are 4 accessible restrooms, 1 of them with an adult changing table.</li>
            <li>In the Vat Kitchen, 2 of the 6 benches are at seated height.</li>
            <li>6 parking spaces next to the yard door are kept for people who need them.</li>
          </ul>
        </section>
        <section>
          <h2>Hearing and seeing</h2>
          <ul className='plain'>
            <li>Both stages have live captions, written by a person, on a large screen.</li>
            <li>ASL interpreters work at the sessions you choose. Ask by April 23, 2027.</li>
            <li>Both stages have a hearing loop, in rows 1 to 8.</li>
            <li>Speakers describe what is on their slides. We send slides ahead on request.</li>
            <li>The program is available in large print at the front door, with 20 copies.</li>
          </ul>
        </section>
        <section>
          <h2>Quiet, scents, and rest</h2>
          <ul className='plain'>
            <li>The quiet room is on the ground floor. It has 8 seats, dim light, and a door that closes.</li>
            <li>Parts of this event smell strongly. The Drying Loft has the freshest air.</li>
            <li>1 session hands out scented strips, and it’s marked in the program text.</li>
            <li>You can leave and come back at any time. Seats near the exits are for that.</li>
            <li>Guide dogs and service dogs are welcome everywhere except at the kitchen benches.</li>
          </ul>
        </section>
        <section>
          <h2>What we can’t do yet</h2>
          <p>
            The kitchen gets loud, and we have no captions there. The yard is
            covered but not heated, so bring a layer. The street outside has a
            stretch of cobblestones, and the{' '}
            <Link to='/venue' className='link'>
              level route
            </Link>{' '}
            is 2 minutes longer. A companion comes with a free ticket of their
            own. Register them as part of your group.
          </p>
        </section>
      </div>
    </>
  );
}
