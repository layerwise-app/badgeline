import { event } from '~/event.config';

export type PersonInput = {
  name: string;
  email: string;
  badgeName: string;
  ticketType: string;
  diet: string[];
  dietNote: string;
  access: string[];
  accessNote: string;
};
export type RegistrationInput = {
  people: PersonInput[];
  sessions: string[];
  /** The hidden field. People never fill it in. */
  website: string;
};
export type FormErrors = Record<string, string>;

export const emptyPerson = (ticketType?: string): PersonInput => ({
  name: '',
  email: '',
  badgeName: '',
  ticketType: ticketType ?? event.ticketTypes[0]!.id,
  diet: [],
  dietNote: '',
  access: [],
  accessNote: ''
});

const text = (value: unknown, max: number) =>
  typeof value === 'string'
    ? value
        // Control and invisible direction characters have no place in a name.
        // oxlint-disable-next-line no-control-regex
        .replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max)
    : '';

export const cleanEmail = (value: unknown) => text(value, 254).toLowerCase();
export const isEmail = (value: string) =>
  /^[^\s@<>(),;:"[\]\\]+@[^\s@.<>(),;:"[\]\\]+(\.[^\s@.<>(),;:"[\]\\]+)+$/.test(value);

const known = (value: unknown, id: 'diet' | 'access') => {
  const options = event.questions.find((q) => q.id === id)?.options ?? [];
  return Array.isArray(value)
    ? options.map((o) => o.id).filter((o) => value.includes(o))
    : [];
};

export const cleanPerson = (raw: unknown): PersonInput => {
  const p = (raw ?? {}) as Record<string, unknown>;
  const name = text(p.name, 80);
  return {
    name,
    email: cleanEmail(p.email),
    badgeName: text(p.badgeName, 60) || name.slice(0, 60),
    ticketType: text(p.ticketType, 40),
    diet: known(p.diet, 'diet'),
    dietNote: text(p.dietNote, 300),
    access: known(p.access, 'access'),
    accessNote: text(p.accessNote, 300)
  };
};

export function personErrors(p: PersonInput, needsEmail: boolean): FormErrors {
  const errors: FormErrors = {};
  if (!/\p{L}/u.test(p.name)) errors.name = 'Write the name of this person.';
  if (!p.email && needsEmail)
    errors.email = 'Write your email address, so that the ticket can reach you.';
  else if (p.email && !isEmail(p.email))
    errors.email = 'This address looks incomplete. Check it, like name@example.com.';
  if (!event.ticketTypes.some((t) => t.id === p.ticketType))
    errors.ticketType = 'Choose 1 of the ticket types.';
  return errors;
}

/** The same check runs in the browser and, always, on the server. */
export function checkRegistration(raw: unknown): {
  value: RegistrationInput;
  errors: FormErrors;
} {
  const r = (raw ?? {}) as Record<string, unknown>;
  const list = Array.isArray(r.people) ? r.people : [];
  const people = list.slice(0, event.maxGroup).map(cleanPerson);
  const errors: FormErrors = {};
  if (!people.length) errors.people = 'Add at least 1 person.';
  if (list.length > event.maxGroup)
    errors.people = `1 form is for up to ${event.maxGroup} people.`;
  const seen = new Set<string>();
  people.forEach((p, i) => {
    for (const [key, message] of Object.entries(personErrors(p, i === 0)))
      errors[`people.${i}.${key}`] = message;
    if (p.email && seen.has(p.email))
      errors[`people.${i}.email`] =
        'This address is already on the form. Leave it empty to use yours.';
    seen.add(p.email);
  });
  const sessions = Array.isArray(r.sessions)
    ? [...new Set(r.sessions.filter((s) => typeof s === 'string'))].slice(0, 60)
    : [];
  return {
    value: { people, sessions, website: text(r.website, 200) },
    errors
  };
}
