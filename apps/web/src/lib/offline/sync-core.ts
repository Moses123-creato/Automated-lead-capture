import {
  claimOutboxEntry,
  deleteOutboxEntry,
  finalizeOutboxEntry,
  listOutboxEntries,
  type OutboxEntry,
} from "./db";
import { submitLeadCore, type CreatedLead, type SubmissionOutcome } from "./transport";

export type OutboxSyncEvent =
  | { type: "sync-start" }
  | { type: "attempt"; entry: OutboxEntry }
  | { type: "confirmed"; entry: OutboxEntry; lead: CreatedLead }
  | {
      type: "queued";
      entry: OutboxEntry;
      message: string;
      retryAfterMs: number | null;
    }
  | { type: "needs_attention"; entry: OutboxEntry; message: string }
  | { type: "sync-end"; queuedCount: number };

export type OutboxSyncContext = "page" | "service-worker";

export interface RunOutboxSyncOptions {
  context: OutboxSyncContext;
  emit?: (event: OutboxSyncEvent) => void;
  now?: () => number;
  leaseMs?: number;
}

export interface RunOutboxSyncResult {
  context: OutboxSyncContext;
  queuedCount: number;
  retryDelayMs: number | null;
  processedCount: number;
  stoppedOnRetryable: boolean;
}

const BASE_BACKOFF_MS = 2000;
const MAX_BACKOFF_MS = 30_000;

export function nextBackoffDelayMs(attempts: number): number {
  const exponent = Math.max(0, attempts - 1);
  return Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** exponent);
}

function fallbackRetryableMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Couldn't send your details. Check your connection and try again.";
}

function remainingRetryDelay(
  entries: OutboxEntry[],
  nowMs: number,
): number | null {
  if (entries.length === 0) return null;
  let earliestFuture = Number.POSITIVE_INFINITY;
  let hasDueEntry = false;
  for (const entry of entries) {
    const dueMs = entry.nextAttemptAt
      ? Date.parse(entry.nextAttemptAt)
      : Number.NaN;
    if (!Number.isFinite(dueMs) || dueMs <= nowMs) {
      hasDueEntry = true;
      continue;
    }
    if (dueMs < earliestFuture) earliestFuture = dueMs;
  }
  if (hasDueEntry) return nextBackoffDelayMs(1);
  if (Number.isFinite(earliestFuture)) {
    return Math.max(250, earliestFuture - nowMs);
  }
  return nextBackoffDelayMs(1);
}

export async function runOutboxSyncCore(
  options: RunOutboxSyncOptions,
): Promise<RunOutboxSyncResult> {
  const emit = options.emit ?? (() => {});
  const now = options.now ?? (() => Date.now());

  const listed = await listOutboxEntries();
  const queued = listed.filter((entry) => entry.state === "queued");
  if (queued.length === 0) {
    emit({ type: "sync-end", queuedCount: 0 });
    return {
      context: options.context,
      queuedCount: 0,
      retryDelayMs: null,
      processedCount: 0,
      stoppedOnRetryable: false,
    };
  }

  emit({ type: "sync-start" });
  let processedCount = 0;
  let stoppedOnRetryable = false;
  let retryDelayMs: number | null = null;

  for (const listedEntry of queued) {
    const entryNowMs = now();
    const nextAttemptMs = listedEntry.nextAttemptAt
      ? Date.parse(listedEntry.nextAttemptAt)
      : Number.NaN;
    if (Number.isFinite(nextAttemptMs) && nextAttemptMs > entryNowMs) {
      continue;
    }

    const claimed = await claimOutboxEntry(listedEntry.client_uuid, {
      nowMs: entryNowMs,
      leaseMs: options.leaseMs,
    });
    if (!claimed) continue;
    processedCount += 1;
    emit({ type: "attempt", entry: claimed });

    let outcome: SubmissionOutcome;
    try {
      outcome = await submitLeadCore(claimed);
    } catch (error) {
      outcome = {
        kind: "retryable",
        message: fallbackRetryableMessage(error),
        retryAfterMs: null,
      };
    }

    const finishedAtMs = now();
    if (outcome.kind === "confirmed") {
      try {
        await deleteOutboxEntry(claimed.client_uuid);
      } catch {
        // A later sync will replay the same client_uuid and confirm idempotently.
      }
      emit({ type: "confirmed", entry: claimed, lead: outcome.lead });
      continue;
    }

    const leaseId = claimed.leaseId ?? "";
    if (outcome.kind === "retryable") {
      const delayMs =
        outcome.retryAfterMs != null
          ? Math.max(0, Math.round(outcome.retryAfterMs))
          : nextBackoffDelayMs(claimed.attempts);
      const nextAttemptAt = new Date(finishedAtMs + delayMs).toISOString();
      let stored: OutboxEntry | null = null;
      let finalizeFailed = false;
      try {
        stored = await finalizeOutboxEntry(claimed.client_uuid, leaseId, {
          state: "queued",
          lastError: outcome.message,
          nextAttemptAt,
        });
      } catch {
        finalizeFailed = true;
      }
      if (stored) {
        emit({
          type: "queued",
          entry: stored,
          message: outcome.message,
          retryAfterMs: outcome.retryAfterMs,
        });
      } else if (finalizeFailed) {
        emit({
          type: "queued",
          entry: {
            ...claimed,
            state: "queued",
            lastError: outcome.message,
            nextAttemptAt,
            leaseId: null,
            leaseUntil: null,
          },
          message: outcome.message,
          retryAfterMs: outcome.retryAfterMs,
        });
      }
      retryDelayMs = delayMs;
      stoppedOnRetryable = true;
      break;
    }

    let stored: OutboxEntry | null = null;
    let finalizeFailed = false;
    try {
      stored = await finalizeOutboxEntry(claimed.client_uuid, leaseId, {
        state: "needs_attention",
        lastError: outcome.message,
        nextAttemptAt: null,
      });
    } catch {
      finalizeFailed = true;
    }
    if (stored) {
      emit({
        type: "needs_attention",
        entry: stored,
        message: outcome.message,
      });
    } else if (finalizeFailed) {
      emit({
        type: "needs_attention",
        entry: {
          ...claimed,
          state: "needs_attention",
          lastError: outcome.message,
          nextAttemptAt: null,
          leaseId: null,
          leaseUntil: null,
        },
        message: outcome.message,
      });
    }
  }

  let remainingQueued: OutboxEntry[] = [];
  try {
    remainingQueued = (await listOutboxEntries()).filter(
      (entry) => entry.state === "queued",
    );
  } catch {
    remainingQueued = [];
  }
  const queuedCount = remainingQueued.length;
  if (retryDelayMs === null && queuedCount > 0) {
    retryDelayMs = remainingRetryDelay(remainingQueued, now());
  }
  emit({ type: "sync-end", queuedCount });

  return {
    context: options.context,
    queuedCount,
    retryDelayMs,
    processedCount,
    stoppedOnRetryable,
  };
}
