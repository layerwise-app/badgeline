import { createFileRoute, redirect } from '@tanstack/react-router';
import { Setup } from '~/screens/Setup';

export const Route = createFileRoute('/dashboard/setup')({
  beforeLoad: ({ context }) => {
    if (context.actor.role !== 'owner') throw redirect({ to: '/dashboard' });
  },
  component: Setup
});
