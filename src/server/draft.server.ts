import type { RegistrationInput } from '~/lib/form';

/**
 * Without JavaScript the browser leaves the page to send the form. When
 * something is missing, what was typed comes back through a short-lived cookie
 * that only the server can read.
 */
const NAME = 'ferment-draft';
export type Draft = { value: RegistrationInput; message: string };

export function draftCookie(draft: Draft | null) {
  if (!draft) return `${NAME}=; Path=/register; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
  let text = encodeURIComponent(JSON.stringify(draft));
  if (text.length > 3600) {
    // Cookies are small, so the longest notes give way first.
    draft.value.people.forEach((p) => {
      p.dietNote = '';
      p.accessNote = '';
    });
    text = encodeURIComponent(JSON.stringify(draft));
  }
  return `${NAME}=${text.length > 3900 ? '' : text}; Path=/register; Max-Age=600; HttpOnly; Secure; SameSite=Lax`;
}

export function readDraftCookie(request: Request): Draft | null {
  const found = (request.headers.get('cookie') ?? '')
    .split(/;\s*/)
    .find((c) => c.startsWith(`${NAME}=`));
  try {
    return found ? (JSON.parse(decodeURIComponent(found.slice(NAME.length + 1))) as Draft) : null;
  } catch {
    return null;
  }
}

/** Turns the fields of the plain form into what `register` expects. */
export function fromFormData(data: FormData) {
  const people = [];
  for (let i = 0; i < 12 && data.has(`p${i}.name`); i++)
    people.push({
      name: data.get(`p${i}.name`),
      email: data.get(`p${i}.email`),
      badgeName: data.get(`p${i}.badgeName`),
      ticketType: data.get(`p${i}.ticketType`),
      diet: data.getAll(`p${i}.diet`),
      dietNote: data.get(`p${i}.dietNote`),
      access: data.getAll(`p${i}.access`),
      accessNote: data.get(`p${i}.accessNote`)
    });
  return { people, sessions: data.getAll('session'), website: data.get('website') };
}
