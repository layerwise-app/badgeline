import { env } from 'cloudflare:workers';
import { sql } from 'drizzle-orm';
import { db } from '~/db';
import { event } from '~/event.config';
import { localDate } from '~/lib/time';
import { clock, secret } from './clock';
import type { Mail } from './emails';

export type MailKind =
  | 'ticket'
  | 'change'
  | 'canceled'
  | 'seat'
  | 'invitation'
  | 'message';

/** Tickets first, then what changes a ticket, then announcements. */
const priorities: Record<MailKind, number> = {
  ticket: 0,
  seat: 1,
  canceled: 1,
  change: 1,
  invitation: 1,
  message: 5
};

export type Outgoing = {
  kind: MailKind;
  to: string;
  mail: Mail;
  registrationId?: string;
  messageId?: string;
};

/** Puts emails into the outbox. Nothing is sent yet. */
export async function enqueue(list: Outgoing[]) {
  if (!list.length) return;
  const now = clock.now();
  const rows = list.map((o) => ({
    id: secret(),
    kind: o.kind,
    priority: priorities[o.kind],
    to: o.to,
    r: o.registrationId ?? null,
    m: o.messageId ?? null,
    subject: o.mail.subject.replace(/\s+/g, ' ').slice(0, 200),
    html: o.mail.html,
    text: o.mail.text
  }));
  // A single text value may hold 2 MB, so long lists go in parts.
  for (let i = 0; i < rows.length; i += 60)
    await db.run(sql`insert into email
      (id, kind, priority, to_address, registration_id, message_id, subject, html, text, state, created_at)
      select value ->> 'id', value ->> 'kind', value ->> 'priority', value ->> 'to', value ->> 'r', value ->> 'm',
        value ->> 'subject', value ->> 'html', value ->> 'text', 'queued', ${now}
      from json_each(${JSON.stringify(rows.slice(i, i + 60))})`);
}

type Claimed = {
  seq: number;
  priority: number;
  to_address: string;
  subject: string;
  html: string;
  text: string;
};

const today = () => localDate(clock.now());

export type FlushResult = {
  sent: number;
  failed: number;
  waiting: number;
  /** Why it stopped early. */
  stopped: '' | 'limit' | 'service';
  detail: string;
};

/**
 * Sends what waits, most urgent first, up to `max`. The database counts every
 * email of the day in 1 statement, so 2 requests can't pass the limit.
 */
export async function flush(max = 10, only?: { priority: number }): Promise<FlushResult> {
  const result: FlushResult = {
    sent: 0,
    failed: 0,
    waiting: 0,
    stopped: '',
    detail: ''
  };
  const upTo = only?.priority ?? 9;
  await db.run(sql`update email set state = 'failed', error = 'Interrupted while sending. It may have arrived.'
    where state = 'sending' and claimed_at < ${clock.now() - 5 * 60_000}`);

  while (result.sent + result.failed < max) {
    const [mail] = await db.all<Claimed>(sql`
      update email set state = 'sending', claimed_at = ${clock.now()}
      where seq = (select seq from email where state = 'queued' and priority <= ${upTo} order by priority, seq limit 1)
      returning seq, priority, to_address, subject, html, text`);
    if (!mail) break;

    const day = today();
    const cap =
      mail.priority >= 5
        ? event.email.perDay - event.email.keptForTickets
        : event.email.perDay;
    const [slot] = await db.all(sql`
      insert into email_day (day, count) values (${day}, 1)
      on conflict (day) do update set count = count + 1 where email_day.count < ${cap}
      returning count`);
    if (!slot) {
      await db.run(sql`update email set state = 'queued' where seq = ${mail.seq}`);
      result.stopped = 'limit';
      result.detail = `Today’s ${cap} emails are used up.`;
      break;
    }

    let code = '';
    let detail = '';
    try {
      const { error } = await env.EMAIL.send({
        to: mail.to_address,
        subject: mail.subject,
        html: mail.html,
        text: mail.text
      });
      code = error?.code ?? '';
      detail = error?.message ?? '';
    } catch (error) {
      code = 'send_failed';
      detail = error instanceof Error ? error.message : 'Unknown error';
    }
    if (!code) {
      await db.run(sql`update email set state = 'sent', sent_at = ${clock.now()}, error = '' where seq = ${mail.seq}`);
      result.sent++;
      continue;
    }
    // Nothing went out, so it doesn't count.
    await db.run(sql`update email_day set count = count - 1 where day = ${day}`);
    if (
      ['daily_limit_reached', 'team_daily_limit_reached', 'not_published', 'paused', 'send_failed'].includes(code)
    ) {
      await db.run(sql`update email set state = 'queued', error = ${detail} where seq = ${mail.seq}`);
      result.stopped = 'service';
      result.detail = detail;
      break;
    }
    await db.run(sql`update email set state = 'failed', error = ${detail || code} where seq = ${mail.seq}`);
    result.failed++;
  }
  const [left] = await db.all<{ n: number }>(
    sql`select count(*) as n from email where state = 'queued'`
  );
  result.waiting = left?.n ?? 0;
  return result;
}

/** Tries now, and never lets an email problem reach the visitor. */
export async function trySending(max = 6) {
  try {
    await flush(max, { priority: 1 });
  } catch (error) {
    console.warn('[email] waiting in the outbox:', error);
  }
}

export async function outboxState() {
  const [row] = await db.all<{
    queued: number;
    tickets: number;
    failed: number;
    today: number | null;
  }>(sql`select
    (select count(*) from email where state in ('queued', 'sending')) as queued,
    (select count(*) from email where state in ('queued', 'sending') and priority < 5) as tickets,
    (select count(*) from email where state = 'failed') as failed,
    (select count from email_day where day = ${today()}) as today`);
  return {
    queued: row?.queued ?? 0,
    urgent: row?.tickets ?? 0,
    failed: row?.failed ?? 0,
    today: row?.today ?? 0,
    perDay: event.email.perDay
  };
}
