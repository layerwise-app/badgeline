import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { event, ticketTypeById } from '~/event.config';
import { dayFor, plural } from '~/lib/labels';
import { programProblems } from '~/lib/program';
import { clock, localDate, longDate } from '~/lib/time';
import { Head, useDash, useOp } from './dash';

export function Overview() {
  const { base } = useDash();
  const { people, program, outbox, settings, at } = useOp('overview.get');
  const live = people.filter((p) => p.status === 'confirmed');
  const waiting = people.filter((p) => p.status === 'waiting');
  const canceled = people.filter((p) => p.status === 'canceled');
  const late = live.filter((p) => !p.printed);
  const inside = live.filter((p) => p.checkIns.some((c) => c.list === `day:${localDate(at)}`));
  const limited = program.filter((s) => s.seats !== null);
  const problems = programProblems(program);
  const notes = live.filter((p) => /allerg|epipen|severe/i.test(p.dietNote));

  const todo: { text: string; to: string; go: string }[] = [];
  if (outbox.failed)
    todo.push({ text: `${plural(outbox.failed, 'email')} didn’t arrive.`, to: '/messages', go: 'See which' });
  if (outbox.queued)
    todo.push({
      text: `${plural(outbox.queued, 'email')} ${outbox.queued === 1 ? 'waits' : 'wait'} in the outbox. ${outbox.today} of ${outbox.perDay} were sent today.`,
      to: '/messages',
      go: 'Continue sending'
    });
  for (const p of problems) todo.push({ text: p.text, to: '/program', go: 'Fix the program' });
  if (notes.length)
    todo.push({
      text: `${plural(notes.length, 'person', 'people')} wrote about a severe allergy.`,
      to: '/people?q=allerg',
      go: 'Read the notes'
    });
  for (const s of limited)
    if (s.waiting >= 6)
      todo.push({
        text: `${s.waiting} people wait for “${s.title}”. Could it have more seats?`,
        to: '/program',
        go: 'Open the program'
      });
  if (late.length && late.length < live.length)
    todo.push({
      text: `${plural(late.length, 'badge')} ${late.length === 1 ? 'isn’t' : 'aren’t'} printed yet.`,
      to: '/badges',
      go: 'Print the late ones'
    });
  if (settings.samples)
    todo.push({
      text: 'The dashboard is filled with made-up people. An owner can remove them.',
      to: '/setup',
      go: 'Team and setup'
    });

  return (
    <>
      <Head title='Overview' />
      <section className='over-top'>
        <div className='over-count on-mustard'>
          <strong className='d'>{live.length}</strong>
          <p>
            of {event.capacity} places are taken
            {waiting.length > 0 && `, and ${waiting.length} people wait`}
          </p>
          <div className='over-fill' aria-hidden='true'>
            <span style={{ width: `${Math.min(100, (live.length / event.capacity) * 100)}%` }} />
          </div>
          <dl>
            {event.ticketTypes.map((t) => (
              <div key={t.id}>
                <dt>{t.name}</dt>
                <dd>{live.filter((p) => p.ticketType === t.id).length}</dd>
              </div>
            ))}
            <div>
              <dt>Canceled</dt>
              <dd>{canceled.length}</dd>
            </div>
            {inside.length > 0 && (
              <div>
                <dt>Inside today</dt>
                <dd>{inside.length}</dd>
              </div>
            )}
          </dl>
        </div>
        <div className='over-todo'>
          <h2>Needs attention</h2>
          {todo.length ? (
            <ul>
              {todo.map((t) => (
                <li key={t.text}>
                  <span>{t.text}</span>
                  <a href={`${base}${t.to}`} className='link'>
                    {t.go}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nothing. Go and feed your starter.</p>
          )}
        </div>
      </section>

      <Days people={people} at={at} />

      <section className='dash-sec'>
        <h2>Seats</h2>
        <ul className='seats'>
          {limited.map((s) => (
            <li key={s.id}>
              <span className='seats-when'>
                {dayFor(s.startsAt).name.slice(0, 3)}, {clock(s.startsAt)}
              </span>
              <strong>{s.title}</strong>
              <span className='seats-bar' aria-hidden='true'>
                <span
                  className={s.taken >= s.seats! ? 'is-full' : undefined}
                  style={{ width: `${(s.taken / Math.max(1, s.seats!)) * 100}%` }}
                />
              </span>
              <span>
                {s.taken} of {s.seats}
              </span>
              <span>{s.waiting ? `${s.waiting} waiting` : s.taken >= s.seats! ? 'Full' : `${s.seats! - s.taken} free`}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className='dash-two'>
        <Totals
          title='For the kitchen'
          options={event.questions.find((q) => q.id === 'diet')!.options}
          values={live.map((p) => p.diet)}
          rest='Eats everything'
          notes={live.filter((p) => p.dietNote).map((p) => ({ id: p.id, name: p.name, note: p.dietNote }))}
        />
        <Totals
          title='For the venue'
          options={event.questions.find((q) => q.id === 'access')!.options}
          values={live.map((p) => p.access)}
          rest='No access needs told'
          notes={live.filter((p) => p.accessNote).map((p) => ({ id: p.id, name: p.name, note: p.accessNote }))}
        />
      </section>
      <p className='dash-end'>
        {ticketTypeById('regular') && (
          <Link to={`${base}/people` as '/'} className='link'>
            See all {people.length} registrations
          </Link>
        )}
      </p>
    </>
  );
}

function Totals({
  title,
  options,
  values,
  rest,
  notes
}: {
  title: string;
  options: { id: string; label: string }[];
  values: string[][];
  rest: string;
  notes: { id: string; name: string; note: string }[];
}) {
  return (
    <div>
      <h2>{title}</h2>
      <dl className='totals'>
        {options.map((o) => (
          <div key={o.id}>
            <dt>{o.label}</dt>
            <dd>{values.filter((v) => v.includes(o.id)).length}</dd>
          </div>
        ))}
        <div>
          <dt>{rest}</dt>
          <dd>{values.filter((v) => !v.length).length}</dd>
        </div>
      </dl>
      {notes.length > 0 && (
        <details>
          <summary className='link'>{plural(notes.length, 'note')} in their own words</summary>
          <ul className='notes'>
            {notes.map((n) => (
              <li key={n.id}>
                <strong>{n.name}:</strong> {n.note}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** Registrations per day. Every bar can be reached with the arrow keys. */
function Days({ people, at }: { people: { createdAt: number }[]; at: number }) {
  const DAY = 86_400_000;
  const byDay = new Map<string, number>();
  for (const p of people) {
    const d = localDate(p.createdAt);
    byDay.set(d, (byDay.get(d) ?? 0) + 1);
  }
  const first = Math.min(at, ...people.map((p) => p.createdAt));
  const days: { date: string; n: number }[] = [];
  for (let t = first; days.length < 120; t += DAY) {
    const date = localDate(Math.min(t, at));
    if (days.at(-1)?.date !== date) days.push({ date, n: byDay.get(date) ?? 0 });
    if (t >= at) break;
  }
  const max = Math.max(5, ...days.map((d) => d.n));
  const best = days.reduce((a, b) => (b.n > a.n ? b : a), days[0]!);
  const [picked, setPicked] = useState<number | null>(null);
  const shown = picked === null ? null : days[picked];
  if (!people.length)
    return (
      <section className='dash-sec'>
        <h2>Registrations per day</h2>
        <p>Nobody has registered yet. The first bar appears with the first ticket.</p>
      </section>
    );
  return (
    <section className='dash-sec'>
      <h2>Registrations per day</h2>
      <p role='status'>
        {shown
          ? `${longDate(shown.date)}: ${plural(shown.n, 'registration')}`
          : `${plural(people.length, 'registration')} in ${plural(Math.round(days.length / 7), 'week')}. The busiest day was ${longDate(best.date, false)}, with ${best.n}.`}
      </p>
      <div
        className='bars'
        role='img'
        tabIndex={0}
        aria-label={`Bar chart of registrations per day, from ${longDate(days[0]!.date)} to ${longDate(days.at(-1)!.date)}. Use the arrow keys to read each day.`}
        onKeyDown={(e) => {
          const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!step) return;
          e.preventDefault();
          setPicked((p) => Math.max(0, Math.min(days.length - 1, (p ?? (step > 0 ? -1 : days.length)) + step)));
        }}
        onPointerLeave={() => setPicked(null)}
        onBlur={() => setPicked(null)}
      >
        <span className='bars-max'>{max}</span>
        {days.map((d, i) => (
          <span
            key={d.date}
            className={i === picked ? 'bar is-on' : 'bar'}
            onPointerEnter={() => setPicked(i)}
            onPointerDown={() => setPicked(i)}
          >
            <span style={{ height: `${(d.n / max) * 100}%` }} />
          </span>
        ))}
      </div>
      <div className='bars-ends'>
        <span>{longDate(days[0]!.date, false)}</span>
        <span>{longDate(days[Math.floor(days.length / 2)]!.date, false)}</span>
        <span>{longDate(days.at(-1)!.date, false)}</span>
      </div>
    </section>
  );
}
