/**
 * Pure helpers for the central-auth sign-in redirect. No server-only imports so
 * this module stays unit-testable and safe to import anywhere; the `/login`
 * Route Handler reads the server env and passes the values in.
 */

/** Default landing when no (valid) return path is present. */
const DEFAULT_RETURN_PATH = "/dashboard";

/**
 * Coerce a caller-supplied return target to a safe, CP-internal relative path.
 * Rejects absolute URLs, protocol-relative (`//`), backslash tricks (`/\`), and
 * anything with a scheme/authority — the open-redirect guard (spec FR-015).
 */
export function sanitizeReturnPath(raw: string | null | undefined): string {
  if (!raw) return DEFAULT_RETURN_PATH;

  let value = raw.trim();
  if (value === "") return DEFAULT_RETURN_PATH;

  // Must be a path starting with a single "/". Reject "//", "/\", and "\".
  if (!value.startsWith("/")) return DEFAULT_RETURN_PATH;
  if (value.startsWith("//") || value.startsWith("/\\")) {
    return DEFAULT_RETURN_PATH;
  }

  // Reject any scheme/authority sneaking in (e.g. "/%2F", "/@evil", control chars).
  if (/[\x00-\x1f]/.test(value) || value.includes("\\")) {
    return DEFAULT_RETURN_PATH;
  }

  // Normalize encoded leading slashes that could resolve to "//".
  if (/^\/(%2f|%5c)/i.test(value)) return DEFAULT_RETURN_PATH;

  return value;
}

export interface SignInUrlParams {
  authBaseUrl: string;
  clientId: string;
  redirectUri: string;
}

/**
 * Build the auth. sign-in URL the browser is redirected to. `redirectUri` is a
 * fixed, backend-allow-listed value (never user-derived) — the return
 * destination is preserved separately in the CP's own cookie.
 */
export function buildAuthSignInUrl({
  authBaseUrl,
  clientId,
  redirectUri,
}: SignInUrlParams): string {
  const url = new URL(`${authBaseUrl.replace(/\/+$/, "")}/login`);
  url.searchParams.set("clientId", clientId);
  url.searchParams.set("redirectUri", redirectUri);
  return url.toString();
}
