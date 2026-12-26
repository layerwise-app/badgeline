import { createFileRoute } from '@tanstack/react-router';
import { Badges } from '~/screens/Badges';

export const Route = createFileRoute('/dashboard/badges')({ component: Badges });
