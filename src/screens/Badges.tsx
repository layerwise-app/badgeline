import { memo, useEffect, useMemo, useState } from 'react';
import { Loading } from '~/components/Loading';
import { qrPath } from '~/components/Qr';
import { Button } from '~/components/ui/button';
import { event, ticketTypeById, type ColorName } from '~/event.config';
import { culture, cultureSvg } from '~/lib/culture';
import { fitName, measureWith } from '~/lib/fit';
import { dayFor, plural, roomName } from '~/lib/labels';
import { clock, eventDates } from '~/lib/time';
import type { OpOutput } from '~/server/dashboard.server';
import { Head, useDash, useDo, useOp } from './dash';
import { Empty } from './People';

/** Paper sizes in millimeters. Labels start at `top` and `left`. */
const papers = [
  { id: 'a6', name: 'Full badge, A6', page: [105, 148], label: [105, 148], cols: 1, rows: 1, top: 0, left: 0, gapX: 0, gapY: 0 },
  { id: 'letter-6', name: 'Letter sheet, 6 labels of 4 × 3⅓ in', page: [215.9, 279.4], label: [101.6, 84.67], cols: 2, rows: 3, top: 12.7, left: 4, gapX: 4.7, gapY: 0 },
  { id: 'letter-10', name: 'Letter sheet, 10 labels of 4 × 2 in', page: [215.9, 279.4], label: [101.6, 50.8], cols: 2, rows: 5, top: 12.7, left: 4, gapX: 4.7, gapY: 0 },
  { id: 'a4-8', name: 'A4 sheet, 8 labels of 86 × 55 mm', page: [210, 297], label: [86, 55], cols: 2, rows: 4, top: 29, left: 13, gapX: 12, gapY: 6 }
] as const;
type Paper = (typeof papers)[number];

type List = OpOutput<'badges.list'>;
type Person = List['people'][number];
const typeColor = (type: string): ColorName =>
  (['mustard', 'pickle', 'beet', 'rye'] as const)[event.ticketTypes.findIndex((t) => t.id === type)] ?? 'mustard';
const lastName = (p: Person) =>
  p.badgeName
    .trim()
    .split(/\s+/)
    .filter((w, i) => i === 0 || !/^(jr|sr|i{2,3}|iv|v)\.?$/i.test(w))
    .at(-1) ?? '';

export function Badges() {
  const { call } = useDash();
  const { run, busy } = useDo();
  const { people, sessions } = useOp('badges.list');
  const [paperId, setPaper] = useState<string>('a6');
  const [who, setWho] = useState('all');
  const [query, setQuery] = useState('');
  const [skip, setSkip] = useState(0);
  const [order, setOrder] = useState<'first' | 'last'>('last');
  const [asked, setAsked] = useState<string[] | null>(null);
  const measure = useMeasure();
  const paper = papers.find((p) => p.id === paperId)!;
  const late = people.filter((p) => !p.printed).length;
  const per = paper.cols * paper.rows;

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people
      .filter((p) => (who === 'late' ? !p.printed : who === 'all' || p.ticketType === who))
      .filter((p) => !q || `${p.badgeName} ${p.name}`.toLowerCase().includes(q))
      .sort((a, b) =>
        order === 'last'
          ? lastName(a).localeCompare(lastName(b)) || a.badgeName.localeCompare(b.badgeName)
          : a.badgeName.localeCompare(b.badgeName)
      );
  }, [people, who, query, order]);
  const start = Math.min(skip, per - 1);
  const pages = useMemo(() => {
    const cells: (Person | null)[] = [...Array.from({ length: start }, () => null), ...list];
    return Array.from({ length: Math.ceil(cells.length / per) }, (_, i) => cells.slice(i * per, (i + 1) * per));
  }, [list, start, per]);
  const [shown, setShown] = useState(12);
  const [printing, setPrinting] = useState(false);

  // The screen shows the first pages; paper gets all of them.
  useEffect(() => {
    const before = () => setPrinting(true);
    const after = () => setPrinting(false);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);
  useEffect(() => {
    if (!printing || asked === null) return;
    // Wait until every drawing is in the page.
    const t = setTimeout(async () => {
      await Promise.all([...document.querySelectorAll<HTMLImageElement>('.papers img')].map((i) => i.decode().catch(() => {})));
      window.print();
    }, 50);
    return () => clearTimeout(t);
  }, [printing, asked]);

  return (
    <>
      <style>{`@media print{@page{size:${paper.page[0]}mm ${paper.page[1]}mm;margin:0}}`}</style>
      <div className='no-print'>
        <Head title='Badges'>
          <Button
            look='loud'
            disabled={!list.length || !measure || printing}
            onClick={() => {
              setAsked(list.map((p) => p.id));
              setPrinting(true);
            }}
          >
            Print {plural(list.length, 'badge')}
          </Button>
        </Head>
        <div className='pfilter'>
          <label>
            <span>Paper</span>
            <select className='input input-small' value={paperId} onChange={(e) => setPaper(e.target.value)}>
              {papers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Who</span>
            <select className='input input-small' value={who} onChange={(e) => setWho(e.target.value)}>
              <option value='all'>Everyone ({people.length})</option>
              <option value='late'>Not printed yet ({late})</option>
              {event.ticketTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Order</span>
            <select className='input input-small' value={order} onChange={(e) => setOrder(e.target.value as 'first' | 'last')}>
              <option value='last'>Last name</option>
              <option value='first'>First name</option>
            </select>
          </label>
          <label>
            <span>1 person</span>
            <input className='input input-small' type='search' placeholder='Name' value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          {per > 1 && (
            <label>
              <span>Labels used on the first sheet</span>
              <input
                className='input input-small'
                type='number'
                min={0}
                max={per - 1}
                value={skip}
                onChange={(e) => setSkip(Math.max(0, Math.min(per - 1, Math.round(Number(e.target.value)) || 0)))}
              />
            </label>
          )}
        </div>
        <p className='pcount' role='status'>
          {plural(list.length, 'badge')} on {plural(pages.length, 'page')}. Print at 100% with no margins.
        </p>
        {asked && !printing && (
          <div className='ed-changes on-rye'>
            <div>
              <p>Did {asked.length === 1 ? 'the badge' : `all ${asked.length} badges`} come out well?</p>
              <div className='row'>
                <Button
                  className='btn-small'
                  busy={busy}
                  onClick={() =>
                    void run(() => call('badges.printed', { ids: asked }), `${plural(asked.length, 'badge')} marked as printed.`).then(() => setAsked(null))
                  }
                >
                  Yes, mark as printed
                </Button>
                <Button look='plain' className='btn-small' onClick={() => setAsked(null)}>
                  No
                </Button>
              </div>
            </div>
          </div>
        )}
        {!list.length && (
          <Empty
            text={
              people.length
                ? who === 'late'
                  ? 'Every badge is printed. New registrations show up here.'
                  : 'Nobody matches.'
                : 'No badges yet. They appear with the first registration.'
            }
          />
        )}
      </div>
      {!measure ? (
        <Loading label='Preparing the badges' />
      ) : list.length === 0 ? null : (
        <div className='papers' data-paper={paper.id}>
          {(printing ? pages : pages.slice(0, shown)).map((page, i) => (
            <div key={i} className='paper' style={{ width: `${paper.page[0]}mm`, height: `${paper.page[1]}mm` }}>
              {page.map(
                (p, n) =>
                  p && (
                    <div
                      key={p.id}
                      className='label-at'
                      style={{
                        left: `${paper.left + (n % paper.cols) * (paper.label[0] + paper.gapX)}mm`,
                        top: `${paper.top + Math.floor(n / paper.cols) * (paper.label[1] + paper.gapY)}mm`,
                        width: `${paper.label[0]}mm`,
                        height: `${paper.label[1]}mm`
                      }}
                    >
                      <Badge person={p} paper={paper} sessions={sessions} measure={measure} />
                    </div>
                  )
              )}
            </div>
          ))}
        </div>
      )}
      {!printing && pages.length > shown && (
        <p className='dash-end no-print'>
          <Button look='line' onClick={() => setShown(shown + 24)}>
            Show more pages
          </Button>
        </p>
      )}
    </>
  );
}

/** Measures text in the display face, once the font is there. */
function useMeasure() {
  const [measure, setMeasure] = useState<((text: string) => number) | null>(null);
  useEffect(() => {
    const font = `1000 100px '${event.fonts.display}'`;
    void document.fonts.load(font, 'Aé').then(() => {
      setMeasure(() => measureWith(event.fonts.display));
    });
  }, []);
  return measure;
}

const Code = ({ code }: { code: string }) => {
  const { d, size } = qrPath(code);
  return (
    <svg className='badge-code' viewBox={`-2 -2 ${size + 4} ${size + 4}`} shapeRendering='crispEdges' role='img' aria-label='Code for the door'>
      <path d={`M-2 -2h${size + 4}v${size + 4}h${-size - 4}z`} fill='#fff' />
      <path d={d} fill='#000' />
    </svg>
  );
};

const Badge = memo(function Badge({
  person: p,
  paper,
  sessions,
  measure
}: {
  person: Person;
  paper: Paper;
  sessions: List['sessions'];
  measure: (text: string) => number;
}) {
  const [w, h] = paper.label;
  const full = paper.id === 'a6';
  const mine = sessions.filter((s) => p.sessions.includes(s.id));
  const art = `data:image/svg+xml,${encodeURIComponent(cultureSvg(culture(p.name, mine), event.colors))}`;
  const box = full ? [w - 17, 47] : [w - 10 - Math.min(34, h * 0.5), h - 23];
  const { lines, size } = fitName(p.badgeName, box[0]!, box[1]!, measure, {
    max: full ? 32 : 24,
    lead: full ? 0.92 : 0.8
  });
  const type = ticketTypeById(p.ticketType)?.name ?? p.ticketType;
  const workshops = mine.filter((s) => s.seats !== null).slice(0, 3);
  const name = (
    <p className='badge-name d' style={{ fontSize: `${size}mm` }}>
      {lines.map((l) => (
        <span key={l}>{l}</span>
      ))}
    </p>
  );
  if (full)
    return (
      <article className={`badge badge-full on-${typeColor(p.ticketType)}`}>
        <header>
          <strong className='d'>{event.name}</strong>
          <span>
            {eventDates}
            <br />
            {event.venue.city}
          </span>
        </header>
        <img src={art} alt='' />
        {name}
        <footer>
          <div>
            <b>{type}</b>
            {workshops.map((s) => (
              <span key={s.id}>
                {dayFor(s.startsAt).name.slice(0, 3)} {clock(s.startsAt)}, {roomName(s.room)}
              </span>
            ))}
          </div>
          <Code code={p.code} />
        </footer>
      </article>
    );
  return (
    <article className='badge badge-label'>
      <header className={`on-${typeColor(p.ticketType)}`}>
        <strong>{event.name}</strong>
        <span>{type}</span>
      </header>
      {name}
      <aside>
        <img src={art} alt='' />
        <Code code={p.code} />
      </aside>
    </article>
  );
});
