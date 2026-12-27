import { postOutboxChange, subscribeOutboxChanges } from "./channel";
import {
  nextBackoffDelayMs,
  runOutboxSyncCore,
  type OutboxSyncEvent,
} from "./sync-core";

export type { OutboxSyncEvent };
export { nextBackoffDelayMs, subscribeOutboxChanges };
export type { OutboxChangedMessage, OutboxChangeState } from "./channel";

type SyncListener = (event: OutboxSyncEvent) => void;

const listeners = new Set<SyncListener>();
let inFlight: Promise<void> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
const MAX_RETRY_DELAY_MS = 5 * 60 * 1000;

function notifyListeners(event: OutboxSyncEvent) {
  listeners.forEach((listener) => {
    try {
      listener(event);
    } catch {
      // A UI listener must never break the queue.
    }
  });
}

function publishChange(event: OutboxSyncEvent) {
  if (
    event.type === "confirmed" ||
    event.type === "queued" ||
    event.type === "needs_attention"
  ) {
    postOutboxChange(event.entry.client_uuid, event.type);
  }
}

function clearRetryTimer() {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

export function publishOutboxChange(
  clientUuid: string,
  state: "confirmed" | "queued" | "needs_attention",
): void {
  postOutboxChange(clientUuid, state);
}

export function requestOutboxBackgroundSync(): void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return;
  }
  try {
    void navigator.serviceWorker.ready
      .then((registration) => {
        registration.active?.postMessage({ type: "REGISTER_OUTBOX_SYNC" });
      })
      .catch(() => {});
  } catch {
    // Background Sync is an enhancement; foreground retries still run.
  }
}

export function subscribeOutboxSync(listener: SyncListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function scheduleOutboxRetry(delayMs: number) {
  clearRetryTimer();
  const delay = Math.min(
    Math.max(Math.round(delayMs), 250),
    MAX_RETRY_DELAY_MS,
  );
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void syncOutbox();
  }, delay);
}

async function runSync() {
  try {
    const result = await runOutboxSyncCore({
      context: "page",
      emit: (event) => {
        notifyListeners(event);
        publishChange(event);
        if (event.type === "queued") requestOutboxBackgroundSync();
      },
      now: () => Date.now(),
    });
    if (result.queuedCount === 0) {
      clearRetryTimer();
    } else {
      scheduleOutboxRetry(result.retryDelayMs ?? nextBackoffDelayMs(1));
    }
  } catch {
    // Storage unavailable: keep the next online/visibility/retry trigger.
  }
}

export function syncOutbox(): Promise<void> {
  if (inFlight) return inFlight;
  inFlight = runSync().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

export function triggerOutboxSyncNow(): Promise<void> {
  clearRetryTimer();
  return syncOutbox();
}

export function resetOutboxSyncForTests() {
  clearRetryTimer();
  inFlight = null;
}
