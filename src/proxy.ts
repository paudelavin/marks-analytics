import { NextResponse, type NextRequest } from "next/server";

// Optimistic check only: no cookie means no session, so go to the login page.
// The real permission checks run on the server in every page and action.
const PROTECTED = ["/superadmin", "/school", "/teacher", "/student", "/account"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const needsLogin = PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (needsLogin && !request.cookies.has("mba_session")) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  // Lets server pages know their own address, for the activity log.
  const headers = new Headers(request.headers);
  headers.set("x-pathname", pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
