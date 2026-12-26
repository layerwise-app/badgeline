import { createFileRoute } from '@tanstack/react-router';
import { People } from '~/screens/People';

export const Route = createFileRoute('/dashboard/people')({
  validateSearch: (search: Record<string, unknown>): { q?: string } =>
    typeof search.q === 'string' ? { q: search.q } : {},
  component: function PeoplePage() {
    return <People initial={Route.useSearch().q} />;
  }
});
