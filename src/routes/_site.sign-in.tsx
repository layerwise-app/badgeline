import { createFileRoute, redirect } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '~/components/ui/button';
import { event } from '~/event.config';
import { authClient } from '~/lib/auth-client';
import { whoAmI } from '~/lib/dashboard.functions';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/_site/sign-in')({
  validateSearch: (s: Record<string, unknown>): { email?: string; to?: 'door' } => ({
    ...(typeof s.email === 'string' ? { email: s.email } : {}),
    ...(s.to === 'door' ? { to: 'door' as const } : {})
  }),
  beforeLoad: async ({ search }) => {
    if (await whoAmI()) throw redirect({ to: search.to === 'door' ? '/door' : '/dashboard' });
  },
  head: () => seo({ title: `Team sign-in: ${event.name}`, noindex: true }),
  component: SignIn
});

const words = (error: { status?: number; code?: string }) =>
  error.status === 429
    ? 'That was too many tries. Wait a few minutes, then try again.'
    : error.code === 'TOO_MANY_ATTEMPTS'
      ? 'This code was tried too often. Ask for a new one.'
      : 'This code isn’t right, or it’s older than 5 minutes.';

function SignIn() {
  const search = Route.useSearch();
  const [email, setEmail] = useState(search.email ?? '');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async () => {
    setBusy(true);
    setError('');
    const { error: problem } = await authClient.emailOtp.sendVerificationOtp({ email: email.trim(), type: 'sign-in' });
    setBusy(false);
    if (problem)
      return setError(
        problem.status === 429 ? words(problem) : 'The code couldn’t be sent. Check the address and try again.'
      );
    setCode('');
    setSent(true);
  };
  const enter = async () => {
    setBusy(true);
    setError('');
    const { error: problem } = await authClient.signIn.emailOtp({ email: email.trim(), otp: code.replace(/\D/g, '') });
    if (!problem) return location.assign(search.to === 'door' ? '/door' : '/dashboard');
    setBusy(false);
    setError(words(problem));
  };

  return (
    <div className='signin on-pickle'>
      <h1>{sent ? 'Check your email' : 'For the team'}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void (sent ? enter() : send());
        }}
      >
        {sent ? (
          <>
            <p>
              If {email} is on the team, a code with 6 digits is on its way. It works for 5 minutes.
            </p>
            <label className='field'>
              <span className='label'>Code</span>
              <input
                key='code'
                className='input signin-code'
                inputMode='numeric'
                autoComplete='one-time-code'
                maxLength={7}
                required
                autoFocus
                value={code}
                aria-invalid={!!error}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
          </>
        ) : (
          <>
            <p>Organizers and door staff sign in with a code. Attendees don’t need an account: the ticket is in your email.</p>
            <label className='field'>
              <span className='label'>Email</span>
              <input
                key='email'
                className='input'
                type='email'
                autoComplete='email'
                required
                value={email}
                aria-invalid={!!error}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          </>
        )}
        {error && <p className='signin-error' role='alert'>{error}</p>}
        <div className='row'>
          <Button type='submit' busy={busy}>
            {sent ? 'Sign in' : 'Send me a code'}
          </Button>
          {sent && (
            <Button look='plain' onClick={() => { setSent(false); setError(''); }}>
              Use another address
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
