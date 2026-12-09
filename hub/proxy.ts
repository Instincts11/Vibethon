import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = new Set(["/", "/login", "/register"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    PUBLIC_PATHS.has(pathname) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get("fintwin.access_token")?.value;
  if (token) return NextResponse.next();

  // Redirect only real page loads. In-app navigations and prefetches are
  // fetches (`Sec-Fetch-Dest: empty`); the router caches a prefetched redirect,
  // so redirecting one made before sign-in would send the user to /login right
  // after signing in. (Next strips the `rsc` header before the proxy runs, so
  // the browser's fetch metadata is the reliable signal.) `RequireAuth` still
  // guards these pages in the browser, and every API call needs a valid token.
  const dest = request.headers.get("sec-fetch-dest");
  if (dest && dest !== "document") return NextResponse.next();

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
