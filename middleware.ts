import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ✅ Never intercept API routes (sync depends on these)
  if (pathname.startsWith("/api")) return NextResponse.next();

  // ✅ Never intercept Next assets
  if (pathname.startsWith("/_next") || pathname === "/favicon.ico") {
    return NextResponse.next();
  }

  // ✅ Let the app router handle redirects/auth
  // (your src/app/page.tsx and login page logic should do / -> /login and session checks)
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};