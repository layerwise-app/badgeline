import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { Culture } from '~/components/Culture';
import { Picker } from '~/components/site/Picker';
import { ZoneNote } from '~/components/site/ZoneNote';
import { Button } from '~/components/ui/button';
import { event } from '~/event.config';
import {
  checkRegistration,
  emptyPerson,
  personErrors,
  type FormErrors,
  type PersonInput
} from '~/lib/form';
import { plural } from '~/lib/labels';
import { clashPairs, type SessionCard } from '~/lib/program';
import { fetchDraft, submitRegistration } from '~/lib/public.functions';
import { stars, useStars } from '~/lib/stars';
import { eventDates } from '~/lib/time';
import { useMounted } from '~/lib/use-now';
import { programQuery, siteQuery } from '~/lib/use-program';
import { draftCookie, fromFormData } from '~/server/draft.server';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/_site/register')({
  validateSearch: (s: Record<string, unknown>): { people?: number } => {
    const n = Math.floor(Number(s.people));
    return { people: n > 1 ? Math.min(n, event.maxGroup) : undefined };
  },
  server: {
    handlers: {
      /** The form without JavaScript lands here. */
      POST: async ({ request }) => {
        const input = fromFormData(await request.formData());
        const result = await submitRegistration({ data: input });
        const headers = new Headers();
        if (result.ok) {
          headers.set('location', result.next);
          headers.append('set-cookie', draftCookie(null));
        } else {
          const { value } = checkRegistration(input);
          const message = result.errors.form ?? result.errors.sessions ?? '';
          headers.set(
            'location',
            value.people.length > 1 ? `/register?people=${value.people.length}` : '/register'
          );
          headers.append('set-cookie', draftCookie({ value, message }));
        }
        return new Response(null, { status: 303, headers });
      }
    }
  },
  loader: async ({ context }) => {
    const [draft] = await Promise.all([
      fetchDraft(),
      context.queryClient.ensureQueryData(programQuery)
    ]);
    return { draft };
  },
  head: () =>
    seo({
      title: `Get a free ticket: ${event.name}`,
      description: `Register for ${event.name}, ${eventDates}. Free, for up to ${event.maxGroup} people at once, and without an account.`,
      path: '/register'
    }),
  component: Register
});

const steps = ['Who you are', 'What you want to join', 'What we should know'];

function Register() {
  const { data } = useSuspenseQuery(programQuery);
  const { data: site } = useSuspenseQuery(siteQuery);
  if (!site.open)
    return (
      <div className='dead on-pickle'>
        <h1>Registration is closed</h1>
        <div>
          <p>
            {site.archive
              ? `${event.name} is over. The program stays online, with slides and recordings on the session pages.`
              : `We aren’t taking registrations right now. Questions go to ${event.contactEmail}.`}
          </p>
          <p>
            <Link to='/program' className='btn btn-solid'>
              See the program
            </Link>
          </p>
        </div>
      </div>
    );
  return <Form sessions={data.sessions} full={site.full} />;
}

function Form({
  sessions,
  full
}: {
  sessions: SessionCard[];
  full: boolean;
}) {
  const { draft } = Route.useLoaderData();
  const search = Route.useSearch();
  const mounted = useMounted();
  const starred = useStars();
  const [people, setPeople] = useState<PersonInput[]>(
    () =>
      draft?.value.people ??
      Array.from({ length: search.people ?? 1 }, () => emptyPerson())
  );
  const [picked, setPicked] = useState<string[] | null>(draft?.value.sessions ?? null);
  // Until something is changed here, the stars from the program are the choice.
  const chosen = (picked ?? starred).filter((id) =>
    sessions.some((s) => s.id === id && s.kind !== 'break')
  );
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<FormErrors>(() =>
    draft
      ? { ...checkRegistration(draft.value).errors, ...(draft.message ? { form: draft.message } : {}) }
      : {}
  );
  const [busy, setBusy] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);
  const trap = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);

  const change = (i: number, more: Partial<PersonInput>) => {
    setPeople((all) => all.map((p, n) => (n === i ? { ...p, ...more } : p)));
    // A field that is being corrected stops complaining.
    setErrors((all) =>
      Object.fromEntries(
        Object.entries(all).filter(
          ([key]) => !Object.keys(more).some((field) => key === `people.${i}.${field}`)
        )
      )
    );
  };

  const seatPair = clashPairs(
    sessions.filter((s) => chosen.includes(s.id) && s.seats !== null)
  )[0];

  const go = (next: number) => {
    setStep(next);
    requestAnimationFrame(() => {
      top.current?.focus({ preventScroll: true });
      top.current?.scrollIntoView({ block: 'start' });
    });
  };
  const show = (found: FormErrors) => {
    setErrors(found);
    requestAnimationFrame(() =>
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    );
  };

  function firstStep() {
    const found: FormErrors = {};
    const seen = new Set<string>();
    people.forEach((p, i) => {
      const clean = { ...p, email: p.email.trim().toLowerCase() };
      for (const [key, text] of Object.entries(personErrors(clean, i === 0)))
        found[`people.${i}.${key}`] = text;
      if (clean.email && seen.has(clean.email))
        found[`people.${i}.email`] =
          'This address is already on the form. Leave it empty to use yours.';
      seen.add(clean.email);
    });
    show(found);
    if (!Object.keys(found).length) go(1);
  }

  async function send() {
    setBusy(true);
    setErrors({});
    try {
      const result = await submitRegistration({
        data: { people, sessions: chosen, website: trap.current?.value ?? '' }
      });
      if (result.ok) {
        stars.clear();
        // A full page load, so that the ticket is stored for offline use.
        window.location.assign(result.next);
        return;
      }
      show(result.errors);
      if (Object.keys(result.errors).some((k) => k.startsWith('people'))) go(0);
      else if (result.errors.sessions) go(1);
    } catch {
      setErrors({
        form: 'The form didn’t reach us. Check your connection and press the button again. Everything you typed is still here.'
      });
    }
    setBusy(false);
  }

  const name = people[0]?.name ?? '';
  const topics = sessions.filter((s) => chosen.includes(s.id));
  const hidden = (n: number) => mounted && step !== n;

  return (
    <div className='reg'>
      <div className='reg-side on-mustard'>
        <Culture
          name={name}
          sessions={topics}
          label='Your culture. It grows from your name and your sessions.'
        />
        <p className='reg-note'>
          {name.trim() || chosen.length ? (
            <>
              <strong>This is your culture.</strong> It grows from your name and
              your sessions, and it ends up on your ticket and your badge.
            </>
          ) : (
            <>
              <strong>An empty dish.</strong> Write your name, and something starts
              to grow.
            </>
          )}
        </p>
      </div>
      <form
        ref={form}
        method='post'
        action='/register'
        className='reg-form'
        noValidate={mounted}
        onSubmit={(e) => {
          e.preventDefault();
          if (step === 0) firstStep();
          else if (step === 1) {
            if (!seatPair) go(2);
          } else void send();
        }}
      >
        <header>
          <h1 ref={top} tabIndex={-1}>
            {full ? 'Join the waiting list' : 'Get a free ticket'}
          </h1>
          {mounted && (
            <ol className='reg-steps' aria-label='Steps'>
              {steps.map((s, i) => (
                <li key={s} aria-current={i === step ? 'step' : undefined}>
                  {i < step ? (
                    <button type='button' onClick={() => go(i)}>
                      {i + 1}. {s}
                    </button>
                  ) : (
                    <span>
                      {i + 1}. {s}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}
        </header>
        {full && step === 0 && (
          <p className='notice'>
            All {event.capacity} places are taken. Fill in the form, and you’re on
            the waiting list. When someone cancels, the first person gets the
            place and an email.
          </p>
        )}
        {errors.form && (
          <p className='notice' role='alert'>
            {errors.form}
          </p>
        )}
        <div className='trap' aria-hidden='true'>
          <label>
            Leave this empty
            <input ref={trap} type='text' name='website' tabIndex={-1} autoComplete='off' />
          </label>
        </div>

        <section hidden={hidden(0)} aria-label={steps[0]}>
          {people.map((p, i) => (
            <fieldset key={i} className='reg-person'>
              {people.length > 1 && (
                <legend>
                  {i === 0 ? 'You' : `Person ${i + 1}`}
                  {i > 0 && mounted && (
                    <button
                      type='button'
                      className='btn btn-plain'
                      onClick={() => setPeople((all) => all.filter((_, n) => n !== i))}
                    >
                      Remove
                    </button>
                  )}
                </legend>
              )}
              <TextField
                id={`p${i}.name`}
                label='Name'
                value={p.name}
                error={errors[`people.${i}.name`]}
                onChange={(v) => change(i, { name: v })}
                autoComplete={i === 0 ? 'name' : 'off'}
                required
                maxLength={80}
              />
              <TextField
                id={`p${i}.email`}
                label={i === 0 ? 'Email' : 'Email (optional)'}
                type='email'
                value={p.email}
                error={errors[`people.${i}.email`]}
                hint={
                  i === 0
                    ? 'Your ticket goes there, and nothing else.'
                    : 'Without 1, this ticket goes to your address.'
                }
                onChange={(v) => change(i, { email: v })}
                autoComplete={i === 0 ? 'email' : 'off'}
                required={i === 0}
                maxLength={254}
              />
              <div className='reg-types' role='radiogroup' aria-label='Ticket type'>
                {event.ticketTypes.map((t) => (
                  <label key={t.id} className='tick'>
                    <input
                      type='radio'
                      name={`p${i}.ticketType`}
                      value={t.id}
                      checked={p.ticketType === t.id}
                      onChange={() => change(i, { ticketType: t.id })}
                    />
                    <span>
                      <strong>{t.name}</strong>
                      <small>{t.note}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className='row reg-go'>
            {mounted && (
              <Button type='submit' look='loud'>
                Choose sessions
              </Button>
            )}
            {people.length < event.maxGroup &&
              (mounted ? (
                <Button
                  look='line'
                  onClick={() => {
                    setPeople((all) => [...all, emptyPerson(all[0]?.ticketType)]);
                    const next = people.length;
                    requestAnimationFrame(() => document.getElementById(`p${next}.name`)?.focus());
                  }}
                >
                  Add a person
                </Button>
              ) : (
                <a className='btn btn-line' href={`/register?people=${people.length + 1}`}>
                  Register for {people.length + 1} people
                </a>
              ))}
          </div>
        </section>

        <section hidden={hidden(1)} aria-label={steps[1]}>
          <div className='reg-lead'>
            <p>
              {people.length > 1
                ? `Your choice counts for all ${people.length} of you. Everyone can change it later on their own ticket.`
                : 'Choose now or later. You can change everything on your ticket.'}{' '}
              A full workshop puts you on its waiting list.
            </p>
            <ZoneNote at={sessions[0]?.startsAt ?? 0} />
          </div>
          <Picker sessions={sessions} chosen={chosen} onChange={setPicked} />
          {(seatPair || errors.sessions) && (
            <p className='notice' role='alert'>
              {seatPair
                ? `“${seatPair[0].title}” and “${seatPair[1].title}” are at the same time. Choose 1 of them, so that someone else can have the other seat.`
                : errors.sessions}
            </p>
          )}
          {mounted && (
            <div className='row reg-go reg-stick'>
              <Button type='submit' look='loud' disabled={!!seatPair}>
                {chosen.length ? `Continue with ${plural(chosen.length, 'session')}` : 'Continue without'}
              </Button>
              <Button look='plain' onClick={() => go(0)}>
                Back
              </Button>
            </div>
          )}
        </section>

        <section hidden={hidden(2)} aria-label={steps[2]}>
          {people.map((p, i) => (
            <fieldset key={i} className='reg-person'>
              {people.length > 1 && <legend>{p.name || (i === 0 ? 'You' : `Person ${i + 1}`)}</legend>}
              <TextField
                id={`p${i}.badgeName`}
                label='Name on the badge'
                value={p.badgeName}
                placeholder={p.name}
                hint='Leave it empty to use the name above. A first name is fine.'
                onChange={(v) => change(i, { badgeName: v })}
                maxLength={60}
              />
              {event.questions.map((q) => (
                <fieldset key={q.id} className='reg-q'>
                  <legend>{q.label}</legend>
                  <p className='hint'>{q.help}</p>
                  <div className='reg-opts'>
                    {q.options.map((o) => (
                      <label key={o.id} className='tick'>
                        <input
                          type='checkbox'
                          name={`p${i}.${q.id}`}
                          value={o.id}
                          checked={p[q.id].includes(o.id)}
                          onChange={() =>
                            change(i, {
                              [q.id]: p[q.id].includes(o.id)
                                ? p[q.id].filter((v) => v !== o.id)
                                : [...p[q.id], o.id]
                            })
                          }
                        />
                        {o.label}
                      </label>
                    ))}
                  </div>
                  <TextField
                    id={`p${i}.${q.id}Note`}
                    label={q.other}
                    value={p[`${q.id}Note`]}
                    onChange={(v) => change(i, { [`${q.id}Note`]: v })}
                    maxLength={300}
                  />
                </fieldset>
              ))}
            </fieldset>
          ))}
          <div className='row reg-go'>
            <Button type='submit' look='loud' busy={busy}>
              {busy
                ? 'Saving your ticket'
                : full
                  ? 'Join the waiting list'
                  : people.length > 1
                    ? `Get ${people.length} tickets`
                    : 'Get my ticket'}
            </Button>
            {mounted && (
              <Button look='plain' onClick={() => go(1)}>
                Back
              </Button>
            )}
          </div>
          <p className='hint'>
            We use your details to run {event.name} and nothing else.{' '}
            <Link to='/questions' hash='data' className='link'>
              What we do with them
            </Link>
          </p>
        </section>
      </form>
    </div>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  ...rest
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
} & Omit<React.ComponentProps<'input'>, 'onChange' | 'value' | 'id'>) {
  return (
    <div className='field'>
      <label htmlFor={id}>{label}</label>
      <input
        {...rest}
        id={id}
        name={id}
        className='input'
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? (
        <p className='error' id={`${id}-error`}>
          {error}
        </p>
      ) : (
        hint && <small id={`${id}-hint`}>{hint}</small>
      )}
    </div>
  );
}
