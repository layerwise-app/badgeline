import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Photo } from '~/components/site/Photo';
import { MyProgram, StarButton } from '~/components/site/Program';
import { ZoneNote } from '~/components/site/ZoneNote';
import { event } from '~/event.config';
import { dayColor, dayFor, levelName, roomName, seatsText, topicName } from '~/lib/labels';
import { useStars } from '~/lib/stars';
import { clockRange } from '~/lib/time';
import { programQuery, siteQuery } from '~/lib/use-program';
import { cn } from '~/lib/utils';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/_site/workshops')({
  loader: ({ context }) => context.queryClient.ensureQueryData(programQuery),
  head: () =>
    seo({
      title: `Workshops: ${event.name}`,
      description:
        'Shape loaves, salt cabbage, make fresh cheese, or bottle a small beer. 8 hands-on workshops with 12 to 24 seats, included in your free ticket.',
      path: '/workshops'
    }),
  component: Workshops
});

function Workshops() {
  const { data } = useSuspenseQuery(programQuery);
  const { data: state } = useSuspenseQuery(siteQuery);
  const chosen = useStars();
  const list = data.sessions.filter((s) => s.kind === 'workshop');
  return (
    <div className='shops'>
      <header className='page-head on-rye'>
        <h1>Workshops</h1>
        <div className='program-intro'>
          <p>
            {list.length} workshops in the {roomName('kitchen')}, all included. Choose
            them when you register. Every full workshop has a waiting list, and
            when someone cancels, the first person on it gets the seat at once.
          </p>
          <ZoneNote at={list[0]?.startsAt ?? state.at} example='The first workshop' />
        </div>
      </header>
      {list.map((s) => (
        <article key={s.id} className={cn('shop', `on-${dayColor(s.startsAt)}`)}>
          <Photo name={s.photo} sizes='(min-width: 900px) 42vw, 100vw' alt='' />
          <div>
            <p className='shop-when'>
              {dayFor(s.startsAt).name}, {clockRange(s.startsAt, s.endsAt)}
            </p>
            <h2>
              <Link to='/sessions/$id' params={{ id: s.id }}>
                {s.title}
              </Link>
            </h2>
            <p className='shop-sum'>{s.summary}</p>
            <p>
              With {s.speakers.map((p) => p.name).join(' and ')}. {topicName(s.topic)},{' '}
              {levelName(s.level).toLowerCase()}.
            </p>
            {!state.archive && (
              <div className='row'>
                <StarButton s={s} chosen={chosen.includes(s.id)} wide />
                <span className={cn('seat', s.full && 'seat-full', s.left !== null && !s.full && 'seat-few')}>
                  {seatsText(s)}
                </span>
              </div>
            )}
          </div>
        </article>
      ))}
      {!state.archive && <MyProgram sessions={data.sessions} open={state.open} />}
    </div>
  );
}
