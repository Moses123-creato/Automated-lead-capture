import type { RequestHandler } from "express";
import { verifyAdminToken } from "../auth/jwt.js";
import { HttpError } from "../lib/http-error.js";

export const requireAdmin: RequestHandler = (req, _res, next) => {
  const header = req.header("authorization");
  if (!header || !header.startsWith("Bearer ")) {
    next(new HttpError(401, "UNAUTHORIZED", "Authentication required."));
    return;
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    next(new HttpError(401, "UNAUTHORIZED", "Authentication required."));
    return;
  }

  try {
    req.admin = verifyAdminToken(token);
    next();
  } catch {
    next(new HttpError(401, "UNAUTHORIZED", "Invalid or expired session."));
  }
};
