import { useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { useEffect } from 'react';
import { event } from '~/event.config';
import { Button } from './ui/button';

export function DefaultCatchBoundary({ error }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => console.error(error), [error]);
  return (
    <div className='dead on-beet'>
      <h1>This batch went wrong</h1>
      <div>
        <p>
          The page didn’t load. That’s on us, not on you. Try again, and if it
          stays like this, write to{' '}
          <a className='link' href={`mailto:${event.contactEmail}`}>
            {event.contactEmail}
          </a>
          .
        </p>
        <p className='row'>
          <Button onClick={() => void router.invalidate()}>Try again</Button>
          <a href='/' className='btn btn-line'>
            Go to the home page
          </a>
        </p>
      </div>
    </div>
  );
}
