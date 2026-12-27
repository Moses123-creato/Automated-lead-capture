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
  API_HOST: z.string().min(1).default("127.0.0.1"),
  WEB_ORIGIN: z
    .url({ error: "WEB_ORIGIN must be a valid URL." })
    .default("http://localhost:3001"),
  PUBLIC_URL: z.preprocess(
    (value) => {
      if (typeof value === "string" && value.trim() !== "") {
        return value.trim();
      }
      return process.env.NODE_ENV === "production" ? undefined : "http://localhost:3001";
    },
    z.url({
      protocol: /^https?$/,
      error: "PUBLIC_URL must be a valid absolute http(s) URL.",
    }),
  ),
  DATABASE_URL: z
    .string({ error: "DATABASE_URL is required." })
    .min(1, { error: "DATABASE_URL is required." }),
  JWT_SECRET: z
    .string({ error: "JWT_SECRET is required." })
    .min(32, { error: "JWT_SECRET must be at least 32 characters." }),
  JWT_TTL_SECONDS: z.coerce.number().int().positive().default(43200),
  LEAD_RATE_LIMIT_MAX: z.coerce
    .number({ error: "LEAD_RATE_LIMIT_MAX must be a number." })
    .int({ error: "LEAD_RATE_LIMIT_MAX must be a whole number." })
    .positive({ error: "LEAD_RATE_LIMIT_MAX must be positive." })
    .default(2000),
  LEAD_RATE_LIMIT_WINDOW_MS: z.coerce
    .number({ error: "LEAD_RATE_LIMIT_WINDOW_MS must be a number." })
    .int({ error: "LEAD_RATE_LIMIT_WINDOW_MS must be a whole number." })
    .positive({ error: "LEAD_RATE_LIMIT_WINDOW_MS must be positive." })
    .default(900000),
}).superRefine((value, ctx) => {
  if (value.NODE_ENV !== "production") return;
  const hostname = new URL(value.PUBLIC_URL).hostname;
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    ctx.addIssue({
      code: "custom",
      path: ["PUBLIC_URL"],
      message: "PUBLIC_URL must use the public production domain, not localhost or 127.0.0.1.",
    });
  }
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
