// Shared Neon connection for the API routes (files starting with "_" are not routes on Vercel).
import { neon } from '@neondatabase/serverless';

let sql, tableReady;

export function db() {
  sql ??= neon(process.env.DATABASE_URL);
  return sql;
}

// Creates the table the first time a fresh server instance handles a request (no-op afterwards).
// unsub_token is a random id put in each subscriber's unsubscribe link.
export function ensureTable() {
  const q = db();
  tableReady ??= (async () => {
    await q`
      CREATE TABLE IF NOT EXISTS subscribers (
        id          bigserial PRIMARY KEY,
        name        text        NOT NULL,
        email       text        NOT NULL UNIQUE,
        source      text,
        user_agent  text,
        created_at  timestamptz NOT NULL DEFAULT now()
      )`;
    await q`ALTER TABLE subscribers ADD COLUMN IF NOT EXISTS unsub_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid()`;
  })().catch(err => { tableReady = undefined; throw err; });
  return tableReady;
}
