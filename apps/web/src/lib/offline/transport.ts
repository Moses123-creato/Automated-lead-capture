export interface FieldDefinition {
  key: string;
  label: string;
  type: "text" | "email" | "date" | "select" | "boolean";
  required: boolean;
  options: string[];
  order: number;
}

export interface CreatedLead {
  id: string;
  campaignId: string;
  clientUuid: string;
  status: string;
  createdAt: string;
  qrCodeId?: string | null;
  qrLabel?: string | null;
}

export interface PublicSubmissionPayload {
  client_uuid: string;
  data: Record<string, unknown>;
  qr_token?: string;
}

export type PublicLeadSubmission = PublicSubmissionPayload;

export type SubmissionOutcome =
  | { kind: "confirmed"; lead: CreatedLead }
  | { kind: "retryable"; message: string; retryAfterMs: number | null }
  | {
      kind: "needs_attention";
      message: string;
      code: string | null;
      status: number;
      details?: unknown;
    };

export interface SubmissionSource {
  client_uuid: string;
  campaignId: string;
  qrToken: string | null;
  data: Record<string, unknown>;
}

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"
).replace(/\/$/, "");

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;
  readonly retryAfterMs?: number;

  constructor(
    message: string,
    code: string,
    status: number,
    details?: unknown,
    retryAfterMs?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
    this.retryAfterMs = retryAfterMs;
  }
}

export function parseRetryAfterMs(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const retryAt = Date.parse(value);
  if (!Number.isNaN(retryAt)) return Math.max(0, retryAt - Date.now());
  return undefined;
}

const SUBMIT_TIMEOUT_MS = 15000;

export function buildSubmissionPayload(
  source: SubmissionSource,
): PublicSubmissionPayload {
  const payload: PublicSubmissionPayload = {
    client_uuid: source.client_uuid,
    data: source.data,
  };
  if (source.qrToken) payload.qr_token = source.qrToken;
  return payload;
}

async function postPublicLead(
  campaignId: string,
  submission: PublicSubmissionPayload,
  signal: AbortSignal,
): Promise<{ lead: CreatedLead }> {
  let response: Response;
  try {
    response = await fetch(
      `${API_URL}/api/public/campaigns/${encodeURIComponent(campaignId)}/leads`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(submission),
        signal,
      },
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(
      "Could not reach the server. Check your connection and try again.",
      "NETWORK_ERROR",
      0,
    );
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const envelope = payload as {
      error?: { code?: string; message?: string; details?: unknown };
    } | null;
    throw new ApiError(
      envelope?.error?.message ?? `Request failed with status ${response.status}.`,
      envelope?.error?.code ?? "REQUEST_FAILED",
      response.status,
      envelope?.error?.details,
      parseRetryAfterMs(response.headers.get("Retry-After")),
    );
  }

  return payload as { lead: CreatedLead };
}

export async function submitLeadCore(
  source: SubmissionSource,
  signal?: AbortSignal,
): Promise<SubmissionOutcome> {
  const controller = new AbortController();
  let timedOut = false;
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onExternalAbort, { once: true });
  }
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, SUBMIT_TIMEOUT_MS);

  try {
    const { lead } = await postPublicLead(
      source.campaignId,
      buildSubmissionPayload(source),
      controller.signal,
    );
    return { kind: "confirmed", lead };
  } catch (error) {
    if (signal?.aborted) {
      throw error instanceof DOMException && error.name === "AbortError"
        ? error
        : new DOMException("Aborted", "AbortError");
    }
    if (timedOut) {
      return {
        kind: "retryable",
        message: "The request timed out. We'll try again automatically.",
        retryAfterMs: null,
      };
    }
    if (error instanceof ApiError) {
      const retryable =
        error.status === 0 ||
        error.status === 408 ||
        error.status === 429 ||
        error.status >= 500;
      if (retryable) {
        return {
          kind: "retryable",
          message:
            error.message || "Couldn't send your details. We'll try again.",
          retryAfterMs: error.retryAfterMs ?? null,
        };
      }
      const message =
        error.status === 404 || error.status === 410
          ? error.code === "QR_INACTIVE"
            ? "This QR code is no longer active. Ask the admissions team for the current code."
            : "This form is no longer available."
          : error.status === 400 && error.code === "VALIDATION_ERROR"
            ? "Some details are no longer accepted. Reopen the form and review them before sending again."
            : error.status === 400 && error.code === "INVALID_QR_TOKEN"
              ? "This QR code is no longer valid for this form. Ask the admissions team for the current code."
              : error.message || "Some details could not be accepted.";
      return {
        kind: "needs_attention",
        message,
        code: error.code,
        status: error.status,
        details: error.details,
      };
    }
    return {
      kind: "retryable",
      message:
        error instanceof Error && error.message
          ? error.message
          : "Couldn't send your details. Check your connection and try again.",
      retryAfterMs: null,
    };
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", onExternalAbort);
  }
}
