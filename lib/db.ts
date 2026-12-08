import { createClient, type Client } from "@libsql/client";
import { SCHEMA_STATEMENTS } from "./schema";

/**
 * One client for the whole process. Locally this is a SQLite file
 * (`DATABASE_URL=file:local.db`); in production it is a hosted Turso/libSQL
 * database. The same SQL works for both.
 */
const globalForDb = globalThis as unknown as { __docsClient?: Client };

export function getClient(): Client {
  if (globalForDb.__docsClient) return globalForDb.__docsClient;

  const url = process.env.DATABASE_URL ?? "file:local.db";
  const authToken = process.env.DATABASE_AUTH_TOKEN;

  const client = createClient(
    url.startsWith("file:") ? { url } : { url, authToken },
  );

  globalForDb.__docsClient = client;
  return client;
}

let schemaReady: Promise<void> | null = null;

/** Idempotent bootstrap so a brand new database works on first request. */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const client = getClient();
      for (const statement of SCHEMA_STATEMENTS) {
        await client.execute(statement);
      }
    })().catch((error) => {
      // Let the next call retry instead of caching a failed bootstrap.
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

export async function query<T = Record<string, unknown>>(
  sql: string,
  args: unknown[] = [],
): Promise<T[]> {
  await ensureSchema();
  const result = await getClient().execute({ sql, args: args as never[] });
  return result.rows as unknown as T[];
}

export async function run(sql: string, args: unknown[] = []) {
  await ensureSchema();
  return getClient().execute({ sql, args: args as never[] });
}
