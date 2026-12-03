import { NextRequest, NextResponse } from "next/server";
import { ADMIN_KEY_COOKIE } from "@/lib/backend";

export function proxy(req: NextRequest) {
  const hasKey = req.cookies.has(ADMIN_KEY_COOKIE);

  if (!hasKey && req.nextUrl.pathname !== "/login") {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if (hasKey && req.nextUrl.pathname === "/login") {
    return NextResponse.redirect(new URL("/", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
