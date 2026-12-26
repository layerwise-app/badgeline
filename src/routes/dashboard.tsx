import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { signOut } from '~/lib/auth-client';
import { whoAmI } from '~/lib/dashboard.functions';
import { liveCall } from '~/lib/live';
import { event } from '~/event.config';
import { DashProvider } from '~/screens/dash';
import { DashShell } from '~/screens/Shell';
import { Loading } from '~/components/Loading';
import { seo } from '~/utils/seo';

// This check only picks the page. Every server function checks the role again.
export const Route = createFileRoute('/dashboard')({
  beforeLoad: async () => {
    const actor = await whoAmI();
    if (!actor) throw redirect({ to: '/sign-in' });
    if (actor.role === 'door') throw redirect({ to: '/door' });
    return { actor };
  },
  headers: () => ({ 'cache-control': 'private, no-store' }),
  head: () => seo({ title: `Dashboard: ${event.name}`, noindex: true }),
  pendingComponent: () => <Loading />,
  component: function Dashboard() {
    const { actor } = Route.useRouteContext();
    return (
      <DashProvider demo={false} role={actor.role} base='/dashboard' call={liveCall}>
        <DashShell onSignOut={() => void signOut().finally(() => location.assign('/sign-in'))}>
          <Outlet />
        </DashShell>
      </DashProvider>
    );
  }
});
