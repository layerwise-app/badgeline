import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { NotFound } from '~/components/NotFound';
import { Button } from '~/components/ui/button';
import { event } from '~/event.config';
import { fetchInvitation, takeInvitation } from '~/lib/dashboard.functions';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/_site/invite/$token')({
  loader: ({ params }) => fetchInvitation({ data: params.token }),
  headers: () => ({ 'cache-control': 'private, no-store', 'referrer-policy': 'same-origin' }),
  head: () => seo({ title: `Join the team: ${event.name}`, noindex: true }),
  component: Invitation
});

function Invitation() {
  const invitation = Route.useLoaderData();
  const { token } = Route.useParams();
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState(false);
  if (!invitation || gone)
    return (
      <NotFound>
        <p>This invitation was used already, or it’s older than 7 days. Ask for a new one, or sign in if you accepted it.</p>
      </NotFound>
    );
  return (
    <div className='signin on-mustard'>
      <h1>Join the team</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          void takeInvitation({ data: token })
            .catch(() => null)
            .then((row) =>
              row ? location.assign(`/sign-in?email=${encodeURIComponent(row.email)}${row.role === 'door' ? '&to=door' : ''}`) : setGone(true)
            );
        }}
      >
        <p>
          {invitation.role === 'door'
            ? `You’re invited to check people in at the door of ${event.name}.`
            : `You’re invited to help run ${event.name}: the program, the registrations, and the messages.`}
        </p>
        <p>
          You sign in as <strong>{invitation.email}</strong>, with a code we send to that address.
        </p>
        <Button type='submit' busy={busy}>
          Accept and sign in
        </Button>
      </form>
    </div>
  );
}
