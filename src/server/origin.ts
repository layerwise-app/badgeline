/** Another website must not be able to press buttons for a signed-in person. */
export function isSameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  if (!origin) return site !== 'cross-site' && site !== 'same-site';
  // Pages with a strict referrer policy send the word "null".
  if (origin === 'null') return site === 'same-origin';
  try {
    const host = request.headers.get('host') ?? new URL(request.url).host;
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
