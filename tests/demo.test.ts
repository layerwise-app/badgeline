import { readdirSync, readFileSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';

test('/demo has no way to reach the server or the database', () => {
  // Follow every import from the demo's files and look for a way out.
  const root = new URL('../src/', import.meta.url).pathname;
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const code = readFileSync(file, 'utf8');
    for (const [, types, from] of code.matchAll(/(?:import|export)\s+(type\s)?[^;]*?from\s+'([^']+)'/g)) {
      if (types) continue;
      const base = from!.startsWith('~/')
        ? root + from!.slice(2)
        : from!.startsWith('.')
          ? new URL(from!, `file://${file}`).pathname
          : null;
      if (!base) continue;
      const hit = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((p) => {
        try {
          return statSync(p).isFile();
        } catch {
          return false;
        }
      });
      if (hit) visit(hit);
    }
  };
  const files = readdirSync(`${root}routes`).filter((f) => /^demo[._]/.test(f));
  expect(files.length).toBeGreaterThan(0);
  files.forEach((f) => visit(`${root}routes/${f}`));
  expect([...seen].filter((f) => /\.server\.ts$|\.functions\.ts$|\/db\//.test(f))).toEqual([]);
  for (const f of seen)
    expect(readFileSync(f, 'utf8'), f).not.toMatch(/createServerFn|sendBeacon|XMLHttpRequest/);
});
