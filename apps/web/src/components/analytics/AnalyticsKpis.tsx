import {
  CalendarDays,
  ChartNoAxesCombined,
  Flame,
  Megaphone,
  Target,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { CampaignDTO } from "@/lib/api";
import {
  analyticsRangeLabel,
  type AnalyticsKpis as AnalyticsKpisData,
  type AnalyticsQuery,
  type ResolvedAnalyticsRange,
} from "@/lib/analytics";
import { formatNumber, formatPercent } from "@/lib/format";
import { StatCard, type ChipTone } from "@/components/ui/StatCard";

const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
});

interface KpiItem {
  label: string;
  value: string;
  icon: LucideIcon;
  chip: ChipTone;
  sub: string;
}

export interface AnalyticsKpisProps {
  kpis: AnalyticsKpisData;
  campaigns: CampaignDTO[];
  query: AnalyticsQuery;
  resolved: ResolvedAnalyticsRange;
}

function formatAverage(value: number | null): string {
  if (value === null) return "—";
  return Number.isInteger(value) ? formatNumber(value) : value.toFixed(1);
}

export function AnalyticsKpis({
  kpis,
  campaigns,
  query,
  resolved,
}: AnalyticsKpisProps) {
  const now = new Date();
  const selectedCampaign = query.campaign
    ? campaigns.find((campaign) => campaign.id === query.campaign)
    : null;
  const scopeLabel = query.campaign
    ? selectedCampaign?.name ?? "Unavailable campaign"
    : "All campaigns";
  const rangeLabel = analyticsRangeLabel(resolved);
  const createdSub =
    resolved.effectiveRange === "all"
      ? `${formatNumber(kpis.campaignsCreatedInRange)} total`
      : `${formatNumber(kpis.campaignsCreatedInRange)} in selected range`;

  const items: KpiItem[] = [
    {
      label: "Total leads",
      value: formatNumber(kpis.totalLeads),
      icon: Users,
      chip: "cyan",
      sub: `${scopeLabel} · ${rangeLabel}`,
    },
    {
      label: "Leads this month",
      value: formatNumber(kpis.leadsThisMonth),
      icon: CalendarDays,
      chip: "blue",
      sub: monthFormatter.format(now),
    },
    {
      label: "Leads this year",
      value: formatNumber(kpis.leadsThisYear),
      icon: TrendingUp,
      chip: "violet",
      sub: String(now.getFullYear()),
    },
    {
      label: "Campaigns created",
      value: formatNumber(kpis.campaignsInScope),
      icon: Megaphone,
      chip: "green",
      sub: createdSub,
    },
    {
      label: "Avg leads per campaign",
      value: formatAverage(kpis.avgLeadsPerCampaign),
      icon: ChartNoAxesCombined,
      chip: "blue",
      sub: "Per campaign in scope",
    },
    {
      label: "Hot lead share",
      value:
        kpis.hotShare === null ? "—" : formatPercent(kpis.hotShare, 1),
      icon: Flame,
      chip: "hot",
      sub: `${formatNumber(kpis.hotLeads)} hot ${
        kpis.hotLeads === 1 ? "lead" : "leads"
      }`,
    },
    {
      label: "Conversion rate",
      value:
        kpis.conversionRate === null
          ? "—"
          : formatPercent(kpis.conversionRate, 1),
      icon: Target,
      chip: "green",
      sub:
        kpis.convertedLeads === 0
          ? "Tracks status Converted"
          : `${formatNumber(kpis.convertedLeads)} converted`,
    },
  ];

  return (
    <section
      aria-label="Analytics key metrics"
      className="grid grid-cols-1 gap-[18px] min-[520px]:grid-cols-2 min-[1280px]:grid-cols-4"
    >
      {items.map((item, index) => (
        <StatCard
          key={item.label}
          label={item.label}
          value={item.value}
          icon={item.icon}
          chip={item.chip}
          sub={item.sub}
          delay={index * 30}
        />
      ))}
    </section>
  );
}
