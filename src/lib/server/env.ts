import "server-only";

/**
 * Server-only auth configuration for the CP's backend-for-frontend (BFF).
 *
 * These values power the sign-in redirect to auth. and the server-to-server
 * authorization-code exchange. `CP_CLIENT_SECRET` in particular MUST never reach
 * the browser — importing `server-only` makes any accidental client import a
 * build-time error, and none of these names are `NEXT_PUBLIC_`-prefixed.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `[auth] Missing required server env var ${name}. Set it in .env.local (see .env.example).`,
    );
  }
  return value;
}

/** Origin the browser is redirected to for identity confirmation (auth. service). */
export function authBaseUrl(): string {
  return required("AUTH_BASE_URL").replace(/\/+$/, "");
}

/** Backend origin the BFF calls server-to-server for the code->token exchange. */
export function backendOrigin(): string {
  return required("CP_BACKEND_ORIGIN").replace(/\/+$/, "");
}

/** Static consumer-registry client id for the CP (audience `staff`, scope `cp`). */
export function clientId(): string {
  return required("CP_CLIENT_ID");
}

/** Static consumer-registry client secret. Server-only — never bundled. */
export function clientSecret(): string {
  return required("CP_CLIENT_SECRET");
}

/** Allow-listed callback URI the CP hands to auth. (must match the backend allowlist). */
export function redirectUri(): string {
  return required("CP_REDIRECT_URI");
}

/**
 * CP's own PUBLIC origin (scheme + host), derived from the configured callback
 * URI. Use this as the base for browser-facing redirects instead of the
 * incoming request URL, which — behind the Caddy reverse proxy — resolves to the
 * internal upstream (e.g. http://localhost:3001) and would leak that origin.
 */
export function webOrigin(): string {
  return new URL(redirectUri()).origin;
}
