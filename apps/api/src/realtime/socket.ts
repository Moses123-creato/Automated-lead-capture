import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import type { AdminUser } from "@lead-capture/shared";
import { verifyAdminToken } from "../auth/jwt.js";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

let realtime: Server | null = null;

export function attachRealtime(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    serveClient: false,
    cors: { origin: env.WEB_ORIGIN },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== "string" || token.length === 0) {
      next(new Error("UNAUTHORIZED"));
      return;
    }

    try {
      socket.data.admin = verifyAdminToken(token);
      next();
    } catch {
      next(new Error("UNAUTHORIZED"));
    }
  });

  io.on("connection", (socket) => {
    const admin = socket.data.admin as AdminUser;
    logger.info(
      { socketId: socket.id, adminId: admin.id },
      "Admin socket connected",
    );

    socket.on("disconnect", (reason) => {
      logger.info(
        { socketId: socket.id, adminId: admin.id, reason },
        "Admin socket disconnected",
      );
    });
  });

  realtime = io;

  return io;
}

/**
 * Broadcasts an event to connected admin sockets. Every socket is
 * authenticated during the handshake, so only admins receive this.
 * A realtime failure must never break the request that triggered it.
 */
export function emitToAdmins(event: string, payload: unknown): void {
  try {
    realtime?.emit(event, payload);
  } catch (error) {
    logger.warn({ event, error }, "Failed to broadcast realtime event");
  }
}
