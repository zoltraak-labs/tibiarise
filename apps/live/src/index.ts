import "dotenv/config";
import { createCompanionLiveStore, prisma } from "@tibiarise/database";
import {
  createLiveHandlers,
  hashSecret,
  LIVE_RATE_LIMIT,
  readLivePace,
} from "@tibiarise/shared/companion-live";
import { createLimiter } from "./limit";
import { createLiveServer } from "./server";

/**
 * Party Live off Vercel: heartbeats and party reads are small, constant
 * traffic that costs an invocation each on serverless and almost nothing on
 * an always-on process. Needs DATABASE_URL and the site's AUTH_SECRET. The
 * site sends the apps here once its COMPANION_LIVE_URL points at this host.
 */
const store = createCompanionLiveStore(prisma);
const limiter = createLimiter(LIVE_RATE_LIMIT.limit, LIVE_RATE_LIMIT.windowMs);
const sweeper = setInterval(limiter.sweep, LIVE_RATE_LIMIT.windowMs);
sweeper.unref();

const handlers = createLiveHandlers({
  store,
  now: Date.now,
  pace: () => readLivePace(),
  authenticate: (token) => store.pairedDevice(hashSecret(token)),
  limit: limiter.allow,
});

const port = Number.parseInt(process.env.PORT ?? "3001", 10);
const server = createLiveServer(handlers).listen(port, () => {
  console.log(`[LIVE] Listening on ${port}`);
});

function shutdown() {
  server.close(() => {
    prisma.$disconnect().finally(() => process.exit(0));
  });
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
