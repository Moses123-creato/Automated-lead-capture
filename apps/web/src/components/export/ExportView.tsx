"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  TriangleAlert,
  Users,
} from "lucide-react";
import {
  ApiError,
  downloadLeadsExport,
  listCampaigns,
  listLeads,
  type CampaignDTO,
  type FieldDefinition,
  type LeadDTO,
} from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useLeadStream, useRealtime } from "@/lib/realtime";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { LivePill } from "@/components/ui/Badges";
import { Button, buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/FormFields";
import { GlassCard, GlassPanel } from "@/components/ui/Glass";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { ExportSkeleton } from "@/components/loading/ExportSkeleton";

const ALL_CAMPAIGNS = "all";
const SYSTEM_COLUMNS = ["Score", "Status", "Campaign", "Arrived at", "Lead ID"];

interface LeadCountState {
  key: string;
  total: number | null;
  error?: string;
}

export default function ExportView() {
  const router = useRouter();
  const { toast } = useToast();
  const { status, reconnectCount, reconnect } = useRealtime();

  const [campaigns, setCampaigns] = useState<CampaignDTO[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [countState, setCountState] = useState<LeadCountState | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const downloadControllerRef = useRef<AbortController | null>(null);

  const effectiveCampaignId =
    selected === null
      ? (campaigns?.[0]?.id ?? "")
      : selected === ALL_CAMPAIGNS
        ? ""
        : selected;

  const selectedCampaign = useMemo(
    () =>
      campaigns?.find((campaign) => campaign.id === effectiveCampaignId) ??
      null,
    [campaigns, effectiveCampaignId],
  );

  const countKey = `${effectiveCampaignId || ALL_CAMPAIGNS}|${reloadToken}|${reconnectCount}`;
  const countReady = countState?.key === countKey;
  const totalLeads = countReady ? countState.total : null;
  const countLoading =
    campaigns !== null && campaigns.length > 0 && !countReady;
  const countError = countReady ? (countState.error ?? null) : null;

  const previewFields = useMemo<FieldDefinition[]>(() => {
    if (selectedCampaign) {
      return [...selectedCampaign.fieldSchema].sort((a, b) => a.order - b.order);
    }
    const merged = new Map<string, FieldDefinition>();
    for (const campaign of campaigns ?? []) {
      for (const field of campaign.fieldSchema ?? []) {
        if (!merged.has(field.key)) merged.set(field.key, field);
      }
    }
    return [...merged.values()].sort((a, b) => a.order - b.order);
  }, [campaigns, selectedCampaign]);

  const hasData = campaigns !== null;
  const initialLoading = loading && !hasData;
  const columnCount = previewFields.length + SYSTEM_COLUMNS.length;

  useEffect(() => {
    const token = getToken();
    if (!token) {
      clearToken();
      router.replace("/login");
      return;
    }

    const controller = new AbortController();

    listCampaigns(token, controller.signal)
      .then(({ campaigns: nextCampaigns }) => {
        if (controller.signal.aborted) return;
        setCampaigns(nextCampaigns);
        setError(null);
        setSelected((previous) => {
          if (previous === null) return nextCampaigns[0]?.id ?? ALL_CAMPAIGNS;
          if (previous === ALL_CAMPAIGNS) return ALL_CAMPAIGNS;
          return nextCampaigns.some((campaign) => campaign.id === previous)
            ? previous
            : (nextCampaigns[0]?.id ?? ALL_CAMPAIGNS);
        });
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        if (caught instanceof ApiError && caught.status === 401) {
          clearToken();
          router.replace("/login");
          return;
        }
        setError(
          caught instanceof ApiError
            ? caught.message
            : "Could not load campaigns. Please try again.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [reloadToken, reconnectCount, router]);

  useEffect(() => {
    if (campaigns === null || campaigns.length === 0) return;

    const token = getToken();
    if (!token) {
      clearToken();
      router.replace("/login");
      return;
    }

    const controller = new AbortController();
    const key = countKey;

    listLeads(
      token,
      {
        page: 1,
        pageSize: 1,
        campaign: effectiveCampaignId || undefined,
      },
      controller.signal,
    )
      .then((response) => {
        if (controller.signal.aborted) return;
        setCountState({ key, total: response.pagination.total });
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        if (caught instanceof ApiError && caught.status === 401) {
          clearToken();
          router.replace("/login");
          return;
        }
        setCountState({
          key,
          total: null,
          error:
            caught instanceof ApiError
              ? caught.message
              : "Could not count leads for this selection.",
        });
      });

    return () => controller.abort();
  }, [campaigns, countKey, effectiveCampaignId, router]);

  useEffect(() => {
    return () => {
      downloadControllerRef.current?.abort();
      downloadControllerRef.current = null;
    };
  }, []);

  const handleLiveLead = useCallback(
    (lead: LeadDTO) => {
      setCountState((previous) => {
        if (!previous || previous.key !== countKey || previous.total === null) {
          return previous;
        }
        if (effectiveCampaignId && lead.campaignId !== effectiveCampaignId) {
          return previous;
        }
        return { ...previous, total: previous.total + 1 };
      });
    },
    [countKey, effectiveCampaignId],
  );

  useLeadStream(handleLiveLead);

  const handleRefresh = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((value) => value + 1);
  }, []);

  const handleLivePillClick = useCallback(() => {
    reconnect();
    setReloadToken((value) => value + 1);
  }, [reconnect]);

  const handleDownload = useCallback(async () => {
    if (downloading) return;
    const token = getToken();
    if (!token) {
      clearToken();
      router.replace("/login");
      return;
    }

    downloadControllerRef.current?.abort();
    const controller = new AbortController();
    downloadControllerRef.current = controller;

    setDownloading(true);
    setDownloadError(null);

    try {
      const { blob, filename } = await downloadLeadsExport(
        token,
        effectiveCampaignId ? { campaign: effectiveCampaignId } : {},
        controller.signal,
      );
      if (controller.signal.aborted) return;

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      const countLabel =
        totalLeads !== null ? `${formatNumber(totalLeads)} ` : "";
      const scopeLabel = selectedCampaign
        ? selectedCampaign.name
        : "all campaigns";
      toast(`Exported ${countLabel}leads for ${scopeLabel}`, "success");
    } catch (caught) {
      if (controller.signal.aborted) return;
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      if (caught instanceof ApiError && caught.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }
      const message =
        caught instanceof ApiError
          ? caught.message
          : "Could not export leads. Please try again.";
      setDownloadError(message);
      toast(message, "error");
    } finally {
      if (downloadControllerRef.current === controller) {
        downloadControllerRef.current = null;
        setDownloading(false);
      }
    }
  }, [
    downloading,
    effectiveCampaignId,
    router,
    selectedCampaign,
    toast,
    totalLeads,
  ]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        overline="EXPORT"
        title="Export leads"
        meta={<LivePill status={status} onClick={handleLivePillClick} />}
        subtitle="Download a complete Excel workbook of every lead captured for a campaign."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard/leads"
              className={cn(
                buttonVariants({ variant: "glass" }),
                "whitespace-nowrap",
              )}
            >
              <Users size={18} strokeWidth={2} aria-hidden="true" />
              View leads
            </Link>
            <Button
              variant="glass"
              onClick={handleRefresh}
              disabled={loading}
              icon={<RefreshCw size={16} strokeWidth={2} aria-hidden="true" />}
              className="whitespace-nowrap"
            >
              Refresh
            </Button>
          </div>
        }
      />

      {error && hasData ? (
        <div
          role="alert"
          className="glass error-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className="kpi-icon chip-rose" aria-hidden="true">
              <TriangleAlert size={20} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] leading-[20px] font-bold text-[var(--text)]">
                Could not refresh campaigns
              </p>
              <p className="mt-1 break-words text-[13px] leading-[19px] text-[var(--text-muted)]">
                {error}
              </p>
            </div>
          </div>
          <Button
            variant="glass"
            className="shrink-0 self-start sm:self-auto"
            onClick={handleRefresh}
            icon={<RefreshCw size={16} strokeWidth={2} aria-hidden="true" />}
          >
            Try again
          </Button>
        </div>
      ) : null}

      {initialLoading ? (
        <ExportSkeleton />
      ) : !hasData ? (
        <GlassCard padding="lg" rise>
          <EmptyState
            icon={TriangleAlert}
            iconClassName="chip-rose"
            title="Could not load campaigns"
            description={
              error ?? "Could not load campaigns. Please try again."
            }
          >
            <Button
              onClick={handleRefresh}
              icon={<RefreshCw size={16} strokeWidth={2} aria-hidden="true" />}
            >
              Try again
            </Button>
          </EmptyState>
        </GlassCard>
      ) : campaigns.length === 0 ? (
        <GlassCard padding="lg" rise>
          <EmptyState
            icon={FileSpreadsheet}
            iconClassName="chip-cyan"
            title="No campaigns to export"
            description="Create a campaign and capture leads first. Then come back here to download the full Excel workbook."
          >
            <Link href="/dashboard" className={buttonVariants()}>
              Go to Overview
            </Link>
          </EmptyState>
        </GlassCard>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-3">
            <GlassCard
              padding="md"
              className="xl:col-span-2"
              rise
            >
              <p className="eyebrow">EXPORT WORKBOOK</p>
              <div className="mt-2 flex flex-wrap items-center gap-2.5">
                <h2 className="card-title">Leads to Excel</h2>
                <Badge tone="accent">
                  <FileSpreadsheet size={12} aria-hidden="true" />
                  .xlsx
                </Badge>
              </div>
              <p className="mt-2 max-w-2xl text-[13.5px] leading-[20px] text-[var(--text-muted)]">
                Select a campaign and download every one of its leads as a
                formatted Excel workbook. Every response field is included in
                campaign form order.
              </p>

              <div className="mt-5 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] md:items-start">
                <Select
                  id="export-campaign"
                  label="Campaign"
                  value={effectiveCampaignId || ALL_CAMPAIGNS}
                  onChange={(event) => {
                    setSelected(event.target.value);
                    setDownloadError(null);
                  }}
                  hint="Choose one campaign or export across all campaigns."
                  disabled={downloading || loading}
                >
                  <option value={ALL_CAMPAIGNS}>All campaigns</option>
                  {campaigns.map((campaign) => (
                    <option key={campaign.id} value={campaign.id}>
                      {campaign.name}
                    </option>
                  ))}
                </Select>

                <GlassPanel className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="eyebrow eyebrow-muted">
                        LEADS IN EXPORT
                      </div>
                      {countLoading ? (
                        <Skeleton className="mt-2 h-8 w-24" />
                      ) : totalLeads !== null ? (
                        <div className="mt-1 text-[28px] font-bold leading-[34px] tracking-[-0.03em] text-[var(--text)] tabular">
                          {formatNumber(totalLeads)}
                        </div>
                      ) : (
                        <div className="mt-1 text-[28px] font-bold leading-[34px] text-[var(--text-faint)]">
                          —
                        </div>
                      )}
                      <p className="mt-1 truncate text-[12px] leading-[17px] text-[var(--text-faint)]">
                        {selectedCampaign
                          ? selectedCampaign.name
                          : "All campaigns"}
                      </p>
                    </div>
                    <span className="kpi-icon chip-cyan" aria-hidden="true">
                      <FileSpreadsheet size={19} strokeWidth={2} />
                    </span>
                  </div>
                  {countError ? (
                    <p role="alert" className="input-error-text">
                      {countError}
                    </p>
                  ) : null}
                  {totalLeads === 0 ? (
                    <p className="mt-2 text-[12px] leading-[17px] text-[var(--text-faint)]">
                      No leads in this selection yet. New arrivals will increase
                      this count live.
                    </p>
                  ) : null}
                </GlassPanel>
              </div>

              {downloadError ? (
                <p role="alert" className="input-error-text mt-4">
                  {downloadError}
                </p>
              ) : null}

              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button
                  onClick={() => void handleDownload()}
                  loading={downloading}
                  disabled={
                    downloading ||
                    loading ||
                    totalLeads === 0 ||
                    campaigns.length === 0
                  }
                  icon={
                    <Download size={18} strokeWidth={2} aria-hidden="true" />
                  }
                  className="whitespace-nowrap"
                >
                  {downloading ? "Preparing Excel file…" : "Download Excel"}
                </Button>
                <p className="text-[12px] leading-[18px] text-[var(--text-faint)]">
                  Generated on the server with ExcelJS. Full dataset, no row
                  limit.
                </p>
              </div>
            </GlassCard>

            <GlassCard padding="md" rise>
              <p className="eyebrow">SUMMARY</p>
              <h2 className="card-title mt-2">Export details</h2>

              <dl className="glass-panel mt-4 divide-y divide-white/[0.06] px-4">
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-[12px] font-semibold text-[var(--text-faint)]">
                    Format
                  </dt>
                  <dd className="text-[13px] font-semibold text-[var(--text)]">
                    Excel (.xlsx)
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-[12px] font-semibold text-[var(--text-faint)]">
                    Scope
                  </dt>
                  <dd className="min-w-0 truncate text-right text-[13px] font-semibold text-[var(--text)]">
                    {selectedCampaign ? selectedCampaign.name : "All campaigns"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-[12px] font-semibold text-[var(--text-faint)]">
                    Rows
                  </dt>
                  <dd className="text-[13px] font-semibold tabular text-[var(--text)]">
                    {countLoading ? (
                      <Skeleton className="h-4 w-12" />
                    ) : totalLeads !== null ? (
                      formatNumber(totalLeads)
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-[12px] font-semibold text-[var(--text-faint)]">
                    Columns
                  </dt>
                  <dd className="text-[13px] font-semibold tabular text-[var(--text)]">
                    {columnCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-[12px] font-semibold text-[var(--text-faint)]">
                    Campaign created
                  </dt>
                  <dd className="min-w-0 truncate text-right text-[13px] font-semibold tabular text-[var(--text)]">
                    {selectedCampaign
                      ? formatDateTime(selectedCampaign.createdAt)
                      : "—"}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex items-start gap-2.5">
                <CheckCircle2
                  size={16}
                  strokeWidth={2}
                  className="mt-0.5 shrink-0 text-[var(--success)]"
                  aria-hidden="true"
                />
                <p className="text-[12px] leading-[18px] text-[var(--text-faint)]">
                  Includes every submitted form field plus score, status,
                  campaign, arrival time and lead ID.
                </p>
              </div>
            </GlassCard>
          </div>

          <GlassCard padding="md" rise>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="eyebrow">INCLUDED COLUMNS</p>
                <h2 className="card-title mt-2">Workbook layout</h2>
              </div>
              <Badge tone="neutral">{columnCount} columns</Badge>
            </div>
            <p className="mt-2 max-w-2xl text-[13px] leading-[19px] text-[var(--text-muted)]">
              Response columns follow the campaign form order. System columns
              are added at the end.
            </p>

            <div className="mt-5">
              <div className="eyebrow eyebrow-muted mb-3">
                FORM RESPONSES
              </div>
              {previewFields.length > 0 ? (
                <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {previewFields.map((field, index) => (
                    <li
                      key={field.key}
                      className="glass-panel flex items-center gap-3 px-3 py-2.5"
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/[0.05] text-[10.5px] font-bold tabular text-[var(--text-faint)]"
                        aria-hidden="true"
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-[var(--text)]">
                          {field.label}
                          {field.required ? (
                            <span
                              className="ml-1 text-[var(--accent-2)]"
                              aria-hidden
                            >
                              *
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block truncate text-[11.5px] text-[var(--text-faint)]">
                          {field.key} · {field.type}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[13px] text-[var(--text-faint)]">
                  No form fields found for this selection.
                </p>
              )}
            </div>

            <div className="mt-5">
              <div className="eyebrow eyebrow-muted mb-3">
                SYSTEM COLUMNS
              </div>
              <div className="flex flex-wrap gap-2">
                {SYSTEM_COLUMNS.map((column) => (
                  <span key={column} className="badge badge-neutral">
                    {column}
                  </span>
                ))}
              </div>
            </div>
          </GlassCard>
        </>
      )}
    </div>
  );
}
