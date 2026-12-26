/** How long a code has to be out of sight before it counts again. */
export const AWAY = 2500;
/** A result stays on the screen at least this long. */
export const LEAST = 1500;
/** A welcome clears by itself after this long. */
export const WELCOME = 2200;

/**
 * Lets a code through 1 time for as long as it stays in view. A shaky hand, a
 * missed frame, or a second code next to it doesn't make it count again.
 */
export function scanGate(away = AWAY) {
  const seen = new Map<string, number>();
  return (code: string, now: number) => {
    for (const [c, at] of seen) if (now - at > away) seen.delete(c);
    const fresh = !seen.has(code);
    seen.set(code, now);
    return fresh;
  };
}

/**
 * Shows results 1 after the other. The next one takes the screen by itself,
 * but never before the open one was up for 1.5 seconds. Without a next one, a
 * result stays until someone acts, unless `clears` gives it a time.
 */
export function resultLine<T>(
  show: (item: T | null) => void,
  clears: (item: T) => number | null
) {
  let open: { item: T; at: number; followed: boolean } | null = null;
  let line: T[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  const plan = () => {
    clearTimeout(timer);
    if (!open) return;
    const stay = line.length ? LEAST : clears(open.item);
    if (stay !== null) timer = setTimeout(next, Math.max(0, open.at + stay - Date.now()));
  };
  const put = (item: T | undefined, followed: boolean) => {
    open = item === undefined ? null : { item, at: Date.now(), followed };
    show(item ?? null);
    plan();
  };
  const next = () => put(line.shift(), true);

  return {
    add(item: T) {
      if (!open) return put(item, false);
      line.push(item);
      plan();
    },
    /** A tap on Next. A tap meant for the result before doesn't count. */
    next() {
      if (open?.followed && Date.now() - open.at < 400) return;
      next();
    },
    stop() {
      clearTimeout(timer);
      open = null;
      line = [];
    }
  };
}
