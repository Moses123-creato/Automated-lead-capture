"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Printer, QrCode, RefreshCw, TriangleAlert } from "lucide-react";
import {
  ApiError,
  createQrCode,
  fetchQrArtifact,
  listCampaigns,
  listQrCodes,
  qrArtifactFilename,
  updateQrCode,
  type CampaignDTO,
  type LeadDTO,
  type QrCodeDTO,
} from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import { useLeadStream } from "@/lib/realtime";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Button, buttonVariants } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { GlassCard } from "@/components/ui/Glass";
import { LivePill } from "@/components/ui/Badges";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { QrCodesSkeleton } from "@/components/loading/QrCodesSkeleton";
import {
  QrCampaignGroup,
  type QrCampaignGroupData,
} from "./QrCampaignGroup";
import { QrCreateDialog } from "./QrCreateDialog";
import { QrPrintSheets } from "./QrPrintSheets";
import { QrSummaryStrip } from "./QrSummaryStrip";
import type { QrArtifactState, QrPendingAction } from "./types";

interface CreateFor {
  campaignId: string;
  campaignName: string;
  existingCount: number;
}

interface ConfirmState {
  kind: "pause" | "reactivate";
  qr: QrCodeDTO;
}

function sortCampaignQrs(qrCodes: QrCodeDTO[]): QrCodeDTO[] {
  return [...qrCodes].sort((left, right) => {
    if (left.isPrimary !== right.isPrimary) return left.isPrimary ? -1 : 1;
    return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
  });
}

function waitForPrintImages(expectedCount: number): Promise<boolean> {
  const startedAt = Date.now();
  return new Promise((resolve) => {
    const check = () => {
      const images = Array.from(
        document.querySelectorAll<HTMLImageElement>(".qr-print-root img"),
      );
      if (
        images.length === expectedCount &&
        images.every((image) => image.complete && image.naturalWidth > 0)
      ) {
        resolve(true);
        return;
      }
      if (Date.now() - startedAt > 5000) {
        resolve(false);
        return;
      }
      window.setTimeout(check, 40);
    };
    window.requestAnimationFrame(() => window.setTimeout(check, 0));
  });
}

export default function QrCodesView() {
  const router = useRouter();
  const { toast } = useToast();

  const [qrCodes, setQrCodes] = useState<QrCodeDTO[] | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignDTO[] | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [artifacts, setArtifacts] = useState<Record<string, QrArtifactState>>(
    {},
  );
  const [createFor, setCreateFor] = useState<CreateFor | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [pending, setPending] = useState<QrPendingAction | null>(null);
  const [printIds, setPrintIds] = useState<string[]>([]);
  const [printPreparing, setPrintPreparing] = useState(false);

  const qrCodesRef = useRef<QrCodeDTO[] | null>(null);
  const listControllerRef = useRef<AbortController | null>(null);
  const listRequestIdRef = useRef(0);
  const artifactsRef = useRef<Record<string, QrArtifactState>>({});
  const artifactPromisesRef = useRef<Map<string, Promise<Blob>>>(new Map());
  const artifactControllersRef = useRef<Map<string, AbortController>>(new Map());
  const artifactUrlsRef = useRef<Map<string, string>>(new Map());
  const seenLeadsRef = useRef<Set<string>>(new Set());
  const pendingRef = useRef(false);
  const confirmBusyRef = useRef(false);
  const printPreparingRef = useRef(false);
  const printCleanupRef = useRef<(() => void) | null>(null);

  const commitQrCodes = useCallback((next: QrCodeDTO[] | null) => {
    qrCodesRef.current = next;
    setQrCodes(next);
  }, []);

  const handleUnauthorized = useCallback(() => {
    clearToken();
    setCreateFor(null);
    setConfirmState(null);
    router.replace("/login");
  }, [router]);

  const loadAll = useCallback(
    async (mode: "initial" | "silent"): Promise<boolean> => {
      const token = getToken();
      if (!token) {
        handleUnauthorized();
        return false;
      }
      listControllerRef.current?.abort();
      const controller = new AbortController();
      listControllerRef.current = controller;
      const requestId = ++listRequestIdRef.current;
      try {
        const [qrResponse, campaignResponse] = await Promise.all([
          listQrCodes(token, undefined, controller.signal),
          listCampaigns(token, controller.signal),
        ]);
        if (controller.signal.aborted || requestId !== listRequestIdRef.current) {
          return false;
        }
        commitQrCodes(qrResponse.qrCodes);
        setCampaigns(campaignResponse.campaigns);
        setPhase("ready");
        setErrorMessage(null);
        return true;
      } catch (error) {
        if (controller.signal.aborted || requestId !== listRequestIdRef.current) {
          return false;
        }
        if (error instanceof DOMException && error.name === "AbortError") {
          return false;
        }
        if (error instanceof ApiError && error.status === 401) {
          handleUnauthorized();
          return false;
        }
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Could not load QR codes.";
        if (mode === "initial" || qrCodesRef.current === null) {
          setPhase("error");
          setErrorMessage(message);
        } else {
          toast(message, "error");
        }
        return false;
      }
    },
    [commitQrCodes, handleUnauthorized, toast],
  );

  const handleLead = useCallback(
    (lead: LeadDTO) => {
      if (!lead || !lead.qrCodeId) return;
      const idKey = `id:${lead.id}`;
      const uuidKey = `uuid:${lead.clientUuid}`;
      if (
        seenLeadsRef.current.has(idKey) ||
        seenLeadsRef.current.has(uuidKey)
      ) {
        return;
      }
      seenLeadsRef.current.add(idKey);
      seenLeadsRef.current.add(uuidKey);

      const current = qrCodesRef.current;
      if (!current) return;
      let matched = false;
      const next = current.map((qr) => {
        if (qr.id !== lead.qrCodeId) return qr;
        matched = true;
        const previousTime = qr.lastLeadAt
          ? new Date(qr.lastLeadAt).getTime()
          : Number.NEGATIVE_INFINITY;
        const nextTime = new Date(lead.createdAt).getTime();
        return {
          ...qr,
          leadCount: qr.leadCount + 1,
          lastLeadAt:
            Number.isFinite(nextTime) && nextTime > previousTime
              ? lead.createdAt
              : qr.lastLeadAt,
        };
      });
      if (matched) commitQrCodes(next);
    },
    [commitQrCodes],
  );

  const realtime = useLeadStream(handleLead);
  const realtimeStatus = realtime?.status ?? "reconnecting";
  const reconnectCount = realtime?.reconnectCount ?? 0;
  const reconnect = realtime?.reconnect ?? (() => {});
  const lastReconnectRef = useRef(reconnectCount);

  const setArtifactState = useCallback(
    (id: string, next: QrArtifactState) => {
      artifactsRef.current = { ...artifactsRef.current, [id]: next };
      setArtifacts(artifactsRef.current);
    },
    [],
  );

  const fetchArtifact = useCallback(
    (qr: QrCodeDTO, options?: { force?: boolean }): Promise<Blob> => {
      const existing = artifactsRef.current[qr.id];
      if (!options?.force && existing?.status === "ready" && existing.blob) {
        return Promise.resolve(existing.blob);
      }
      const inFlight = artifactPromisesRef.current.get(qr.id);
      if (!options?.force && inFlight) return inFlight;

      const token = getToken();
      if (!token) {
        handleUnauthorized();
        return Promise.reject(
          new ApiError(
            "Your session has expired. Sign in again.",
            "UNAUTHORIZED",
            401,
          ),
        );
      }

      artifactControllersRef.current.get(qr.id)?.abort();
      const controller = new AbortController();
      artifactControllersRef.current.set(qr.id, controller);
      setArtifactState(qr.id, { status: "loading" });

      const promise: Promise<Blob> = fetchQrArtifact(
        token,
        qr.id,
        "png",
        controller.signal,
      )
        .then((blob) => {
          if (
            controller.signal.aborted ||
            artifactControllersRef.current.get(qr.id) !== controller
          ) {
            throw new DOMException("Aborted", "AbortError");
          }
          const previousUrl = artifactUrlsRef.current.get(qr.id);
          if (previousUrl) URL.revokeObjectURL(previousUrl);
          const url = URL.createObjectURL(blob);
          artifactUrlsRef.current.set(qr.id, url);
          setArtifactState(qr.id, { status: "ready", blob, url });
          return blob;
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") {
            throw error;
          }
          if (error instanceof ApiError && error.status === 401) {
            handleUnauthorized();
          }
          if (artifactControllersRef.current.get(qr.id) === controller) {
            setArtifactState(qr.id, {
              status: "error",
              error:
                error instanceof Error && error.message
                  ? error.message
                  : "Could not load the QR image.",
            });
          }
          throw error;
        })
        .finally(() => {
          if (artifactPromisesRef.current.get(qr.id) === promise) {
            artifactPromisesRef.current.delete(qr.id);
          }
          if (artifactControllersRef.current.get(qr.id) === controller) {
            artifactControllersRef.current.delete(qr.id);
          }
        });
      artifactPromisesRef.current.set(qr.id, promise);
      return promise;
    },
    [handleUnauthorized, setArtifactState],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial fetch is asynchronous; state changes happen after awaiting the API.
    void loadAll("initial");
    return () => {
      listControllerRef.current?.abort();
    };
  }, [loadAll]);

  useEffect(() => {
    if (reconnectCount <= lastReconnectRef.current) return;
    lastReconnectRef.current = reconnectCount;
    if (qrCodesRef.current !== null) void loadAll("silent");
  }, [reconnectCount, loadAll]);

  useEffect(() => {
    if (!qrCodes) return;
    for (const qr of qrCodes) {
      if (artifactsRef.current[qr.id]) continue;
      void fetchArtifact(qr).catch(() => {});
    }
  }, [fetchArtifact, qrCodes]);

  useEffect(() => {
    const controllers = artifactControllersRef.current;
    const promises = artifactPromisesRef.current;
    const urls = artifactUrlsRef.current;
    return () => {
      printCleanupRef.current?.();
      printCleanupRef.current = null;
      listControllerRef.current?.abort();
      controllers.forEach((controller) => controller.abort());
      controllers.clear();
      promises.clear();
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
      artifactsRef.current = {};
    };
  }, []);

  const handleRetryArtifact = useCallback(
    (qr: QrCodeDTO) => {
      void fetchArtifact(qr, { force: true }).catch(() => {});
    },
    [fetchArtifact],
  );

  const handleDownload = useCallback(
    (qr: QrCodeDTO) => {
      const artifact = artifactsRef.current[qr.id];
      if (!artifact || artifact.status !== "ready" || !artifact.blob) return;
      try {
        const url = URL.createObjectURL(artifact.blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = qrArtifactFilename(
          qr.campaignName,
          qr.label,
          qr.publicToken,
        );
        link.rel = "noopener";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast("PNG downloaded", "success");
      } catch {
        toast("Could not download the QR image.", "error");
      }
    },
    [toast],
  );

  const handleCopy = useCallback(
    async (qr: QrCodeDTO) => {
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("Clipboard is unavailable.");
        }
        await navigator.clipboard.writeText(qr.publicUrl);
        toast("QR link copied", "success");
      } catch {
        toast(
          "Could not copy the QR link. Select the URL and copy it manually.",
          "error",
        );
      }
    },
    [toast],
  );

  const handleMakeCurrent = useCallback(
    async (qr: QrCodeDTO) => {
      if (pendingRef.current) return;
      const token = getToken();
      if (!token) {
        handleUnauthorized();
        return;
      }
      pendingRef.current = true;
      setPending({ id: qr.id, action: "primary" });
      try {
        const response = await updateQrCode(token, qr.id, { isPrimary: true });
        const current = qrCodesRef.current ?? [];
        const updated = response.qrCode;
        commitQrCodes(
          current.map((item) => {
            if (item.campaignId !== updated.campaignId) return item;
            if (item.id === updated.id) {
              return {
                ...item,
                ...updated,
                leadCount: item.leadCount,
                lastLeadAt: item.lastLeadAt,
              };
            }
            return { ...item, isPrimary: false };
          }),
        );
        void loadAll("silent");
        toast("QR code made current", "success");
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          handleUnauthorized();
        } else {
          toast(
            error instanceof Error && error.message
              ? error.message
              : "Could not make this QR code current.",
            "error",
          );
        }
      } finally {
        pendingRef.current = false;
        setPending(null);
      }
    },
    [commitQrCodes, handleUnauthorized, loadAll, toast],
  );

  const handleRequestPause = useCallback((qr: QrCodeDTO) => {
    setConfirmError(null);
    setConfirmState({ kind: "pause", qr });
  }, []);

  const handleRequestReactivate = useCallback((qr: QrCodeDTO) => {
    setConfirmError(null);
    setConfirmState({ kind: "reactivate", qr });
  }, []);

  const handleCloseConfirm = useCallback(() => {
    if (confirmBusyRef.current) return;
    setConfirmState(null);
    setConfirmError(null);
  }, []);

  const handleConfirmLifecycle = useCallback(async () => {
    if (!confirmState || confirmBusyRef.current) return;
    const token = getToken();
    if (!token) {
      handleUnauthorized();
      return;
    }
    const { kind, qr } = confirmState;
    const nextActive = kind === "reactivate";
    confirmBusyRef.current = true;
    setConfirmBusy(true);
    setConfirmError(null);
    setPending({ id: qr.id, action: kind });
    try {
      await updateQrCode(token, qr.id, { active: nextActive });
      await loadAll("silent");
      setConfirmState(null);
      toast(nextActive ? "QR code reactivated" : "QR code paused", "success");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleUnauthorized();
      } else {
        const message =
          error instanceof Error && error.message
            ? error.message
            : nextActive
              ? "Could not reactivate the QR code."
              : "Could not pause the QR code.";
        setConfirmError(message);
        toast(message, "error");
      }
    } finally {
      confirmBusyRef.current = false;
      setConfirmBusy(false);
      setPending(null);
    }
  }, [confirmState, handleUnauthorized, loadAll, toast]);

  const handleCreateSubmit = useCallback(
    async (input: { label: string; makePrimary: boolean }) => {
      if (!createFor) return;
      const token = getToken();
      if (!token) {
        handleUnauthorized();
        throw new ApiError(
          "Your session has expired. Sign in again.",
          "UNAUTHORIZED",
          401,
        );
      }
      try {
        const response = await createQrCode(token, createFor.campaignId, input);
        const created = response.qrCode;
        const current = qrCodesRef.current ?? [];
        commitQrCodes([
          ...current.map((item) =>
            created.isPrimary && item.campaignId === created.campaignId
              ? { ...item, isPrimary: false }
              : item,
          ),
          created,
        ]);
        setCreateFor(null);
        toast("QR code created", "success");
        void loadAll("silent");
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          handleUnauthorized();
        }
        throw error;
      }
    },
    [commitQrCodes, createFor, handleUnauthorized, loadAll, toast],
  );

  const handleNewQr = useCallback((group: QrCampaignGroupData) => {
    setCreateFor({
      campaignId: group.campaignId,
      campaignName: group.campaignName,
      existingCount: group.qrCodes.length,
    });
  }, []);

  const runPrint = useCallback(
    async (codes: QrCodeDTO[]) => {
      if (codes.length === 0 || printPreparingRef.current) return;
      const token = getToken();
      if (!token) {
        handleUnauthorized();
        return;
      }
      printPreparingRef.current = true;
      setPrintPreparing(true);
      try {
        try {
          await Promise.all(codes.map((qr) => fetchArtifact(qr)));
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) {
            handleUnauthorized();
            return;
          }
          if (!(error instanceof DOMException && error.name === "AbortError")) {
            toast(
              "Could not prepare the QR sheet because an image failed to load. Nothing was printed.",
              "error",
            );
          }
          return;
        }

        printCleanupRef.current?.();
        printCleanupRef.current = null;
        setPrintIds(codes.map((qr) => qr.id));
        const imagesReady = await waitForPrintImages(codes.length);
        if (!imagesReady) {
          setPrintIds([]);
          toast(
            "The QR image could not be prepared for printing. Try again.",
            "error",
          );
          return;
        }

        let clearTimer: ReturnType<typeof setTimeout> | null = null;
        const clear = () => {
          if (clearTimer) {
            clearTimeout(clearTimer);
            clearTimer = null;
          }
          window.removeEventListener("afterprint", clear);
          if (printCleanupRef.current === clear) printCleanupRef.current = null;
          setPrintIds([]);
        };
        printCleanupRef.current = clear;
        window.addEventListener("afterprint", clear);
        clearTimer = setTimeout(clear, 15000);
        try {
          window.print();
        } catch {
          clear();
          toast("Printing could not be opened in this browser.", "error");
        }
      } finally {
        printPreparingRef.current = false;
        setPrintPreparing(false);
      }
    },
    [fetchArtifact, handleUnauthorized, toast],
  );

  const activePrimaries = useMemo(
    () => (qrCodes ?? []).filter((qr) => qr.isPrimary && qr.active),
    [qrCodes],
  );

  const groups = useMemo<QrCampaignGroupData[]>(() => {
    if (!qrCodes) return [];
    const byCampaign = new Map<string, QrCodeDTO[]>();
    for (const qr of qrCodes) {
      const list = byCampaign.get(qr.campaignId);
      if (list) list.push(qr);
      else byCampaign.set(qr.campaignId, [qr]);
    }
    const result: QrCampaignGroupData[] = [];
    const seen = new Set<string>();
    if (campaigns) {
      for (const campaign of campaigns) {
        seen.add(campaign.id);
        result.push({
          campaignId: campaign.id,
          campaignName: campaign.name,
          campaignCreatedAt: campaign.createdAt,
          qrCodes: sortCampaignQrs(byCampaign.get(campaign.id) ?? []),
        });
      }
    }
    for (const [campaignId, list] of byCampaign) {
      if (seen.has(campaignId)) continue;
      result.push({
        campaignId,
        campaignName: list[0]?.campaignName ?? "Campaign",
        campaignCreatedAt: null,
        qrCodes: sortCampaignQrs(list),
      });
    }
    return result;
  }, [campaigns, qrCodes]);

  const summary = useMemo(() => {
    const list = qrCodes ?? [];
    return {
      campaignsWithQr: new Set(list.map((qr) => qr.campaignId)).size,
      storedQrCodes: list.length,
      leadsViaQr: list.reduce(
        (sum, qr) =>
          sum + (Number.isFinite(qr.leadCount) ? qr.leadCount : 0),
        0,
      ),
    };
  }, [qrCodes]);

  const printQrCodes = useMemo(() => {
    const list = qrCodes ?? [];
    return printIds
      .map((id) => list.find((qr) => qr.id === id))
      .filter((qr): qr is QrCodeDTO => Boolean(qr));
  }, [printIds, qrCodes]);

  const printAllDisabled =
    phase !== "ready" || activePrimaries.length === 0;
  const printDisabledReason =
    phase === "loading"
      ? "Available once QR codes finish loading."
      : phase === "error"
        ? "Available after QR codes load."
        : activePrimaries.length === 0
          ? "No active current QR code to print."
          : null;

  const handlePrintCurrent = useCallback(() => {
    void runPrint(activePrimaries);
  }, [activePrimaries, runPrint]);

  const handlePrintSingle = useCallback(
    (qr: QrCodeDTO) => {
      void runPrint([qr]);
    },
    [runPrint],
  );

  const handleRetryLoad = useCallback(() => {
    setPhase("loading");
    setErrorMessage(null);
    void loadAll("initial");
  }, [loadAll]);

  if (phase === "loading" && qrCodes === null && campaigns === null) {
    return <QrCodesSkeleton />;
  }

  const isReady = phase === "ready" && qrCodes !== null;
  const isEmpty =
    isReady &&
    (qrCodes?.length ?? 0) === 0 &&
    (campaigns?.length ?? 0) === 0;

  return (
    <div className="qr-page-root">
      <div className="flex flex-col gap-5">
        <PageHeader
          overline="QR CODES"
          title="QR Codes"
          subtitle="Every campaign QR code, stored for re-download, with the leads each one brought in."
          actions={
            <div className="qr-header-actions">
              <div className="qr-header-action-row">
                <LivePill
                  status={realtimeStatus}
                  onClick={
                    realtimeStatus !== "live" ? reconnect : undefined
                  }
                />
                <Button
                  variant="primary"
                  icon={<Printer size={16} strokeWidth={2} aria-hidden="true" />}
                  onClick={handlePrintCurrent}
                  disabled={printAllDisabled || printPreparing}
                  loading={printPreparing}
                  title={
                    printDisabledReason ??
                    "Print one sheet per campaign for its current QR code."
                  }
                  aria-label="Print current QR codes"
                  aria-describedby={
                    printDisabledReason ? "qr-print-disabled-hint" : undefined
                  }
                >
                  Print current QRs
                </Button>
              </div>
              {printDisabledReason ? (
                <p id="qr-print-disabled-hint" className="qr-header-hint">
                  {printDisabledReason}
                </p>
              ) : null}
            </div>
          }
        />

        {phase === "error" ? (
          <div className="glass qr-state-card" role="alert">
            <span className="kpi-icon chip-rose" aria-hidden="true">
              <TriangleAlert size={20} strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="card-title">Could not load QR codes</h2>
              <p className="mt-2 text-[14px] leading-[22px] text-[var(--text-muted)]">
                {errorMessage ?? "The QR code list could not be loaded."}
              </p>
            </div>
            <Button
              variant="glass"
              icon={<RefreshCw size={16} strokeWidth={2} aria-hidden="true" />}
              onClick={handleRetryLoad}
            >
              Retry
            </Button>
          </div>
        ) : null}

        {isReady && isEmpty ? (
          <GlassCard padding="lg" className="qr-empty-card">
            <EmptyState
              icon={QrCode}
              iconClassName="chip-cyan"
              title="No campaigns yet"
              description="QR codes appear here as soon as you create a campaign. Every campaign gets a stored primary QR code automatically."
            >
              <Link
                href="/dashboard/campaigns#create-campaign"
                className={cn(
                  buttonVariants({ variant: "glass" }),
                  "qr-action-btn",
                )}
              >
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
                Create campaign
              </Link>
            </EmptyState>
          </GlassCard>
        ) : null}

        {isReady && !isEmpty ? (
          <>
            <QrSummaryStrip
              campaignsWithQr={summary.campaignsWithQr}
              storedQrCodes={summary.storedQrCodes}
              leadsViaQr={summary.leadsViaQr}
            />
            <div className="flex flex-col gap-4">
              {groups.map((group) => (
                <QrCampaignGroup
                  key={group.campaignId}
                  group={group}
                  artifacts={artifacts}
                  pending={pending}
                  onNewQr={handleNewQr}
                  onDownload={handleDownload}
                  onPrint={handlePrintSingle}
                  onCopy={handleCopy}
                  onRetryArtifact={handleRetryArtifact}
                  onMakeCurrent={handleMakeCurrent}
                  onRequestPause={handleRequestPause}
                  onRequestReactivate={handleRequestReactivate}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>

      {createFor ? (
        <QrCreateDialog
          key={`${createFor.campaignId}:${createFor.existingCount}`}
          campaignId={createFor.campaignId}
          campaignName={createFor.campaignName}
          existingCount={createFor.existingCount}
          onClose={() => setCreateFor(null)}
          onSubmit={handleCreateSubmit}
        />
      ) : null}

      <ConfirmDialog
        open={confirmState !== null}
        onClose={handleCloseConfirm}
        onConfirm={() => {
          void handleConfirmLifecycle();
        }}
        title={
          confirmState
            ? confirmState.kind === "pause"
              ? `Pause ${confirmState.qr.label}?`
              : `Reactivate ${confirmState.qr.label}?`
            : ""
        }
        description={
          confirmState ? (
            <div>
              {confirmState.kind === "pause" ? (
                <>
                  <p>
                    New scans of{" "}
                    <strong className="font-semibold text-[var(--text)]">
                      {confirmState.qr.label}
                    </strong>{" "}
                    will no longer open the form. The code stays stored in
                    history and can be downloaded or reactivated at any time;{" "}
                    {formatNumber(confirmState.qr.leadCount)}{" "}
                    {confirmState.qr.leadCount === 1 ? "lead stays" : "leads stay"}{" "}
                    attributed.
                  </p>
                  {confirmState.qr.isPrimary ? (
                    <p className="mt-2">
                      Because this is the current QR code, another active code
                      will become current automatically.
                    </p>
                  ) : null}
                </>
              ) : (
                <p>
                  New scans of{" "}
                  <strong className="font-semibold text-[var(--text)]">
                    {confirmState.qr.label}
                  </strong>{" "}
                  will open the public form again. It becomes current only if
                  the campaign has no active current code.
                </p>
              )}
              {confirmError ? (
                <p role="alert" className="qr-inline-error mt-3">
                  {confirmError}
                </p>
              ) : null}
            </div>
          ) : (
            ""
          )
        }
        confirmLabel={
          confirmState?.kind === "pause"
            ? "Pause QR code"
            : "Reactivate QR code"
        }
        loading={confirmBusy}
      />

      <QrPrintSheets qrCodes={printQrCodes} artifacts={artifacts} />
    </div>
  );
}
