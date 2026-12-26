/**
 * Stores this page and everything it needs, so it opens without a connection
 * the next time. Used by the ticket and the door, and by no other page.
 */
export async function keepOffline() {
  if (!('serviceWorker' in navigator)) return false;
  try {
    await navigator.serviceWorker.register('/sw.js');
    const worker = (await navigator.serviceWorker.ready).active;
    if (!worker) return false;
    const urls = new Set<string>([location.pathname]);
    for (const e of performance.getEntriesByType('resource')) {
      const url = new URL(e.name);
      if (url.origin === location.origin && !url.pathname.startsWith('/_serverFn') && !url.pathname.startsWith('/api/'))
        urls.add(url.pathname + url.search);
    }
    return await new Promise<boolean>((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = (e) => resolve(e.data === 'kept');
      worker.postMessage({ keep: [...urls] }, [channel.port2]);
      setTimeout(() => resolve(false), 20_000);
    });
  } catch {
    return false;
  }
}
