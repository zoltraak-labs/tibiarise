import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";

// Singleton pattern para evitar múltiplas conexões em dev
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Connections this process may hold. Serverless instances (Vercel) each get
 * their own pool and nothing pools in front of Postgres, so they default to a
 * few; the long-lived cron service keeps 10. DATABASE_POOL_MAX overrides both.
 */
export function resolvePoolMax(env: NodeJS.ProcessEnv = process.env): number {
  const configured = Number.parseInt(env.DATABASE_POOL_MAX ?? "", 10);
  if (Number.isInteger(configured) && configured > 0) return configured;
  return env.VERCEL ? 3 : 10;
}

function createPrismaClient(): PrismaClient {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: resolvePoolMax(),
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
  });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

// Re-export tipos gerados pelo Prisma para uso em outros packages
export * from "@prisma/client";
export * from "./character-level";
export * from "./companion-live";
export * from "./world-ranking";
export type { PrismaClient };
