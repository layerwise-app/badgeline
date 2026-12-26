import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getPlatformProxy } from 'wrangler';

/** Stands in for `cloudflare:workers`: 1 fresh D1 database per test file. */
const platform = await getPlatformProxy<{ DB: D1Database }>({
  configPath: fileURLToPath(new URL('./wrangler.jsonc', import.meta.url)),
  persist: false,
  remoteBindings: false
});
const { DB } = platform.env;

const folder = fileURLToPath(new URL('../drizzle/', import.meta.url));
for (const name of readdirSync(folder).sort()) {
  const sql = readFileSync(`${folder}${name}/migration.sql`, 'utf8');
  for (const statement of sql.split('--> statement-breakpoint'))
    if (statement.trim()) await DB.prepare(statement).run();
}

export type SentMail = { to: string; subject: string; html: string; text: string };
export const inbox: SentMail[] = [];
export const mailbox: { error: null | { code: string; message: string } } = {
  error: null
};

export const env = {
  DB,
  EMAIL: {
    send: async (mail: SentMail) => {
      if (mailbox.error) return { data: null, error: mailbox.error };
      inbox.push(mail);
      return { data: { id: String(inbox.length) }, error: null };
    }
  }
};
export const close = () => platform.dispose();
