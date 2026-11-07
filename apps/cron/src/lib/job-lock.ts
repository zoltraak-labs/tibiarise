import { Client } from "pg";
import type { JobLock } from "./runner";

type LockClient = {
  connect(): Promise<unknown>;
  query(
    text: string,
    values: unknown[],
  ): Promise<{ rows: { locked?: boolean }[] }>;
  end(): Promise<void>;
};

/**
 * Postgres session advisory lock per job. It lives on its own connection, not
 * the Prisma pool, so it is held for exactly as long as the job runs and is
 * dropped by Postgres if the process dies.
 */
export function createAdvisoryJobLock(
  connectionString = process.env.DATABASE_URL,
  createClient: () => LockClient = () => new Client({ connectionString }),
): JobLock {
  return async (job) => {
    const client = createClient();
    await client.connect();
    try {
      const { rows } = await client.query(
        "SELECT pg_try_advisory_lock(hashtext('tibiarise:' || $1)) AS locked",
        [job],
      );
      if (!rows[0]?.locked) {
        await client.end();
        return null;
      }
    } catch (error) {
      await client.end().catch(() => undefined);
      throw error;
    }
    return async () => {
      try {
        await client.query(
          "SELECT pg_advisory_unlock(hashtext('tibiarise:' || $1))",
          [job],
        );
      } finally {
        await client.end();
      }
    };
  };
}
