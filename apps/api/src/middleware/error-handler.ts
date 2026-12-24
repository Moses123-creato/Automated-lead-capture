import type {
  ErrorRequestHandler,
  Request,
  RequestHandler,
  Response,
} from "express";
import { ZodError } from "zod";
import { logger } from "../config/logger.js";
import { HttpError } from "../lib/http-error.js";

function getRequestId(req: Request): string | undefined {
  const candidate = (req as Request & { id?: unknown }).id;
  return typeof candidate === "string" ? candidate : undefined;
}

function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  requestId: string | undefined,
  details?: unknown,
): void {
  res.status(status).json({
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      ...(requestId !== undefined ? { requestId } : {}),
    },
  });
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(
    new HttpError(404, "NOT_FOUND", `Route ${req.method} ${req.path} not found.`),
  );
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const requestId = getRequestId(req);

  if (err instanceof ZodError) {
    sendError(res, 400, "VALIDATION_ERROR", "Request validation failed.", requestId, {
      issues: err.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  if (err instanceof HttpError) {
    sendError(res, err.status, err.code, err.message, requestId, err.details);
    return;
  }

  const raw = err as { status?: unknown; type?: unknown };
  if (raw.status === 413) {
    sendError(res, 413, "PAYLOAD_TOO_LARGE", "Request body is too large.", requestId);
    return;
  }

  if (raw.status === 400 && raw.type === "entity.parse.failed") {
    sendError(res, 400, "INVALID_JSON", "Request body must be valid JSON.", requestId);
    return;
  }

  logger.error(
    {
      err,
      requestId,
      method: req.method,
      path: req.originalUrl,
    },
    "Unhandled request error",
  );
  sendError(
    res,
    500,
    "INTERNAL_ERROR",
    "An unexpected error occurred.",
    requestId,
  );
};
