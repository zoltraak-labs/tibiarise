import { withSentryConfig } from "@sentry/nextjs";
import createNextIntlPlugin from "next-intl/plugin";
import { hasSourceMapCredentials } from "./src/lib/sentry-config.ts";

const withNextIntl = createNextIntlPlugin();

const nextConfig = {
  // output: "standalone",
  transpilePackages: [
    "@tibiarise/database",
    "@tibiarise/shared",
    "@tibiarise/ui",
  ],
  typescript: {
    ignoreBuildErrors: true,
  },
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
};

const configuredNext = withNextIntl(nextConfig);

export default hasSourceMapCredentials()
  ? withSentryConfig(configuredNext, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      widenClientFileUpload: true,
      tunnelRoute: "/monitoring",
      silent: !process.env.CI,
      webpack: {
        treeshake: { removeDebugLogging: true },
      },
      sourcemaps: { deleteSourcemapsAfterUpload: true },
    })
  : configuredNext;
