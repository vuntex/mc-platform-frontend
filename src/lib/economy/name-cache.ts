/**
 * Player UUID -> name cache for the economy surface.
 *
 * SSE frames carry only a `playerUuid` (no name), and re-fetching a name per
 * frame would be wasteful (FR-016). We seed this cache from the `playerName`
 * fields that history/detail responses already carry, then resolve stream frames
 * against it. Unknown UUIDs fall back to a shortened UUID (the "missing
 * playerName" edge case) — there is no uuid->name endpoint in this slice.
 *
 * Module-level singleton with a subscribe hook so React views re-render when new
 * names are learned.
 */

const names = new Map<string, string>();
const listeners = new Set<() => void>();
let version = 0;

function notify(): void {
  version += 1;
  for (const listener of listeners) listener();
}

/** Monotonic version, bumped on every cache change — for useSyncExternalStore. */
export function getNameVersion(): number {
  return version;
}

/** Remember a single UUID -> name mapping (ignores null/blank names). */
export function rememberName(uuid: string, name: string | null): void {
  if (!name) return;
  if (names.get(uuid) === name) return;
  names.set(uuid, name);
  notify();
}

/** Bulk-seed from any records that carry a uuid + (nullable) name. */
export function rememberNames(
  entries: ReadonlyArray<{
    playerUuid: string;
    playerName: string | null;
    counterpartyUuid?: string | null;
  }>,
): void {
  let changed = false;
  for (const e of entries) {
    if (e.playerName && names.get(e.playerUuid) !== e.playerName) {
      names.set(e.playerUuid, e.playerName);
      changed = true;
    }
  }
  if (changed) notify();
}

/** The cached name for a UUID, or undefined if unknown. */
export function getCachedName(uuid: string): string | undefined {
  return names.get(uuid);
}

/** Shorten a UUID for display fallback, e.g. "f7c1a3e2…0001". */
export function shortenUuid(uuid: string): string {
  if (uuid.length <= 13) return uuid;
  return `${uuid.slice(0, 8)}…${uuid.slice(-4)}`;
}

/** Cached name, or a shortened-UUID fallback — always safe to render. */
export function resolveDisplayName(uuid: string | null | undefined): string {
  if (!uuid) return "—";
  return names.get(uuid) ?? shortenUuid(uuid);
}

/** Subscribe to cache changes. Returns an unsubscribe function. */
export function subscribeNames(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Test-only reset. */
export function __resetNameCache(): void {
  names.clear();
  notify();
}
