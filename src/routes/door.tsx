import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Loading } from '~/components/Loading';
import { event } from '~/event.config';
import { whoAmI } from '~/lib/dashboard.functions';
import { browserKeep, createDoor, forgetDoor, unsent, type Door } from '~/lib/door-store';
import { liveCall } from '~/lib/live';
import { keepOffline } from '~/lib/offline';
import { doorAccessEnds } from '~/lib/time';
import { DoorScreen } from '~/screens/Door';
import { seo } from '~/utils/seo';

const choicesQuery = {
  queryKey: ['door', 'choices'],
  queryFn: () => liveCall('door.choices'),
  staleTime: Infinity
};

export const Route = createFileRoute('/door')({
  beforeLoad: async () => {
    const actor = await whoAmI();
    if (!actor) throw redirect({ to: '/sign-in' });
    return { role: actor.role };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(choicesQuery),
  headers: () => ({ 'cache-control': 'private, no-store' }),
  head: () => seo({ title: `Door: ${event.name}`, noindex: true }),
  pendingComponent: () => <Loading />,
  component: DoorPage
});

/** A venue network can hang for minutes, which is as bad as none. */
const soon = <T,>(work: Promise<T>) =>
  Promise.race([
    work,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Too slow')), 8000))
  ]);

function DoorPage() {
  const { role } = Route.useRouteContext();
  const { data } = useSuspenseQuery(choicesQuery);
  const [door, setDoor] = useState<Door | null>(null);
  useEffect(() => {
    // The list holds names, so it leaves the phone when the event is over.
    if (Date.now() > doorAccessEnds && unsent() === 0) forgetDoor();
    setDoor(
      createDoor(
        {
          load: (list) => soon(liveCall('door.list', { list })),
          sync: (list, scans) => soon(liveCall('door.sync', { list, scans }))
        },
        browserKeep
      )
    );
  }, []);
  if (!door) return <Loading />;
  return (
    <DoorScreen
      door={door}
      choices={data.choices}
      doors={data.doors}
      signIn='/sign-in?to=door'
      onReady={keepOffline}
      home={role === 'door' ? { href: '/', label: 'See the site' } : { href: '/dashboard', label: 'Back to the dashboard' }}
    />
  );
}
