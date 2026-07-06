/**
 * Client-side "recently viewed players" list, persisted in localStorage. Purely a
 * UX convenience — no backend involved. Follows the same subscriber pattern as the
 * economy caches so a useSyncExternalStore hook can re-render on change.
 *
 * The snapshot reference is kept stable between writes (React's getSnapshot must
 * not return a fresh array each call), and a frozen EMPTY is used for SSR.
 */

const STORAGE_KEY = "mc:recent-players";
const MAX_ENTRIES = 8;

export interface RecentPlayer {
  uuid: string;
  name: string;
  /** Epoch millis of the last view — newest first. */
  at: number;
}

const EMPTY: readonly RecentPlayer[] = Object.freeze([]);
const subscribers = new Set<() => void>();

/** Cached snapshot; null until first read, then a stable reference until a write. */
let cache: RecentPlayer[] | null = null;

function isRecentPlayer(value: unknown): value is RecentPlayer {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as RecentPlayer).uuid === "string" &&
    typeof (value as RecentPlayer).name === "string" &&
    typeof (value as RecentPlayer).at === "number"
  );
}

function read(): RecentPlayer[] {
  if (typeof window === "undefined") return EMPTY as RecentPlayer[];
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cache = Array.isArray(parsed) ? parsed.filter(isRecentPlayer) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function persist(next: RecentPlayer[]): void {
  cache = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // storage unavailable / quota — keep the in-memory cache, ignore.
  }
  subscribers.forEach((cb) => cb());
}

/** Record a player view: moves it to the front (dedup by uuid), capped at MAX_ENTRIES. */
export function rememberPlayer(player: { uuid: string; name: string }): void {
  if (typeof window === "undefined") return;
  const rest = read().filter((r) => r.uuid !== player.uuid);
  persist(
    [{ uuid: player.uuid, name: player.name, at: Date.now() }, ...rest].slice(
      0,
      MAX_ENTRIES,
    ),
  );
}

/** Drop a single player from the list (e.g. a per-chip remove action). */
export function forgetPlayer(uuid: string): void {
  if (typeof window === "undefined") return;
  persist(read().filter((r) => r.uuid !== uuid));
}

/** Clear the whole list. */
export function clearRecentPlayers(): void {
  if (typeof window === "undefined") return;
  persist([]);
}

export function subscribeRecentPlayers(cb: () => void): () => void {
  subscribers.add(cb);
  return () => {
    subscribers.delete(cb);
  };
}

export function getRecentPlayersSnapshot(): RecentPlayer[] {
  return read();
}

export function getRecentPlayersServerSnapshot(): RecentPlayer[] {
  return EMPTY as RecentPlayer[];
}
