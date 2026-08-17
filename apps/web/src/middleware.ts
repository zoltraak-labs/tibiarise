import { type NextRequest, NextResponse } from "next/server";
import NextAuth from "next-auth";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

// Middleware runs on the Edge runtime, so it must not import the database-backed
// provider callbacks from auth.ts. JWT session verification only needs the secret.
const { auth } = NextAuth({
  providers: [],
  secret: process.env.NEXTAUTH_SECRET,
});

const PROTECTED_ROUTES = ["/dashboard", "/settings"];

export default async function middleware(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
  const isProtected = PROTECTED_ROUTES.some((route) =>
    request.nextUrl.pathname.includes(route),
  );

  if (isProtected) {
    const session = await auth();
    if (!session) {
      return NextResponse.redirect(
        new URL("/?loginRequired=true", request.url),
      );
    }
  }

  const defaultLocale = request.headers.get("x-your-custom-locale") || "en";
  const handleI18nRouting = createMiddleware(routing);
  const response = handleI18nRouting(request);
  response.headers.set("x-your-custom-locale", defaultLocale);
  response.headers.set("x-request-id", requestId);

  return response;
}

export const config = {
  // Match only internationalized pathnames explicitly
  matcher: [
    "/",
    "/(pt|en|es)/:path*",
    "/dashboard/:path*",
    "/tools/:path*",
    "/character/:path*",
    "/party/:path*",
    "/world/:path*",
    "/privacy",
    "/terms",
    "/support",
  ],
};
