import { Router } from "express";
import { getPool } from "@lead-capture/db";
import { logger } from "../config/logger.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  try {
    await getPool().query("SELECT 1");
    res.status(200).json({
      status: "ok",
      database: "up",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error({ err: error }, "Health check database query failed");
    res.status(503).json({
      status: "degraded",
      database: "down",
      timestamp: new Date().toISOString(),
    });
  }
});
