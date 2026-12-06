import { neon } from '@neondatabase/serverless';

// HTTP driver: one fetch per query, no pool or open connection, ideal for serverless + Neon free tier.
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
export const sql = globalThis.__devSql || (url ? neon(url) : null); // __devSql: local dev server only

const SCHEMA = `CREATE TABLE IF NOT EXISTS trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
)`;

// Run a query; if the table doesn't exist yet (first ever request), create it and retry once.
export async function q(fn) {
  try {
    return await fn();
  } catch (e) {
    if (e?.code === '42P01') {
      await sql.query(SCHEMA);
      return await fn();
    }
    throw e;
  }
}
