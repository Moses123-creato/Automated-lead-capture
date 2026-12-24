import { z } from "zod";
import { closePool, getPool } from "@lead-capture/db";
import { hashPassword } from "../auth/password.js";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

const adminEnvSchema = z.object({
  ADMIN_EMAIL: z
    .email({ error: "ADMIN_EMAIL must be a valid email address." })
    .max(254),
  ADMIN_PASSWORD: z
    .string({ error: "ADMIN_PASSWORD is required." })
    .min(12, { error: "ADMIN_PASSWORD must be at least 12 characters." })
    .max(200, { error: "ADMIN_PASSWORD must be at most 200 characters." }),
});

async function main(): Promise<void> {
  const parsed = adminEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `- ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid admin configuration:\n${details}`);
  }

  const email = parsed.data.ADMIN_EMAIL.trim().toLowerCase();
  const passwordHash = await hashPassword(parsed.data.ADMIN_PASSWORD);

  try {
    const result = await getPool().query<{ id: string; email: string }>(
      `INSERT INTO admin_users (email, password_hash)
       VALUES ($1, $2)
       ON CONFLICT (email) DO UPDATE
       SET password_hash = EXCLUDED.password_hash
       RETURNING id, email`,
      [email, passwordHash],
    );
    const admin = result.rows[0];
    if (!admin) {
      throw new Error("Admin upsert returned no row.");
    }
    logger.info(
      { adminId: admin.id, email: admin.email, environment: env.NODE_ENV },
      "Admin account ready",
    );
  } finally {
    await closePool();
  }
}

main().catch((error: unknown) => {
  logger.error({ err: error }, "Failed to create admin account");
  process.exitCode = 1;
});
