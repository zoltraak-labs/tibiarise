import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const nextConfig = {
  // output: "standalone",
  // Vercel Preview Comments patch the generated HTML during deployment.
  // Immutable static assets cannot be patched, so keep them disabled until
  // the platform supports both features together.
  supportsImmutableAssets: false,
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

export default withNextIntl(nextConfig);
