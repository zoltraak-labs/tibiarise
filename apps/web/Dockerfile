# Production image for @tibiarise/web, built by Coolify from the repo root:
#   docker build -f apps/web/Dockerfile .
#
# Build-time env (Coolify "Build Variable"):
#   DATABASE_URL         pages with `revalidate` prerender during `next build`,
#                        and migrations run before the build, as on Vercel.
#   NEXT_PUBLIC_*        inlined into the client bundle at build time.
#   SKIP_DB_MIGRATE=1    optional, builds without running migrations.
#
# Runtime env (besides the app secrets):
#   AUTH_URL=https://tibiarise.app   the public origin. The standalone server
#                        sees itself as 0.0.0.0:3000, and Auth.js builds OAuth
#                        callback URLs from it. The auth route also falls back
#                        to the proxy headers (src/lib/auth-origin.ts).
#   AUTH_TRUST_HOST=true off Vercel, Auth.js only trusts the host when told.

FROM node:24-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1
# sharp and Prisma need these on musl.
RUN apk add --no-cache libc6-compat openssl

# --- builder -----------------------------------------------------------------
FROM base AS builder
WORKDIR /app

COPY package.json package-lock.json turbo.json ./
COPY packages/database ./packages/database
COPY packages/shared ./packages/shared
COPY packages/ui ./packages/ui
COPY apps/web ./apps/web

# Build tooling lives in devDependencies. Coolify may pass NODE_ENV=production
# as a build arg, so ask for dev deps explicitly.
RUN npm ci --include=dev

ARG DATABASE_URL
ARG SKIP_DB_MIGRATE
ARG SOURCE_COMMIT
ARG NEXT_PUBLIC_POSTHOG_KEY
ARG NEXT_PUBLIC_POSTHOG_HOST
ARG NEXT_PUBLIC_COMPANION_DOWNLOAD_URL
ENV NEXT_PUBLIC_POSTHOG_KEY=$NEXT_PUBLIC_POSTHOG_KEY \
    NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST \
    NEXT_PUBLIC_COMPANION_DOWNLOAD_URL=$NEXT_PUBLIC_COMPANION_DOWNLOAD_URL \
    SOURCE_COMMIT=$SOURCE_COMMIT

RUN npm run db:generate
RUN if [ -z "$SKIP_DB_MIGRATE" ]; then npm run db:migrate; fi

# Same build as Vercel ran, without the copy-public step it needed.
RUN NODE_ENV=production npx turbo run build --filter=@tibiarise/web

# --- runner ------------------------------------------------------------------
FROM base AS runner
WORKDIR /app

ARG SOURCE_COMMIT
ENV SOURCE_COMMIT=$SOURCE_COMMIT \
    NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs

# Standalone output keeps the monorepo layout: apps/web/server.js.
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
# public/ includes sw.js, which serwist writes after `next build`.
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1

CMD ["node", "apps/web/server.js"]
