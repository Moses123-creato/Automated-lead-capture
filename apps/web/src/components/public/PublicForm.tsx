"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Check,
  Clock,
  QrCode,
  RefreshCw,
  SearchX,
  TriangleAlert,
  WifiOff,
} from "lucide-react";
import {
  ApiError,
  getPublicCampaign,
  getPublicCampaignBySlug,
  getPublicQr,
  type FieldDefinition,
} from "@/lib/api";
import {
  deleteOutboxEntry,
  getCachedForm,
  getOutboxEntry,
  listOutboxEntries,
  putCachedForm,
  putOutboxEntry,
  type OutboxEntry,
} from "@/lib/offline/db";
import { submitLeadOnce } from "@/lib/offline/outbox";
import {
  nextBackoffDelayMs,
  publishOutboxChange,
  requestOutboxBackgroundSync,
  scheduleOutboxRetry,
  subscribeOutboxChanges,
  subscribeOutboxSync,
  triggerOutboxSyncNow,
} from "@/lib/offline/sync";
import { Button } from "@/components/ui/Button";
import { Checkbox, Input, Select } from "@/components/ui/FormFields";
import { CelebrationLottie } from "./CelebrationLottie";
import { PublicFormShell } from "./PublicFormShell";
import { PublicFormSkeleton } from "./PublicFormSkeleton";

type FieldValue = string | boolean;
type FieldValues = Record<string, FieldValue>;

type LoadState =
  | "loading"
  | "ready"
  | "missing"
  | "paused"
  | "offline-unavailable"
  | "error";

type FormView = "form" | "queued" | "needs_attention" | "success";

export type PublicFormProps =
  | { mode: "campaign"; campaignId: string }
  | { mode: "slug"; slug: string }
  | { mode: "qr"; token: string };

interface FormDefinition {
  campaignId: string;
  campaignName: string;
  fields: FieldDefinition[];
  qrToken: string | null;
  qrLabel: string | null;
  updatedAt: string | null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const CONSENT_REQUIRED_MESSAGE =
  "Please agree to the consent statement to continue.";
const QUEUED_MESSAGE =
  "Saved on this device. We'll send it as soon as you're back online.";
const SUCCESS_MESSAGE =
  "Thank you — the admissions team has your details.";
const OFFLINE_FIRST_LOAD_MESSAGE =
  "Connect to the internet once to load this form";

const AUTOCOMPLETE: Record<string, string> = {
  firstName: "given-name",
  lastName: "family-name",
  email: "email",
  dateOfBirth: "bday",
  country: "country-name",
};

function publicFieldId(key: string): string {
  return `public-field-${key}`;
}

function buildInitialValues(fields: FieldDefinition[]): FieldValues {
  const values: FieldValues = {};
  for (const field of fields) {
    values[field.key] = field.type === "boolean" ? false : "";
  }
  return values;
}

function valuesFromEntryData(
  fields: FieldDefinition[],
  data: Record<string, unknown>,
): FieldValues {
  const values = buildInitialValues(fields);
  for (const field of fields) {
    if (!(field.key in data)) continue;
    const raw = data[field.key];
    if (field.type === "boolean") {
      values[field.key] = raw === true;
      continue;
    }
    if (typeof raw === "string") values[field.key] = raw;
    else if (typeof raw === "number" || typeof raw === "boolean") {
      values[field.key] = String(raw);
    }
  }
  return values;
}

function isRealDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function validateFields(
  fields: FieldDefinition[],
  values: FieldValues,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const today = new Date().toISOString().slice(0, 10);

  for (const field of fields) {
    const raw = values[field.key];

    if (field.type === "boolean") {
      if (field.key === "consent" && raw !== true) {
        errors[field.key] = CONSENT_REQUIRED_MESSAGE;
      }
      continue;
    }

    const text = typeof raw === "string" ? raw : "";
    const value = field.type === "select" ? text : text.trim();

    if (!value) {
      if (!field.required) continue;
      if (field.type === "text") {
        errors[field.key] = `${field.label} is required.`;
      } else if (field.type === "email") {
        errors[field.key] = `Enter a valid ${field.label}.`;
      } else if (field.type === "date") {
        errors[field.key] = `${field.label} must be a valid date (YYYY-MM-DD).`;
      } else {
        errors[field.key] = `${field.label} must be one of the available options.`;
      }
      continue;
    }

    if (field.type === "text") {
      if (value.length > 500) {
        errors[field.key] = `${field.label} must be 500 characters or fewer.`;
      }
    } else if (field.type === "email") {
      if (value.length > 254) {
        errors[field.key] = `${field.label} must be 254 characters or fewer.`;
      } else if (!EMAIL_PATTERN.test(value)) {
        errors[field.key] = `Enter a valid ${field.label}.`;
      }
    } else if (field.type === "date") {
      if (!isRealDate(value)) {
        errors[field.key] = `${field.label} must be a valid date (YYYY-MM-DD).`;
      } else if (field.key === "dateOfBirth" && value > today) {
        errors[field.key] = "Date of birth cannot be in the future.";
      }
    } else if (field.type === "select" && !field.options.includes(value)) {
      errors[field.key] = `${field.label} must be one of the available options.`;
    }
  }

  return errors;
}

function buildLeadData(
  fields: FieldDefinition[],
  values: FieldValues,
): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = values[field.key];
    if (field.type === "boolean") {
      data[field.key] = raw === true;
      continue;
    }
    const text = typeof raw === "string" ? raw : "";
    const value = field.type === "select" ? text : text.trim();
    if (value) data[field.key] = value;
  }
  return data;
}

function createClientUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  ) {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function extractIssueErrors(
  details: unknown,
  fieldKeys: Set<string>,
): { fieldErrors: Record<string, string>; hasGeneral: boolean } {
  const fieldErrors: Record<string, string> = {};
  let hasGeneral = false;
  const issues =
    details && typeof details === "object" && "issues" in details
      ? (details as { issues?: unknown }).issues
      : null;

  if (!Array.isArray(issues)) {
    return { fieldErrors, hasGeneral: true };
  }

  for (const issue of issues) {
    if (!issue || typeof issue !== "object") {
      hasGeneral = true;
      continue;
    }
    const { path, message } = issue as { path?: unknown; message?: unknown };
    if (typeof message !== "string") {
      hasGeneral = true;
      continue;
    }
    if (typeof path === "string" && path.startsWith("data.")) {
      const key = path.slice(5);
      if (fieldKeys.has(key)) {
        if (!(key in fieldErrors)) fieldErrors[key] = message;
        continue;
      }
    }
    hasGeneral = true;
  }

  return { fieldErrors, hasGeneral };
}

function focusFirstError(
  fields: FieldDefinition[],
  errors: Record<string, string>,
) {
  const first = fields.find((field) => errors[field.key]);
  if (!first) return;
  const element = document.getElementById(publicFieldId(first.key));
  if (element instanceof HTMLElement) element.focus();
}

export function PublicForm(props: PublicFormProps) {
  const mode = props.mode;
  const qrToken = props.mode === "qr" ? props.token : null;
  const campaignIdProp =
    props.mode === "campaign" ? props.campaignId : null;
  const slugProp = props.mode === "slug" ? props.slug : null;
  const cacheKey =
    mode === "qr"
      ? `qr:${qrToken ?? ""}`
      : mode === "slug"
        ? `slug:${slugProp ?? ""}`
        : `campaign:${campaignIdProp ?? ""}`;

  const [definition, setDefinition] = useState<FormDefinition | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const [values, setValues] = useState<FieldValues>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [view, setView] = useState<FormView>("form");
  const [routeEntries, setRouteEntries] = useState<OutboxEntry[]>([]);
  const [focusUuid, setFocusUuid] = useState<string | null>(null);
  const [syncInFlight, setSyncInFlight] = useState(false);
  const [attemptingUuid, setAttemptingUuid] = useState<string | null>(null);

  const definitionRef = useRef<FormDefinition | null>(null);
  const viewRef = useRef<FormView>("form");
  const focusUuidRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const uuidRef = useRef<string | null>(null);
  const submitControllerRef = useRef<AbortController | null>(null);
  const successHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const commitDefinition = useCallback((next: FormDefinition | null) => {
    definitionRef.current = next;
    setDefinition(next);
  }, []);

  const setViewState = useCallback((next: FormView) => {
    viewRef.current = next;
    setView(next);
  }, []);

  const setFocusUuidState = useCallback((next: string | null) => {
    focusUuidRef.current = next;
    setFocusUuid(next);
  }, []);

  const queryRouteEntries = useCallback(
    async (
      campaignId: string,
      token: string | null,
    ): Promise<OutboxEntry[]> => {
      try {
        const all = await listOutboxEntries();
        return all.filter(
          (entry) =>
            entry.campaignId === campaignId &&
            entry.qrToken === token &&
            (entry.state === "queued" || entry.state === "needs_attention"),
        );
      } catch {
        return [];
      }
    },
    [],
  );

  const refreshRouteEntries = useCallback(async (): Promise<OutboxEntry[]> => {
    const current = definitionRef.current;
    if (!current) return [];
    const entries = await queryRouteEntries(current.campaignId, current.qrToken);
    if (mountedRef.current) setRouteEntries(entries);
    return entries;
  }, [queryRouteEntries]);

  const clearConfirmedLocalState = useCallback(() => {
    uuidRef.current = null;
    setValues({});
    setErrors({});
    setFormError(null);
    setFromCache(false);
  }, []);

  const reconcileConfirmedEntry = useCallback(
    (clientUuid: string) => {
      void (async () => {
        const entries = await refreshRouteEntries();
        if (!mountedRef.current) return;
        const focus = focusUuidRef.current;
        const focusedConfirmed = focus === clientUuid;
        const queuedViewWithoutFocus = viewRef.current === "queued" && !focus;
        if (!focusedConfirmed && !queuedViewWithoutFocus) return;

        if (focusedConfirmed) {
          const focusStillInEntries = entries.some(
            (entry) => entry.client_uuid === focus,
          );
          if (focusStillInEntries) return;
          clearConfirmedLocalState();
          const nextQueued = entries.find(
            (entry) => entry.state === "queued",
          );
          const nextAttention = entries.find(
            (entry) => entry.state === "needs_attention",
          );
          if (nextQueued) {
            setFocusUuidState(nextQueued.client_uuid);
            setViewState("queued");
          } else if (nextAttention) {
            setFocusUuidState(nextAttention.client_uuid);
            setViewState("needs_attention");
          } else {
            setFocusUuidState(null);
            setViewState("success");
          }
          return;
        }

        if (entries.length === 0) {
          clearConfirmedLocalState();
          setViewState("success");
        }
      })();
    },
    [
      clearConfirmedLocalState,
      refreshRouteEntries,
      setFocusUuidState,
      setViewState,
    ],
  );

  const reconcileNeedsAttentionEntry = useCallback(
    (clientUuid: string) => {
      void (async () => {
        const entries = await refreshRouteEntries();
        if (!mountedRef.current) return;
        if (focusUuidRef.current !== clientUuid) return;
        const entry = entries.find((item) => item.client_uuid === clientUuid);
        if (entry && entry.state === "needs_attention") {
          setFocusUuidState(clientUuid);
          setViewState("needs_attention");
        }
      })();
    },
    [refreshRouteEntries, setFocusUuidState, setViewState],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      submitControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 12000);

    const applyDefinition = async (next: FormDefinition, cached: boolean) => {
      if (!active) return;
      commitDefinition(next);
      setFromCache(cached);
      setValues(buildInitialValues(next.fields));
      setErrors({});
      setFormError(null);
      setSubmitting(false);
      uuidRef.current = null;
      setLoadState("ready");
      const entries = await queryRouteEntries(next.campaignId, next.qrToken);
      if (!active) return;
      setRouteEntries(entries);
      if (entries.length > 0) {
        const attention = entries.find(
          (entry) => entry.state === "needs_attention",
        );
        const focus = attention ?? entries[0];
        setFocusUuidState(focus.client_uuid);
        setViewState(attention ? "needs_attention" : "queued");
      } else {
        setFocusUuidState(null);
        setViewState("form");
      }
    };

    const readCachedDefinition = async (): Promise<FormDefinition | null> => {
      try {
        const cached = await getCachedForm(cacheKey);
        if (!cached) return null;
        return {
          campaignId: cached.campaignId,
          campaignName: cached.campaignName,
          fields: cached.fields,
          qrToken: mode === "qr" ? qrToken : null,
          qrLabel: cached.qrLabel,
          updatedAt: cached.updatedAt,
        };
      } catch {
        return null;
      }
    };

    const load = async () => {
      const cachedDefinition = await readCachedDefinition();
      if (!active) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        if (cachedDefinition) {
          await applyDefinition(cachedDefinition, true);
        } else {
          setLoadError(null);
          setLoadState("offline-unavailable");
        }
        return;
      }
      try {
        let next: FormDefinition;
        if (mode === "qr") {
          const response = await getPublicQr(qrToken ?? "", controller.signal);
          next = {
            campaignId: response.campaign.id,
            campaignName: response.campaign.name,
            fields: response.campaign.fields,
            qrToken,
            qrLabel: response.qr.label,
            updatedAt: response.campaign.updatedAt,
          };
        } else {
          const response =
            mode === "slug"
              ? await getPublicCampaignBySlug(
                  slugProp ?? "",
                  controller.signal,
                )
              : await getPublicCampaign(
                  campaignIdProp ?? "",
                  controller.signal,
                );
          next = {
            campaignId: response.id,
            campaignName: response.name,
            fields: response.fields,
            qrToken: null,
            qrLabel: null,
            updatedAt: null,
          };
        }
        if (!active) return;
        void putCachedForm({
          cacheKey,
          campaignId: next.campaignId,
          qrToken: next.qrToken,
          campaignName: next.campaignName,
          fields: next.fields,
          qrLabel: next.qrLabel,
          updatedAt: next.updatedAt,
          fetchedAt: new Date().toISOString(),
        }).catch(() => {});
        await applyDefinition(next, false);
      } catch (error) {
        if (!active) return;
        const aborted =
          error instanceof DOMException && error.name === "AbortError";
        if (aborted && !timedOut) return;
        if (error instanceof ApiError && error.status === 404) {
          setLoadState("missing");
          return;
        }
        if (error instanceof ApiError && error.status === 410) {
          setLoadState("paused");
          return;
        }
        if (error instanceof ApiError && error.status === 400) {
          setLoadState("missing");
          return;
        }
        const networkFailure =
          timedOut ||
          !(error instanceof ApiError) ||
          error.status === 0;
        try {
          const cached =
            cachedDefinition ?? (await getCachedForm(cacheKey));
          if (!active) return;
          if (cached) {
            const cachedRecord: FormDefinition = {
              campaignId: cached.campaignId,
              campaignName: cached.campaignName,
              fields: cached.fields,
              qrToken: mode === "qr" ? qrToken : null,
              qrLabel: cached.qrLabel,
              updatedAt: cached.updatedAt,
            };
            await applyDefinition(cachedRecord, true);
            return;
          }
        } catch {
          // Fall through to the honest error/offline state below.
        }
        if (!active) return;
        if (networkFailure) {
          setLoadError(null);
          setLoadState("offline-unavailable");
        } else {
          setLoadError(
            error instanceof ApiError
              ? error.message
              : "Couldn't load this form. Try again.",
          );
          setLoadState("error");
        }
      } finally {
        clearTimeout(timeout);
      }
    };

    void load();
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [
    attempt,
    cacheKey,
    campaignIdProp,
    commitDefinition,
    mode,
    qrToken,
    queryRouteEntries,
    slugProp,
    setFocusUuidState,
    setViewState,
  ]);

  useEffect(() => {
    const unsubscribe = subscribeOutboxSync((event) => {
      if (!mountedRef.current) return;
      const current = definitionRef.current;
      if (event.type === "sync-start") {
        setSyncInFlight(true);
        return;
      }
      if (event.type === "sync-end") {
        setSyncInFlight(false);
        setAttemptingUuid(null);
        return;
      }
      const matches = Boolean(
        current &&
          event.entry.campaignId === current.campaignId &&
          event.entry.qrToken === current.qrToken,
      );
      if (event.type === "attempt") {
        if (matches) setAttemptingUuid(event.entry.client_uuid);
        return;
      }
      if (!matches) return;

      if (event.type === "queued") {
        setAttemptingUuid(null);
        void refreshRouteEntries();
        return;
      }

      if (event.type === "needs_attention") {
        setAttemptingUuid(null);
        reconcileNeedsAttentionEntry(event.entry.client_uuid);
        return;
      }

      if (event.type === "confirmed") {
        setAttemptingUuid(null);
        reconcileConfirmedEntry(event.entry.client_uuid);
      }
    });
    return unsubscribe;
  }, [
    reconcileConfirmedEntry,
    reconcileNeedsAttentionEntry,
    refreshRouteEntries,
  ]);

  useEffect(() => {
    return subscribeOutboxChanges((message) => {
      if (!mountedRef.current || !definitionRef.current) return;
      if (message.state === "confirmed") {
        reconcileConfirmedEntry(message.clientUuid);
      } else if (message.state === "needs_attention") {
        reconcileNeedsAttentionEntry(message.clientUuid);
      } else {
        void refreshRouteEntries();
      }
    });
  }, [reconcileConfirmedEntry, reconcileNeedsAttentionEntry, refreshRouteEntries]);

  useEffect(() => {
    if (loadState !== "ready" || !definition) return;
    const handleOnline = () => {
      void triggerOutboxSyncNow();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void triggerOutboxSyncNow();
      }
    };
    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibility);
    void triggerOutboxSyncNow();
    return () => {
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [definition, loadState]);

  useEffect(() => {
    if (view === "success") successHeadingRef.current?.focus();
  }, [view]);

  useEffect(() => {
    let cancelled = false;
    let loadHandler: (() => void) | null = null;

    const primeCache = async () => {
      try {
        if (!("serviceWorker" in navigator)) return;
        const registration = await navigator.serviceWorker.ready;
        if (cancelled) return;
        const worker =
          registration.active ??
          registration.waiting ??
          registration.installing;
        if (!worker) return;
        const urls = new Set<string>([window.location.href]);
        try {
          performance.getEntriesByType("resource").forEach((entry) => {
            if (!("name" in entry)) return;
            const raw = String(entry.name);
            try {
              const url = new URL(raw, window.location.origin);
              if (
                url.origin === window.location.origin &&
                (url.pathname.startsWith("/_next/static/") ||
                  url.pathname.startsWith("/media/") ||
                  url.pathname.startsWith("/f/"))
              ) {
                if (url.pathname !== "/f/sw.js") urls.add(url.href);
              }
            } catch {
              // Ignore malformed resource URLs.
            }
          });
        } catch {
          // Resource timing can be unavailable; the document URL still primes.
        }
        worker.postMessage({ type: "CACHE_URLS", urls: Array.from(urls) });
      } catch {
        // Registration/priming failures fall back to normal network behavior.
      }
    };

    const register = async () => {
      if (!("serviceWorker" in navigator)) return;
      try {
        await navigator.serviceWorker.register("/f/sw.js", {
          scope: "/f/",
        });
        if (cancelled) return;
        if (document.readyState === "complete") {
          void primeCache();
        } else {
          loadHandler = () => {
            void primeCache();
          };
          window.addEventListener("load", loadHandler, { once: true });
        }
      } catch {
        // Service workers are an enhancement, never a requirement.
      }
    };

    void register();
    return () => {
      cancelled = true;
      if (loadHandler) window.removeEventListener("load", loadHandler);
    };
  }, []);

  const handleRetryLoad = useCallback(() => {
    setLoadState("loading");
    setLoadError(null);
    setAttempt((value) => value + 1);
  }, []);

  const handleRetryNow = useCallback(() => {
    void triggerOutboxSyncNow();
    if (routeEntries.some((entry) => entry.state === "queued")) {
      requestOutboxBackgroundSync();
    }
  }, [routeEntries]);

  function updateValue(key: string, value: FieldValue) {
    setValues((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => {
      if (!(key in previous)) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
    if (formError) setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!definition || submitting || view !== "form") return;

    const nextErrors = validateFields(definition.fields, values);
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstError(definition.fields, nextErrors);
      return;
    }

    if (!uuidRef.current) uuidRef.current = createClientUuid();
    const clientUuid = uuidRef.current;
    const data = buildLeadData(definition.fields, values);
    const controller = new AbortController();
    submitControllerRef.current?.abort();
    submitControllerRef.current = controller;
    setSubmitting(true);

    try {
      let existingEntry: OutboxEntry | null = null;
      try {
        existingEntry = await getOutboxEntry(clientUuid);
      } catch {
        existingEntry = null;
      }
      const resumingExisting = existingEntry !== null;
      const prewriteAt = new Date().toISOString();
      const prewriteEntry: OutboxEntry = {
        client_uuid: clientUuid,
        campaignId: definition.campaignId,
        qrToken: definition.qrToken,
        data,
        createdAt: existingEntry?.createdAt ?? prewriteAt,
        state: "queued",
        attempts: existingEntry?.attempts ?? 0,
        lastAttemptAt: existingEntry?.lastAttemptAt ?? null,
        lastError: existingEntry?.lastError ?? null,
        nextAttemptAt: null,
        leaseId: null,
        leaseUntil: null,
      };
      try {
        await putOutboxEntry(prewriteEntry);
      } catch {
        setFormError(
          "Couldn't save your details on this device. Please check browser storage and try again.",
        );
        return;
      }
      if (controller.signal.aborted) return;

      const outcome = await submitLeadOnce(
        {
          client_uuid: clientUuid,
          campaignId: definition.campaignId,
          qrToken: definition.qrToken,
          data,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;

      if (outcome.kind === "confirmed") {
        try {
          await deleteOutboxEntry(clientUuid);
        } catch {
          // Server confirmed; local cleanup will be retried later if possible.
        }
        publishOutboxChange(clientUuid, "confirmed");
        clearConfirmedLocalState();
        await refreshRouteEntries();
        setFocusUuidState(null);
        setViewState("success");
        return;
      }

      if (outcome.kind === "retryable") {
        let latest: OutboxEntry | null = null;
        try {
          latest = await getOutboxEntry(clientUuid);
        } catch {
          latest = null;
        }
        const base = latest ?? prewriteEntry;
        const attempts = base.attempts + 1;
        const nowMs = Date.now();
        const retryDelayMs =
          outcome.retryAfterMs != null
            ? Math.max(0, Math.round(outcome.retryAfterMs))
            : nextBackoffDelayMs(attempts);
        const entry: OutboxEntry = {
          ...base,
          campaignId: definition.campaignId,
          qrToken: definition.qrToken,
          data,
          createdAt: base.createdAt,
          state: "queued",
          attempts,
          lastAttemptAt: new Date(nowMs).toISOString(),
          lastError: outcome.message,
          nextAttemptAt: new Date(nowMs + retryDelayMs).toISOString(),
          leaseId: null,
          leaseUntil: null,
        };
        try {
          await putOutboxEntry(entry);
        } catch {
          setFormError(
            "Couldn't save your details on this device. Please check browser storage and try again.",
          );
          return;
        }
        publishOutboxChange(clientUuid, "queued");
        requestOutboxBackgroundSync();
        setErrors({});
        setFormError(null);
        setFocusUuidState(clientUuid);
        setViewState("queued");
        await refreshRouteEntries();
        scheduleOutboxRetry(retryDelayMs);
        return;
      }

      if (resumingExisting) {
        let latest: OutboxEntry | null = null;
        try {
          latest = await getOutboxEntry(clientUuid);
        } catch {
          latest = null;
        }
        const base = latest ?? prewriteEntry;
        const stored: OutboxEntry = {
          ...base,
          campaignId: definition.campaignId,
          qrToken: definition.qrToken,
          data,
          createdAt: base.createdAt,
          state: "needs_attention",
          attempts: base.attempts + 1,
          lastAttemptAt: new Date().toISOString(),
          lastError: outcome.message,
          nextAttemptAt: null,
          leaseId: null,
          leaseUntil: null,
        };
        try {
          await putOutboxEntry(stored);
        } catch {
          setFormError(
            "Couldn't save your details on this device. Please check browser storage and try again.",
          );
          return;
        }
        publishOutboxChange(clientUuid, "needs_attention");
        setErrors({});
        setFormError(null);
        setFocusUuidState(clientUuid);
        await refreshRouteEntries();
        setViewState("needs_attention");
        return;
      }

      try {
        await deleteOutboxEntry(clientUuid);
      } catch {
        // The prewrite may already be gone.
      }
      void refreshRouteEntries();

      if (outcome.status === 400 && outcome.code === "VALIDATION_ERROR") {
        const fieldKeys = new Set(definition.fields.map((field) => field.key));
        const { fieldErrors, hasGeneral } = extractIssueErrors(
          outcome.details,
          fieldKeys,
        );
        setErrors(fieldErrors);
        const hasFieldErrors = Object.keys(fieldErrors).length > 0;
        if (hasFieldErrors) {
          setFormError(
            "Please check the highlighted fields and try again.",
          );
          focusFirstError(definition.fields, fieldErrors);
        } else if (hasGeneral) {
          setFormError(
            "Some details couldn't be accepted. Please review the form and try again.",
          );
        } else {
          setFormError(
            outcome.message || "Please check the form and try again.",
          );
        }
      } else if (outcome.status === 404) {
        setLoadState("missing");
      } else if (outcome.status === 410) {
        setLoadState("paused");
      } else {
        setFormError(
          outcome.message || "Couldn't submit your details. Please review the form and try again.",
        );
      }
    } catch (error) {
      if (
        controller.signal.aborted ||
        (error instanceof DOMException && error.name === "AbortError")
      ) {
        return;
      }
      setFormError(
        "Couldn't submit your details. Check your connection and try again.",
      );
    } finally {
      if (!controller.signal.aborted) setSubmitting(false);
    }
  }

  const handleResetToForm = useCallback(
    (options?: { preserveEntry?: OutboxEntry }) => {
      const current = definitionRef.current;
      if (!current) return;
      setErrors({});
      setFormError(null);
      setSubmitting(false);
      if (options?.preserveEntry) {
        uuidRef.current = options.preserveEntry.client_uuid;
        setValues(valuesFromEntryData(current.fields, options.preserveEntry.data));
      } else {
        uuidRef.current = null;
        setValues(buildInitialValues(current.fields));
      }
      setFocusUuidState(null);
      setViewState("form");
    },
    [setFocusUuidState, setViewState],
  );

  const handleReviewDetails = useCallback(() => {
    const current = definitionRef.current;
    if (!current) return;
    const entry =
      routeEntries.find((item) => item.client_uuid === focusUuid) ??
      routeEntries.find((item) => item.state === "needs_attention") ??
      routeEntries[0];
    if (!entry) {
      handleResetToForm();
      return;
    }
    handleResetToForm({ preserveEntry: entry });
  }, [focusUuid, handleResetToForm, routeEntries]);

  const handleOpenPendingView = useCallback(() => {
    const attention = routeEntries.find(
      (entry) => entry.state === "needs_attention",
    );
    const queued = routeEntries.find((entry) => entry.state === "queued");
    const target = attention ?? queued ?? routeEntries[0];
    if (!target) return;
    setFocusUuidState(target.client_uuid);
    setViewState(attention ? "needs_attention" : "queued");
  }, [routeEntries, setFocusUuidState, setViewState]);

  function renderField(field: FieldDefinition): ReactNode {
    const value = values[field.key];
    const error = errors[field.key];

    if (field.type === "boolean") {
      return (
        <Checkbox
          key={field.key}
          id={publicFieldId(field.key)}
          name={field.key}
          label={
            <>
              {field.label}
              {field.required ? (
                <span className="input-required" aria-hidden="true">
                  {" "}
                  *
                </span>
              ) : null}
            </>
          }
          checked={value === true}
          disabled={submitting}
          error={error}
          onChange={(event) => updateValue(field.key, event.target.checked)}
        />
      );
    }

    if (field.type === "select") {
      return (
        <Select
          key={field.key}
          id={publicFieldId(field.key)}
          name={field.key}
          label={field.label}
          required={field.required}
          value={typeof value === "string" ? value : ""}
          disabled={submitting}
          error={error}
          onChange={(event) => updateValue(field.key, event.target.value)}
        >
          <option value="">Select an option</option>
          {field.options.map((option, index) => (
            <option key={`${option}-${index}`} value={option}>
              {option}
            </option>
          ))}
        </Select>
      );
    }

    const today = new Date().toISOString().slice(0, 10);
    return (
      <Input
        key={field.key}
        id={publicFieldId(field.key)}
        name={field.key}
        type={
          field.type === "email"
            ? "email"
            : field.type === "date"
              ? "date"
              : "text"
        }
        label={field.label}
        required={field.required}
        value={typeof value === "string" ? value : ""}
        disabled={submitting}
        error={error}
        placeholder={
          field.type === "email"
            ? "name@example.com"
            : field.type === "text"
              ? "Type your answer"
              : undefined
        }
        maxLength={
          field.type === "text" ? 500 : field.type === "email" ? 254 : undefined
        }
        max={
          field.type === "date" && field.key === "dateOfBirth"
            ? today
            : undefined
        }
        autoComplete={AUTOCOMPLETE[field.key]}
        inputMode={field.type === "email" ? "email" : undefined}
        onChange={(event) => updateValue(field.key, event.target.value)}
      />
    );
  }

  const queuedEntries = routeEntries.filter((entry) => entry.state === "queued");
  const attentionEntries = routeEntries.filter(
    (entry) => entry.state === "needs_attention",
  );
  const focusEntry =
    routeEntries.find((entry) => entry.client_uuid === focusUuid) ??
    attentionEntries[0] ??
    queuedEntries[0] ??
    null;
  const attemptMatchesRoute = Boolean(
    attemptingUuid && routeEntries.some((entry) => entry.client_uuid === attemptingUuid),
  );
  const indicatorSending = attemptMatchesRoute;

  let content: ReactNode;

  if (loadState === "loading") {
    content = <PublicFormSkeleton />;
  } else if (loadState === "missing") {
    content = (
      <section className="public-card" aria-label="Form unavailable">
        <div className="public-state">
          <span className="public-state-icon" aria-hidden="true">
            <SearchX size={24} strokeWidth={1.75} />
          </span>
          <p className="eyebrow eyebrow-muted">FORM UNAVAILABLE</p>
          <h1 className="public-title">This form isn&apos;t available</h1>
          <p className="public-intro">
            The link may be incorrect, or this campaign may have been closed.
            Check the link or QR code and try again.
          </p>
        </div>
      </section>
    );
  } else if (loadState === "paused") {
    content = (
      <section className="public-card" aria-labelledby="public-paused-title">
        <div className="public-state">
          <span
            className="public-state-icon public-state-icon-paused"
            aria-hidden="true"
          >
            <QrCode size={24} strokeWidth={1.75} />
          </span>
          <p className="eyebrow eyebrow-muted">QR CODE PAUSED</p>
          <h1 id="public-paused-title" className="public-title">
            This QR code is no longer active
          </h1>
          <p className="public-intro">
            Please ask the admissions team for the current QR code to open the
            form.
          </p>
        </div>
      </section>
    );
  } else if (loadState === "offline-unavailable") {
    content = (
      <section className="public-card" aria-labelledby="public-offline-title">
        <div className="public-state">
          <span className="public-state-icon" aria-hidden="true">
            <WifiOff size={24} strokeWidth={1.75} />
          </span>
          <p className="eyebrow eyebrow-muted">OFFLINE</p>
          <h1 id="public-offline-title" className="public-title">
            {OFFLINE_FIRST_LOAD_MESSAGE}
          </h1>
          <p className="public-intro">
            After this form loads once on this device, it will keep working if
            the connection drops.
          </p>
        </div>
        <Button
          type="button"
          variant="glass"
          className="mt-5"
          icon={<RefreshCw size={15} aria-hidden="true" />}
          onClick={handleRetryLoad}
        >
          Retry
        </Button>
      </section>
    );
  } else if (loadState === "error" || !definition) {
    content = (
      <section className="public-card" aria-labelledby="public-error-title">
        <p className="eyebrow eyebrow-muted">CONNECTION PROBLEM</p>
        <h1 id="public-error-title" className="public-title">
          Couldn&apos;t load this form
        </h1>
        <p className="public-intro">
          Check your connection and try again in a moment.
        </p>
        <div
          role="alert"
          className="public-alert mt-4 flex items-start gap-2.5"
        >
          <TriangleAlert
            size={16}
            strokeWidth={2}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">
            {loadError ?? "Couldn't load this form. Try again."}
          </span>
        </div>
        <Button
          type="button"
          variant="glass"
          className="mt-5"
          icon={<RefreshCw size={15} aria-hidden="true" />}
          onClick={handleRetryLoad}
        >
          Try again
        </Button>
      </section>
    );
  } else if (view === "queued") {
    content = (
      <section className="public-card public-card-queued" aria-labelledby="public-queued-title">
        <div className="public-state" role="status" aria-live="polite">
          <span
            className="public-state-icon public-state-icon-queued"
            aria-hidden="true"
          >
            <Clock size={25} strokeWidth={1.9} />
          </span>
          <p className="eyebrow eyebrow-muted">WAITING TO SEND</p>
          <h1 id="public-queued-title" className="public-title">
            Saved on this device
          </h1>
          <p className="public-intro">{QUEUED_MESSAGE}</p>
          <div className="public-sync-indicator" data-state={indicatorSending ? "sending" : "waiting"}>
            <RefreshCw
              size={14}
              strokeWidth={2}
              className={indicatorSending ? "animate-spin" : undefined}
              aria-hidden="true"
            />
            <span>{indicatorSending ? "Sending…" : "Waiting to send"}</span>
          </div>
          {queuedEntries.length > 1 ? (
            <p className="public-queue-count">
              {queuedEntries.length} responses from this device are waiting to
              send.
            </p>
          ) : null}
          <p className="public-privacy-note">
            Your details stay on this device until the server confirms them.
          </p>
          <div className="public-queue-actions">
            <Button
              type="button"
              className="public-submit"
              icon={
                <RefreshCw size={15} strokeWidth={2} aria-hidden="true" />
              }
              loading={syncInFlight && queuedEntries.length > 0}
              disabled={queuedEntries.length === 0}
              onClick={handleRetryNow}
            >
              Retry now
            </Button>
            <Button
              type="button"
              variant="glass"
              onClick={() => handleResetToForm()}
            >
              Submit another response
            </Button>
          </div>
        </div>
      </section>
    );
  } else if (view === "needs_attention") {
    content = (
      <section
        className="public-card public-card-attention"
        aria-labelledby="public-attention-title"
      >
        <div className="public-state" role="alert">
          <span
            className="public-state-icon public-state-icon-warning"
            aria-hidden="true"
          >
            <TriangleAlert size={24} strokeWidth={1.9} />
          </span>
          <p className="eyebrow eyebrow-muted">NOT SENT YET</p>
          <h1 id="public-attention-title" className="public-title">
            Your response needs attention
          </h1>
          <p className="public-intro">
            We saved your details on this device, but they could not be sent
            yet. Reopen the form and review them before trying again.
          </p>
          {focusEntry?.lastError ? (
            <div className="public-alert mt-4 flex items-start gap-2.5 text-left">
              <TriangleAlert
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span className="min-w-0 break-words">
                {focusEntry.lastError}
              </span>
            </div>
          ) : null}
          {attentionEntries.length > 1 ? (
            <p className="public-queue-count">
              {attentionEntries.length} responses on this device need review.
            </p>
          ) : null}
          <p className="public-privacy-note">
            Your details are still stored only on this device.
          </p>
          <div className="public-queue-actions">
            <Button
              type="button"
              className="public-submit"
              onClick={handleReviewDetails}
            >
              Review details
            </Button>
            <Button
              type="button"
              variant="glass"
              onClick={() => handleResetToForm()}
            >
              Submit another response
            </Button>
          </div>
        </div>
      </section>
    );
  } else if (view === "success") {
    content = (
      <div className="public-success-stage">
        <CelebrationLottie className="public-success-float" />
        <section
          className="public-card public-card-success"
          aria-labelledby="public-success-title"
        >
          <div className="public-success-burst" aria-hidden="true">
            <CelebrationLottie speed={0.75} />
          </div>
          <div className="public-state" role="status" aria-live="polite">
            <span
              className="public-state-icon public-state-icon-success"
              aria-hidden="true"
            >
              <Check size={26} strokeWidth={2.2} />
            </span>
            <p className="eyebrow">RESPONSE RECEIVED</p>
            <h1
              id="public-success-title"
              ref={successHeadingRef}
              tabIndex={-1}
              className="public-title"
            >
              {SUCCESS_MESSAGE}
            </h1>
            <p className="public-sync-indicator" data-state="sent">
              <Check size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>Sent</span>
            </p>
            <p className="public-intro">
              Your response has been sent to the admissions team for{" "}
              <span className="public-success-campaign break-words">
                {definition.campaignName}
              </span>
              .
            </p>
            {queuedEntries.length > 0 ? (
              <p className="public-queue-count">
                {queuedEntries.length}{" "}
                {queuedEntries.length === 1 ? "other response" : "other responses"}{" "}
                from this device{" "}
                {queuedEntries.length === 1 ? "is" : "are"} still waiting to
                send.
              </p>
            ) : null}
            <Button
              type="button"
              variant="glass"
              className="mt-6"
              icon={<RefreshCw size={15} aria-hidden="true" />}
              onClick={() => handleResetToForm()}
            >
              Submit another response
            </Button>
          </div>
        </section>
      </div>
    );
  } else {
    const hasRequired = definition.fields.some((field) => field.required);
    content = (
      <section className="public-card" aria-labelledby="public-form-title">
        <p className="eyebrow">PUBLIC FORM</p>
        <h1 id="public-form-title" className="public-title">
          {definition.campaignName}
        </h1>
        <p className="public-intro">
          Fill in your details below.
          {hasRequired ? (
            <>
              {" "}
              Fields marked with{" "}
              <span className="public-asterisk" aria-hidden="true">
                *
              </span>
              <span className="sr-only">an asterisk</span> are required.
            </>
          ) : null}
        </p>
        {fromCache ? (
          <p className="public-cache-note" role="status">
            Offline — showing the saved copy of this form.
          </p>
        ) : null}
        {routeEntries.length > 0 ? (
          <div className="public-outbox-banner" role="status">
            <span>
              {attentionEntries.length > 0
                ? `${attentionEntries.length} ${attentionEntries.length === 1 ? "response needs" : "responses need"} review.`
                : `${queuedEntries.length} ${queuedEntries.length === 1 ? "response is" : "responses are"} waiting to send.`}
            </span>
            <div className="public-outbox-banner-actions">
              {queuedEntries.length > 0 ? (
                <button
                  type="button"
                  className="public-text-btn"
                  onClick={handleRetryNow}
                >
                  Retry now
                </button>
              ) : null}
              <button
                type="button"
                className="public-text-btn"
                onClick={handleOpenPendingView}
              >
                View pending
              </button>
            </div>
          </div>
        ) : null}

        <form className="public-form" onSubmit={handleSubmit} noValidate>
          <div className="public-form-fields">
            {definition.fields.map(renderField)}
          </div>

          {formError ? (
            <div
              id="public-form-error"
              role="alert"
              className="public-alert flex items-start gap-2.5"
            >
              <TriangleAlert
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span className="min-w-0 break-words">{formError}</span>
            </div>
          ) : null}

          <Button
            type="submit"
            fullWidth
            className="public-submit"
            loading={submitting}
            aria-describedby={formError ? "public-form-error" : undefined}
          >
            {submitting ? "Sending…" : "Submit response"}
          </Button>
        </form>
      </section>
    );
  }

  return <PublicFormShell>{content}</PublicFormShell>;
}

export default PublicForm;
