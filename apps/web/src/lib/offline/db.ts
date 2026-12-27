import type { FieldDefinition } from "./transport";

export const PUBLIC_DB_NAME = "lce-public";
export const PUBLIC_DB_VERSION = 1;
export const FORM_CACHE_STORE = "formCache";
export const OUTBOX_STORE = "outbox";
export const OUTBOX_LEASE_MS = 30_000;

export interface CachedFormDefinition {
  cacheKey: string;
  campaignId: string;
  qrToken: string | null;
  campaignName: string;
  fields: FieldDefinition[];
  qrLabel: string | null;
  updatedAt: string | null;
  fetchedAt: string;
}

export type OutboxState = "queued" | "needs_attention";

export interface OutboxEntry {
  client_uuid: string;
  campaignId: string;
  qrToken: string | null;
  data: Record<string, unknown>;
  createdAt: string;
  state: OutboxState;
  attempts: number;
  lastAttemptAt: string | null;
  lastError: string | null;
  nextAttemptAt?: string | null;
  leaseId?: string | null;
  leaseUntil?: string | null;
}

export interface ClaimOutboxOptions {
  nowMs?: number;
  leaseMs?: number;
  leaseId?: string;
}

export interface FinalizeOutboxPatch {
  state: OutboxState;
  lastError: string | null;
  nextAttemptAt: string | null;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Local storage request failed."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Local storage transaction failed."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Local storage transaction aborted."));
  });
}

function openPublicDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable."));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(PUBLIC_DB_NAME, PUBLIC_DB_VERSION);
    } catch (error) {
      dbPromise = null;
      reject(error);
      return;
    }
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(FORM_CACHE_STORE)) {
        database.createObjectStore(FORM_CACHE_STORE, { keyPath: "cacheKey" });
      }
      if (!database.objectStoreNames.contains(OUTBOX_STORE)) {
        database.createObjectStore(OUTBOX_STORE, { keyPath: "client_uuid" });
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => {
        database.close();
        dbPromise = null;
      };
      resolve(database);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Could not open local storage."));
    };
  });
  return dbPromise;
}

async function getStoreValue<T>(
  storeName: string,
  key: string,
): Promise<T | null> {
  const database = await openPublicDb();
  const transaction = database.transaction(storeName, "readonly");
  const request = transaction.objectStore(storeName).get(key);
  const [result] = await Promise.all([requestResult(request), transactionDone(transaction)]);
  return (result as T | undefined) ?? null;
}

async function putStoreValue<T>(storeName: string, value: T): Promise<void> {
  const database = await openPublicDb();
  const transaction = database.transaction(storeName, "readwrite");
  transaction.objectStore(storeName).put(value);
  await transactionDone(transaction);
}

async function deleteStoreValue(storeName: string, key: string): Promise<void> {
  const database = await openPublicDb();
  const transaction = database.transaction(storeName, "readwrite");
  transaction.objectStore(storeName).delete(key);
  await transactionDone(transaction);
}

async function getAllStoreValues<T>(storeName: string): Promise<T[]> {
  const database = await openPublicDb();
  const transaction = database.transaction(storeName, "readonly");
  const request = transaction.objectStore(storeName).getAll();
  const [result] = await Promise.all([requestResult(request), transactionDone(transaction)]);
  return (result as T[] | undefined) ?? [];
}

export function normalizeOutboxEntry(entry: OutboxEntry): OutboxEntry {
  return {
    ...entry,
    nextAttemptAt: entry.nextAttemptAt ?? null,
    leaseId: entry.leaseId ?? null,
    leaseUntil: entry.leaseUntil ?? null,
  };
}

function createLeaseId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `lease-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function getCachedForm(
  cacheKey: string,
): Promise<CachedFormDefinition | null> {
  return getStoreValue<CachedFormDefinition>(FORM_CACHE_STORE, cacheKey);
}

export function putCachedForm(record: CachedFormDefinition): Promise<void> {
  return putStoreValue(FORM_CACHE_STORE, record);
}

export async function getOutboxEntry(
  clientUuid: string,
): Promise<OutboxEntry | null> {
  const entry = await getStoreValue<OutboxEntry>(OUTBOX_STORE, clientUuid);
  return entry ? normalizeOutboxEntry(entry) : null;
}

export function putOutboxEntry(entry: OutboxEntry): Promise<void> {
  return putStoreValue(OUTBOX_STORE, normalizeOutboxEntry(entry));
}

export function deleteOutboxEntry(clientUuid: string): Promise<void> {
  return deleteStoreValue(OUTBOX_STORE, clientUuid);
}

export async function listOutboxEntries(): Promise<OutboxEntry[]> {
  const entries = await getAllStoreValues<OutboxEntry>(OUTBOX_STORE);
  return entries
    .map(normalizeOutboxEntry)
    .sort(
      (left, right) =>
        left.createdAt.localeCompare(right.createdAt) ||
        left.client_uuid.localeCompare(right.client_uuid),
    );
}

export async function claimOutboxEntry(
  clientUuid: string,
  options: ClaimOutboxOptions = {},
): Promise<OutboxEntry | null> {
  const database = await openPublicDb();
  const nowMs = options.nowMs ?? Date.now();
  const leaseMs = options.leaseMs ?? OUTBOX_LEASE_MS;
  const leaseId = options.leaseId ?? createLeaseId();

  return new Promise<OutboxEntry | null>((resolve, reject) => {
    const transaction = database.transaction(OUTBOX_STORE, "readwrite");
    const store = transaction.objectStore(OUTBOX_STORE);
    const request = store.get(clientUuid);
    let claimed: OutboxEntry | null = null;

    request.onsuccess = () => {
      const raw = request.result as OutboxEntry | undefined;
      if (!raw) return;
      const entry = normalizeOutboxEntry(raw);
      if (entry.state !== "queued") return;
      const leaseUntilMs = entry.leaseUntil
        ? Date.parse(entry.leaseUntil)
        : Number.NaN;
      if (Number.isFinite(leaseUntilMs) && leaseUntilMs > nowMs) return;
      const nextAttemptMs = entry.nextAttemptAt
        ? Date.parse(entry.nextAttemptAt)
        : Number.NaN;
      if (Number.isFinite(nextAttemptMs) && nextAttemptMs > nowMs) return;

      claimed = {
        ...entry,
        attempts: entry.attempts + 1,
        lastAttemptAt: new Date(nowMs).toISOString(),
        leaseId,
        leaseUntil: new Date(nowMs + leaseMs).toISOString(),
      };
      store.put(claimed);
    };
    request.onerror = () => {
      reject(request.error ?? new Error("Could not read queued response."));
    };
    transaction.oncomplete = () => resolve(claimed);
    transaction.onerror = () => {
      reject(
        transaction.error ?? new Error("Local storage transaction failed."),
      );
    };
    transaction.onabort = () => {
      reject(
        transaction.error ?? new Error("Local storage transaction aborted."),
      );
    };
  });
}

export async function finalizeOutboxEntry(
  clientUuid: string,
  leaseId: string,
  patch: FinalizeOutboxPatch,
): Promise<OutboxEntry | null> {
  const database = await openPublicDb();

  return new Promise<OutboxEntry | null>((resolve, reject) => {
    const transaction = database.transaction(OUTBOX_STORE, "readwrite");
    const store = transaction.objectStore(OUTBOX_STORE);
    const request = store.get(clientUuid);
    let finalized: OutboxEntry | null = null;

    request.onsuccess = () => {
      const raw = request.result as OutboxEntry | undefined;
      if (!raw) return;
      const entry = normalizeOutboxEntry(raw);
      if (entry.leaseId !== leaseId) return;
      finalized = {
        ...entry,
        state: patch.state,
        lastError: patch.lastError,
        nextAttemptAt: patch.nextAttemptAt,
        leaseId: null,
        leaseUntil: null,
      };
      store.put(finalized);
    };
    request.onerror = () => {
      reject(request.error ?? new Error("Could not read queued response."));
    };
    transaction.oncomplete = () => resolve(finalized);
    transaction.onerror = () => {
      reject(
        transaction.error ?? new Error("Local storage transaction failed."),
      );
    };
    transaction.onabort = () => {
      reject(
        transaction.error ?? new Error("Local storage transaction aborted."),
      );
    };
  });
}
