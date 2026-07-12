import { NextResponse, type NextRequest } from "next/server";

import { sanitizeReturnPath } from "@/lib/auth/sign-in";
import { REFRESH_COOKIE_NAME, exchangeCode } from "@/lib/server/auth-exchange";
import { webOrigin } from "@/lib/server/env";

/**
 * Consumer-side return hop from auth. Trades the single-use authorization code
 * for a CP-scoped `aud:"staff"` session (server-side BFF), then re-emits the
 * refresh token as a first-party, host-only cookie on cp. — the per-consumer
 * isolation boundary. The access token is intentionally NOT placed in the URL;
 * the app-boot silent refresh mints it from the freshly set cookie.
 */
export const dynamic = "force-dynamic";

const RETURN_COOKIE = "cp_post_login_redirect";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const base = webOrigin();
  if (!code) {
    return NextResponse.redirect(new URL("/login", base));
  }

  const result = await exchangeCode(code);

  if (!result.ok) {
    // Staff gate denied (no teamRank) → dedicated "no access" screen.
    // Everything else (bad/expired code, misconfigured client, transport) →
    // restart the sign-in flow rather than leave a broken session behind.
    const destination = result.reason === "staff_gate" ? "/no-access" : "/login";
    const response = NextResponse.redirect(new URL(destination, base));
    response.cookies.delete(RETURN_COOKIE);
    return response;
  }

  const returnPath = sanitizeReturnPath(
    request.cookies.get(RETURN_COOKIE)?.value,
  );

  const response = NextResponse.redirect(new URL(returnPath, base));
  response.cookies.set({
    name: REFRESH_COOKIE_NAME,
    value: result.refreshValue,
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    // Host-only (NO domain attribute) + scoped path: the cookie is exactly
    // cp.-scoped, never domain-wide on .xenoria — isolation from auth./casino.
    path: "/api/web-auth/session",
    expires: new Date(result.refreshExpiresAtEpochMilli),
  });
  response.cookies.delete(RETURN_COOKIE);
  return response;
}
