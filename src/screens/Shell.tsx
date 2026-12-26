import { Link, useRouterState } from '@tanstack/react-router';
import { Suspense, type ReactNode } from 'react';
import { Loading } from '~/components/Loading';
import { event } from '~/event.config';
import { useDash } from './dash';

const items = [
  { path: '', label: 'Overview' },
  { path: '/people', label: 'People' },
  { path: '/program', label: 'Program' },
  { path: '/badges', label: 'Badges' },
  { path: '/messages', label: 'Messages' }
];

export function DashShell({ children, onSignOut }: { children: ReactNode; onSignOut?: () => void }) {
  const { base, demo, role } = useDash();
  const path = useRouterState({ select: (s) => s.location.pathname.replace(/\/$/, '') });
  const links = (
    <>
      {items.map((i) => (
        <Link
          key={i.path}
          to={`${base}${i.path}` as '/'}
          aria-current={path === `${base}${i.path}` ? 'page' : undefined}
          className={path === `${base}${i.path}` ? 'is-on' : undefined}
          activeProps={{}}
        >
          {i.label}
        </Link>
      ))}
      {role === 'owner' && !demo && (
        <Link to='/dashboard/setup' className={path === '/dashboard/setup' ? 'is-on' : undefined} activeProps={{}}>
          Team and setup
        </Link>
      )}
      <a href={demo ? '/demo/door' : '/door'} className='rail-door'>
        Open the door
      </a>
    </>
  );
  return (
    <div className='dash'>
      <aside className='rail on-rye'>
        <a href='#main' className='btn btn-solid skip'>
          Skip to the page
        </a>
        <p className='rail-mark'>
          <img src='/logo.svg' alt='' width={34} height={34} />
          <span>
            <strong className='d'>Badgeline</strong>
            {event.name}
          </span>
        </p>
        <nav aria-label='Dashboard'>{links}</nav>
        <details className='rail-menu' key={path}>
          <summary>Menu</summary>
          <nav aria-label='Dashboard, phone'>{links}</nav>
        </details>
        <p className='rail-foot'>
          <Link to='/'>See the site</Link>
          {onSignOut && (
            <button type='button' onClick={onSignOut}>
              Sign out
            </button>
          )}
          <a href='https://layerwise.app' target='_blank' rel='noopener'>
            Powered by Layerwise
          </a>
        </p>
      </aside>
      <main id='main'>
        {demo && (
          <p className='demo-bar on-mustard'>
            <strong>Sample dashboard.</strong> 312 made-up people, 11 days before the
            event. Try everything: nothing is saved or sent.
          </p>
        )}
        <Suspense fallback={<Loading />}>{children}</Suspense>
      </main>
    </div>
  );
}
