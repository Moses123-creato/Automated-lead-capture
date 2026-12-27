export const OUTBOX_CHANNEL_NAME = "lce-outbox-sync";

export type OutboxChangeState = "confirmed" | "queued" | "needs_attention";

export interface OutboxChangedMessage {
  type: "outbox-changed";
  clientUuid: string;
  state: OutboxChangeState;
}

const CHANGE_STATES: ReadonlySet<string> = new Set([
  "confirmed",
  "queued",
  "needs_attention",
]);

export function isOutboxChangedMessage(
  value: unknown,
): value is OutboxChangedMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as Partial<OutboxChangedMessage>;
  return (
    message.type === "outbox-changed" &&
    typeof message.clientUuid === "string" &&
    typeof message.state === "string" &&
    CHANGE_STATES.has(message.state)
  );
}

export function postOutboxChange(
  clientUuid: string,
  state: OutboxChangeState,
): void {
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(OUTBOX_CHANNEL_NAME);
    channel.postMessage({
      type: "outbox-changed",
      clientUuid,
      state,
    } satisfies OutboxChangedMessage);
    channel.close();
  } catch {
    // Cross-tab notifications are best-effort; page focus/online sync remains.
  }
}

export function subscribeOutboxChanges(
  listener: (message: OutboxChangedMessage) => void,
): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  let channel: BroadcastChannel;
  try {
    channel = new BroadcastChannel(OUTBOX_CHANNEL_NAME);
  } catch {
    return () => {};
  }
  channel.onmessage = (event: MessageEvent) => {
    if (!isOutboxChangedMessage(event.data)) return;
    try {
      listener(event.data);
    } catch {
      // Listener failures must not break later cross-tab notifications.
    }
  };
  return () => {
    try {
      channel.onmessage = null;
      channel.close();
    } catch {
      // Channel may already be closed by the browser.
    }
  };
}
