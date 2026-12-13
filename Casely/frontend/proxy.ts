import { NextResponse, type NextRequest } from "next/server";

// Signed-out visitors go to the sign-in page. The cookie is only checked for
// presence here; the backend validates it on every API call.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = request.cookies.has("casely_session");
  const isAuthPage = pathname === "/login" || pathname === "/register";

  if (pathname === "/") {
    return NextResponse.redirect(new URL(signedIn ? "/cases" : "/login", request.url));
  }
  if (!signedIn && !isAuthPage) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/|_next/|icon.svg|favicon.ico|robots.txt).*)"],
};
