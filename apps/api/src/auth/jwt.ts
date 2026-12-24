import jwt from "jsonwebtoken";
import type { AdminUser } from "@lead-capture/shared";
import { env } from "../config/env.js";

const TOKEN_ISSUER = "lead-capture-engine";
const TOKEN_AUDIENCE = "lead-capture-admin";

export function signAdminToken(admin: AdminUser): string {
  return jwt.sign({ email: admin.email }, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: env.JWT_TTL_SECONDS,
    subject: admin.id,
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
  });
}

export function verifyAdminToken(token: string): AdminUser {
  const decoded = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ["HS256"],
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
  });

  if (
    typeof decoded === "string" ||
    typeof decoded.sub !== "string" ||
    typeof decoded.email !== "string"
  ) {
    throw new Error("Invalid token payload.");
  }

  return { id: decoded.sub, email: decoded.email };
}
