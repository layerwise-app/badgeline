import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Culture } from '~/components/Culture';
import { Qr } from '~/components/Qr';
import { Picker } from '~/components/site/Picker';
import { ZoneNote } from '~/components/site/ZoneNote';
import { Button } from '~/components/ui/button';
import { event, ticketTypeById } from '~/event.config';
import { dayFor, roomName } from '~/lib/labels';
import { keepOffline } from '~/lib/offline';
import { sharePictureOf } from '~/lib/picture';
import {
  endTicket,
  fetchTicket,
  returnSeat,
  updateTicket
} from '~/lib/public.functions';
import { clockRange, eventDates, eventStart } from '~/lib/time';
import { useMounted } from '~/lib/use-now';
import { programQuery, siteQuery } from '~/lib/use-program';
import { cn } from '~/lib/utils';
import { seo } from '~/utils/seo';

type Edit = 'sessions' | 'name' | 'cancel';
type Done = 'sessions' | 'name' | 'back';

export const Route = createFileRoute('/_site/ticket/$token')({
  validateSearch: (
    s: Record<string, unknown>
  ): { new?: number; edit?: Edit; back?: string; done?: Done; error?: string } => ({
    new: s.new ? 1 : undefined,
    edit: (['sessions', 'name', 'cancel'] as const).find((e) => e === s.edit),
    back: typeof s.back === 'string' ? s.back : undefined,
    done: (['sessions', 'name', 'back'] as const).find((e) => e === s.done),
    error: typeof s.error === 'string' ? s.error.slice(0, 300) : undefined
  }),
  server: {
    handlers: {
      /** Every change is a plain form, with or without JavaScript. */
      POST: async ({ request, params }) => {
        const form = await request.formData();
        const token = params.token;
        const action = form.get('action');
        let next = '';
        if (action === 'cancel') await endTicket({ data: { token } });
        else if (action === 'back') {
          await returnSeat({ data: { token, session: String(form.get('session')) } });
          next = '?done=back';
        } else {
          const kind = action === 'name' ? 'name' : 'sessions';
          const result = await updateTicket({
            data:
              kind === 'name'
                ? { token, name: String(form.get('name')), badgeName: String(form.get('badgeName')) }
                : { token, sessions: form.getAll('session').map(String) }
          });
          next = result.ok
            ? `?done=${kind}`
            : `?edit=${kind}&error=${encodeURIComponent(result.error ?? '')}`;
        }
        return new Response(null, {
          status: 303,
          headers: { location: `/ticket/${encodeURIComponent(token)}${next}` }
        });
      }
    }
  },
  loader: async ({ params, context }) => {
    const [ticket] = await Promise.all([
      fetchTicket({ data: params.token }),
      context.queryClient.ensureQueryData(programQuery)
    ]);
    return ticket;
  },
  headers: () => ({
    'cache-control': 'private, no-store',
    'x-robots-tag': 'noindex, nofollow',
    'referrer-policy': 'same-origin'
  }),
  head: () => {
    const base = seo({ title: `Your ticket: ${event.name}`, noindex: true });
    return { ...base, meta: [...base.meta, { name: 'referrer', content: 'same-origin' }] };
  },
  component: TicketPage
});

function TicketPage() {
  const t = Route.useLoaderData();
  const { token } = Route.useParams();
  const search = Route.useSearch();
  const { data: site } = useSuspenseQuery(siteQuery);
  const [kept, setKept] = useState<boolean | null>(null);
  const [online, setOnline] = useState(true);
  // “Saved” belongs to the change, not to the page: the address loses it, so a
  // reload doesn't say it again. The router isn't told, and keeps showing it.
  useEffect(() => {
    const url = new URL(location.href);
    for (const key of ['new', 'done']) url.searchParams.delete(key);
    if (url.href !== location.href)
      History.prototype.replaceState.call(history, history.state, '', url);
  }, []);
  useEffect(() => {
    void keepOffline().then(setKept);
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  if (t.status === 'canceled')
    return (
      <div className='dead on-rye'>
        <h1>Canceled</h1>
        <div>
          <p>
            This ticket is canceled, and its places went to the next people in
            line. Thank you for telling us.
          </p>
          <p>
            <Link to='/register' className='btn btn-solid'>
              Register again
            </Link>
          </p>
        </div>
      </div>
    );

  // A hyphen is a place to break too.
  const words = t.name.split(/\s+|(?<=-)(?=\S)/);
  const canChange = !site.archive;
  const back = t.sessions.find((s) => s.id === search.back && s.state !== 'going');
  const say = {
    sessions: 'Saved. We’ve sent you the new list.',
    name: 'Saved. Your new name is on the ticket, and your culture grew again.',
    back: 'Thank you. The seat goes to the next person.'
  };

  return (
    <div className='ticket'>
      {!online && (
        <p className='ticket-bar on-rye' role='status'>
          No connection. Your code works anyway. Changes have to wait.
        </p>
      )}
      {search.new && (
        <div className='ticket-bar on-pickle' role='status'>
          <strong>
            {t.status === 'waiting' ? 'You’re on the waiting list.' : 'You’re in.'}
          </strong>{' '}
          This page is your ticket. We’ve also sent it by email. If you registered
          with this address before, that email holds your first ticket, and that is
          the one that counts.
        </div>
      )}
      {search.done && (
        <p className='ticket-bar on-pickle' role='status'>
          {say[search.done]}
        </p>
      )}
      {back && (
        <form method='post' className='ticket-bar on-beet'>
          <input type='hidden' name='action' value='back' />
          <input type='hidden' name='session' value={back.id} />
          <p>
            Give back your {back.state === 'seat' ? 'seat' : 'place in line'} for “{back.title}”?
          </p>
          <button className='btn btn-solid' type='submit'>
            Give it back
          </button>
          <a className='link' href={`/ticket/${token}`}>
            Keep it
          </a>
        </form>
      )}

      <section className={cn('pass', t.status === 'waiting' ? 'on-beet' : 'on-mustard')} aria-label='Ticket'>
        <div className='pass-name'>
          <p>
            <strong>{event.name}</strong>
            <br />
            {eventDates}, {event.venue.city}
          </p>
          <h1
            aria-label={t.name}
            style={{ '--letters': Math.max(...words.map((w) => w.length)) } as React.CSSProperties}
          >
            {words.map((word, i) => (
              <span key={i}>{word}</span>
            ))}
          </h1>
          <p className='pass-type'>
            {ticketTypeById(t.ticketType)?.name ?? t.ticketType} ticket
            {t.badgeName !== t.name && `. Badge: ${t.badgeName}`}
          </p>
        </div>
        <div className='pass-code'>
          {t.status === 'waiting' ? (
            <div className='pass-wait'>
              <strong className='d'>Number {t.place}</strong>
              <p>
                in line for a place. When someone cancels, the first person gets it
                at once, with an email. Your code appears here then.
              </p>
            </div>
          ) : (
            <>
              <Qr code={t.code} />
              <p>
                Show this at the door, once on each day.
                {kept && ' It’s stored on this phone and works without a connection.'}
              </p>
            </>
          )}
        </div>
        <Culture name={t.name} sessions={t.sessions} className='pass-culture' />
      </section>

      <div className='ticket-act'>
        <SharePicture name={t.name} sessions={t.sessions} />
        <a className='btn btn-line' href='/calendar/event.ics'>
          Add the 2 days to your calendar
        </a>
        {canChange && (
          <>
            <a className='btn btn-line' href={`/ticket/${token}?edit=sessions#edit`}>
              Change sessions
            </a>
            <a className='btn btn-line' href={`/ticket/${token}?edit=name#edit`}>
              Change the name
            </a>
            <a className='btn btn-line' href={`/ticket/${token}?edit=cancel#edit`}>
              Cancel
            </a>
          </>
        )}
      </div>

      {canChange && search.edit ? (
        <EditForm edit={search.edit} online={online} />
      ) : (
        <section className='ticket-list'>
          <header>
            <h2>Your sessions</h2>
            <ZoneNote at={t.sessions[0]?.startsAt ?? eventStart} />
          </header>
          {t.sessions.length === 0 && (
            <p className='ticket-none'>
              Nothing chosen yet. The 2 stages are open to you anyway, and the
              workshops need a seat.
            </p>
          )}
          {event.days.map((d) => {
            const list = t.sessions.filter((s) => dayFor(s.startsAt).date === d.date);
            return (
              list.length > 0 && (
                <div key={d.date} className={cn('ticket-day', `on-${d.ground}`)}>
                  <h3>{d.name}</h3>
                  <ul>
                    {list.map((s) => (
                      <li key={s.id}>
                        <span>{clockRange(s.startsAt, s.endsAt)}</span>
                        <div>
                          <a href={`/sessions/${s.id}`} className='d'>
                            {s.title}
                          </a>
                          <p>
                            {roomName(s.room)}
                            {s.state === 'seat' && '. You have a seat'}
                            {s.state === 'seat' && s.movedUp && ' from the waiting list'}
                            {s.state === 'waiting' && `. Waiting list, number ${s.line}`}.
                          </p>
                        </div>
                        <div className='ticket-links'>
                          <a className='link' href={`/calendar/${s.id}.ics`} aria-label={`Add “${s.title}” to your calendar`}>
                            Calendar
                          </a>
                          {canChange && s.state !== 'going' && (
                            <a className='link' href={`/ticket/${token}?back=${s.id}`} aria-label={`Give back “${s.title}”`}>
                              Give back
                            </a>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            );
          })}
        </section>
      )}
    </div>
  );
}

function EditForm({ edit, online }: { edit: Edit; online: boolean }) {
  const t = Route.useLoaderData();
  const { token } = Route.useParams();
  const { error } = Route.useSearch();
  const { data } = useSuspenseQuery(programQuery);
  const [chosen, setChosen] = useState(t.sessions.map((s) => s.id));
  const [busy, setBusy] = useState(false);
  return (
    <form
      id='edit'
      method='post'
      className={cn('ticket-edit', edit === 'cancel' && 'on-beet')}
      onSubmit={() => setBusy(true)}
    >
      <input type='hidden' name='action' value={edit} />
      <h2>
        {edit === 'sessions' ? 'Change sessions' : edit === 'name' ? 'Change the name' : 'Cancel this ticket?'}
      </h2>
      {error && (
        <p className='notice' role='alert'>
          {error}
        </p>
      )}
      {edit === 'sessions' && (
        <Picker
          sessions={data.sessions}
          chosen={chosen}
          onChange={setChosen}
          held={t.sessions.filter((s) => s.state === 'seat').map((s) => s.id)}
        />
      )}
      {edit === 'name' && (
        <div className='ticket-names'>
          <div className='field'>
            <label htmlFor='name'>Name</label>
            <input id='name' name='name' className='input' defaultValue={t.name} required maxLength={80} />
          </div>
          <div className='field'>
            <label htmlFor='badgeName'>Name on the badge</label>
            <input id='badgeName' name='badgeName' className='input' defaultValue={t.badgeName} maxLength={60} />
          </div>
        </div>
      )}
      {edit === 'cancel' && (
        <p>
          Your place and your seats go to the next people in line at once. You
          can’t undo this, but you can register again.
        </p>
      )}
      <div className={cn('row', edit === 'sessions' && 'reg-stick')}>
        <button className={cn('btn', edit === 'cancel' ? 'btn-solid' : 'btn-loud')} type='submit' disabled={busy || !online}>
          {busy ? 'Saving' : edit === 'cancel' ? 'Yes, cancel my ticket' : 'Save'}
        </button>
        <a className='btn btn-plain' href={`/ticket/${token}`}>
          {edit === 'cancel' ? 'Keep my ticket' : 'Back to the ticket'}
        </a>
      </div>
    </form>
  );
}

function SharePicture({ name, sessions }: { name: string; sessions: { id: string; topic: string | null }[] }) {
  const mounted = useMounted();
  const [state, setState] = useState('');
  if (!mounted) return null;
  const save = async () => {
    setState('Drawing');
    try {
      const file = new File([await sharePictureOf(name, sessions)], 'my-culture.png', {
        type: 'image/png'
      });
      if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches)
        await navigator.share({ files: [file], title: event.name }).catch(() => {});
      else {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(file);
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      }
      setState('');
    } catch {
      setState('Try again');
    }
  };
  return (
    <Button onClick={() => void save()} busy={state === 'Drawing'}>
      {state || 'Share your culture'}
    </Button>
  );
}

