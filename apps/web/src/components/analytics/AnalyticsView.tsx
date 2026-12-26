"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Info, Megaphone, RefreshCw, TriangleAlert } from "lucide-react";
import {
  ApiError,
  fetchOverviewSnapshot,
  OVERVIEW_LEAD_LIMIT,
  type CampaignDTO,
  type LeadDTO,
} from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import { mergeLeadLists } from "@/lib/overview";
import { useLeadStream, useRealtime } from "@/lib/realtime";
import {
  ANALYTICS_QUERY_PARAMS,
  DEFAULT_ANALYTICS_QUERY,
  analyticsQueryEquals,
  analyticsQueryKey,
  analyticsRangeLabel,
  buildCampaignCreationSeries,
  buildCampaignPerformance,
  buildHourlyArrival,
  buildProfileBreakdowns,
  buildScoreSlices,
  buildStatusRows,
  buildWeekdayArrival,
  computeAnalyticsKpis,
  findBusiestHour,
  hasActiveAnalyticsFilters,
  isLeadInRange,
  parseAnalyticsQuery,
  resolveAnalyticsRange,
  serializeAnalyticsQuery,
  type AnalyticsGranularity,
  type AnalyticsQuery,
  type AnalyticsRangeKey,
} from "@/lib/analytics";
import { useIsMobile, usePrefersReducedMotion } from "@/lib/useMediaQuery";
import { LivePill } from "@/components/ui/Badges";
import { Button, buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { GlassCard } from "@/components/ui/Glass";
import { PageHeader } from "@/components/ui/PageHeader";
import { AnalyticsSkeleton } from "@/components/loading/AnalyticsSkeleton";
import { AnalyticsFilters } from "./AnalyticsFilters";
import { AnalyticsKpis } from "./AnalyticsKpis";
import { AnalyticsTrendCard } from "./AnalyticsTrendCard";
import {
  CampaignPerformanceCard,
  CampaignsCreatedCard,
} from "./AnalyticsCampaignCards";
import {
  ScoreDistributionCard,
  StatusPipelineCard,
} from "./AnalyticsScorePipelineCards";
import { AnalyticsProfileSection } from "./AnalyticsProfileSection";
import { AnalyticsArrivalSection } from "./AnalyticsArrivalSection";

interface AnalyticsSnapshot {
  campaigns: CampaignDTO[];
  leads: LeadDTO[];
  truncated: boolean;
}

export default function AnalyticsView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchString = searchParams.toString();
  const urlQuery = useMemo(
    () => parseAnalyticsQuery(new URLSearchParams(searchString)),
    [searchString],
  );
  const [draftQuery, setDraftQuery] = useState<AnalyticsQuery | null>(null);
  const pendingKeysRef = useRef<string[]>([]);
  const query = draftQuery ?? urlQuery;

  useEffect(() => {
    const key = analyticsQueryKey(urlQuery);
    const pendingIndex = pendingKeysRef.current.indexOf(key);
    const isPending = pendingIndex !== -1;
    if (isPending) {
      pendingKeysRef.current = pendingKeysRef.current.slice(pendingIndex + 1);
    } else {
      pendingKeysRef.current = [];
    }
    setDraftQuery((previous) => {
      if (!previous) return previous;
      if (!isPending) return null;
      return analyticsQueryEquals(previous, urlQuery) ? null : previous;
    });
  }, [urlQuery]);

  const [snapshot, setSnapshot] = useState<AnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const hasDataRef = useRef(false);

  const { status, reconnectCount, reconnect } = useRealtime();
  const reducedMotion = usePrefersReducedMotion();
  const isMobile = useIsMobile();

  useEffect(() => {
    hasDataRef.current = snapshot !== null;
  }, [snapshot]);

  const fetchSnapshot = useCallback(async () => {
    const token = getToken();
    if (!token) {
      clearToken();
      router.replace("/login");
      return;
    }

    const requestId = ++requestIdRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (hasDataRef.current) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const next = await fetchOverviewSnapshot(token, controller.signal);
      if (requestId !== requestIdRef.current) return;
      setSnapshot(next);
      hasDataRef.current = true;
      setError(null);
    } catch (caught) {
      if (controller.signal.aborted) return;
      if (requestId !== requestIdRef.current) return;
      if (caught instanceof ApiError && caught.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }
      setError(
        caught instanceof ApiError
          ? caught.message
          : "We couldn't load analytics data. Check your connection and try again.",
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial snapshot fetch is an external sync.
    void fetchSnapshot();
    return () => {
      abortRef.current?.abort();
    };
  }, [fetchSnapshot, reloadKey]);

  const lastReconnectRef = useRef(reconnectCount);
  useEffect(() => {
    if (reconnectCount === lastReconnectRef.current) return;
    lastReconnectRef.current = reconnectCount;
    void fetchSnapshot();
  }, [reconnectCount, fetchSnapshot]);

  useLeadStream(
    useCallback((lead: LeadDTO) => {
      setSnapshot((previous) => {
        if (!previous) return previous;
        const merged = mergeLeadLists([lead], previous.leads);
        const truncated =
          previous.truncated || merged.length > OVERVIEW_LEAD_LIMIT;
        const next: AnalyticsSnapshot = {
          ...previous,
          leads: merged.slice(0, OVERVIEW_LEAD_LIMIT),
          truncated,
        };
        hasDataRef.current = true;
        return next;
      });
    }, []),
  );

  const resolved = useMemo(() => resolveAnalyticsRange(query), [query]);

  const writeUrl = useCallback(
    (next: AnalyticsQuery) => {
      pendingKeysRef.current.push(analyticsQueryKey(next));
      const params = new URLSearchParams(searchParams.toString());
      for (const key of ANALYTICS_QUERY_PARAMS) params.delete(key);
      const serialized = new URLSearchParams(serializeAnalyticsQuery(next));
      serialized.forEach((value, key) => params.set(key, value));
      const nextSearch = params.toString();
      router.replace(
        nextSearch ? `${pathname}?${nextSearch}` : pathname,
        { scroll: false },
      );
    },
    [pathname, router, searchParams],
  );

  function handleRangeChange(range: AnalyticsRangeKey) {
    if (range === query.range) return;
    const next: AnalyticsQuery = { ...query, range, from: "", to: "" };
    setDraftQuery(next);
    writeUrl(next);
  }

  function handleCustomDateChange(
    patch: Partial<Pick<AnalyticsQuery, "from" | "to">>,
  ) {
    const next: AnalyticsQuery = { ...query, ...patch };
    setDraftQuery(next);
    if (!resolveAnalyticsRange(next).customError) writeUrl(next);
  }

  function handleCampaignChange(campaign: string) {
    const next: AnalyticsQuery = { ...query, campaign };
    setDraftQuery(next);
    writeUrl(next);
  }

  function handleGranularityChange(granularity: AnalyticsGranularity) {
    if (granularity === query.granularity) return;
    const next: AnalyticsQuery = { ...query, granularity };
    setDraftQuery(next);
    writeUrl(next);
  }

  function handleClearFilters() {
    const next: AnalyticsQuery = { ...DEFAULT_ANALYTICS_QUERY };
    setDraftQuery(next);
    writeUrl(next);
  }

  const handleRefresh = useCallback(() => {
    setReloadKey((key) => key + 1);
  }, []);

  const handleLivePillClick = useCallback(() => {
    reconnect();
    setReloadKey((key) => key + 1);
  }, [reconnect]);

  const activeFilterCount =
    (query.range !== "all" ? 1 : 0) + (query.campaign ? 1 : 0);
  const hasActiveFilters = hasActiveAnalyticsFilters(query);
  const rangeLabel = analyticsRangeLabel(resolved);

  const model = useMemo(() => {
    if (!snapshot) return null;
    const now = new Date();
    const campaignLeads = query.campaign
      ? snapshot.leads.filter((lead) => lead.campaignId === query.campaign)
      : snapshot.leads;
    const rangeLeads = campaignLeads.filter((lead) =>
      isLeadInRange(lead, resolved),
    );
    const hourly = buildHourlyArrival(rangeLeads);
    return {
      campaignLeads,
      kpis: computeAnalyticsKpis(
        snapshot.campaigns,
        snapshot.leads,
        query,
        resolved,
        now,
      ),
      campaignPerformance: buildCampaignPerformance(
        snapshot.campaigns,
        snapshot.leads,
        query.campaign,
        resolved,
      ),
      campaignCreation: buildCampaignCreationSeries(
        snapshot.campaigns,
        query.campaign,
        resolved,
        now,
      ),
      scores: buildScoreSlices(rangeLeads),
      statuses: buildStatusRows(rangeLeads),
      profiles: buildProfileBreakdowns(rangeLeads),
      weekday: buildWeekdayArrival(rangeLeads),
      hourly,
      busiestHour: findBusiestHour(hourly),
    };
  }, [snapshot, query, resolved]);

  const selectedCampaignName =
    query.campaign && snapshot
      ? (snapshot.campaigns.find((campaign) => campaign.id === query.campaign)
          ?.name ?? "Unavailable campaign")
      : null;
  const scopeLabel = selectedCampaignName ?? "All campaigns";

  const header = (
    <PageHeader
      overline="ANALYTICS"
      title="Analytics"
      subtitle="Read-only trends computed from captured leads and campaigns."
      meta={<LivePill status={status} onClick={handleLivePillClick} />}
      actions={
        <Button
          variant="glass"
          onClick={handleRefresh}
          loading={refreshing}
          disabled={refreshing}
          icon={<RefreshCw size={16} aria-hidden="true" />}
        >
          Refresh
        </Button>
      }
    />
  );

  if (!snapshot && loading) return <AnalyticsSkeleton />;

  if (!snapshot && error) {
    return (
      <div className="flex flex-col gap-[22px]">
        {header}
        <div
          className="error-card flex flex-col items-start gap-4 p-5 sm:p-6"
          role="alert"
        >
          <div className="flex items-start gap-3">
            <span className="kpi-icon chip-rose" aria-hidden="true">
              <TriangleAlert size={20} />
            </span>
            <div>
              <h2 className="card-title">Couldn&apos;t load analytics</h2>
              <p className="mt-1 text-[13.5px] leading-[20px] text-[var(--text-muted)]">
                {error}
              </p>
            </div>
          </div>
          <Button
            variant="glass"
            onClick={handleRefresh}
            icon={<RefreshCw size={16} aria-hidden="true" />}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (!snapshot) return <AnalyticsSkeleton />;

  if (snapshot.campaigns.length === 0) {
    return (
      <div className="flex flex-col gap-[22px]">
        {header}
        <AnalyticsFilters
          query={query}
          resolved={resolved}
          campaigns={snapshot.campaigns}
          activeFilterCount={activeFilterCount}
          updating={false}
          onRangeChange={handleRangeChange}
          onCustomDateChange={handleCustomDateChange}
          onCampaignChange={handleCampaignChange}
          onClear={handleClearFilters}
        />
        <GlassCard padding="lg">
          <EmptyState
            icon={Megaphone}
            title="No campaigns yet"
            description="Analytics will appear here after you create a campaign and start capturing leads."
          >
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "primary" })}
            >
              Go to dashboard
            </Link>
          </EmptyState>
        </GlassCard>
      </div>
    );
  }

  if (!model) return <AnalyticsSkeleton />;

  return (
    <div className="flex flex-col gap-[22px]">
      {header}

      {snapshot.truncated ? (
        <div
          className="glass-panel flex items-start gap-3 px-4 py-3 text-[13px] leading-[19px] text-[var(--text-muted)]"
          role="status"
        >
          <Info
            size={16}
            className="mt-0.5 shrink-0 text-[var(--accent-1)]"
            aria-hidden="true"
          />
          <p>Showing overview for the most recent 5,000 leads.</p>
        </div>
      ) : null}

      {error ? (
        <div
          className="error-card flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
          role="alert"
        >
          <div className="flex items-start gap-3">
            <span className="kpi-icon chip-rose" aria-hidden="true">
              <TriangleAlert size={18} />
            </span>
            <div>
              <p className="text-[13.5px] font-semibold text-[var(--text)]">
                Couldn&apos;t refresh analytics
              </p>
              <p className="mt-1 text-[13px] leading-[19px] text-[var(--text-muted)]">
                {error} Showing the last loaded data.
              </p>
            </div>
          </div>
          <Button
            variant="glass"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
            icon={<RefreshCw size={14} aria-hidden="true" />}
          >
            Retry
          </Button>
        </div>
      ) : null}

      <AnalyticsFilters
        query={query}
        resolved={resolved}
        campaigns={snapshot.campaigns}
        activeFilterCount={activeFilterCount}
        updating={refreshing}
        onRangeChange={handleRangeChange}
        onCustomDateChange={handleCustomDateChange}
        onCampaignChange={handleCampaignChange}
        onClear={handleClearFilters}
      />

      <AnalyticsKpis
        kpis={model.kpis}
        campaigns={snapshot.campaigns}
        query={query}
        resolved={resolved}
      />

      {model.kpis.totalLeads === 0 ? (
        <div
          className="glass-panel flex flex-col items-start gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          role="status"
        >
          <p className="text-[13px] leading-[19px] text-[var(--text-muted)]">
            No leads match the active campaign and date range. Adjust the
            filters to see analytics.
          </p>
          {hasActiveFilters ? (
            <Button
              variant="glass"
              size="sm"
              onClick={handleClearFilters}
              disabled={refreshing}
            >
              Clear filters
            </Button>
          ) : null}
        </div>
      ) : null}

      <AnalyticsTrendCard
        leads={model.campaignLeads}
        granularity={query.granularity}
        onGranularityChange={handleGranularityChange}
        selectedCampaignName={selectedCampaignName}
      />

      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-2">
        <CampaignPerformanceCard
          rows={model.campaignPerformance}
          scopeLabel={scopeLabel}
          rangeLabel={rangeLabel}
          reducedMotion={reducedMotion}
          onSelectCampaign={handleCampaignChange}
        />
        <CampaignsCreatedCard
          points={model.campaignCreation.points}
          total={model.campaignCreation.total}
          scopeLabel={scopeLabel}
          rangeLabel={rangeLabel}
          reducedMotion={reducedMotion}
          isMobile={isMobile}
        />
      </div>

      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-2">
        <ScoreDistributionCard
          slices={model.scores}
          total={model.kpis.totalLeads}
          reducedMotion={reducedMotion}
        />
        <StatusPipelineCard
          rows={model.statuses}
          totalLeads={model.kpis.totalLeads}
          convertedLeads={model.kpis.convertedLeads}
          conversionRate={model.kpis.conversionRate}
        />
      </div>

      <AnalyticsProfileSection breakdowns={model.profiles} />

      <AnalyticsArrivalSection
        weekday={model.weekday}
        hourly={model.hourly}
        totalLeads={model.kpis.totalLeads}
        busiestHour={model.busiestHour}
        rangeLabel={rangeLabel}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
      />
    </div>
  );
}
