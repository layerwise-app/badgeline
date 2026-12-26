import { createFileRoute } from '@tanstack/react-router';
import { auth } from '~/lib/auth';
import { allow, visitorOf } from '~/server/limits.server';

export const Route = createFileRoute('/api/auth/$')({
  server: {
    handlers: {
      GET: ({ request }) => auth.handler(request),
      POST: async ({ request }) => {
        if (!(await allow(visitorOf(request), 'auth', 30, 10)))
          return Response.json(
            { message: 'Too many tries. Wait 10 minutes and try again.' },
            { status: 429 }
          );
        return auth.handler(request);
      }
    }
  }
});
