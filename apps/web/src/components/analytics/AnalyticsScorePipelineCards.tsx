"use client";

import { BadgeCheck, Flame } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { ChartCard, EmptyChart } from "@/components/ui/ChartCard";
import {
  PipelineBars,
  STATUS_COLORS,
} from "@/components/charts/PipelineBars";
import {
  ScoreDonutChart,
  SCORE_COLORS,
} from "@/components/charts/ScoreDonutChart";
import { formatNumber, formatPercent } from "@/lib/format";
import type { ScoreSlice, StatusRow } from "@/lib/overview";

export function ScoreDistributionCard({
  slices,
  total,
  reducedMotion,
}: {
  slices: ScoreSlice[];
  total: number;
  reducedMotion: boolean;
}) {
  const summary = slices
    .map((slice) => `${slice.label} ${formatNumber(slice.value)}`)
    .join(", ");

  return (
    <ChartCard eyebrow="SCORES" title="Score distribution">
      {total === 0 ? (
        <EmptyChart
          icon={Flame}
          title="No leads in this range"
          description="Score distribution will appear when leads arrive in the active campaign and date range."
        />
      ) : (
        <>
          <div className="mt-3 flex flex-1 items-center justify-center">
            <ScoreDonutChart
              slices={slices}
              total={total}
              reducedMotion={reducedMotion}
              ariaLabel={`Score distribution donut chart. ${summary}.`}
            />
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {slices.map((slice) => (
              <div
                key={slice.key}
                className="flex items-center justify-between gap-3 text-[12.5px] leading-[18px]"
              >
                <span className="flex items-center gap-2 text-[var(--text-muted)]">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: SCORE_COLORS[slice.key] }}
                    aria-hidden="true"
                  />
                  {slice.label}
                </span>
                <span className="tabular text-[var(--text)]">
                  {formatNumber(slice.value)}
                  <span className="text-[var(--text-faint)]">
                    {" "}
                    · {formatPercent(slice.share, 1)}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </ChartCard>
  );
}

export function StatusPipelineCard({
  rows,
  totalLeads,
  convertedLeads,
  conversionRate,
}: {
  rows: StatusRow[];
  totalLeads: number;
  convertedLeads: number;
  conversionRate: number | null;
}) {
  const colors: Record<string, string> = {};
  for (const row of rows) {
    colors[row.key] =
      (STATUS_COLORS as Record<string, string>)[row.key] ?? "#7B86A3";
  }

  return (
    <ChartCard
      eyebrow="PIPELINE"
      title="Status pipeline"
      right={
        totalLeads === 0 ? (
          <Badge tone="neutral">No leads</Badge>
        ) : (
          <Badge tone={convertedLeads > 0 ? "positive" : "neutral"}>
            <BadgeCheck size={14} aria-hidden="true" />
            {conversionRate === null
              ? "—"
              : formatPercent(conversionRate, 1)}{" "}
            converted
          </Badge>
        )
      }
    >
      {totalLeads === 0 ? (
        <EmptyChart
          icon={BadgeCheck}
          title="No leads in this range"
          description="Pipeline stages will appear when leads arrive in the active campaign and date range."
        />
      ) : (
        <PipelineBars rows={rows} colors={colors} className="mt-3" />
      )}

      <div className="mt-3 flex flex-col gap-1 border-t border-white/[0.06] pt-3 text-[12px] leading-[18px]">
        <p className="text-[var(--text-faint)]">
          Conversion rate (status = Converted)
        </p>
        <p className="tabular text-[var(--text-muted)]">
          {formatNumber(convertedLeads)} of {formatNumber(totalLeads)} leads
          converted
        </p>
      </div>
    </ChartCard>
  );
}
