import { NextResponse, type NextRequest } from "next/server";

import { buildAuthSignInUrl, sanitizeReturnPath } from "@/lib/auth/sign-in";
import { authBaseUrl, clientId, redirectUri } from "@/lib/server/env";

/**
 * Sign-in entry (replaces the old CP login page). There is no CP login form:
 * this handler stashes the sanitized internal return path in a short-lived,
 * first-party cookie and 302-redirects the browser to auth. for identity
 * confirmation. The `redirectUri` handed to auth. is the fixed, allow-listed
 * callback — never user-derived (open-redirect guard).
 */
export const dynamic = "force-dynamic";

const RETURN_COOKIE = "cp_post_login_redirect";

export function GET(request: NextRequest) {
  const returnPath = sanitizeReturnPath(
    request.nextUrl.searchParams.get("redirect"),
  );

  const target = buildAuthSignInUrl({
    authBaseUrl: authBaseUrl(),
    clientId: clientId(),
    redirectUri: redirectUri(),
  });

  const response = NextResponse.redirect(target);
  response.cookies.set({
    name: RETURN_COOKIE,
    value: returnPath,
    httpOnly: true,
    secure: true,
    // Lax (not Strict): the cookie must survive the cross-site top-level
    // navigation back from auth. Strict would drop it on the return hop.
    sameSite: "lax",
    path: "/",
    maxAge: 600, // ~10 minutes — just long enough to complete sign-in.
  });
  return response;
}
