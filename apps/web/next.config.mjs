import path from "node:path";
import { fileURLToPath } from "node:url";
import createNextIntlPlugin from "next-intl/plugin";

const repoRoot = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

const withNextIntl = createNextIntlPlugin();

const nextConfig = {
  // Self-hosted on Coolify: a standalone server.js plus traced node_modules.
  // Trace from the repo root so the workspace packages are included.
  output: "standalone",
  outputFileTracingRoot: repoRoot,
  // Vercel Preview Comments patch the generated HTML during deployment.
  // Immutable static assets cannot be patched, so keep them disabled until
  // the platform supports both features together.
  supportsImmutableAssets: false,
  // Self-hosted ISR stays in a bounded in-memory LRU. On disk it would grow
  // with every character page crawled (~450K URLs) and fill the VPS.
  cacheMaxMemorySize: 256 * 1024 * 1024,
  experimental: {
    isrFlushToDisk: false,
    // Barrel packages: keep only the icons and helpers a route imports.
    optimizePackageImports: [
      "@phosphor-icons/react",
      "date-fns",
      "recharts",
      "framer-motion",
    ],
    // Off until the Turbopack build cache stops mixing stale CSS: Vercel
    // restores .next/cache between deploys, and a cached chunk brought back
    // the old dark palette after the redesign shipped (Oct 2026).
    turbopackFileSystemCacheForBuild: false,
  },
  transpilePackages: [
    "@tibiarise/database",
    "@tibiarise/shared",
    "@tibiarise/ui",
  ],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.tibiawiki.com.br",
        port: "",
        pathname: "/images/**",
      },
      {
        protocol: "https",
        hostname: "static.tibia.com",
        port: "",
      },
    ],
  },
  // PostHog reverse proxy: first-party path so ad blockers do not drop events.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: "https://us-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/:path*",
        destination: "https://us.i.posthog.com/:path*",
      },
    ];
  },
  async headers() {
    return [
      {
        // The worker is generated after `next build`; never let a CDN or the
        // browser keep an old copy, or clients cannot pick up updates.
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
