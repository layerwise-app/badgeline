import { Link, useRouterState } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { event } from '~/event.config';
import { eventDates } from '~/lib/time';

const pages = [
  { to: '/program', label: 'Program' },
  { to: '/workshops', label: 'Workshops' },
  { to: '/venue', label: 'Venue' },
  { to: '/access', label: 'Access' },
  { to: '/questions', label: 'Questions' }
] as const;

export function SiteHeader({ open }: { open: boolean }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <header className='head'>
      <a className='btn btn-solid skip' href='#main'>
        Skip to the page
      </a>
      <Link to='/' className='head-mark d' aria-label={`${event.name}, home`}>
        {event.wordmark} <span>{event.edition}</span>
      </Link>
      <nav className='head-nav' aria-label='Pages'>
        {pages.map((p) => (
          <Link key={p.to} to={p.to}>
            {p.label}
          </Link>
        ))}
      </nav>
      {open ? (
        <Link to='/register' className='head-go'>
          Register
        </Link>
      ) : (
        <Link to='/program' className='head-go'>
          Archive
        </Link>
      )}
      <details className='head-menu' key={path}>
        <summary>Menu</summary>
        <nav aria-label='All pages'>
          {pages.map((p) => (
            <Link key={p.to} to={p.to} className='d'>
              {p.label}
            </Link>
          ))}
          <Link to='/conduct' className='d'>
            Conduct
          </Link>
        </nav>
      </details>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className='foot on-rye'>
      <div className='foot-word d' aria-hidden='true'>
        {event.wordmark}
      </div>
      <div className='foot-grid'>
        <p>
          <strong>{eventDates}</strong>
          <br />
          {event.venue.name}
          <br />
          {event.venue.street}, {event.venue.city}, {event.venue.region}{' '}
          {event.venue.postalCode}
        </p>
        <nav aria-label='More pages'>
          {pages.map((p) => (
            <Link key={p.to} to={p.to}>
              {p.label}
            </Link>
          ))}
          <Link to='/conduct'>Code of conduct</Link>
        </nav>
        <nav aria-label='For the team'>
          <a href={`mailto:${event.contactEmail}`}>{event.contactEmail}</a>
          {event.parts.demo && <Link to='/demo'>See the sample dashboard</Link>}
          <Link to='/sign-in'>Team sign-in</Link>
        </nav>
        <a
          className='foot-badge'
          href='https://layerwise.app'
          target='_blank'
          rel='noopener'
        >
          <img
            src='https://layerwise.app/powered-by-dark.png'
            alt='Powered by Layerwise'
            width={174}
            height={28}
            loading='lazy'
          />
        </a>
      </div>
    </footer>
  );
}

export function SiteShell({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className='site'>
      <SiteHeader open={open} />
      <main id='main'>{children}</main>
      <SiteFooter />
    </div>
  );
}
