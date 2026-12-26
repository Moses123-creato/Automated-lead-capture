"use client";

import { useMemo, useState } from "react";
import { ChartColumn } from "lucide-react";
import { DeltaPill } from "@/components/ui/Badges";
import { ChartCard, EmptyChart } from "@/components/ui/ChartCard";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { LeadFlowChart } from "@/components/charts/LeadFlowChart";
import { formatNumber } from "@/lib/format";
import type { FlowRange, OverviewData } from "@/lib/overview";
import { useIsMobile, usePrefersReducedMotion } from "@/lib/useMediaQuery";

const RANGE_OPTIONS: { value: FlowRange; label: string }[] = [
  { value: 7, label: "7 days" },
  { value: 14, label: "14 days" },
  { value: 30, label: "30 days" },
];

export function LeadFlowCard({ data }: { data: OverviewData }) {
  const [range, setRange] = useState<FlowRange>(14);
  const flow = data.flows[range];
  const isMobile = useIsMobile();
  const reducedMotion = usePrefersReducedMotion();

  const peak = useMemo(() => {
    return flow.points.reduce(
      (best, point) => (point.leads > best.leads ? point : best),
      flow.points[0],
    );
  }, [flow.points]);

  const tickInterval = isMobile
    ? range === 7
      ? 1
      : range === 14
        ? 3
        : 6
    : range === 7
      ? 0
      : range === 14
        ? 1
        : 4;

  const deltaLabel =
    flow.deltaPct === null
      ? "no previous-window comparison"
      : `${flow.deltaPct >= 0 ? "+" : ""}${(flow.deltaPct * 100).toFixed(1)}% versus the previous ${range} days`;

  const chartSummary =
    flow.total === 0
      ? `No leads in the last ${range} days.`
      : `Leads over time for the last ${range} days: ${formatNumber(flow.total)} leads, peak of ${formatNumber(peak.leads)} on ${peak.fullLabel}.`;

  return (
    <ChartCard
      eyebrow="LEAD FLOW"
      title="Leads over time"
      titleId="lead-flow-title"
      className="p-5 sm:p-6"
      right={
        <SegmentedControl
          options={RANGE_OPTIONS}
          value={range}
          onChange={setRange}
          ariaLabel="Lead flow window"
        />
      }
    >
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <span className="text-[28px] leading-[34px] font-extrabold tracking-[-0.02em] tabular">
          {formatNumber(flow.total)}
        </span>
        <span className="text-[13px] leading-[18px] text-muted">leads</span>
        <span title={deltaLabel}>
          <DeltaPill value={flow.deltaPct} />
        </span>
      </div>
      <p className="mt-1 text-[12px] leading-[18px] text-faint">
        vs previous {range} days
      </p>

      <div className="mt-4 h-[240px] w-full md:h-[280px]">
        {flow.total === 0 ? (
          <EmptyChart
            icon={ChartColumn}
            title="No leads in this window yet"
            description="Share a campaign QR to start collecting."
            className="h-full border-0 bg-transparent py-0"
          />
        ) : (
          <LeadFlowChart
            points={flow.points}
            tickInterval={tickInterval}
            ariaLabel={chartSummary}
            reducedMotion={reducedMotion}
            className="h-full w-full"
          />
        )}
      </div>

      <p className="mt-3 text-[12px] leading-[18px] text-faint">
        Total for the selected window · includes live arrivals
      </p>
    </ChartCard>
  );
}
