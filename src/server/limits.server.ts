import { sql } from 'drizzle-orm';
import { db } from '~/db';
import { clock, secret, sha256 } from './clock';

/** A new salt each day makes yesterday's visitors impossible to recognize. */
async function dailySalt(day: number) {
  const fresh = JSON.stringify({ day, salt: secret() });
  const [row] = await db.all<{ value: string }>(sql`
    insert into setting (key, value) values ('salt', ${fresh})
    on conflict (key) do update set value =
      case when setting.value ->> 'day' = ${day} then setting.value else excluded.value end
    returning value`);
  return (JSON.parse(row!.value) as { salt: string }).salt;
}

/** False when this visitor did it too often. Stores a hash, never the address. */
export async function allow(
  visitor: string,
  action: string,
  max: number,
  minutes: number
) {
  const now = clock.now();
  const salt = await dailySalt(Math.floor(now / 86_400_000));
  const key = (await sha256(`${salt}|${action}|${visitor}`)).slice(0, 40);
  const until = now + minutes * 60_000;
  const [row] = await db.all<{ count: number }>(sql`
    insert into rate_limit (key, count, resets_at) values (${key}, 1, ${until})
    on conflict (key) do update set
      count = case when rate_limit.resets_at <= ${now} then 1 else rate_limit.count + 1 end,
      resets_at = case when rate_limit.resets_at <= ${now} then ${until} else rate_limit.resets_at end
    returning count`);
  if (Math.random() < 0.02)
    await db.run(sql`delete from rate_limit where resets_at < ${now - 86_400_000}`);
  return row!.count <= max;
}

export const visitorOf = (request: Request) =>
  request.headers.get('cf-connecting-ip') ??
  request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
  'local';
