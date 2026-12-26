import { createFileRoute } from '@tanstack/react-router';
import { Badges } from '~/screens/Badges';

export const Route = createFileRoute('/demo/badges')({ component: Badges });
