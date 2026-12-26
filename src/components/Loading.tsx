/** 3 bubbles that rise while a page is on its way. */
export const Loading = ({ label = 'Loading' }: { label?: string }) => (
  <div className='loading' role='status'>
    <span />
    <span />
    <span />
    <p>{label}</p>
  </div>
);
