"use client";

import { useMemo } from "react";
import { ChartColumn } from "lucide-react";
import type { LeadDTO } from "@/lib/api";
import {
  buildLeadFlowSeries,
  type AnalyticsGranularity,
} from "@/lib/analytics";
import { formatNumber } from "@/lib/format";
import { useIsMobile, usePrefersReducedMotion } from "@/lib/useMediaQuery";
import { ChartCard, EmptyChart } from "@/components/ui/ChartCard";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { LeadFlowChart } from "@/components/charts/LeadFlowChart";

const GRANULARITY_OPTIONS: { value: AnalyticsGranularity; label: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "daily", label: "Daily" },
];

interface AnalyticsTrendCardProps {
  leads: LeadDTO[];
  granularity: AnalyticsGranularity;
  onGranularityChange: (granularity: AnalyticsGranularity) => void;
  selectedCampaignName: string | null;
}

export function AnalyticsTrendCard({
  leads,
  granularity,
  onGranularityChange,
  selectedCampaignName,
}: AnalyticsTrendCardProps) {
  const isMobile = useIsMobile();
  const reducedMotion = usePrefersReducedMotion();
  const series = useMemo(
    () => buildLeadFlowSeries(leads, granularity, new Date()),
    [leads, granularity],
  );

  const peak = useMemo(
    () =>
      series.points.reduce(
        (best, point) => (point.leads > best.leads ? point : best),
        series.points[0] ?? { key: "", label: "", fullLabel: "", leads: 0 },
      ),
    [series.points],
  );

  const windowNote =
    granularity === "monthly"
      ? "Last 12 months"
      : granularity === "yearly"
        ? "All years"
        : "Last 30 days";

  const tickInterval = isMobile
    ? granularity === "daily"
      ? 5
      : granularity === "monthly"
        ? 2
        : 0
    : granularity === "daily"
      ? 3
      : 0;

  const ariaLabel =
    series.total === 0
      ? `Leads over time (${series.windowLabel}): no leads.`
      : `Leads over time (${series.windowLabel}): ${formatNumber(series.total)} leads. Peak of ${formatNumber(peak.leads)} in ${peak.fullLabel}.`;

  const control = (
    <SegmentedControl
      options={GRANULARITY_OPTIONS}
      value={granularity}
      onChange={onGranularityChange}
      ariaLabel="Lead trend grouping"
    />
  );

  return (
    <ChartCard
      eyebrow="LEAD TREND"
      title="Leads over time"
      right={isMobile ? undefined : control}
    >
      <p className="mt-1 text-[12px] leading-[18px] text-[var(--text-faint)]">
        {windowNote} — independent of the date range filter
        {selectedCampaignName ? ` · ${selectedCampaignName}` : ""}
      </p>
      {isMobile ? <div className="mt-3">{control}</div> : null}

      {series.total === 0 || series.points.length === 0 ? (
        <EmptyChart
          icon={ChartColumn}
          title={
            selectedCampaignName
              ? "No leads in this campaign"
              : "No leads captured yet"
          }
          description={
            selectedCampaignName
              ? "Leads captured by this campaign will appear here."
              : "Leads will appear here as soon as they arrive from a campaign form."
          }
        />
      ) : (
        <div className="mt-4 h-[240px] sm:h-[270px] lg:h-[300px]">
          <LeadFlowChart
            points={series.points}
            tickInterval={tickInterval}
            ariaLabel={ariaLabel}
            reducedMotion={reducedMotion}
            className="h-full w-full"
          />
        </div>
      )}
    </ChartCard>
  );
}
