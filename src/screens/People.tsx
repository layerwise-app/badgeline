import { useMemo, useState } from 'react';
import { Culture } from '~/components/Culture';
import { Picker } from '~/components/site/Picker';
import { Button } from '~/components/ui/button';
import { Dialog } from '~/components/ui/dialog';
import { event, ticketTypeById } from '~/event.config';
import type { KindId, LevelId, TopicId } from '~/content/types';
import { emptyPerson, type PersonInput } from '~/lib/form';
import { plural } from '~/lib/labels';
import type { SessionCard } from '~/lib/program';
import { dateAndTime, localDate, longDate } from '~/lib/time';
import type { PersonRow, ProgramRow } from '~/server/dashboard.server';
import { Head, useDash, useDo, useOp } from './dash';

const plain = (text: string) =>
  text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

export const toCard = (s: ProgramRow): SessionCard => ({
  ...s,
  kind: s.kind as KindId,
  topic: s.topic as TopicId | null,
  level: s.level as LevelId,
  left: s.seats === null || s.seats - s.taken >= 10 ? null : Math.max(0, s.seats - s.taken),
  full: s.seats !== null && s.taken >= s.seats
});

const PAGE = 60;

export function People({ initial = '' }: { initial?: string }) {
  const { call, say } = useDash();
  const { people, program } = useOp('people.list');
  const [query, setQuery] = useState(initial);
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [need, setNeed] = useState('');
  const [session, setSession] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);

  const found = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean);
    return people.filter((p) => {
      if (type && p.ticketType !== type) return false;
      if (status && p.status !== status) return false;
      if (need && !p.diet.includes(need) && !p.access.includes(need)) return false;
      if (session && !p.choices.some((c) => c.session === session)) return false;
      const text = plain(`${p.name} ${p.email} ${p.badgeName} ${p.notes} ${p.dietNote} ${p.accessNote}`);
      return words.every((w) => text.includes(w));
    });
  }, [people, query, type, status, need, session]);
  const person = people.find((p) => p.id === open);

  const save = async () => {
    try {
      const csv = await call('people.export');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      link.download = `people-${localDate(Date.now())}.csv`;
      link.click();
    } catch (error) {
      say(error instanceof Error ? error.message : 'The export failed. Try again.');
    }
  };

  return (
    <>
      <Head title='People'>
        <Button onClick={() => setAdding(true)}>Add a person</Button>
        <Button look='line' onClick={() => setImporting(true)}>
          Import a CSV
        </Button>
        <Button look='line' onClick={() => void save()}>
          Export a CSV
        </Button>
      </Head>
      <div className='pfilter' role='search'>
        <label>
          <span>Search</span>
          <input
            className='input input-small'
            type='search'
            placeholder='Name, email, or note'
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShown(PAGE);
            }}
          />
        </label>
        <Choose label='Ticket' value={type} set={setType} options={event.ticketTypes.map((t) => [t.id, t.name])} />
        <Choose
          label='Status'
          value={status}
          set={setStatus}
          options={[
            ['confirmed', 'Has a place'],
            ['waiting', 'Waiting'],
            ['canceled', 'Canceled']
          ]}
        />
        <Choose
          label='Need'
          value={need}
          set={setNeed}
          options={event.questions.flatMap((q) => q.options.map((o) => [o.id, o.label] as [string, string]))}
        />
        <Choose
          label='Session'
          value={session}
          set={setSession}
          options={program.filter((s) => s.kind !== 'break').map((s) => [s.id, s.title])}
        />
      </div>
      <p className='pcount' role='status'>
        {found.length === people.length ? plural(people.length, 'registration') : `${found.length} of ${people.length} registrations`}
      </p>
      {people.length === 0 ? (
        <Empty text='Nobody has registered yet. Share the link to your site, or add the first person here.' />
      ) : found.length === 0 ? (
        <Empty text='Nobody matches. Try fewer filters, or part of a name.' />
      ) : (
        <ul className='plist'>
          {found.slice(0, shown).map((p) => (
            <li key={p.id}>
              <button type='button' onClick={() => setOpen(p.id)}>
                <strong>{p.name}</strong>
                <span className='plist-mail'>{p.email}</span>
                <span>{ticketTypeById(p.ticketType)?.name ?? p.ticketType}</span>
                <span>{plural(p.choices.length, 'session')}</span>
                <span className={`pstat pstat-${p.status}`}>
                  {p.checkIns.length ? 'Checked in' : { confirmed: 'Has a place', waiting: 'Waiting', canceled: 'Canceled' }[p.status]}
                </span>
                <span className='plist-date'>{longDate(localDate(p.createdAt), false)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {found.length > shown && (
        <p className='dash-end'>
          <Button look='line' onClick={() => setShown(shown + 120)}>
            Show more
          </Button>
        </p>
      )}
      <Dialog open={!!person} onClose={() => setOpen(null)} title={person?.name ?? ''} className='dialog-wide'>
        {person && <PersonForm key={person.id} person={person} program={program} close={() => setOpen(null)} />}
      </Dialog>
      <Dialog open={adding} onClose={() => setAdding(false)} title='Add a person'>
        <AddForm close={() => setAdding(false)} />
      </Dialog>
      <Dialog open={importing} onClose={() => setImporting(false)} title='Import a CSV' className='dialog-wide'>
        <ImportForm close={() => setImporting(false)} />
      </Dialog>
    </>
  );
}

export const Empty = ({ text }: { text: string }) => (
  <div className='empty'>
    <span aria-hidden='true' />
    <p>{text}</p>
  </div>
);

function Choose({
  label,
  value,
  set,
  options
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <label>
      <span>{label}</span>
      <select className='input input-small' value={value} onChange={(e) => set(e.target.value)}>
        <option value=''>All</option>
        {options.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Fields({
  value,
  set
}: {
  value: PersonInput & { notes: string };
  set: (more: Partial<PersonInput & { notes: string }>) => void;
}) {
  const field = (key: 'name' | 'email' | 'badgeName', label: string, type = 'text') => (
    <label className='field'>
      <span className='label'>{label}</span>
      <input className='input input-small' type={type} value={value[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );
  return (
    <div className='pfields'>
      {field('name', 'Name')}
      {field('email', 'Email', 'email')}
      {field('badgeName', 'Name on the badge')}
      <label className='field'>
        <span className='label'>Ticket type</span>
        <select className='input input-small' value={value.ticketType} onChange={(e) => set({ ticketType: e.target.value })}>
          {event.ticketTypes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      {event.questions.map((q) => (
        <fieldset key={q.id} className='pfields-wide'>
          <legend>{q.id === 'diet' ? 'Food' : 'Access'}</legend>
          <div className='chips'>
            {q.options.map((o) => (
              <label key={o.id} className='tick'>
                <input
                  type='checkbox'
                  checked={value[q.id].includes(o.id)}
                  onChange={() =>
                    set({
                      [q.id]: value[q.id].includes(o.id)
                        ? value[q.id].filter((v) => v !== o.id)
                        : [...value[q.id], o.id]
                    })
                  }
                />
                {o.label}
              </label>
            ))}
          </div>
          <input
            className='input input-small'
            aria-label={q.other}
            placeholder={q.other}
            value={value[`${q.id}Note`]}
            onChange={(e) => set({ [`${q.id}Note`]: e.target.value })}
          />
        </fieldset>
      ))}
      <label className='field pfields-wide'>
        <span className='label'>Notes for the team</span>
        <textarea
          className='input'
          style={{ minHeight: 84 }}
          value={value.notes}
          onChange={(e) => set({ notes: e.target.value })}
        />
      </label>
    </div>
  );
}

function PersonForm({
  person: p,
  program,
  close
}: {
  person: PersonRow;
  program: ProgramRow[];
  close: () => void;
}) {
  const { call } = useDash();
  const { run, busy } = useDo();
  const [value, setValue] = useState<PersonInput & { notes: string }>(p);
  const [chosen, setChosen] = useState(p.choices.map((c) => c.session));
  const [sure, setSure] = useState(false);
  const moved = chosen.toSorted().join() !== p.choices.map((c) => c.session).toSorted().join();
  const names = new Map(program.map((s) => [s.id, s]));
  return (
    <div className='person'>
      <div className='person-top'>
        <Culture
          name={p.name}
          sessions={p.choices.map((c) => ({ id: c.session, topic: names.get(c.session)?.topic }))}
          still
        />
        <p>
          {{ confirmed: 'Has a place', waiting: 'On the waiting list', canceled: 'Canceled' }[p.status]}. 
          {p.source === 'hand' ? ' Added by hand on ' : p.source === 'csv' ? ' Imported on ' : ' Registered on '}
          {dateAndTime(p.createdAt)}
          {p.canceledAt && ` Canceled on ${dateAndTime(p.canceledAt)}`}
          {p.checkIns.map((c) => (
            <span key={c.list} style={{ display: 'block' }}>
              Checked in on {dateAndTime(c.at)}, {c.door}.{' '}
              <button
                type='button'
                className='link'
                onClick={() => void run(() => call('people.undoCheckIn', { id: p.id, list: c.list }), 'Check-in taken back.')}
              >
                Take back
              </button>
            </span>
          ))}
        </p>
      </div>
      <Fields value={value} set={(more) => setValue((v) => ({ ...v, ...more }))} />
      <div className='row'>
        <Button
          look='loud'
          busy={busy}
          onClick={() =>
            void run(async () => {
              const saved = await call('people.save', { ...value, id: p.id });
              if (!saved.ok || !moved) return saved;
              return call('people.sessions', { id: p.id, sessions: chosen });
            }, 'Saved.').then((ok) => ok && close())
          }
        >
          Save
        </Button>
        {p.status !== 'canceled' && (
          <>
            <Button
              look='line'
              busy={busy}
              onClick={() =>
                void run(
                  () => call('people.resend', { id: p.id }),
                  `The ticket is on its way to ${p.email}.`
                )
              }
            >
              Send the ticket again
            </Button>
            {sure ? (
              <Button
                look='line'
                busy={busy}
                className='on-beet'
                onClick={() =>
                  void run(() => call('people.cancel', { id: p.id }), 'Canceled. The seats went to the next in line.').then(
                    (ok) => ok && close()
                  )
                }
              >
                Yes, cancel this ticket
              </Button>
            ) : (
              <Button look='plain' onClick={() => setSure(true)}>
                Cancel the ticket
              </Button>
            )}
          </>
        )}
      </div>
      {p.sample && p.status !== 'canceled' && (
        <p className='hint'>A made-up person. No email goes out to them, and they leave with the other sample people. Give them a real email address to keep them.</p>
      )}
      {p.status !== 'canceled' && (
        <details open={moved}>
          <summary className='link'>
            {plural(chosen.length, 'session')}
            {p.choices.some((c) => c.state === 'waiting') &&
              `, ${p.choices.filter((c) => c.state === 'waiting').length} on a waiting list`}
          </summary>
          <Picker
            sessions={program.map(toCard)}
            chosen={chosen}
            onChange={setChosen}
            held={p.choices.filter((c) => c.state === 'seat').map((c) => c.session)}
          />
        </details>
      )}
    </div>
  );
}

function AddForm({ close }: { close: () => void }) {
  const { call } = useDash();
  const { run, busy } = useDo();
  const [value, setValue] = useState({ ...emptyPerson(), notes: '' });
  const [send, setSend] = useState(true);
  return (
    <form
      className='person'
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => call('people.add', { person: value, sessions: [], send }), `${value.name} has a ticket.`).then(
          (ok) => ok && close()
        );
      }}
    >
      <Fields value={value} set={(more) => setValue((v) => ({ ...v, ...more }))} />
      <label className='tick'>
        <input type='checkbox' checked={send} onChange={() => setSend(!send)} />
        Send the ticket by email
      </label>
      <div className='row'>
        <Button type='submit' look='loud' busy={busy}>
          Add this person
        </Button>
      </div>
    </form>
  );
}

function ImportForm({ close }: { close: () => void }) {
  const { call } = useDash();
  const { run, busy } = useDo();
  const [csv, setCsv] = useState('');
  const [send, setSend] = useState(false);
  const [preview, setPreview] = useState<{
    error: string;
    rows: { line: number; person: PersonInput; problem: string }[];
  } | null>(null);
  const good = preview?.rows.filter((r) => !r.problem).length ?? 0;
  return (
    <div className='person'>
      <p>
        The first line names the columns. Name and Email are needed. Badge name,
        Ticket type, Diet, Diet note, Access, Access note, and Notes are optional.
        A file from the export works too.
      </p>
      <input
        type='file'
        accept='.csv,text/csv'
        className='input'
        aria-label='CSV file'
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          void file.text().then((text) => {
            setCsv(text);
            void run(() => call('people.importPreview', { csv: text })).then(setPreview);
          });
        }}
      />
      {preview?.error && <p className='error'>{preview.error}</p>}
      {preview && !preview.error && (
        <>
          <p role='status'>
            <strong>
              {plural(good, 'person', 'people')} can be added.
              {preview.rows.length > good && ` ${plural(preview.rows.length - good, 'line')} will be skipped.`}
            </strong>
          </p>
          <div className='preview-table'>
            <table>
              <thead>
                <tr>
                  <th>Line</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Ticket</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.slice(0, 100).map((r) => (
                  <tr key={r.line} className={r.problem ? 'is-bad' : undefined}>
                    <td>{r.line}</td>
                    <td>{r.person.name}</td>
                    <td>{r.person.email}</td>
                    <td>{ticketTypeById(r.person.ticketType)?.name ?? r.person.ticketType}</td>
                    <td>{r.problem || 'Will be added'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <label className='tick'>
            <input type='checkbox' checked={send} onChange={() => setSend(!send)} />
            Send everyone their ticket by email
          </label>
          <div className='row'>
            <Button
              look='loud'
              busy={busy}
              disabled={!good}
              onClick={() =>
                void run(
                  () => call('people.import', { csv, send }),
                  (r) => `${plural(r.added, 'person', 'people')} added${r.waiting ? `, ${r.waiting} of them on the waiting list` : ''}.`
                ).then((ok) => ok && close())
              }
            >
              Add {plural(good, 'person', 'people')}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
