import { createFileRoute } from '@tanstack/react-router';
import { Photo } from '~/components/site/Photo';
import { event } from '~/event.config';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/_site/conduct')({
  head: () =>
    seo({
      title: `Code of conduct: ${event.name}`,
      description: `What we expect from everyone at ${event.name}, how to report a problem, and what happens then.`,
      path: '/conduct'
    }),
  component: Conduct
});

function Conduct() {
  return (
    <>
      <header className='page-head on-beet'>
        <h1>Conduct</h1>
        <p style={{ paddingBottom: 26 }}>
          A good culture needs warmth, attention, and some rules about what may
          grow. These are for everyone: guests, speakers, volunteers, and us.
        </p>
      </header>
      <div className='info'>
        <aside>
          <Photo name='crusty-loaf-hands' sizes='(min-width: 900px) 42vw, 100vw' eager />
          <Photo name='beets-raw' sizes='30vw' />
        </aside>
        <section>
          <h2>What we expect</h2>
          <ul className='plain'>
            <li>Be kind, and be curious before you are certain. Most people here know something you don’t.</li>
            <li>Ask before you photograph, touch, or feed anyone. A mustard lanyard means no photos.</li>
            <li>Talk about food without mocking where it comes from or who eats it.</li>
            <li>Take no for an answer the first time. This includes drinks and second helpings.</li>
            <li>Leave room for others at the microphone. 1 question each, and make it a question.</li>
          </ul>
        </section>
        <section>
          <h2>What we don’t accept</h2>
          <p>
            Harassment in any form. That means unwelcome comments about a
            person’s body, race, origin, religion, gender, sexuality, age,
            disability, or work, and it means following, crowding, unwanted
            touching, and threats. “It was a joke” and “I’d had a few” change
            nothing.
          </p>
        </section>
        <section>
          <h2>If something happens</h2>
          <p>
            Find anyone with a beet-red badge, or go to the quiet room, where 1
            of us is always on duty. You can also write to{' '}
            <a className='link' href={`mailto:${event.contactEmail}`}>
              {event.contactEmail}
            </a>
            . 2 people read that address during the event, and you can name who
            you’d rather not talk to.
          </p>
          <p>
            We listen first and write down only what you want us to. We’ll walk
            with you, find you another seat, or call someone. You decide whether
            it goes further, unless someone is in danger.
          </p>
        </section>
        <section>
          <h2>What we do about it</h2>
          <p>
            We talk to the person the same day. Depending on what happened, that
            ends in a warning, in leaving a session, or in leaving the event
            without coming back next year. Speakers and sponsors get no
            exceptions, and neither do we. We tell the person who reported it
            what we decided within 24 hours.
          </p>
        </section>
      </div>
    </>
  );
}
