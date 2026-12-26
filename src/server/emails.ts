import { event } from '~/event.config';
import {
  clock,
  clockRange,
  eventDates,
  eventStart,
  localDate,
  longDate
} from '~/lib/time';

export type Mail = { subject: string; html: string; text: string };
export type MailTicket = { name: string; token: string; status: string };
export type MailSession = {
  id: string;
  title: string;
  startsAt: number;
  endsAt: number;
  roomName: string;
  state?: string;
};

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

type Block =
  | { p: string }
  | { button: string; href: string }
  | { list: { strong: string; text: string }[] }
  | { small: string };

const c = event.colors;

/** 1 sheet for every email: a flat color, a big word, and plain text. */
function sheet(
  subject: string,
  headline: string,
  ground: { back: string; ink: string },
  blocks: Block[]
): Mail {
  const body = blocks
    .map((b) => {
      if ('p' in b)
        return b.p
          .split(/\n{2,}/)
          .map(
            (line) =>
              `<p style="margin:0 0 16px;font-size:16px;line-height:1.55">${escapeHtml(line).replaceAll('\n', '<br>')}</p>`
          )
          .join('');
      if ('button' in b)
        return `<p style="margin:8px 0 24px"><a href="${escapeHtml(b.href)}" style="display:inline-block;background:${c.rye};color:${c.milk};padding:14px 22px;font-size:16px;font-weight:700;text-decoration:none">${escapeHtml(b.button)}</a></p>`;
      if ('list' in b)
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 20px">${b.list
          .map(
            (r) =>
              `<tr><td valign="top" style="border-top:2px solid ${c.rye};padding:10px 14px 10px 0;font-size:14px;line-height:1.4;width:150px">${escapeHtml(r.text)}</td><td valign="top" style="border-top:2px solid ${c.rye};padding:10px 0;font-size:16px;line-height:1.4;font-weight:700">${escapeHtml(r.strong)}</td></tr>`
          )
          .join('')}</table>`;
      return `<p style="margin:0 0 12px;font-size:14px;line-height:1.5">${escapeHtml(b.small)}</p>`;
    })
    .join('');
  const text = blocks
    .map((b) => {
      if ('p' in b) return b.p;
      if ('button' in b) return `${b.button}:\n${b.href}`;
      if ('list' in b)
        return b.list.map((r) => `- ${r.strong} (${r.text})`).join('\n');
      return b.small;
    })
    .join('\n\n');
  const where = `${eventDates} · ${event.venue.name}, ${event.venue.city}`;
  return {
    subject,
    text: `${headline}\n\n${text}\n\n${event.name}\n${where}\nQuestions: ${event.contactEmail}\n`,
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(subject)}</title></head><body style="margin:0;background:${c.milk};color:${c.rye};font-family:Helvetica,Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px"><tr><td style="background:${ground.back};color:${ground.ink};padding:28px 28px 22px"><div style="font-size:14px;font-weight:700;margin-bottom:34px">${escapeHtml(event.name)}</div><div style="font-family:'Arial Narrow',Impact,Helvetica,sans-serif;font-stretch:condensed;font-size:52px;line-height:.95;font-weight:900;text-transform:uppercase">${escapeHtml(headline)}</div></td></tr><tr><td style="padding:28px 28px 12px">${body}</td></tr><tr><td style="border-top:2px solid ${c.rye};padding:18px 28px 36px;font-size:14px;line-height:1.5">${escapeHtml(where)}<br>Questions: <a href="mailto:${event.contactEmail}" style="color:${c.rye}">${event.contactEmail}</a></td></tr></table></td></tr></table></body></html>`
  };
}

const mustard = { back: c.mustard, ink: c.rye };
const pickle = { back: c.pickle, ink: c.rye };
const beet = { back: c.beet, ink: c.milk };
const rye = { back: c.rye, ink: c.milk };

const when = (s: MailSession) =>
  `${longDate(localDate(s.startsAt), false)}, ${clockRange(s.startsAt, s.endsAt)}`;
const rows = (list: MailSession[]) => ({
  list: list.map((s) => ({
    strong: s.state === 'waiting' ? `${s.title} (waiting list)` : s.title,
    text: `${when(s)}, ${s.roomName}`
  }))
});
const first = (name: string) => name.split(' ')[0] || name;
const ticketUrl = (origin: string, token: string) => `${origin}/ticket/${token}`;

export const mails = {
  ticket(
    origin: string,
    to: { name: string; again: boolean },
    tickets: MailTicket[],
    sessions: MailSession[]
  ): Mail {
    const waiting = tickets.every((t) => t.status === 'waiting');
    const one = tickets.length === 1;
    return sheet(
      waiting
        ? `You are on the waiting list for ${event.name}`
        : one
          ? `Your ticket for ${event.name}`
          : `Your ${tickets.length} tickets for ${event.name}`,
      waiting ? 'You’re on the list' : one ? 'You’re in' : `${tickets.length} tickets`,
      waiting ? beet : mustard,
      [
        {
          p: to.again
            ? `Hello ${first(to.name)},\n\nYou already have a ticket with this address, so here it is again. The form you just sent didn’t change it. Your workshops and your name can be changed on the ticket itself.`
            : waiting
              ? `Hello ${first(to.name)},\n\nThe event is full, and you’re on the waiting list. When someone cancels, the first person on the list gets the place at once, and we write to you.`
              : `Hello ${first(to.name)},\n\nWe’re glad you’re coming. Open your ticket once on the phone you’ll bring. After that it works without a connection.`
        },
        ...tickets.map((t) => ({
          button: one ? 'Open your ticket' : `Open the ticket of ${t.name}`,
          href: ticketUrl(origin, t.token)
        })),
        ...(sessions.length ? [rows(sessions)] : []),
        {
          p: `The doors open at ${clock(eventStart)} on ${event.days[0]!.name}, ${longDate(event.days[0]!.date, false)}. All times are ${event.timeZoneName}.`
        },
        {
          small: `${one ? 'This link is private. It opens your ticket' : 'These links are private. Each opens 1 ticket'} without a password, so don’t post it. If you can’t come, cancel there, and the next person gets the place.`
        }
      ]
    );
  },

  change(origin: string, t: MailTicket, sessions: MailSession[]): Mail {
    return sheet(`Your changes for ${event.name}`, 'Changed', pickle, [
      { p: `Hello ${first(t.name)},\n\nYour ticket is up to date. This is what it says now:` },
      ...(sessions.length
        ? [rows(sessions)]
        : [{ p: 'No sessions chosen yet. The 2 stages are open to you anyway.' }]),
      { button: 'Open your ticket', href: ticketUrl(origin, t.token) },
      { small: 'If you didn’t change anything, answer this email, and we’ll look at it.' }
    ]);
  },

  moved(origin: string, t: MailTicket, s: MailSession): Mail {
    return sheet(`New time or room: ${s.title}`, 'It moved', pickle, [
      { p: `Hello ${first(t.name)},\n\nA session you chose has a new time or a new room:` },
      rows([s]),
      { p: 'Your choice still stands. If it no longer fits, change it on your ticket.' },
      { button: 'Open your ticket', href: ticketUrl(origin, t.token) }
    ]);
  },

  canceled(origin: string, t: MailTicket, byOrganizer: boolean): Mail {
    return sheet(`Your ticket for ${event.name} is canceled`, 'Canceled', rye, [
      {
        p: `Hello ${first(t.name)},\n\n${byOrganizer ? 'An organizer canceled your ticket.' : 'Your ticket is canceled.'} Your place and your workshop seats go to the next people in line.${byOrganizer ? '' : ' Thank you for telling us in time.'}`
      },
      { p: 'If this was a mistake, register again with the same address.' },
      { button: 'Register again', href: `${origin}/register` }
    ]);
  },

  seat(origin: string, t: MailTicket, s: MailSession): Mail {
    return sheet(`You have a seat: ${s.title}`, 'A seat for you', beet, [
      {
        p: `Hello ${first(t.name)},\n\nSomeone canceled, and you were first on the waiting list. The seat is yours, and you don’t have to do anything.`
      },
      rows([s]),
      { button: 'See your ticket', href: ticketUrl(origin, t.token) },
      {
        p: 'Have your plans changed? Give the seat back with 1 click, and it goes to the next person.'
      },
      {
        button: 'Give the seat back',
        href: `${ticketUrl(origin, t.token)}?back=${encodeURIComponent(s.id)}`
      }
    ]);
  },

  place(origin: string, t: MailTicket): Mail {
    return sheet(`You have a place at ${event.name}`, 'You’re in', mustard, [
      {
        p: `Hello ${first(t.name)},\n\nSomeone canceled, and you were first on the waiting list. You have a ticket for ${event.name} now.`
      },
      { button: 'Open your ticket', href: ticketUrl(origin, t.token) },
      {
        p: 'If you can’t come anymore, cancel on the ticket, and the place goes to the next person.'
      }
    ]);
  },

  invitation(origin: string, token: string, role: string, by: string): Mail {
    const what =
      role === 'door'
        ? 'check people in at the door'
        : 'work on the program, the registrations, and the messages';
    return sheet(`Join the team of ${event.name}`, 'Join the team', beet, [
      { p: `Hello,\n\n${by} invites you to ${what} for ${event.name}.` },
      { button: 'Accept the invitation', href: `${origin}/invite/${token}` },
      {
        small:
          'The link works once and stops working after 7 days. After you accept, you sign in with a code that we send to this address.'
      }
    ]);
  },

  message(origin: string, t: MailTicket | null, subject: string, body: string): Mail {
    return sheet(subject, subject, mustard, [
      { p: body.replaceAll('{name}', t ? first(t.name) : 'there') },
      ...(t ? [{ button: 'Open your ticket', href: ticketUrl(origin, t.token) }] : []),
      { small: `You get this email because you have a ticket for ${event.name}.` }
    ]);
  }
};
