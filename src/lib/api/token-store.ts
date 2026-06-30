/**
 * In-memory access-token store. The access JWT lives ONLY here (a module
 * variable) — never in localStorage/sessionStorage — so an XSS payload cannot
 * read it from storage, consistent with the backend keeping the refresh token
 * out of JS entirely (httpOnly cookie). A page reload wipes this; the silent
 * refresh on app start re-populates it from the surviving cookie.
 *
 * This is the synchronous source of truth the Axios interceptor reads. React
 * (AuthContext) mirrors it for rendering by subscribing to changes — so an
 * interceptor-driven refresh or clear stays in sync with the UI.
 */

type Listener = (token: string | null) => void;

let accessToken: string | null = null;
const listeners = new Set<Listener>();

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
  for (const listener of listeners) listener(token);
}

export function clearAccessToken(): void {
  setAccessToken(null);
}

/** Subscribe to token changes. Returns an unsubscribe function. */
export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
