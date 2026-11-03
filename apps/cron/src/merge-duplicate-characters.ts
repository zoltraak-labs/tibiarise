import "dotenv/config";
import type { PoolClient } from "pg";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const pool = new Pool({
  connectionString,
  max: 10,
  idleTimeoutMillis: 30000,
});

async function processOneBatch(client: PoolClient, batch: string[]) {
  await client.query("BEGIN");
  try {
    await client.query(
      `
      CREATE TEMP TABLE temp_survivor_map ON COMMIT DROP AS
      WITH ranked AS (
        SELECT
          id,
          name,
          lower(name) as lname,
          ROW_NUMBER() OVER (
            PARTITION BY lower(name)
            ORDER BY
              (CASE WHEN "userId" IS NOT NULL THEN 1 ELSE 0 END) DESC,
              (CASE WHEN verified = true THEN 1 ELSE 0 END) DESC,
              level DESC,
              experience DESC,
              "createdAt" ASC,
              id ASC
          ) as rn
        FROM "Character"
        WHERE lower(name) = ANY($1)
      ),
      survivors AS (
        SELECT lname, id as survivor_id, name as canonical_name
        FROM ranked
        WHERE rn = 1
      ),
      absorbed AS (
        SELECT lname, id as absorbed_id
        FROM ranked
        WHERE rn > 1
      )
      SELECT a.absorbed_id, s.survivor_id, s.canonical_name
      FROM absorbed a
      JOIN survivors s ON a.lname = s.lname;
    `,
      [batch],
    );

    await client.query("CREATE INDEX ON temp_survivor_map(absorbed_id);");
    await client.query("CREATE INDEX ON temp_survivor_map(survivor_id);");

    // 1. CharacterAchievement
    await client.query(`
      DELETE FROM "CharacterAchievement" ca
      USING temp_survivor_map m, "CharacterAchievement" s
      WHERE ca."characterId" = m.absorbed_id
        AND s."characterId" = m.survivor_id
        AND ca."badgeId" = s."badgeId";
    `);
    await client.query(`
      DELETE FROM "CharacterAchievement" ca
      USING (
        SELECT id,
               ROW_NUMBER() OVER (
                 PARTITION BY m.survivor_id, ca2."badgeId"
                 ORDER BY ca2."bestValue" DESC NULLS LAST, ca2."unlockedAt" ASC, ca2.id ASC
               ) as rn
        FROM "CharacterAchievement" ca2
        JOIN temp_survivor_map m ON ca2."characterId" = m.absorbed_id
      ) dups
      WHERE ca.id = dups.id AND dups.rn > 1;
    `);
    await client.query(`
      UPDATE "CharacterAchievement" ca
      SET "characterId" = m.survivor_id
      FROM temp_survivor_map m
      WHERE ca."characterId" = m.absorbed_id
        AND NOT EXISTS (
          SELECT 1 FROM "CharacterAchievement" s
          WHERE s."characterId" = m.survivor_id
            AND s."badgeId" = ca."badgeId"
        );
    `);
    await client.query(`
      DELETE FROM "CharacterAchievement" ca
      WHERE ca."characterId" IN (SELECT absorbed_id FROM temp_survivor_map);
    `);

    // 2. DailyExperience
    await client.query(`
      DELETE FROM "DailyExperience" de
      USING temp_survivor_map m, "DailyExperience" s
      WHERE de."characterId" = m.absorbed_id
        AND s."characterId" = m.survivor_id
        AND de."dateKey" IS NOT NULL
        AND s."dateKey" IS NOT NULL
        AND de."dateKey" = s."dateKey";
    `);
    await client.query(`
      DELETE FROM "DailyExperience" de
      USING (
        SELECT id,
               ROW_NUMBER() OVER (
                 PARTITION BY m.survivor_id, de2."dateKey"
                 ORDER BY de2."xpGained" DESC NULLS LAST, de2.id ASC
               ) as rn
        FROM "DailyExperience" de2
        JOIN temp_survivor_map m ON de2."characterId" = m.absorbed_id
        WHERE de2."dateKey" IS NOT NULL
      ) dups
      WHERE de.id = dups.id AND dups.rn > 1;
    `);
    await client.query(`
      DELETE FROM "DailyExperience" de
      USING temp_survivor_map m, "DailyExperience" s
      WHERE de."characterId" = m.absorbed_id
        AND s."characterId" = m.survivor_id
        AND de."dateKey" IS NULL
        AND s."dateKey" IS NULL
        AND de.date = s.date;
    `);
    await client.query(`
      DELETE FROM "DailyExperience" de
      USING (
        SELECT id,
               ROW_NUMBER() OVER (
                 PARTITION BY m.survivor_id, de2.date
                 ORDER BY de2."xpGained" DESC NULLS LAST, de2.id ASC
               ) as rn
        FROM "DailyExperience" de2
        JOIN temp_survivor_map m ON de2."characterId" = m.absorbed_id
        WHERE de2."dateKey" IS NULL
      ) dups
      WHERE de.id = dups.id AND dups.rn > 1;
    `);
    await client.query(`
      UPDATE "DailyExperience" de
      SET "characterId" = m.survivor_id
      FROM temp_survivor_map m
      WHERE de."characterId" = m.absorbed_id
        AND (
          de."dateKey" IS NULL
          OR NOT EXISTS (
            SELECT 1 FROM "DailyExperience" s
            WHERE s."characterId" = m.survivor_id
              AND s."dateKey" IS NOT NULL
              AND s."dateKey" = de."dateKey"
          )
        );
    `);
    await client.query(`
      DELETE FROM "DailyExperience" de
      WHERE de."characterId" IN (SELECT absorbed_id FROM temp_survivor_map);
    `);

    // 3. PartyMember
    await client.query(`
      UPDATE "PartyMember" pm
      SET "isLeader" = true
      FROM temp_survivor_map m, "PartyMember" s
      WHERE pm."characterId" = m.survivor_id
        AND s."characterId" = m.absorbed_id
        AND pm."partyId" = s."partyId"
        AND s."isLeader" = true;
    `);
    await client.query(`
      DELETE FROM "PartyMember" pm
      USING temp_survivor_map m, "PartyMember" s
      WHERE pm."characterId" = m.absorbed_id
        AND s."characterId" = m.survivor_id
        AND pm."partyId" = s."partyId";
    `);
    await client.query(`
      DELETE FROM "PartyMember" pm
      USING (
        SELECT id,
               ROW_NUMBER() OVER (
                 PARTITION BY m.survivor_id, pm2."partyId"
                 ORDER BY (CASE WHEN pm2."isLeader" THEN 1 ELSE 0 END) DESC, pm2.id ASC
               ) as rn
        FROM "PartyMember" pm2
        JOIN temp_survivor_map m ON pm2."characterId" = m.absorbed_id
      ) dups
      WHERE pm.id = dups.id AND dups.rn > 1;
    `);
    await client.query(`
      UPDATE "PartyMember" pm
      SET "characterId" = m.survivor_id
      FROM temp_survivor_map m
      WHERE pm."characterId" = m.absorbed_id
        AND NOT EXISTS (
          SELECT 1 FROM "PartyMember" s
          WHERE s."characterId" = m.survivor_id
            AND s."partyId" = pm."partyId"
        );
    `);
    await client.query(`
      DELETE FROM "PartyMember" pm
      WHERE pm."characterId" IN (SELECT absorbed_id FROM temp_survivor_map);
    `);

    // 4. ProfitEntry
    await client.query(`
      DELETE FROM "ProfitEntry" pe
      USING temp_survivor_map m, "ProfitEntry" s
      WHERE pe."characterId" = m.absorbed_id
        AND s."characterId" = m.survivor_id
        AND pe."sessionKey" IS NOT NULL
        AND s."sessionKey" IS NOT NULL
        AND pe."sessionKey" = s."sessionKey";
    `);
    await client.query(`
      DELETE FROM "ProfitEntry" pe
      USING (
        SELECT id,
               ROW_NUMBER() OVER (
                 PARTITION BY m.survivor_id, pe2."sessionKey"
                 ORDER BY pe2.id ASC
               ) as rn
        FROM "ProfitEntry" pe2
        JOIN temp_survivor_map m ON pe2."characterId" = m.absorbed_id
        WHERE pe2."sessionKey" IS NOT NULL
      ) dups
      WHERE pe.id = dups.id AND dups.rn > 1;
    `);
    await client.query(`
      UPDATE "ProfitEntry" pe
      SET "characterId" = m.survivor_id
      FROM temp_survivor_map m
      WHERE pe."characterId" = m.absorbed_id
        AND (
          pe."sessionKey" IS NULL
          OR NOT EXISTS (
            SELECT 1 FROM "ProfitEntry" s
            WHERE s."characterId" = m.survivor_id
              AND s."sessionKey" IS NOT NULL
              AND s."sessionKey" = pe."sessionKey"
          )
        );
    `);
    await client.query(`
      DELETE FROM "ProfitEntry" pe
      WHERE pe."characterId" IN (SELECT absorbed_id FROM temp_survivor_map);
    `);

    // 5. OverlayConfig
    await client.query(`
      UPDATE "OverlayConfig" oc
      SET "characterId" = m.survivor_id
      FROM temp_survivor_map m
      WHERE oc."characterId" = m.absorbed_id;
    `);

    // 6. CharacterImage
    await client.query(`
      DELETE FROM "CharacterImage" ci
      USING temp_survivor_map m, "CharacterImage" s
      WHERE ci."characterId" = m.absorbed_id
        AND s."characterId" = m.survivor_id
        AND ci.kind = s.kind;
    `);
    await client.query(`
      DELETE FROM "CharacterImage" ci
      USING (
        SELECT id,
               ROW_NUMBER() OVER (
                 PARTITION BY m.survivor_id, ci2.kind
                 ORDER BY ci2."updatedAt" DESC NULLS LAST, ci2.id ASC
               ) as rn
        FROM "CharacterImage" ci2
        JOIN temp_survivor_map m ON ci2."characterId" = m.absorbed_id
      ) dups
      WHERE ci.id = dups.id AND dups.rn > 1;
    `);
    await client.query(`
      UPDATE "CharacterImage" ci
      SET "characterId" = m.survivor_id
      FROM temp_survivor_map m
      WHERE ci."characterId" = m.absorbed_id
        AND NOT EXISTS (
          SELECT 1 FROM "CharacterImage" s
          WHERE s."characterId" = m.survivor_id
            AND s.kind = ci.kind
        );
    `);
    await client.query(`
      DELETE FROM "CharacterImage" ci
      WHERE ci."characterId" IN (SELECT absorbed_id FROM temp_survivor_map);
    `);

    // 7. CharacterEvent
    await client.query(`
      DELETE FROM "CharacterEvent" ce
      USING temp_survivor_map m, "CharacterEvent" s
      WHERE ce."characterId" = m.absorbed_id
        AND s."characterId" = m.survivor_id
        AND ce."occurredAt" = s."occurredAt"
        AND ce.type = s.type;
    `);
    await client.query(`
      DELETE FROM "CharacterEvent" ce
      USING (
        SELECT id,
               ROW_NUMBER() OVER (
                 PARTITION BY m.survivor_id, ce2."occurredAt", ce2.type
                 ORDER BY ce2.id ASC
               ) as rn
        FROM "CharacterEvent" ce2
        JOIN temp_survivor_map m ON ce2."characterId" = m.absorbed_id
      ) dups
      WHERE ce.id = dups.id AND dups.rn > 1;
    `);
    await client.query(`
      UPDATE "CharacterEvent" ce
      SET "characterId" = m.survivor_id
      FROM temp_survivor_map m
      WHERE ce."characterId" = m.absorbed_id
        AND NOT EXISTS (
          SELECT 1 FROM "CharacterEvent" s
          WHERE s."characterId" = m.survivor_id
            AND s."occurredAt" = ce."occurredAt"
            AND s.type = ce.type
        );
    `);
    await client.query(`
      DELETE FROM "CharacterEvent" ce
      WHERE ce."characterId" IN (SELECT absorbed_id FROM temp_survivor_map);
    `);

    // 8. Delete absorbed Character rows
    const delRes = await client.query(`
      DELETE FROM "Character" c
      USING temp_survivor_map m
      WHERE c.id = m.absorbed_id;
    `);

    await client.query("COMMIT");
    return delRes.rowCount ?? 0;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }
}

export async function mergeDuplicateCharacters(
  options: { batchSize?: number; concurrency?: number } = {},
) {
  const batchSize = options.batchSize ?? 100;
  const concurrency = options.concurrency ?? 5;

  console.log(
    `=== Starting duplicate character consolidation (concurrency: ${concurrency}, batchSize: ${batchSize}) ===`,
  );
  const startTime = Date.now();

  const initClient = await pool.connect();
  let dupeNames: string[] = [];
  try {
    const dupeNamesRes = await initClient.query<{ lname: string }>(
      `SELECT lower(name) as lname
       FROM "Character"
       GROUP BY lower(name)
       HAVING count(*) > 1
       ORDER BY lower(name);`,
    );
    dupeNames = dupeNamesRes.rows.map((r) => r.lname);
  } finally {
    initClient.release();
  }

  const totalDupes = dupeNames.length;
  console.log(
    `Found ${totalDupes} character names with duplicates in the database.`,
  );

  if (totalDupes === 0) {
    console.log("No duplicate characters found!");
  } else {
    // Partition into batches
    const batches: string[][] = [];
    for (let i = 0; i < totalDupes; i += batchSize) {
      batches.push(dupeNames.slice(i, i + batchSize));
    }

    const totalBatches = batches.length;
    console.log(`Divided work into ${totalBatches} batches.`);

    let nextBatchIndex = 0;
    let completedBatches = 0;
    let totalDeletedChars = 0;

    const worker = async (workerId: number) => {
      const client = await pool.connect();
      try {
        while (true) {
          const currentBatchIdx = nextBatchIndex++;
          if (currentBatchIdx >= totalBatches) {
            break;
          }

          const batch = batches[currentBatchIdx];
          const batchNum = currentBatchIdx + 1;
          const t0 = Date.now();

          let attempts = 0;
          let deletedCount = 0;
          while (attempts < 3) {
            try {
              attempts++;
              deletedCount = await processOneBatch(client, batch);
              break;
            } catch (batchErr) {
              if (attempts >= 3) {
                console.error(
                  `Worker ${workerId} failed batch ${batchNum} after 3 attempts:`,
                  batchErr,
                );
                throw batchErr;
              }
              console.warn(
                `Worker ${workerId} retrying batch ${batchNum} (attempt ${attempts}):`,
                (batchErr as Error).message,
              );
              await new Promise((r) => setTimeout(r, 1000 * attempts));
            }
          }

          totalDeletedChars += deletedCount;
          completedBatches++;

          const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(0);
          const percent = ((completedBatches / totalBatches) * 100).toFixed(1);
          console.log(
            `[${percent}%] Batch ${batchNum}/${totalBatches} completed by worker ${workerId} in ${Date.now() - t0}ms (${completedBatches}/${totalBatches} done, ${totalDeletedChars} deleted, ${elapsedSec}s elapsed)`,
          );
        }
      } finally {
        client.release();
      }
    };

    const workerPromises = Array.from({ length: concurrency }, (_, i) =>
      worker(i + 1),
    );
    await Promise.all(workerPromises);
  }

  // 2. Validate that zero duplicate names remain
  const checkClient = await pool.connect();
  try {
    const verifyDupes = await checkClient.query<{ count: string }>(`
      SELECT count(*) as count
      FROM (
        SELECT name FROM "Character" GROUP BY name HAVING count(*) > 1
      ) t;
    `);
    console.log(
      `Post-merge duplicate count by name: ${verifyDupes.rows[0].count}`,
    );

    // 3. Rebuild unique index Character_name_key
    console.log("Rebuilding unique index Character_name_key...");
    await checkClient.query(`DROP INDEX IF EXISTS "Character_name_key";`);
    await checkClient.query(
      `CREATE UNIQUE INDEX "Character_name_key" ON "Character"("name");`,
    );

    // 4. Verify index validity
    const indexCheck = await checkClient.query<{ indisvalid: boolean }>(
      `SELECT c.indisvalid
       FROM pg_index c
       JOIN pg_class i ON i.oid = c.indexrelid
       WHERE i.relname = 'Character_name_key';`,
    );
    const isValid = indexCheck.rows[0]?.indisvalid ?? false;
    console.log(`Index Character_name_key valid: ${isValid}`);

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`=== Duplicate consolidation completed in ${elapsed}s ===`);
    return { success: true, isValid, elapsed };
  } finally {
    checkClient.release();
  }
}

if (process.argv[1]?.endsWith("merge-duplicate-characters.ts")) {
  mergeDuplicateCharacters()
    .then((res) => {
      console.log("Result:", res);
      process.exit(res.success && res.isValid ? 0 : 1);
    })
    .catch((err) => {
      console.error("Fatal error during merge:", err);
      process.exit(1);
    })
    .finally(() => {
      pool.end();
    });
}
