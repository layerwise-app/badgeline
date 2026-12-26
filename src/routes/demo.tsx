import { createFileRoute, notFound, Outlet } from '@tanstack/react-router';
import { demoCall } from '~/demo/data';
import { event } from '~/event.config';
import { DashProvider } from '~/screens/dash';
import { DashShell } from '~/screens/Shell';
import { seo } from '~/utils/seo';

// Sample people only, held in the browser. Nothing here can reach the server.
export const Route = createFileRoute('/demo')({
  beforeLoad: () => {
    if (!event.parts.demo) throw notFound();
  },
  head: () =>
    seo({
      title: `Sample dashboard: ${event.name}`,
      description: `How the team of ${event.name} runs the event: registrations, program, badges, messages, and the door. With made-up people.`,
      noindex: true
    }),
  component: () => (
    <DashProvider demo role='organizer' base='/demo' call={demoCall}>
      <DashShell>
        <Outlet />
      </DashShell>
    </DashProvider>
  )
});
