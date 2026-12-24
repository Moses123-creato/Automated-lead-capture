import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({
  path: fileURLToPath(new URL("../../../../.env", import.meta.url)),
  quiet: true,
});

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z
    .url({ error: "WEB_ORIGIN must be a valid URL." })
    .default("http://localhost:3001"),
  DATABASE_URL: z
    .string({ error: "DATABASE_URL is required." })
    .min(1, { error: "DATABASE_URL is required." }),
  JWT_SECRET: z
    .string({ error: "JWT_SECRET is required." })
    .min(32, { error: "JWT_SECRET must be at least 32 characters." }),
  JWT_TTL_SECONDS: z.coerce.number().int().positive().default(43200),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const details = parsedEnv.error.issues
    .map((issue) => {
      const key = issue.path.join(".") || "(root)";
      return `- ${key}: ${issue.message}`;
    })
    .join("\n");
  throw new Error(`Invalid environment configuration:\n${details}`);
}

export type AppEnv = z.infer<typeof envSchema>;

export const env: AppEnv = parsedEnv.data;
