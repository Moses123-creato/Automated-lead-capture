"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Megaphone } from "lucide-react";
import { ChartCard, EmptyChart } from "@/components/ui/ChartCard";
import { CampaignRankBar } from "@/components/charts/CampaignRankBar";
import { formatNumber } from "@/lib/format";
import type { OverviewData } from "@/lib/overview";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";

export function TopCampaignsCard({ overview }: { overview: OverviewData }) {
  const router = useRouter();
  const reduceMotion = usePrefersReducedMotion();
  const rows = overview.topCampaigns;

  return (
    <ChartCard
      eyebrow="CAMPAIGNS"
      title="Top campaigns"
      className="md:col-span-2 xl:col-span-1"
      right={
        <Link
          href="/dashboard/campaigns"
          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-1 text-[12.5px] font-semibold text-muted transition-colors hover:text-[var(--text)]"
        >
          View all
          <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
        </Link>
      }
    >
      {rows.length === 0 ? (
        <div className="mt-4 flex-1">
          <EmptyChart
            icon={Megaphone}
            title="No campaigns yet"
            description="Create a campaign to see it ranked here."
          />
        </div>
      ) : (
        <CampaignRankBar
          rows={rows}
          reducedMotion={reduceMotion}
          className="mt-4 flex-1"
          ariaLabel={`Top campaigns by lead count: ${rows
            .map((row) => `${row.name}, ${row.count} leads`)
            .join("; ")}.`}
          onSelect={(row) => router.push(`/dashboard/campaigns/${row.id}`)}
        />
      )}

      {overview.topCampaignsEmpty && rows.length > 0 ? (
        <p className="mt-3 text-[12.5px] leading-[18px] text-faint">
          No campaign has captured a lead yet.
        </p>
      ) : null}

      <p className="mt-4 text-[12.5px] leading-[18px] text-faint">
        {formatNumber(overview.campaignCount)}{" "}
        {overview.campaignCount === 1 ? "campaign" : "campaigns"} ·{" "}
        {formatNumber(overview.totalLeads)}{" "}
        {overview.totalLeads === 1 ? "lead" : "leads"} captured
      </p>
    </ChartCard>
  );
}
