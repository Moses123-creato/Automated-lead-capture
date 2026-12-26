"use client";

import { Megaphone } from "lucide-react";
import type { AnalyticsSeriesPoint } from "@/lib/analytics";
import { formatNumber } from "@/lib/format";
import type { TopCampaign } from "@/lib/overview";
import { CampaignRankBar } from "@/components/charts/CampaignRankBar";
import { CampaignsCreatedChart } from "@/components/charts/CampaignsCreatedChart";
import { ChartCard, EmptyChart } from "@/components/ui/ChartCard";

interface CampaignPerformanceCardProps {
  rows: TopCampaign[];
  scopeLabel: string;
  rangeLabel: string;
  reducedMotion: boolean;
  onSelectCampaign: (campaignId: string) => void;
}

export function CampaignPerformanceCard({
  rows,
  scopeLabel,
  rangeLabel,
  reducedMotion,
  onSelectCampaign,
}: CampaignPerformanceCardProps) {
  const summary = rows
    .map(
      (row) =>
        `${row.name}: ${formatNumber(row.count)} ${
          row.count === 1 ? "lead" : "leads"
        }`,
    )
    .join(", ");

  return (
    <ChartCard eyebrow="CAMPAIGNS" title="Campaign performance">
      <p className="mt-1 text-[12.5px] leading-[18px] text-[var(--text-faint)]">
        {scopeLabel} · {rangeLabel}
      </p>

      {rows.length === 0 ? (
        <EmptyChart
          icon={Megaphone}
          title="No campaign activity in this range"
          description="Lead counts by campaign will appear here when leads arrive."
        />
      ) : (
        <>
          <CampaignRankBar
            rows={rows}
            ariaLabel={`Campaign performance ranked by lead count. ${summary}.`}
            reducedMotion={reducedMotion}
            onSelect={(row) => onSelectCampaign(row.id)}
            className="mt-3"
          />
          <p className="mt-2 text-[12px] leading-[18px] text-[var(--text-faint)]">
            Select a campaign to filter the analytics page.
          </p>
        </>
      )}
    </ChartCard>
  );
}

interface CampaignsCreatedCardProps {
  points: AnalyticsSeriesPoint[];
  total: number;
  scopeLabel: string;
  rangeLabel: string;
  reducedMotion: boolean;
  isMobile: boolean;
}

export function CampaignsCreatedCard({
  points,
  total,
  scopeLabel,
  rangeLabel,
  reducedMotion,
  isMobile,
}: CampaignsCreatedCardProps) {
  return (
    <ChartCard eyebrow="CAMPAIGNS" title="Campaigns created">
      <p className="mt-1 text-[12.5px] leading-[18px] text-[var(--text-faint)]">
        {scopeLabel} · {rangeLabel}
      </p>

      {total === 0 ? (
        <EmptyChart
          icon={Megaphone}
          title="No campaigns created in this range"
          description="Campaign creation dates in the selected scope and range will appear here."
        />
      ) : (
        <>
          <CampaignsCreatedChart
            points={points}
            ariaLabel={`Campaigns created over time: ${formatNumber(total)} ${
              total === 1 ? "campaign" : "campaigns"
            } in ${scopeLabel} for ${rangeLabel}.`}
            reducedMotion={reducedMotion}
            unit="campaigns"
            height={isMobile ? 240 : 280}
            className="mt-3"
          />
          <p className="mt-2 text-[12px] leading-[18px] text-[var(--text-faint)]">
            {formatNumber(total)}{" "}
            {total === 1 ? "campaign" : "campaigns"} created in the selected
            range.
          </p>
        </>
      )}
    </ChartCard>
  );
}
