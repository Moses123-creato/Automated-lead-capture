import pg from "pg";
import type { Pool as PgPool, PoolConfig } from "pg";

const { Pool } = pg;

function readPositiveInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") {
    return fallback;
  }

  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`Environment variable ${name} must be a positive integer.`);
  }

  return value;
}

function getPoolConfig(): PoolConfig {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required.");
  }

  return {
    connectionString,
    max: readPositiveInt("PG_POOL_MAX", 20),
    idleTimeoutMillis: readPositiveInt("PG_IDLE_TIMEOUT_MS", 30_000),
    connectionTimeoutMillis: readPositiveInt("PG_CONNECTION_TIMEOUT_MS", 5_000),
    statement_timeout: readPositiveInt("PG_STATEMENT_TIMEOUT_MS", 10_000),
    application_name: "lead-capture-engine",
    allowExitOnIdle: false,
  };
}

let pool: PgPool | null = null;

export function getPool(): PgPool {
  if (!pool) {
    pool = new Pool(getPoolConfig());
    pool.on("error", (error) => {
      process.stderr.write(
        `${JSON.stringify({
          level: "error",
          msg: "Postgres idle client error",
          error: error.message,
          time: new Date().toISOString(),
        })}\n`,
      );
    });
  }

  return pool;
}

export async function closePool(): Promise<void> {
  if (!pool) {
    return;
  }

  const current = pool;
  pool = null;
  await current.end();
}
