import { createServer } from "node:http";
import { closePool } from "@lead-capture/db";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { attachRealtime } from "./realtime/socket.js";

const app = createApp();
const httpServer = createServer(app);
const io = attachRealtime(httpServer);

let shuttingDown = false;

function shutdown(signal: string, exitCode = 0): void {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  logger.info({ signal }, "Shutting down API server");

  const forceExitTimer = setTimeout(() => {
    logger.error("Graceful shutdown timed out; forcing exit");
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  void (async () => {
    try {
      await new Promise<void>((resolve) => {
        io.close(() => resolve());
      });
      await closePool();
      clearTimeout(forceExitTimer);
      process.exit(exitCode);
    } catch (error) {
      logger.error({ err: error }, "Error during graceful shutdown");
      clearTimeout(forceExitTimer);
      process.exit(1);
    }
  })();
}

process.on("uncaughtException", (error) => {
  logger.fatal({ err: error }, "Uncaught exception");
  shutdown("uncaughtException", 1);
});

process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Unhandled rejection");
  shutdown("unhandledRejection", 1);
});

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

httpServer.listen(env.API_PORT, env.API_HOST, () => {
  logger.info(
    { host: env.API_HOST, port: env.API_PORT, environment: env.NODE_ENV },
    "API server listening",
  );
});
