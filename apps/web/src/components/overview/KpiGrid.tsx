import {
  BadgeCheck,
  Flame,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { DeltaPill } from "@/components/ui/Badges";
import { StatCard, type ChipTone } from "@/components/ui/StatCard";
import { formatNumber, formatPercent } from "@/lib/format";
import type { OverviewData } from "@/lib/overview";

interface KpiGridProps {
  data: OverviewData;
}

interface KpiItem {
  label: string;
  value: string;
  href: string;
  icon: LucideIcon;
  chip: ChipTone;
  sub: React.ReactNode;
}

export function KpiGrid({ data }: KpiGridProps) {
  const totalSub =
    data.totalLeads === 0 ? (
      <span className="text-faint">No leads yet</span>
    ) : data.leadsThisWeek > 0 ? (
      <span className="badge badge-positive tabular">
        +{formatNumber(data.leadsThisWeek)} this week
      </span>
    ) : (
      <span className="text-faint">0 this week</span>
    );

  const todaySub =
    data.totalLeads === 0 ? (
      <span className="text-faint">No leads yet</span>
    ) : (
      <>
        <DeltaPill value={data.todayDeltaPct} />
        <span className="text-faint">vs yesterday</span>
      </>
    );

  const hotSub =
    data.totalLeads === 0 ? (
      <span className="text-faint">No leads yet</span>
    ) : data.allUnscored ? (
      <span className="text-faint">Scoring not configured yet</span>
    ) : (
      <span className="tabular">
        {formatPercent(data.hotShare, 1)} of all leads
      </span>
    );

  const conversionSub =
    data.totalLeads === 0 ? (
      <span className="text-faint">No leads yet</span>
    ) : (
      <span className="tabular">{data.converted} converted</span>
    );

  const items: KpiItem[] = [
    {
      label: "Total leads",
      value: formatNumber(data.totalLeads),
      href: "/dashboard/leads",
      icon: Users,
      chip: "blue",
      sub: totalSub,
    },
    {
      label: "Leads today",
      value: formatNumber(data.leadsToday),
      href: "/dashboard/leads?from=today&to=today",
      icon: UserPlus,
      chip: "cyan",
      sub: todaySub,
    },
    {
      label: "Hot leads",
      value: formatNumber(data.hotLeads),
      href: "/dashboard/leads?score=hot",
      icon: Flame,
      chip: "hot",
      sub: hotSub,
    },
    {
      label: "Conversion rate",
      value: formatPercent(data.conversionRate, 1),
      href: "/dashboard/leads?status=converted",
      icon: BadgeCheck,
      chip: "green",
      sub: conversionSub,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-[18px] min-[520px]:grid-cols-2 min-[1280px]:grid-cols-4">
      {items.map((item, index) => (
        <StatCard
          key={item.label}
          label={item.label}
          value={item.value}
          href={item.href}
          icon={item.icon}
          chip={item.chip}
          sub={item.sub}
          delay={index * 60}
        />
      ))}
    </div>
  );
}
