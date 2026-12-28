"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, Plus, RefreshCw, TriangleAlert } from "lucide-react";
import {
  ApiError,
  fetchOverviewSnapshot,
  OVERVIEW_LEAD_LIMIT,
  publicFormUrl,
  type CampaignDTO,
  type LeadDTO,
} from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import {
  buildOverview,
  mergeLeadLists,
} from "@/lib/overview";
import { useLeadStream, useRealtime } from "@/lib/realtime";
import { LivePill } from "@/components/ui/Badges";
import { Button, buttonVariants } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { ActivityRibbonCard } from "@/components/charts/ActivityRibbonCard";
import { OverviewSkeleton } from "@/components/loading/OverviewSkeleton";
import { cn } from "@/lib/cn";
import { KpiGrid } from "./KpiGrid";
import { LeadDrawer } from "./LeadDrawer";
import { LeadFlowCard } from "./LeadFlowCard";
import { LiveFeedCard } from "./LiveFeedCard";
import { Onboarding } from "./Onboarding";
import { PipelineCard } from "./PipelineCard";
import { ScoreMixCard } from "./ScoreMixCard";
import { ShareCard } from "./ShareCard";
import { TopCampaignsCard } from "./TopCampaignsCard";

const FLASH_DURATION_MS = 1600;

export default function OverviewView() {
  const router = useRouter();
  const { status, reconnectCount, reconnect } = useRealtime();

  const [campaigns, setCampaigns] = useState<CampaignDTO[] | null>(null);
  const [leads, setLeads] = useState<LeadDTO[] | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [selectedLead, setSelectedLead] = useState<LeadDTO | null>(null);
  const [flashingIds, setFlashingIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const controllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const flashTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  const hasData = campaigns !== null && leads !== null;

  const loadSnapshot = useCallback(
    async (mode: "initial" | "refresh") => {
      const token = getToken();
      if (!token) {
        clearToken();
        router.replace("/login");
        return;
      }

      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      const requestId = ++requestIdRef.current;

      try {
        const snapshot = await fetchOverviewSnapshot(token, controller.signal);
        if (requestId !== requestIdRef.current) return;
        setCampaigns(snapshot.campaigns);
        setLeads(snapshot.leads);
        setTruncated(snapshot.truncated);
        setError(null);
        setNow(new Date());
      } catch (caught) {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }
        if (caught instanceof ApiError && caught.status === 401) {
          clearToken();
          router.replace("/login");
          return;
        }
        setError(
          caught instanceof ApiError
            ? caught.message
            : "Could not load your dashboard. Please try again.",
        );
      } finally {
        if (requestId === requestIdRef.current && mode === "initial") {
          setLoading(false);
        }
      }
    },
    [router],
  );

  useEffect(() => {
    const flashTimers = flashTimersRef.current;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial snapshot fetch is an external sync.
    void loadSnapshot("initial");
    return () => {
      controllerRef.current?.abort();
      flashTimers.forEach((timer) => clearTimeout(timer));
      flashTimers.clear();
    };
  }, [loadSnapshot]);

  useEffect(() => {
    if (reconnectCount === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Refresh after socket reconnection.
    void loadSnapshot("refresh");
  }, [reconnectCount, loadSnapshot]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const handleLiveLead = useCallback((lead: LeadDTO) => {
    setLeads((previous) => {
      if (!previous) return [lead];
      return mergeLeadLists([lead], previous).slice(0, OVERVIEW_LEAD_LIMIT);
    });
    setNow(new Date());

    setFlashingIds((previous) => {
      const next = new Set(previous);
      next.add(lead.id);
      return next;
    });

    const existing = flashTimersRef.current.get(lead.id);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      setFlashingIds((previous) => {
        if (!previous.has(lead.id)) return previous;
        const next = new Set(previous);
        next.delete(lead.id);
        return next;
      });
      flashTimersRef.current.delete(lead.id);
    }, FLASH_DURATION_MS);
    flashTimersRef.current.set(lead.id, timer);
  }, []);

  useLeadStream(handleLiveLead);

  const overview = useMemo(() => {
    if (!campaigns || !leads) return null;
    return buildOverview(campaigns, leads, now);
  }, [campaigns, leads, now]);

  const latestCampaign =
    campaigns && campaigns.length > 0 ? campaigns[0] : null;
  const openFormUrl = latestCampaign
    ? publicFormUrl(latestCampaign.slug ?? latestCampaign.id)
    : null;

  const selectedCampaign = selectedLead
    ? campaigns?.find((campaign) => campaign.id === selectedLead.campaignId)
    : undefined;

  const handleLivePillClick = useCallback(() => {
    reconnect();
    void loadSnapshot("refresh");
  }, [loadSnapshot, reconnect]);

  const handleRetry = useCallback(() => {
    if (!hasData) setLoading(true);
    void loadSnapshot(hasData ? "refresh" : "initial");
  }, [hasData, loadSnapshot]);

  if (loading && !hasData) {
    return <OverviewSkeleton />;
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        overline="COMMAND CENTER"
        title="Overview"
        meta={<LivePill status={status} onClick={handleLivePillClick} />}
        subtitle="A live view of every lead captured at your events."
        actions={
          <div className="flex items-center gap-2.5 max-md:grid max-md:grid-cols-2 md:shrink-0">
            {openFormUrl ? (
              <a
                className={cn(
                  buttonVariants({ variant: "glass" }),
                  "flex-1 whitespace-nowrap md:flex-none",
                )}
                href={openFormUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={18} strokeWidth={2} aria-hidden="true" />
                Open form
              </a>
            ) : (
              <Button
                variant="glass"
                disabled
                title="Create a campaign first"
                className="flex-1 whitespace-nowrap md:flex-none"
                icon={<ExternalLink size={18} strokeWidth={2} aria-hidden="true" />}
              >
                Open form
              </Button>
            )}
            <Link
              href="/dashboard/campaigns#create-campaign"
              className={cn(
                buttonVariants({ variant: "primary" }),
                "flex-1 whitespace-nowrap md:flex-none",
              )}
            >
              <Plus size={18} strokeWidth={2} aria-hidden="true" />
              New campaign
            </Link>
          </div>
        }
      />

      {error ? (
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
                {hasData
                  ? "Could not refresh the dashboard"
                  : "Could not load the dashboard"}
              </p>
              <p className="mt-1 break-words text-[13px] leading-[19px] text-[var(--text-muted)]">
                {error}
              </p>
            </div>
          </div>
          <Button
            variant="glass"
            className="shrink-0 self-start sm:self-auto"
            onClick={handleRetry}
            icon={<RefreshCw size={16} strokeWidth={2} aria-hidden="true" />}
          >
            Try again
          </Button>
        </div>
      ) : null}

      {truncated ? (
        <div
          role="status"
          className="glass-panel px-4 py-3 text-[12.5px] leading-[18px] font-medium text-[var(--text-muted)]"
        >
          Showing overview for the most recent 5,000 leads.
        </div>
      ) : null}

      {hasData && campaigns.length === 0 ? (
        <Onboarding />
      ) : null}

      {overview && campaigns && leads && campaigns.length > 0 ? (
        <>
          <KpiGrid data={overview} />

          <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2">
              <LeadFlowCard data={overview} />
            </div>
            <ActivityRibbonCard
              hourly={overview.hourly}
              hourlyTotal={overview.hourlyTotal}
              busiestHour={overview.busiestHour}
              totalLeads={overview.totalLeads}
            />
          </div>

          <div className="grid grid-cols-1 gap-[18px] md:grid-cols-2 xl:grid-cols-3">
            <ScoreMixCard overview={overview} />
            <PipelineCard overview={overview} />
            <TopCampaignsCard overview={overview} />
          </div>

          <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2">
              <LiveFeedCard
                leads={leads}
                now={now}
                flashingIds={flashingIds}
                onSelect={setSelectedLead}
                openFormUrl={openFormUrl}
              />
            </div>
            {latestCampaign ? (
              <ShareCard
                campaign={latestCampaign}
                hasLeads={leads.length > 0}
              />
            ) : null}
          </div>
        </>
      ) : null}

      <LeadDrawer
        lead={selectedLead}
        campaign={selectedCampaign}
        onClose={() => setSelectedLead(null)}
      />
    </div>
  );
}
