import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isPublicPath } from "@/lib/auth/config";

/**
 * Quick gate: visitors without a session cookie go to /login (API calls get 401).
 * The real check (signed cookie) happens on the server for every page, action and download.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isPublicPath(pathname) || request.cookies.get(SESSION_COOKIE)?.value) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon\\.svg|apple-icon|manifest|favicon\\.ico|exercises/|foods/|emoji/|brand/|.*\\.(?:png|jpg|jpeg|svg|webp|woff2?)$).*)"],
};
