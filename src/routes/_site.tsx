import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { SiteShell } from '~/components/site/SiteShell';
import { siteQuery } from '~/lib/use-program';

export const Route = createFileRoute('/_site')({
  loader: ({ context }) => context.queryClient.ensureQueryData(siteQuery),
  component: function SiteLayout() {
    const { data } = useSuspenseQuery(siteQuery);
    return (
      <SiteShell open={!data.archive}>
        <Outlet />
      </SiteShell>
    );
  }
});
