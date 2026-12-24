import { Router, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { adminLoginSchema } from "@lead-capture/shared";
import { getPool } from "@lead-capture/db";
import { env } from "../config/env.js";
import { signAdminToken } from "../auth/jwt.js";
import { verifyPassword } from "../auth/password.js";
import { HttpError } from "../lib/http-error.js";
import { requireAdmin } from "../middleware/require-admin.js";

export const authRouter = Router();

const loginRateLimiter: RequestHandler = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: "RATE_LIMITED",
        message: "Too many login attempts. Please try again later.",
      },
    });
  },
});

authRouter.post("/login", loginRateLimiter, async (req, res) => {
  const input = adminLoginSchema.parse(req.body);
  const email = input.email.trim().toLowerCase();

  const result = await getPool().query<{
    id: string;
    email: string;
    password_hash: string;
  }>("SELECT id, email, password_hash FROM admin_users WHERE email = $1", [
    email,
  ]);
  const admin = result.rows[0];

  if (!admin || !(await verifyPassword(input.password, admin.password_hash))) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  const token = signAdminToken({ id: admin.id, email: admin.email });
  res.status(200).json({
    token,
    expiresIn: env.JWT_TTL_SECONDS,
    admin: { id: admin.id, email: admin.email },
  });
});

authRouter.get("/me", requireAdmin, (req, res) => {
  if (!req.admin) {
    throw new HttpError(401, "UNAUTHORIZED", "Authentication required.");
  }

  res.status(200).json({ admin: req.admin });
});
