import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { NowNext } from '~/components/site/NowNext';
import {
  DaySheet,
  levels,
  matches,
  MyProgram,
  stageRooms,
  topics,
  type ProgramSearch
} from '~/components/site/Program';
import { ZoneNote } from '~/components/site/ZoneNote';
import { event } from '~/event.config';
import { dayFor, plural } from '~/lib/labels';
import { useStars } from '~/lib/stars';
import { eventDates, longDate, phaseAt } from '~/lib/time';
import { useNow } from '~/lib/use-now';
import { programQuery, siteQuery } from '~/lib/use-program';
import { cn } from '~/lib/utils';
import { seo } from '~/utils/seo';

const text = (v: unknown, max = 80) =>
  typeof v === 'string' && v ? v.slice(0, max) : typeof v === 'number' ? String(v) : undefined;

export const Route = createFileRoute('/_site/program')({
  validateSearch: (s: Record<string, unknown>): ProgramSearch => ({
    day: event.days.some((d) => d.date === s.day) ? text(s.day) : undefined,
    stage: event.rooms.some((r) => r.id === s.stage) ? text(s.stage) : undefined,
    topic: topics.some((t) => t.id === s.topic) ? text(s.topic) : undefined,
    level: levels.some((l) => l.id === s.level) ? text(s.level) : undefined,
    q: text(s.q)
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(programQuery),
  head: () =>
    seo({
      title: `Program: ${event.name}`,
      description: `All sessions, workshops, and breaks of ${event.name}, ${eventDates}, on 1 sheet. Filter by topic, stage, and level.`,
      path: '/program'
    }),
  component: ProgramPage
});

function ProgramPage() {
  const { data } = useSuspenseQuery(programQuery);
  const { data: state } = useSuspenseQuery(siteQuery);
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const now = useNow(state.at);
  const chosen = useStars();
  const live = phaseAt(now) === 'during';
  const today = live ? dayFor(now).date : event.days[0]!.date;
  const day = search.day ?? today;
  const stages = stageRooms(data.sessions);
  const stage = (stages.find((r) => r.id === search.stage) ?? stages[0]!).id;
  const [query, setQuery] = useState(search.q ?? '');
  const active = !!(search.topic || search.level || search.q);
  const found = data.sessions.filter((s) => s.kind !== 'break' && matches(s, search));

  // Typing filters after a short pause.
  useEffect(() => {
    if (query === (search.q ?? '')) return;
    const timer = setTimeout(
      () =>
        void navigate({
          search: (s) => ({ ...s, q: query || undefined }),
          replace: true,
          resetScroll: false
        }),
      180
    );
    return () => clearTimeout(timer);
  }, [query, search.q, navigate]);

  return (
    <div className='program'>
      {live && <NowNext sessions={data.sessions} now={now} />}
      <header className='page-head'>
        <h1>{state.archive ? 'What was on' : 'Program'}</h1>
        <div className='program-intro'>
          <p>
            {plural(data.sessions.filter((s) => s.kind !== 'break').length, 'session')}{' '}
            on 1 sheet. Time runs down, and a longer block is a longer session.
            {state.archive ? '' : ' Press the plus to build your own program. No account needed.'}
          </p>
          <ZoneNote at={data.sessions[1]?.startsAt ?? state.at} example='The first session' />
        </div>
      </header>

      <form className='filters' action='/program' role='search'>
        <div className='filters-days'>
          {event.days.map((d) => (
            <Link
              key={d.date}
              to='/program'
              search={(s) => ({ ...s, day: d.date })}
              resetScroll={false}
              className={cn(`on-${d.ground}`, day === d.date && 'is-on')}
              aria-current={day === d.date ? 'true' : undefined}
            >
              <strong className='d'>{d.name}</strong>
              <span>{longDate(d.date, false)}</span>
            </Link>
          ))}
        </div>
        <div className='filters-stage'>
          {stages.map((r) => (
            <Link
              key={r.id}
              to='/program'
              search={(s) => ({ ...s, stage: r.id, topic: undefined, level: undefined, q: undefined })}
              onClick={() => setQuery('')}
              resetScroll={false}
              className={cn(`on-${r.color}`, stage === r.id && !active && 'is-on')}
              aria-current={stage === r.id && !active ? 'true' : undefined}
            >
              {r.name}
            </Link>
          ))}
        </div>
        <div className='filters-topic' role='group' aria-label='Topic'>
          {topics.map((t) => (
            <Link
              key={t.id}
              to='/program'
              search={(s) => ({ ...s, topic: s.topic === t.id ? undefined : t.id })}
              resetScroll={false}
              className={search.topic === t.id ? 'is-on' : undefined}
              aria-current={search.topic === t.id ? 'true' : undefined}
            >
              {t.name}
            </Link>
          ))}
        </div>
        <div className='filters-more'>
          <label>
            <span className='sr-only'>Level</span>
            <select
              className='input input-small'
              name='level'
              value={search.level ?? ''}
              onChange={(e) =>
                void navigate({
                  search: (s) => ({ ...s, level: e.target.value || undefined }),
                  resetScroll: false
                })
              }
            >
              <option value=''>Any level</option>
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className='sr-only'>Search the program</span>
            <input
              className='input input-small'
              type='search'
              name='q'
              placeholder='Search'
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <noscript>
            <button className='btn btn-solid btn-small'>Filter</button>
          </noscript>
        </div>
      </form>

      <p className='found' role='status'>
        {active &&
          (found.length ? (
            <>
              {plural(found.length, 'session')} on both days.{' '}
              <Link
                to='/program'
                search={(s) => ({ day: s.day, stage: s.stage })}
                onClick={() => setQuery('')}
                className='link'
                resetScroll={false}
              >
                Show everything
              </Link>
            </>
          ) : (
            <>
              No session matches. Try a shorter word, or{' '}
              <Link
                to='/program'
                search={(s) => ({ day: s.day, stage: s.stage })}
                onClick={() => setQuery('')}
                className='link'
                resetScroll={false}
              >
                show everything
              </Link>
              .
            </>
          ))}
      </p>

      <div className='sheets' data-day={day}>
        {event.days.map((d) => (
          <div key={d.date} className={d.date === day ? undefined : 'off-phone'}>
            <DaySheet
              date={d.date}
              sessions={data.sessions}
              filter={search}
              now={now}
              chosen={chosen}
              stage={stage}
            />
            {active && !found.some((s) => dayFor(s.startsAt).date === d.date) && (
              <p className={cn('sheet-empty', `on-${d.ground}`)}>Nothing on {d.name} matches.</p>
            )}
          </div>
        ))}
      </div>
      <MyProgram sessions={data.sessions} open={state.open} />
    </div>
  );
}
