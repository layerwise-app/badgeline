import { createFileRoute, Link } from '@tanstack/react-router';
import { Culture } from '~/components/Culture';
import { event } from '~/event.config';
import { fetchGroup } from '~/lib/public.functions';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/_site/tickets/$group')({
  loader: ({ params }) => fetchGroup({ data: params.group }),
  head: () => seo({ title: `Your tickets: ${event.name}`, noindex: true }),
  component: Group
});

function Group() {
  const tickets = Route.useLoaderData();
  const waiting = tickets.filter((t) => t.status === 'waiting').length;
  return (
    <div className='group on-mustard'>
      <header className='page-head'>
        <h1>{tickets.length} tickets</h1>
        <p style={{ paddingBottom: 26 }}>
          Everyone has their own code and their own link. We’ve sent the links by
          email too. If an address was registered before, its email holds the
          first ticket, and that is the one that counts.
          {waiting > 0 &&
            ` ${waiting} of you ${waiting === 1 ? 'is' : 'are'} on the waiting list.`}
        </p>
      </header>
      <ul>
        {tickets.map((t) => (
          <li key={t.token}>
            <Link to='/ticket/$token' params={{ token: t.token }} reloadDocument>
              <Culture name={t.name} sessions={t.sessions} still />
              <strong className='d'>{t.name}</strong>
              <span>
                {t.status === 'confirmed' ? 'Open the ticket' : t.status === 'waiting' ? 'On the waiting list' : 'Canceled'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
