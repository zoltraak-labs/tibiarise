import { NextRequest } from "next/server";
import { handlers } from "@/auth";
import { publicAuthUrl } from "@/lib/auth-origin";

// Self-hosted, request.url carries the container address (0.0.0.0:3000), so
// hand Auth.js the URL the browser actually used. See lib/auth-origin.ts.
function withPublicOrigin(request: NextRequest): NextRequest {
  const url = publicAuthUrl(request.url, request.headers, {
    AUTH_URL: process.env.AUTH_URL,
    NEXTAUTH_URL: process.env.NEXTAUTH_URL,
  });
  return url ? new NextRequest(url, request) : request;
}

export const GET = (request: NextRequest) =>
  handlers.GET(withPublicOrigin(request));
export const POST = (request: NextRequest) =>
  handlers.POST(withPublicOrigin(request));
