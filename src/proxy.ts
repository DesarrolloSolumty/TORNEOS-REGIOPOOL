import { NextResponse, type NextRequest } from "next/server";
import { adminCookie, adminCookieValue, adminGateEnabled, cookieMatches, isPublicPath } from "@/lib/admin";

export async function proxy(request: NextRequest) {
  if (!adminGateEnabled() || isPublicPath(request.nextUrl.pathname)) return NextResponse.next();
  if (!process.env.ADMIN_PIN?.trim()) {
    const url = request.nextUrl.clone();
    url.pathname = "/acceso";
    url.searchParams.set("error", "falta");
    return NextResponse.redirect(url);
  }
  const expected = await adminCookieValue();
  if (cookieMatches(request.cookies.get(adminCookie)?.value, expected)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/acceso";
  url.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
