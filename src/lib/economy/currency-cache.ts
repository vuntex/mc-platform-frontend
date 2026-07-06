/**
 * Currency-metadata cache (code -> { decimalPlaces, symbol, displayName }).
 *
 * Why this exists: history entries (EconomyEventEntry) carry only `currencyCode`
 * — NOT `decimalPlaces`/`symbol` — while balances and transaction-detail
 * responses do. To format history amounts at the correct precision we cache the
 * metadata from wherever it is available and resolve rows against it.
 *
 * Fallback for an as-yet-unseen currency: `decimalPlaces: 0` (the common case in
 * the ECO_API examples) and the code as its own label. Seeding a balances/detail
 * view corrects it. There is no dedicated currencies endpoint in this slice.
 */

export interface CurrencyMeta {
  currencyCode: string;
  displayName: string;
  symbol: string | null;
  decimalPlaces: number;
}

const currencies = new Map<string, CurrencyMeta>();
const listeners = new Set<() => void>();
let version = 0;

function notify(): void {
  version += 1;
  for (const listener of listeners) listener();
}

export function getCurrencyVersion(): number {
  return version;
}

export function rememberCurrency(meta: CurrencyMeta): void {
  const existing = currencies.get(meta.currencyCode);
  if (
    existing &&
    existing.decimalPlaces === meta.decimalPlaces &&
    existing.symbol === meta.symbol &&
    existing.displayName === meta.displayName
  ) {
    return;
  }
  currencies.set(meta.currencyCode, meta);
  notify();
}

export function rememberCurrencies(metas: ReadonlyArray<CurrencyMeta>): void {
  let changed = false;
  for (const m of metas) {
    const existing = currencies.get(m.currencyCode);
    if (
      !existing ||
      existing.decimalPlaces !== m.decimalPlaces ||
      existing.symbol !== m.symbol ||
      existing.displayName !== m.displayName
    ) {
      currencies.set(m.currencyCode, m);
      changed = true;
    }
  }
  if (changed) notify();
}

/** Metadata for a currency code, or a sensible default (0 decimals, code label). */
export function resolveCurrency(code: string): CurrencyMeta {
  return (
    currencies.get(code) ?? {
      currencyCode: code,
      displayName: code,
      symbol: null,
      decimalPlaces: 0,
    }
  );
}

/** Known currency codes (e.g. to populate a filter Select). */
export function knownCurrencyCodes(): string[] {
  return [...currencies.keys()];
}

export function subscribeCurrencies(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Test-only reset. */
export function __resetCurrencyCache(): void {
  currencies.clear();
  notify();
}
