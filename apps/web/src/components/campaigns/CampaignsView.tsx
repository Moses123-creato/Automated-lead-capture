"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Megaphone, Plus, RefreshCw, TriangleAlert } from "lucide-react";
import {
  ApiError,
  deleteCampaign,
  listCampaigns,
  listLeads,
  type CampaignDTO,
  type LeadDTO,
} from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import { useLeadStream, useRealtime } from "@/lib/realtime";
import { formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { GlassCard } from "@/components/ui/Glass";
import { LivePill } from "@/components/ui/Badges";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { CampaignCardsSkeleton } from "@/components/loading/CampaignsSkeleton";
import { CampaignCard, type LeadCountState } from "./CampaignCard";
import { CampaignWorkflowCard } from "./CampaignWorkflowCard";
import {
  DeleteCampaignDialog,
  type DeleteDialogState,
} from "./DeleteCampaignDialog";

type CountsMap = Record<string, LeadCountState>;
type LoadingMode = "initial" | "refresh" | "silent";

export default function CampaignsView() {
  const router = useRouter();
  const { toast } = useToast();
  const {
    status: realtimeStatus,
    reconnectCount,
    reconnect,
  } = useRealtime();

  const [campaigns, setCampaigns] = useState<CampaignDTO[] | null>(null);
  const [counts, setCounts] = useState<CountsMap>({});
  const [listError, setListError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [loading, setLoading] = useState<"initial" | "refresh" | null>(
    "initial",
  );
  const [dialog, setDialog] = useState<DeleteDialogState | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const controllerRef = useRef<AbortController | null>(null);
  const retryControllersRef = useRef<Set<AbortController>>(new Set());
  const listRequestIdRef = useRef(0);
  const countsGenerationRef = useRef(0);
  const loadingRequestIdRef = useRef<number | null>(null);
  const refreshingRef = useRef(false);
  const deletingRef = useRef(false);
  const campaignsRef = useRef<CampaignDTO[] | null>(null);
  const countsRef = useRef<CountsMap>({});
  const createdLocallyRef = useRef<CampaignDTO[]>([]);
  const removedIdsRef = useRef<Set<string>>(new Set());
  const deletingIdsRef = useRef<Set<string>>(new Set());
  const seenLeadIdsRef = useRef<Set<string>>(new Set());
  const lastReconnectRef = useRef(reconnectCount);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const handleUnauthorized = useCallback(() => {
    clearToken();
    setDialog(null);
    setDeleteError(null);
    router.replace("/login");
  }, [router]);

  const updateCampaigns = useCallback((next: CampaignDTO[] | null) => {
    campaignsRef.current = next;
    setCampaigns(next);
  }, []);

  const updateCounts = useCallback(
    (updater: (previous: CountsMap) => CountsMap) => {
      const next = updater(countsRef.current);
      countsRef.current = next;
      setCounts(next);
    },
    [],
  );

  const abortRetries = useCallback(() => {
    retryControllersRef.current.forEach((controller) => controller.abort());
    retryControllersRef.current.clear();
  }, []);

  const removeCampaign = useCallback(
    (id: string) => {
      removedIdsRef.current.add(id);
      createdLocallyRef.current = createdLocallyRef.current.filter(
        (campaign) => campaign.id !== id,
      );
      const previous = campaignsRef.current;
      if (previous) {
        updateCampaigns(previous.filter((campaign) => campaign.id !== id));
      }
      updateCounts((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setHighlightId((previous) => (previous === id ? null : previous));
    },
    [updateCampaigns, updateCounts],
  );

  const loadAll = useCallback(
    async (mode: LoadingMode) => {
      const token = getToken();
      if (!token) {
        clearToken();
        router.replace("/login");
        return;
      }
      if (mode === "refresh" && refreshingRef.current) return;

      controllerRef.current?.abort();
      abortRetries();

      const controller = new AbortController();
      controllerRef.current = controller;
      const requestId = ++listRequestIdRef.current;
      const generation = ++countsGenerationRef.current;
      refreshingRef.current = mode === "refresh";

      if (mode !== "silent") {
        loadingRequestIdRef.current = requestId;
        if (mode === "initial") setListError(null);
        setLoading(mode);
      }

      try {
        const { campaigns: fetched } = await listCampaigns(
          token,
          controller.signal,
        );
        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          requestId !== listRequestIdRef.current
        ) {
          return;
        }

        const fetchedIds = new Set(fetched.map((campaign) => campaign.id));
        const removed = removedIdsRef.current;
        const cleanFetched = fetched.filter(
          (campaign) => !removed.has(campaign.id),
        );
        const extraLocals = createdLocallyRef.current.filter(
          (campaign) =>
            !fetchedIds.has(campaign.id) && !removed.has(campaign.id),
        );
        createdLocallyRef.current = createdLocallyRef.current.filter(
          (campaign) =>
            !fetchedIds.has(campaign.id) && !removed.has(campaign.id),
        );
        const merged = [...extraLocals, ...cleanFetched];

        updateCampaigns(merged);
        setListError(null);
        setRefreshError(null);
        updateCounts((prev) => {
          const next: CountsMap = {};
          for (const campaign of merged) {
            const existing = prev[campaign.id];
            next[campaign.id] =
              existing && existing.status === "ready"
                ? existing
                : { status: "loading" };
          }
          return next;
        });

        await Promise.allSettled(
          merged.map(async (campaign) => {
            try {
              const response = await listLeads(
                token,
                { campaign: campaign.id, page: 1, pageSize: 1 },
                controller.signal,
              );
              if (
                !mountedRef.current ||
                controller.signal.aborted ||
                generation !== countsGenerationRef.current
              ) {
                return;
              }
              if (deletingIdsRef.current.has(campaign.id)) return;
              updateCounts((prev) => ({
                ...prev,
                [campaign.id]: {
                  status: "ready",
                  total: response.pagination.total,
                },
              }));
            } catch (error) {
              if (
                controller.signal.aborted ||
                (error instanceof DOMException && error.name === "AbortError")
              ) {
                return;
              }
              if (
                !mountedRef.current ||
                generation !== countsGenerationRef.current
              ) {
                return;
              }
              if (error instanceof ApiError && error.status === 401) {
                handleUnauthorized();
                return;
              }
              updateCounts((prev) => ({
                ...prev,
                [campaign.id]: {
                  status: "error",
                  message:
                    error instanceof ApiError
                      ? error.message
                      : "Couldn't load lead count.",
                },
              }));
            }
          }),
        );
      } catch (error) {
        if (
          controller.signal.aborted ||
          (error instanceof DOMException && error.name === "AbortError")
        ) {
          return;
        }
        if (!mountedRef.current || requestId !== listRequestIdRef.current) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          handleUnauthorized();
          return;
        }
        const message =
          error instanceof ApiError
            ? error.message
            : "Check your connection and try again.";
        if (campaignsRef.current === null) {
          setListError(message);
        } else {
          setRefreshError(message);
        }
      } finally {
        if (requestId === listRequestIdRef.current) {
          refreshingRef.current = false;
          if (
            loadingRequestIdRef.current !== null &&
            (loadingRequestIdRef.current === requestId || mode === "silent")
          ) {
            loadingRequestIdRef.current = null;
            if (mountedRef.current) setLoading(null);
          }
        }
      }
    },
    [
      abortRetries,
      handleUnauthorized,
      router,
      updateCampaigns,
      updateCounts,
    ],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      controllerRef.current?.abort();
      abortRetries();
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
    };
  }, [abortRetries]);

  useEffect(() => {
    void loadAll("initial");
  }, [loadAll]);

  useEffect(() => {
    if (reconnectCount === lastReconnectRef.current) return;
    lastReconnectRef.current = reconnectCount;
    void loadAll("silent");
  }, [reconnectCount, loadAll]);

  const handleCreated = useCallback(
    (campaign: CampaignDTO) => {
      createdLocallyRef.current = [
        campaign,
        ...createdLocallyRef.current.filter(
          (existing) => existing.id !== campaign.id,
        ),
      ];
      removedIdsRef.current.delete(campaign.id);
      const previous = campaignsRef.current ?? [];
      updateCampaigns([
        campaign,
        ...previous.filter((existing) => existing.id !== campaign.id),
      ]);
      updateCounts((prev) => ({
        ...prev,
        [campaign.id]: { status: "ready", total: 0 },
      }));
      setListError(null);
      setRefreshError(null);
      setHighlightId(campaign.id);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(() => {
        if (mountedRef.current) {
          setHighlightId((previous) =>
            previous === campaign.id ? null : previous,
          );
        }
      }, 1800);
      void loadAll("silent");
    },
    [loadAll, updateCampaigns, updateCounts],
  );

  const handleLiveLead = useCallback(
    (lead: LeadDTO) => {
      if (!lead || typeof lead.id !== "string") return;
      if (seenLeadIdsRef.current.has(lead.id)) return;
      seenLeadIdsRef.current.add(lead.id);
      if (deletingIdsRef.current.has(lead.campaignId)) return;

      const list = campaignsRef.current;
      const known =
        list?.some((campaign) => campaign.id === lead.campaignId) ?? false;
      if (!known) {
        void loadAll("silent");
        return;
      }

      const current = countsRef.current[lead.campaignId];
      if (current && current.status === "ready") {
        updateCounts((prev) => {
          const existing = prev[lead.campaignId];
          if (!existing || existing.status !== "ready") return prev;
          return {
            ...prev,
            [lead.campaignId]: {
              status: "ready",
              total: existing.total + 1,
            },
          };
        });
        return;
      }
      void loadAll("silent");
    },
    [loadAll, updateCounts],
  );

  useLeadStream(handleLiveLead);

  const handleLivePillClick = useCallback(() => {
    reconnect();
    void loadAll("silent");
  }, [loadAll, reconnect]);

  const handleRefresh = useCallback(() => {
    void loadAll("refresh");
  }, [loadAll]);

  const handleRetryCount = useCallback(
    async (campaignId: string) => {
      if (
        !campaignsRef.current?.some((campaign) => campaign.id === campaignId)
      ) {
        return;
      }
      const token = getToken();
      if (!token) {
        handleUnauthorized();
        return;
      }
      const generation = countsGenerationRef.current;
      const controller = new AbortController();
      retryControllersRef.current.add(controller);
      updateCounts((prev) => ({
        ...prev,
        [campaignId]: { status: "loading" },
      }));
      try {
        const response = await listLeads(
          token,
          { campaign: campaignId, page: 1, pageSize: 1 },
          controller.signal,
        );
        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          generation !== countsGenerationRef.current
        ) {
          return;
        }
        updateCounts((prev) => ({
          ...prev,
          [campaignId]: {
            status: "ready",
            total: response.pagination.total,
          },
        }));
      } catch (error) {
        if (
          controller.signal.aborted ||
          (error instanceof DOMException && error.name === "AbortError")
        ) {
          return;
        }
        if (
          !mountedRef.current ||
          generation !== countsGenerationRef.current
        ) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          handleUnauthorized();
          return;
        }
        updateCounts((prev) => ({
          ...prev,
          [campaignId]: {
            status: "error",
            message:
              error instanceof ApiError
                ? error.message
                : "Couldn't load lead count.",
          },
        }));
      } finally {
        retryControllersRef.current.delete(controller);
      }
    },
    [handleUnauthorized, updateCounts],
  );

  const handleDeleteRequest = useCallback((campaign: CampaignDTO) => {
    const current = countsRef.current[campaign.id];
    if (!current || current.status !== "ready") return;
    setDeleteError(null);
    if (current.total > 0) {
      setDialog({ mode: "blocked", campaign, count: current.total });
    } else {
      setDialog({ mode: "confirm", campaign });
    }
  }, []);

  const handleDialogClose = useCallback(() => {
    if (deletingRef.current) return;
    setDialog(null);
    setDeleteError(null);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!dialog || dialog.mode !== "confirm" || deletingRef.current) return;
    const campaign = dialog.campaign;
    const count = countsRef.current[campaign.id];
    if (!count || count.status !== "ready") {
      setDialog(null);
      return;
    }
    if (count.total > 0) {
      setDeleteError(null);
      setDialog({ mode: "blocked", campaign, count: count.total });
      return;
    }

    const token = getToken();
    if (!token) {
      handleUnauthorized();
      return;
    }

    deletingRef.current = true;
    deletingIdsRef.current.add(campaign.id);
    setDeleting(true);
    setDeleteError(null);

    try {
      await deleteCampaign(token, campaign.id);
      if (!mountedRef.current) return;
      removeCampaign(campaign.id);
      setDialog(null);
      toast("Campaign deleted", "success");
    } catch (error) {
      if (!mountedRef.current) return;
      if (error instanceof ApiError && error.status === 401) {
        handleUnauthorized();
        return;
      }
      if (error instanceof ApiError && error.status === 409) {
        const details = (error.details ?? {}) as { leadCount?: unknown };
        const raw = details.leadCount;
        const leadCount =
          typeof raw === "number" && Number.isFinite(raw) && raw >= 0
            ? raw
            : Math.max(1, count.total + 1);
        updateCounts((prev) => ({
          ...prev,
          [campaign.id]: { status: "ready", total: leadCount },
        }));
        setDeleteError(null);
        setDialog({ mode: "blocked", campaign, count: leadCount });
        return;
      }
      if (error instanceof ApiError && error.status === 404) {
        removeCampaign(campaign.id);
        setDialog(null);
        toast("Campaign was already deleted.", "info");
        void loadAll("silent");
        return;
      }
      const detail =
        error instanceof ApiError && error.message ? ` ${error.message}` : "";
      const message = `Couldn't delete campaign. Try again.${detail}`;
      setDeleteError(message);
      toast(message, "error");
    } finally {
      deletingIdsRef.current.delete(campaign.id);
      deletingRef.current = false;
      if (mountedRef.current) setDeleting(false);
    }
  }, [
    dialog,
    handleUnauthorized,
    loadAll,
    removeCampaign,
    toast,
    updateCounts,
  ]);

  const handleEmptyCta = useCallback(() => {
    if (window.location.hash !== "#create-campaign") {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}#create-campaign`,
      );
    }
    document
      .getElementById("create-campaign")
      ?.scrollIntoView({ block: "start" });
    setFocusRequest((value) => value + 1);
  }, []);

  const showListSkeleton = campaigns === null && loading !== null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        overline="CAMPAIGNS"
        title="Campaigns"
        subtitle="Create a campaign and manage the ones you've launched."
      />

      <CampaignWorkflowCard
        onCreated={handleCreated}
        focusRequest={focusRequest}
      />

      <section
        aria-labelledby="created-campaigns-heading"
        className="flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow">YOUR CAMPAIGNS</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
              <h2 id="created-campaigns-heading" className="card-title">
                Created campaigns
              </h2>
              {campaigns !== null ? (
                <span className="text-[12.5px] leading-[18px] font-semibold text-[var(--text-faint)]">
                  {formatNumber(campaigns.length)}{" "}
                  {campaigns.length === 1 ? "campaign" : "campaigns"}
                </span>
              ) : loading !== null ? (
                <span
                  className="skeleton inline-block h-3 w-16"
                  role="status"
                  aria-label="Loading campaign count"
                />
              ) : null}
            </div>
            <p className="mt-1 text-[13px] leading-[19px] text-[var(--text-muted)]">
              Every campaign you&apos;ve created, newest first.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LivePill status={realtimeStatus} onClick={handleLivePillClick} />
            <Button
              variant="glass"
              size="sm"
              onClick={handleRefresh}
              loading={loading === "refresh"}
              disabled={loading !== null}
              icon={<RefreshCw size={15} strokeWidth={2} aria-hidden="true" />}
            >
              Refresh
            </Button>
          </div>
        </div>

        {refreshError ? (
          <div
            role="alert"
            className="glass error-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className="kpi-icon chip-rose shrink-0" aria-hidden="true">
                <TriangleAlert size={18} strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <p className="text-[13.5px] leading-[19px] font-bold text-[var(--text)]">
                  Couldn&apos;t refresh campaigns.
                </p>
                <p className="mt-0.5 break-words text-[12.5px] leading-[18px] text-[var(--text-muted)]">
                  {refreshError}
                </p>
              </div>
            </div>
            <Button
              variant="glass"
              size="sm"
              onClick={handleRefresh}
              icon={<RefreshCw size={15} strokeWidth={2} aria-hidden="true" />}
              className="self-start sm:self-auto"
            >
              Retry
            </Button>
          </div>
        ) : null}

        {showListSkeleton ? (
          <CampaignCardsSkeleton />
        ) : campaigns === null ? (
          <div
            role="alert"
            className="glass error-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className="kpi-icon chip-rose shrink-0" aria-hidden="true">
                <TriangleAlert size={20} strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <p className="text-[14px] leading-[20px] font-bold text-[var(--text)]">
                  Couldn&apos;t load campaigns.
                </p>
                <p className="mt-1 break-words text-[13px] leading-[19px] text-[var(--text-muted)]">
                  {listError ?? "Check your connection and try again."}
                </p>
              </div>
            </div>
            <Button
              variant="glass"
              className="self-start sm:self-auto"
              onClick={() => void loadAll("initial")}
              icon={<RefreshCw size={16} strokeWidth={2} aria-hidden="true" />}
            >
              Retry
            </Button>
          </div>
        ) : campaigns.length === 0 ? (
          <GlassCard padding="none" className="px-4 py-10 sm:py-12">
            <EmptyState
              icon={Megaphone}
              title="No campaigns yet"
              description="Create your first campaign above — every campaign starts with a 10-field lead form."
            >
              <Button
                variant="glass"
                onClick={handleEmptyCta}
                icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
              >
                Create a campaign
              </Button>
            </EmptyState>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 gap-[18px] md:grid-cols-2">
            {campaigns.map((campaign) => (
              <CampaignCard
                key={campaign.id}
                campaign={campaign}
                count={counts[campaign.id] ?? { status: "loading" }}
                highlighted={highlightId === campaign.id}
                onRetryCount={() => void handleRetryCount(campaign.id)}
                onDelete={handleDeleteRequest}
              />
            ))}
          </div>
        )}
      </section>

      <DeleteCampaignDialog
        state={dialog}
        deleting={deleting}
        error={deleteError}
        onClose={handleDialogClose}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
