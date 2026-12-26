import {
  findByCode,
  codeFrom,
  judge,
  winners,
  type DoorCheckIn,
  type DoorList,
  type DoorPerson,
  type Scan,
  type Verdict
} from './door';

export type DoorSource = {
  load: (list: string) => Promise<DoorList | null>;
  sync: (
    list: string,
    scans: Scan[]
  ) => Promise<{ at: number; stored: string[]; checkIns: Record<string, DoorCheckIn> } | null>;
};
export type DoorKeep = {
  get: (key: string) => string | null;
  set: (key: string, value: string) => void;
  remove: (key: string) => void;
};
/** Someone whom another door let in first, as this phone learned later. */
export type Double = { scan: string; name: string; first: DoorCheckIn };

export type DoorState = {
  list: DoorList | null;
  door: string;
  /** Scans of this phone on this list, newest last. */
  mine: Scan[];
  /** Ids of scans the server hasn't confirmed. */
  waiting: string[];
  doubles: Double[];
  online: boolean;
  /** The server said no: the person has to sign in again. */
  signedOut: boolean;
  syncedAt: number | null;
};

/**
 * The door's memory. Every scan is judged and stored on the phone first, so
 * nothing waits for a network, and is sent when there is one.
 */
export function createDoor(
  source: DoorSource,
  keep: DoorKeep,
  now: () => number = Date.now,
  newId: () => string = () => crypto.randomUUID()
) {
  let state: DoorState = {
    list: null,
    door: '',
    mine: [],
    waiting: [],
    doubles: [],
    online: true,
    signedOut: false,
    syncedAt: null
  };
  const listeners = new Set<() => void>();
  // How far the server's clock is ahead of this phone.
  let offset = Number(keep.get('offset') ?? 0) || 0;
  const told = new Set<string>();
  let busy = false;

  const read = <T>(key: string, other: T): T => {
    try {
      return (JSON.parse(keep.get(key) ?? 'null') as T) ?? other;
    } catch {
      return other;
    }
  };
  const set = (more: Partial<DoorState>) => {
    state = { ...state, ...more };
    listeners.forEach((l) => l());
  };
  const save = () => {
    if (!state.list) return;
    const { list } = state.list;
    keep.set(`list:${list}`, JSON.stringify(state.list));
    keep.set(`mine:${list}`, JSON.stringify(state.mine));
    keep.set(`waiting:${list}`, JSON.stringify(state.waiting));
  };
  const clockTick = (at: number) => {
    offset = at - now();
    keep.set('offset', String(offset));
  };

  /** The server's view with this phone's own scans laid over it. */
  const checkIns = (): Record<string, DoorCheckIn> => {
    const undone = new Set(state.mine.filter((s) => s.undone).map((s) => s.id));
    const theirs = Object.entries(state.list?.checkIns ?? {})
      .filter(([, c]) => !undone.has(c.scan))
      .map(([registrationId, c]) => ({
        id: c.scan,
        registrationId,
        door: c.door,
        scannedAt: c.at,
        undone: false
      }));
    const known = new Set(theirs.map((t) => t.id));
    return winners([...theirs, ...state.mine.filter((s) => !known.has(s.id))]);
  };

  const failed = (error: unknown) =>
    set(
      (error as { signedOut?: boolean })?.signedOut
        ? { signedOut: true, online: true }
        : { online: false }
    );

  const door = {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    checkIns,

    /** Opens a list from the phone at once, then asks the server for news. */
    async open(list: string, name: string) {
      const stored = read<DoorList | null>(`list:${list}`, null);
      keep.set('last', JSON.stringify({ list, door: name }));
      set({
        list: stored,
        door: name,
        mine: read<Scan[]>(`mine:${list}`, []),
        waiting: read<string[]>(`waiting:${list}`, []),
        doubles: []
      });
      told.clear();
      read<string[]>(`told:${list}`, []).forEach((id) => told.add(id));
      // With a stored copy the door is open now, and the news comes later.
      if (stored) void door.refresh(list);
      else await door.refresh(list);
      return !!state.list;
    },
    async refresh(list = state.list?.list ?? '') {
      try {
        const fresh = await source.load(list);
        if (!fresh) return;
        if (state.list && state.list.list !== list) return;
        clockTick(fresh.at);
        set({ list: fresh, online: true, signedOut: false, syncedAt: now() });
        save();
        door.compare();
      } catch (error) {
        failed(error);
      }
    },

    /** Judges a code and stores the check-in, all without a network. */
    scan(text: string): Verdict {
      const person = state.list
        ? findByCode(state.list.people, codeFrom(text))
        : undefined;
      return door.enter(person);
    },
    enter(person: DoorPerson | undefined): Verdict {
      const list = state.list;
      if (!list) return { result: 'unknown' };
      const verdict = judge({ list: list.list, checkIns: checkIns() }, person);
      if (verdict.result !== 'welcome') return verdict;
      const scan: Scan = {
        id: newId(),
        registrationId: verdict.person.id,
        list: list.list,
        door: state.door,
        scannedAt: now() + offset,
        undone: false
      };
      set({ mine: [...state.mine, scan], waiting: [...state.waiting, scan.id] });
      save();
      return verdict;
    },
    /** Takes back the last scan of this phone that still counts, or that of 1 person. */
    undo(person?: string) {
      const last = state.mine.findLast((s) => !s.undone && (!person || s.registrationId === person));
      if (!last) return null;
      set({
        mine: state.mine.map((s) => (s === last ? { ...s, undone: true } : s)),
        waiting: [...new Set([...state.waiting, last.id])]
      });
      save();
      return state.list?.people.find((p) => p.id === last.registrationId) ?? null;
    },

    /** Sends what waits, and learns what the other doors did. */
    async sync() {
      const list = state.list;
      if (!list || busy) return;
      busy = true;
      try {
        const sending = state.mine.filter((s) => state.waiting.includes(s.id)).slice(0, 400);
        const answer = await source.sync(list.list, sending);
        if (!answer || state.list?.list !== list.list) return;
        clockTick(answer.at);
        // An undo pressed while this was on its way still has to go out.
        const same = new Set(
          sending
            .filter((s) => state.mine.find((m) => m.id === s.id)?.undone === s.undone)
            .map((s) => s.id)
        );
        set({
          list: { ...state.list, checkIns: answer.checkIns },
          waiting: state.waiting.filter((id) => !same.has(id)),
          online: true,
          signedOut: false,
          syncedAt: now()
        });
        save();
        door.compare();
      } catch (error) {
        failed(error);
      } finally {
        busy = false;
      }
    },
    /** Finds people this phone let in who had used the ticket before. */
    compare() {
      const list = state.list;
      if (!list) return;
      const more: Double[] = [];
      for (const s of state.mine) {
        if (s.undone || state.waiting.includes(s.id) || told.has(s.id)) continue;
        const first = list.checkIns[s.registrationId];
        if (!first || first.scan === s.id) continue;
        told.add(s.id);
        more.push({
          scan: s.id,
          name: list.people.find((p) => p.id === s.registrationId)?.name ?? '',
          first
        });
      }
      if (more.length) set({ doubles: [...more, ...state.doubles] });
    },
    dismiss(scan: string) {
      const list = state.list?.list ?? '';
      keep.set(`told:${list}`, JSON.stringify([...read<string[]>(`told:${list}`, []), scan]));
      set({ doubles: state.doubles.filter((d) => d.scan !== scan) });
    },
    last: () => read<{ list: string; door: string } | null>('last', null),
    close: () => set({ list: null, mine: [], waiting: [], doubles: [] })
  };
  return door;
}
export type Door = ReturnType<typeof createDoor>;

const PREFIX = 'badgeline-door:';
/** Keeps the door's lists in this browser. */
export const browserKeep: DoorKeep = {
  get: (key) => localStorage.getItem(PREFIX + key),
  set: (key, value) => {
    try {
      localStorage.setItem(PREFIX + key, value);
    } catch {
      // A full phone still checks people in; it only forgets after a reload.
    }
  },
  remove: (key) => localStorage.removeItem(PREFIX + key)
};
/** Removes every name from this phone. */
export function forgetDoor() {
  for (const key of Object.keys(localStorage))
    if (key.startsWith(PREFIX)) localStorage.removeItem(key);
}
/** Scans on this phone that no server has seen. */
export const unsent = () =>
  Object.keys(localStorage)
    .filter((k) => k.startsWith(`${PREFIX}waiting:`))
    .reduce((n, k) => n + (JSON.parse(localStorage.getItem(k) ?? '[]') as string[]).length, 0);

export const memoryKeep = (): DoorKeep => {
  const map = new Map<string, string>();
  return {
    get: (k) => map.get(k) ?? null,
    set: (k, v) => void map.set(k, v),
    remove: (k) => void map.delete(k)
  };
};
