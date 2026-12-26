import { createFileRoute } from '@tanstack/react-router';
import { event } from '~/event.config';
import { seo } from '~/utils/seo';

/** Where a script that filled in the hidden field ends up. */
export const Route = createFileRoute('/_site/register_/sent')({
  head: () => seo({ title: `Thank you: ${event.name}`, noindex: true }),
  component: () => (
    <div className='dead on-pickle'>
      <h1>Thank you</h1>
      <div>
        <p>
          We got your form. If no email arrives within an hour, write to{' '}
          {event.contactEmail}.
        </p>
      </div>
    </div>
  )
});
