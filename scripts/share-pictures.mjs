/**
 * Makes the share picture (1200×630) of the event, every session, and every
 * speaker from the files in `src/content/`, and writes them to `public/og/`.
 * Needs Google Chrome on this computer. Run it with `pnpm share-pictures`
 * after changing the program files.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { runnerImport } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const load = async (file) =>
  (
    await runnerImport(`${root}${file}`, {
      root,
      configFile: false,
      logLevel: 'error',
      resolve: { alias: { '~': `${root}src` } }
    })
  ).module;

const { event, roomById, dayByDate } = await load('src/event.config.ts');
const { sessions } = await load('src/content/sessions.ts');
const { speakers } = await load('src/content/speakers.ts');
const { photos } = await load('src/content/photos.ts');
const { shareKey } = await load('src/lib/share.ts');
const { clockRange, toUtc, longDate, eventDates } = await load('src/lib/time.ts');

const data = async (file, type) =>
  `data:${type};base64,${(await readFile(`${root}public/${file}`)).toString('base64')}`;
const css = await readFile(`${root}src/styles/design-system.css`, 'utf8');
let faces = [...css.matchAll(/@font-face\s*\{[^}]*\}/g)].map((m) => m[0]).join('\n');
for (const [, url] of faces.matchAll(/url\('([^']+)'\)/g))
  faces = faces.replace(url, await data(url.slice(1), 'font/woff2'));

const c = event.colors;
const ink = { rye: c.milk, beet: c.milk, mustard: c.rye, pickle: c.rye, milk: c.rye };
const esc = (s) => s.replace(/[&<>"]/g, (x) => `&#${x.charCodeAt(0)};`);

const page = (body) => `<!doctype html><meta charset="utf-8"><style>${faces}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;font:700 27px/1.25 '${event.fonts.body}'}
h1{font:1000 100px/.8 '${event.fonts.display}';text-transform:uppercase;letter-spacing:-.01em;text-wrap:balance}
.text{padding:40px 44px;display:flex;flex-direction:column;justify-content:space-between;min-width:0;height:630px}
.fit{flex:1;display:flex;align-items:center;min-height:0;min-width:0;padding:16px 0}
.fit h1{width:100%}
.photo{position:relative;overflow:hidden;height:630px;border-left:4px solid ${c.rye}}
.photo img{width:100%;height:100%;object-fit:cover;display:block}
.row{display:flex;justify-content:space-between;gap:24px}
</style><body>${body}<script>{
const box=document.querySelector('.fit'),h=box.firstElementChild;
window.done=Promise.all([document.fonts.load("1000 99px '${event.fonts.display}'",'Aé'),document.fonts.load("700 27px '${event.fonts.body}'",'Aé')]).then(()=>{
for(let size=400;size>30;size-=3){h.style.fontSize=size+'px';if(h.scrollWidth<=box.clientWidth&&h.offsetHeight<=box.clientHeight-32)break}})}</script>`;

const jobs = [
  {
    file: 'event',
    html: page(`<div style="background:${c.mustard};color:${c.rye};height:630px;display:grid;grid-template-columns:1fr 380px">
      <div class="text"><div>${esc(event.tagline)}</div><div class="fit"><h1>${esc(event.wordmark)}<br>${esc(event.edition)}</h1></div>
      <div>${eventDates}, ${esc(event.venue.city)}</div></div>
      <div class="photo"><img style="object-position:${photos['hands-dough'].focus}" src="${await data('photos/hands-dough-1600.webp', 'image/webp')}"></div></div>`)
  }
];
const manifest = {};
for (const s of sessions) {
  if (s.kind === 'break') continue;
  const from = toUtc(s.day, s.from);
  const to = toUtc(s.day, s.to);
  const day = dayByDate(s.day);
  const color = s.kind === 'dinner' ? 'beet' : roomById(s.room).color;
  const who = (s.speakers ?? []).map((id) => speakers.find((p) => p.id === id)?.name).join(', ');
  manifest[`session-${s.id}`] = shareKey(s.title, clockRange(from, to), s.room);
  jobs.push({
    file: `session-${s.id}`,
    html: page(`<div style="height:630px;display:grid;grid-template-columns:minmax(0,1fr) 360px">
      <div class="text" style="background:${c[color]};color:${ink[color]}"><div class="row"><span>${esc(event.name)}</span><span>${esc(roomById(s.room).name)}</span></div>
      <div class="fit"><h1>${esc(s.title)}</h1></div><div>${esc(who)}</div></div>
      <div class="photo" style="background:${c[day.ground]};color:${ink[day.ground]};display:grid;grid-template-rows:auto minmax(0,1fr)">
        <div style="padding:30px">${day.name}<br>${clockRange(from, to)}</div>
        ${s.photo ? `<img style="border-top:4px solid ${c.rye};object-position:${photos[s.photo].focus}" src="${await data(`photos/${s.photo}-960.webp`, 'image/webp')}">` : ''}</div></div>`)
  });
}
for (const p of speakers) {
  const mine = sessions.find((s) => s.speakers?.includes(p.id));
  const ground = mine ? dayByDate(mine.day).ground : 'mustard';
  manifest[`speaker-${p.id}`] = shareKey(p.name, p.role);
  jobs.push({
    file: `speaker-${p.id}`,
    html: page(`<div style="height:630px;display:grid;grid-template-columns:minmax(0,1fr) 470px;background:${c[ground]};color:${ink[ground]}">
      <div class="text"><div>${esc(event.name)}</div><div class="fit"><h1>${p.name.split(' ').map(esc).join('<br>')}</h1></div>
      <div>${esc(p.role)}${mine ? `<br>${dayByDate(mine.day).name}, ${longDate(mine.day, false)}` : ''}</div></div>
      <div class="photo"><img style="mix-blend-mode:multiply;object-position:50% 25%" src="${await data(`photos/people/${p.photo}-720.webp`, 'image/webp')}"></div></div>`)
  });
}

const out = `${root}public/og`;
await mkdir(out, { recursive: true });
const keep = new Set(jobs.map((j) => `${j.file}.jpg`));
for (const f of await readdir(out)) if (!keep.has(f)) await rm(`${out}/${f}`);
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const tab = async (list) => {
  const p = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const job of list) {
    await p.setContent(job.html, { waitUntil: 'load' });
    await p.evaluate(() => window.done);
    await p.screenshot({ path: `${out}/${job.file}.jpg`, type: 'jpeg', quality: 84 });
  }
};
await Promise.all([0, 1, 2, 3].map((n) => tab(jobs.filter((_, i) => i % 4 === n))));
await browser.close();
await writeFile(`${root}src/content/share-manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`${jobs.length} pictures in public/og`);
