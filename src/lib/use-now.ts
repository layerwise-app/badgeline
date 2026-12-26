import { useEffect, useState, useSyncExternalStore } from 'react';

/** The current time, from the server first and then ticking. */
export function useNow(server: number, every = 15_000) {
  const [now, setNow] = useState(server);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, every);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [every]);
  return now;
}

const never = () => () => {};
/** False on the server and in the first render, then true. */
export const useMounted = () =>
  useSyncExternalStore(never, () => true, () => false);

/** The visitor's own time zone, once the browser has told it. */
export const useVisitorZone = () =>
  useSyncExternalStore(
    never,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null
  );
