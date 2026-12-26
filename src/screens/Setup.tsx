import { useState } from 'react';
import { Button } from '~/components/ui/button';
import { event } from '~/event.config';
import { dateAndTime, doorAccessEnds, localDate, longDate } from '~/lib/time';
import { Head, useDash, useDo, useOp } from './dash';

const roleName = { organizer: 'Organizer', door: 'Door' } as Record<string, string>;

/** Owners only. */
export function Setup() {
  const { call } = useDash();
  const { run, busy } = useDo();
  const { owners, members, invites, settings } = useOp('team.list');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('door');
  const toggle = (key: string, on: string, off: string, now: boolean) => () =>
    void run(() => call('setup.set', { key, value: now ? off : on }), 'Saved.');

  return (
    <>
      <Head title='Team and setup' />
      <section className='dash-sec'>
        <h2>Team</h2>
        <form
          className='invite'
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => call('team.invite', { email, role }), `The invitation to ${email} is on its way.`).then((ok) => ok && setEmail(''));
          }}
        >
          <label className='field'>
            <span className='label'>Email</span>
            <input className='input' type='email' required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className='field'>
            <span className='label'>Role</span>
            <select className='input' value={role} onChange={(e) => setRole(e.target.value)}>
              <option value='door'>Door: check-in only, until {longDate(localDate(doorAccessEnds - 1), false)}</option>
              <option value='organizer'>Organizer: everything but people on the team</option>
            </select>
          </label>
          <Button type='submit' look='loud' busy={busy}>
            Invite
          </Button>
        </form>
        <ul className='team'>
          {owners.map((o) => (
            <li key={o}>
              <strong>{o}</strong>
              <span>Owner, from the config file</span>
            </li>
          ))}
          {members.map((m) => (
            <li key={m.email}>
              <strong>{m.email}</strong>
              <span>{roleName[m.role]}</span>
              <Confirm label='Remove' yes='Yes, remove' onYes={() => void run(() => call('team.remove', { email: m.email }), `${m.email} has no access now.`)} />
            </li>
          ))}
          {invites.map((i) => (
            <li key={i.id}>
              <strong>{i.email}</strong>
              <span>
                {roleName[i.role]}, invited. The link works until {dateAndTime(i.expiresAt)}
              </span>
              <Confirm label='Take back' yes='Yes, take back' onYes={() => void run(() => call('team.revoke', { id: i.id }), 'The invitation no longer works.')} />
            </li>
          ))}
        </ul>
      </section>
      <section className='dash-sec'>
        <h2>The site</h2>
        <ul className='setup'>
          <Switch
            on={settings.registration}
            title='Registration is open'
            text='Closes by itself when the event starts.'
            onClick={toggle('registration', 'open', 'closed', settings.registration)}
          />
          <Switch
            on={settings.publicTotal}
            title='Show the total on the home page'
            text='Rounded down to the nearest 10. Nobody sees who is coming.'
            onClick={toggle('publicTotal', 'on', 'off', settings.publicTotal)}
          />
          <Switch
            on={settings.archive}
            title='Archive'
            text='After the event the site turns into an archive by itself. Turn this on to do it earlier.'
            onClick={toggle('archive', 'on', 'off', settings.archive)}
          />
        </ul>
      </section>
      <section className='dash-sec'>
        <h2>Data</h2>
        <ul className='setup'>
          {settings.samples && (
            <li>
              <div>
                <strong>Made-up people</strong>
                <p>312 sample registrations fill the dashboard. Remove them before your registration opens. Real registrations stay.</p>
              </div>
              <Confirm label='Remove them' yes='Yes, remove all sample people' onYes={() => void run(() => call('setup.removeSamples'), 'The sample people are gone.')} />
            </li>
          )}
          <li>
            <div>
              <strong>Program from the files</strong>
              <p>
                Loads <code>src/content</code> into the database again. It overwrites changes made in the program editor, and keeps every
                registration.
              </p>
            </div>
            <Confirm label='Load the files' yes='Yes, overwrite the program' onYes={() => void run(() => call('setup.reloadProgram'), 'The program is loaded.')} />
          </li>
          <li>
            <div>
              <strong>Check-ins from a rehearsal</strong>
              <p>Try the doors the day before, then clear the check-ins of every list.</p>
            </div>
            <Confirm label='Clear check-ins' yes='Yes, clear every check-in' onYes={() => void run(() => call('setup.clearCheckIns'), 'Nobody is checked in now.')} />
          </li>
        </ul>
        <p className='hint'>
          Names, dates, colors, ticket types, and questions are in <code>src/event.config.ts</code>. Capacity is {event.capacity}.
        </p>
      </section>
    </>
  );
}

function Switch({ on, title, text, onClick }: { on: boolean; title: string; text: string; onClick: () => void }) {
  return (
    <li>
      <div>
        <strong>{title}</strong>
        <p>{text}</p>
      </div>
      <button type='button' role='switch' aria-checked={on} aria-label={title} className='onoff' onClick={onClick}>
        <span>{on ? 'On' : 'Off'}</span>
      </button>
    </li>
  );
}

/** Asks 1 time before something that can't be taken back. */
function Confirm({ label, yes, onYes }: { label: string; yes: string; onYes: () => void }) {
  const [sure, setSure] = useState(false);
  return sure ? (
    <span className='row'>
      <Button className='btn-small' look='loud' onClick={() => { setSure(false); onYes(); }}>
        {yes}
      </Button>
      <Button className='btn-small' look='plain' onClick={() => setSure(false)}>
        No
      </Button>
    </span>
  ) : (
    <Button className='btn-small' look='line' onClick={() => setSure(true)}>
      {label}
    </Button>
  );
}
