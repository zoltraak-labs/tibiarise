import { type NextRequest, NextResponse } from "next/server";
import NextAuth from "next-auth";
import createMiddleware from "next-intl/middleware";
import { authConfig } from "@/auth.config";
import { isProtectedPath } from "@/lib/protected-routes";
import { routing } from "./i18n/routing";

// Edge runtime: build auth from the Node-free config only.
const { auth } = NextAuth(authConfig);

export default async function middleware(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
  const isProtected = isProtectedPath(
    request.nextUrl.pathname,
    routing.locales,
  );

  if (isProtected) {
    const session = await auth();
    if (!session) {
      // Send them to the login page in their language, keeping the original
      // destination so login returns them there; auth.action re-sanitizes it.
      const segment = request.nextUrl.pathname.split("/")[1];
      const locale = (routing.locales as readonly string[]).includes(segment)
        ? segment
        : routing.defaultLocale;
      const loginUrl = new URL(`/${locale}/login`, request.url);
      loginUrl.searchParams.set(
        "callbackUrl",
        `${request.nextUrl.pathname}${request.nextUrl.search}`,
      );
      return NextResponse.redirect(loginUrl);
    }
  }

  const defaultLocale = request.headers.get("x-your-custom-locale") || "en";
  const handleI18nRouting = createMiddleware(routing);
  let response = handleI18nRouting(request);

  // next-intl adds the missing locale prefix with a temporary 307, so Google
  // keeps indexing the unprefixed URL (e.g. /tools/loot-split) next to the
  // canonical /en/... one. Deep links get a permanent 308 so ranking signals
  // consolidate; the bare "/" keeps the 307 because its target follows the
  // visitor's language.
  const location = response.headers.get("location");
  if (response.status === 307 && location && request.nextUrl.pathname !== "/") {
    const permanent = NextResponse.redirect(
      new URL(location, request.url),
      308,
    );
    response.headers.forEach((value: string, key: string) => {
      if (key !== "location") permanent.headers.set(key, value);
    });
    response = permanent;
  }

  response.headers.set("x-your-custom-locale", defaultLocale);
  response.headers.set("x-request-id", requestId);

  return response;
}

export const config = {
  // Match only internationalized pathnames explicitly
  matcher: [
    "/",
    "/(pt|en|es|pl)/:path*",
    "/dashboard/:path*",
    "/tools/:path*",
    "/character/:path*",
    "/party/:path*",
    "/world/:path*",
    "/companion",
    "/streamers",
    "/streamers/:path*",
    // Withdrawn policy page: prefix the locale so /code-signing 404s in-app.
    "/code-signing",
    "/privacy",
    "/terms",
    "/support",
    "/retrospectibia",
  ],
};
