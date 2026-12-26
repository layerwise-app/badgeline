import { Link } from '@tanstack/react-router';

export function NotFound({ children }: { children?: React.ReactNode }) {
  return (
    <div className='dead on-pickle'>
      <h1>Nothing grew here</h1>
      <div>
        {children ?? (
          <p>This address has no page. The link may be old, or missing a letter.</p>
        )}
        <p className='row'>
          <Link to='/' className='btn btn-solid'>
            Go to the home page
          </Link>
          <Link to='/program' className='btn btn-line'>
            See the program
          </Link>
        </p>
      </div>
    </div>
  );
}
