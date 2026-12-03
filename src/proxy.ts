import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Optimistic route protection: signed-out visitors are redirected before the page loads.
 * Real authorisation happens in the backend, which validates the session on every API call.
 */
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has("ss_session") || request.cookies.has("ss_local");
  if (!hasSession) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/world/:path*", "/practice/:path*", "/leagues/:path*", "/projects/:path*", "/profile/:path*", "/calamities/:path*", "/mentor/:path*", "/avatar/:path*", "/onboarding/:path*", "/portfolio/:path*", "/missions/:path*", "/roadmap/:path*", "/interviews/:path*", "/battles/:path*", "/teams/:path*", "/skillproof", "/career-cards/:path*", "/admin/:path*", "/employer/:path*"],
};
