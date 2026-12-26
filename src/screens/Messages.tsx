import { useDeferredValue, useState } from 'react';
import { Button } from '~/components/ui/button';
import { event } from '~/event.config';
import { plural } from '~/lib/labels';
import { clock, dateAndTime, eventStart, longDate } from '~/lib/time';
import { mails } from '~/server/emails';
import { Head, useDash, useDo, useOp } from './dash';
import { Empty } from './People';

const kinds: Record<string, string> = {
  ticket: 'Tickets',
  change: 'Changes',
  canceled: 'Cancellations',
  seat: 'Seats and places from waiting lists',
  invitation: 'Invitations and tests'
};
const first = event.days[0]!;

/** The 1 clear email before the day. */
const beforeTheDay = {
  audience: 'all',
  subject: `${event.name} starts on ${first.name}`,
  body: `Hello {name},

${event.name} starts on ${first.name}, ${longDate(first.date, false)}. The doors open at ${clock(eventStart)} at ${event.venue.name}, ${event.venue.street}.

Open your ticket once before you leave home. After that it works without a connection. Hold the code up at the door, and you’re in.

If you can’t come, cancel on your ticket today. Someone on the waiting list would love your place.

See you there,
${event.organizer}`
};

export function Messages() {
  const { call, base } = useDash();
  const { run, busy } = useDo();
  const { messages, automatic, failed, audiences, sessions, outbox, samples } = useOp('messages.list');
  const [value, setValue] = useState({ audience: 'all', subject: '', body: '' });
  const [sure, setSure] = useState(false);
  const set = (more: Partial<typeof value>) => {
    setValue((v) => ({ ...v, ...more }));
    setSure(false);
  };
  const shown = useDeferredValue(value);
  const count = audiences[value.audience] ?? 0;
  const ready = !!value.subject.trim() && !!value.body.trim();
  const audienceName = (id: string) =>
    id === 'all'
      ? 'Everyone'
      : id.startsWith('ticket:')
        ? `${event.ticketTypes.find((t) => t.id === id.slice(7))?.name ?? id} tickets`
        : `People in “${sessions.find((s) => s.id === id.slice(8))?.title ?? id}”`;
  const { html } = mails.message(
    '',
    { name: 'Ada Example', token: 'your-ticket', status: 'confirmed' },
    shown.subject || 'Your subject',
    shown.body || 'What you write shows up here.'
  );
  const left = Math.max(0, outbox.perDay - event.email.keptForTickets - outbox.today);

  return (
    <>
      <Head title='Messages'>
        <Button look='line' onClick={() => set(beforeTheDay)}>
          Start with “Before the day”
        </Button>
      </Head>
      {(outbox.queued > 0 || outbox.failed > 0) && (
        <section className='outbox on-mustard'>
          <strong className='d'>{outbox.queued}</strong>
          <p>
            {outbox.queued === 1 ? 'email waits' : 'emails wait'} in the outbox. {outbox.today} of {outbox.perDay} were sent
            today, and announcements stop at {outbox.perDay - event.email.keptForTickets}, so tickets always get through.
          </p>
          <Button
            busy={busy}
            disabled={!outbox.queued}
            onClick={() =>
              void run(
                () => call('messages.continue'),
                (r) =>
                  `${plural(r.sent, 'email')} sent${r.failed ? `, ${r.failed} failed` : ''}, ${r.waiting} still waiting.${r.stopped ? ` ${r.detail}` : ''}`
              )
            }
          >
            {busy ? 'Sending' : 'Continue'}
          </Button>
        </section>
      )}
      <section className='write'>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!sure) return setSure(true);
            void run(
              () => call('messages.send', value),
              (r) =>
                r.ok
                  ? r.people
                    ? `${plural(r.result.sent, 'email')} sent.${r.result.waiting ? ` ${r.result.waiting} wait. Press Continue for the rest.` : ''}${r.skipped ? ` ${r.skipped} made-up people were skipped.` : ''}`
                    : 'Only made-up people are in this group, so no email went out.'
                  : ''
            ).then((r) => {
              setSure(false);
              if (r) setValue({ audience: 'all', subject: '', body: '' });
            });
          }}
        >
          <label className='field'>
            <span className='label'>To</span>
            <select className='input input-small' value={value.audience} onChange={(e) => set({ audience: e.target.value })}>
              <option value='all'>Everyone ({audiences.all ?? 0})</option>
              <optgroup label='Ticket types'>
                {event.ticketTypes.map((t) => (
                  <option key={t.id} value={`ticket:${t.id}`}>
                    {t.name} ({audiences[`ticket:${t.id}`] ?? 0})
                  </option>
                ))}
              </optgroup>
              <optgroup label='People in 1 session'>
                {sessions.map((s) => (
                  <option key={s.id} value={`session:${s.id}`}>
                    {s.title} ({audiences[`session:${s.id}`] ?? 0})
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          <label className='field'>
            <span className='label'>Subject</span>
            <input className='input input-small' maxLength={150} value={value.subject} onChange={(e) => set({ subject: e.target.value })} />
          </label>
          <label className='field'>
            <span className='label'>Message</span>
            <textarea className='input' style={{ minHeight: 280 }} maxLength={8000} value={value.body} onChange={(e) => set({ body: e.target.value })} />
            <small>{'{name}'} becomes the first name. The link to the ticket is added for you.</small>
          </label>
          {count > left && (
            <p className='hint'>
              {left} of {count} can go out today. The rest waits, and goes on when someone presses Continue tomorrow.
            </p>
          )}
          {samples && <p className='hint'>Made-up people are counted here, but never get an email.</p>}
          <div className='row'>
            <Button
              look='line'
              disabled={!ready}
              busy={busy}
              onClick={() => void run(() => call('messages.test', value), 'A test is on its way to you.')}
            >
              Send a test to yourself
            </Button>
            <Button type='submit' look='loud' disabled={!ready || !count} busy={busy}>
              {sure ? `Yes, send to ${plural(count, 'person', 'people')}` : `Send to ${plural(count, 'person', 'people')}`}
            </Button>
          </div>
        </form>
        <iframe title='Preview of the email' srcDoc={html} sandbox='' />
      </section>

      <section className='dash-sec'>
        <h2>Sent</h2>
        {messages.length === 0 ? (
          <Empty text='No messages yet. People get their tickets and seats by themselves; this is for news.' />
        ) : (
          <ul className='sent'>
            {messages.map((m) => (
              <li key={m.id}>
                <div>
                  <strong>{m.subject}</strong>
                  <span>
                    {audienceName(m.audience)}, {dateAndTime(m.createdAt)}, by {m.createdBy}
                  </span>
                </div>
                <dl>
                  <div>
                    <dt>Delivered</dt>
                    <dd>{m.sent}</dd>
                  </div>
                  <div>
                    <dt>Waiting</dt>
                    <dd>{m.waiting}</dd>
                  </div>
                  <div className={m.failed ? 'is-bad' : undefined}>
                    <dt>Failed</dt>
                    <dd>{m.failed}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>
      {failed.length > 0 && (
        <section className='dash-sec'>
          <h2>Failed</h2>
          <ul className='failed'>
            {failed.map((f) => (
              <li key={f.id}>
                <span>
                  <strong>{f.to}</strong>, “{f.subject}”. {f.error}
                </span>
                <span className='row'>
                  <a className='link' href={`${base}/people?q=${encodeURIComponent(f.to)}`}>
                    Find the person
                  </a>
                  <Button look='line' className='btn-small' busy={busy} onClick={() => void run(() => call('messages.retry', { id: f.id }), 'Trying again.')}>
                    Try again
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className='dash-sec'>
        <h2>Sent by itself</h2>
        <dl className='totals'>
          {Object.entries(kinds).map(([kind, label]) => {
            const of = (state: string) => automatic.filter((a) => a.kind === kind && a.state === state).reduce((n, a) => n + a.n, 0);
            return (
              <div key={kind}>
                <dt>
                  {label}
                  {of('queued') > 0 && `, ${of('queued')} waiting`}
                  {of('failed') > 0 && `, ${of('failed')} failed`}
                </dt>
                <dd>{of('sent')}</dd>
              </div>
            );
          })}
        </dl>
      </section>
    </>
  );
}
