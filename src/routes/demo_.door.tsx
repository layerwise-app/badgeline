import { createFileRoute, notFound } from '@tanstack/react-router';
import { useState } from 'react';
import { Qr } from '~/components/Qr';
import { demoDoorChoices, demoDoorList } from '~/demo/data';
import { event } from '~/event.config';
import { createDoor, memoryKeep, type Door } from '~/lib/door-store';
import { DoorScreen } from '~/screens/Door';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/demo_/door')({
  beforeLoad: () => {
    if (!event.parts.demo) throw notFound();
  },
  head: () => seo({ title: `Sample door: ${event.name}`, noindex: true }),
  component: DemoDoor
});

function DemoDoor() {
  // The door believes it is 8:40 on the first morning, and keeps all in memory.
  const [door] = useState(() => {
    const made: Door = createDoor(
      {
        load: (list) => Promise.resolve(doorListNow(list)),
        sync: (_, scans) =>
          Promise.resolve({
            at: doorListNow('').at + (Date.now() - opened),
            stored: scans.map((s) => s.id),
            checkIns: made.checkIns()
          })
      },
      memoryKeep()
    );
    return made;
  });
  return (
    <DoorScreen
      door={door}
      choices={demoDoorChoices}
      doors={event.doors}
      home={{ href: '/demo', label: 'Back to the sample dashboard' }}
    >
      {(scan) => <Tickets scan={scan} />}
    </DoorScreen>
  );
}

const opened = Date.now();
const doorListNow = (list: string) => {
  const sheet = demoDoorList(list);
  return { ...sheet, at: sheet.at + (Date.now() - opened) };
};

/** Tickets to tap, or to scan from another screen. */
function Tickets({ scan }: { scan: (code: string) => void }) {
  const day = demoDoorList(`day:${event.days[0]!.date}`);
  const free = day.people.filter((p) => p.status === 'confirmed' && !day.checkIns[p.id]);
  const samples = [
    ...free.filter((p) => p.access.length).slice(0, 1),
    ...free.filter((p) => !p.access.length).slice(0, 2),
    ...day.people.filter((p) => day.checkIns[p.id]).slice(0, 1),
    ...day.people.filter((p) => p.status === 'canceled').slice(0, 1)
  ].map((p) => ({ name: p.name, code: p.codes[0]! }));
  samples.push({ name: 'From another event', code: 'f'.repeat(32) });
  return (
    <section className='door-samples'>
      <h2>Sample tickets</h2>
      <p>Tap one, or scan it from another screen with your phone.</p>
      <ul>
        {samples.map((s) => (
          <li key={s.code}>
            <button type='button' onClick={() => scan(s.code)}>
              <Qr code={s.code} />
              <span>{s.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
