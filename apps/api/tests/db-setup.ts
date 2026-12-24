import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

// Pretest script: creates the test database (if missing), runs all
// migrations against it, and upserts the test admin. Runs before the
// node:test processes boot.
dotenv.config({
  path: fileURLToPath(new URL("../../../../.env", import.meta.url)),
  quiet: true,
});

const DEFAULT_TEST_DATABASE_URL =
  "postgresql://lead_capture:lead_capture_dev@localhost:5432/lead_capture_test";
const testDatabaseUrl = process.env.TEST_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL;
const testAdminEmail = (process.env.TEST_ADMIN_EMAIL ?? "admin@lead-capture-test.local")
  .trim()
  .toLowerCase();
const testAdminPassword =
  process.env.TEST_ADMIN_PASSWORD ?? "test-admin-password-123";

const testDatabaseName = decodeURIComponent(
  new URL(testDatabaseUrl).pathname.replace(/^\//, ""),
);

async function ensureTestDatabase(): Promise<void> {
  const { Client } = await import("pg");

  const serverUrl = new URL(testDatabaseUrl);
  serverUrl.pathname = "/postgres";

  const client = new Client({ connectionString: serverUrl.toString() });
  await client.connect();
  try {
    await client.query(`CREATE DATABASE "${testDatabaseName}"`);
    console.log(`Created test database ${testDatabaseName}.`);
  } catch (error) {
    if ((error as { code?: string }).code !== "42P04") {
      throw error;
    }
  } finally {
    await client.end();
  }
}

function runMigrations(): Promise<void> {
  return new Promise((resolve, reject) => {
    const bin = fileURLToPath(
      new URL("../../../node_modules/.bin/node-pg-migrate", import.meta.url),
    );
    const cwd = fileURLToPath(new URL("../../../db", import.meta.url));

    const child = spawn(
      process.execPath,
      [bin, "up", "--migrations-dir", "migrations", "--envPath", "../.env"],
      {
        cwd,
        // Pre-set DATABASE_URL wins over --envPath loading, so the CLI
        // reliably targets the test database.
        env: { ...process.env, DATABASE_URL: testDatabaseUrl },
        stdio: "inherit",
      },
    );

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`node-pg-migrate exited with code ${code}.`));
      }
    });
  });
}

async function ensureTestAdmin(): Promise<void> {
  process.env.DATABASE_URL = testDatabaseUrl;
  const { getPool, closePool } = await import("@lead-capture/db");
  const { hashPassword } = await import("../src/auth/password.js");

  const passwordHash = await hashPassword(testAdminPassword);
  const result = await getPool().query<{ id: string; email: string }>(
    `INSERT INTO admin_users (email, password_hash)
     VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
     RETURNING id, email`,
    [testAdminEmail, passwordHash],
  );
  const admin = result.rows[0];
  await closePool();

  if (!admin) {
    throw new Error("Test admin could not be created.");
  }
  console.log(`Test admin ready (${admin.email}).`);
}

await ensureTestDatabase();
await runMigrations();
await ensureTestAdmin();
console.log("Test database ready.");
