"use client";

import { BadgeCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { ChartCard } from "@/components/ui/ChartCard";
import { PipelineBars } from "@/components/charts/PipelineBars";
import { formatPercent } from "@/lib/format";
import type { OverviewData } from "@/lib/overview";

export function PipelineCard({ overview }: { overview: OverviewData }) {
  const isEmpty = overview.totalLeads === 0;

  return (
    <ChartCard
      eyebrow="Pipeline"
      title="Lead status"
      right={
        <Badge tone={isEmpty ? "neutral" : "positive"}>
          <BadgeCheck size={14} aria-hidden="true" />
          {formatPercent(overview.conversionRate, 1)} converted
        </Badge>
      }
    >
      <PipelineBars rows={overview.statuses} className="mt-3" />

      {isEmpty ? (
        <p className="mt-2 text-[12px] leading-[18px] text-[var(--text-faint)]">
          New leads land in “New”.
        </p>
      ) : null}
    </ChartCard>
  );
}
