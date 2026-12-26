"use client";

import { Clock3 } from "lucide-react";
import type { AnalyticsSeriesPoint } from "@/lib/analytics";
import { formatNumber } from "@/lib/format";
import { Badge } from "@/components/ui/Badge";
import { ChartCard, EmptyChart } from "@/components/ui/ChartCard";
import { ArrivalPatternChart } from "@/components/charts/ArrivalPatternChart";

interface AnalyticsArrivalSectionProps {
  weekday: AnalyticsSeriesPoint[];
  hourly: AnalyticsSeriesPoint[];
  totalLeads: number;
  busiestHour: AnalyticsSeriesPoint | null;
  rangeLabel: string;
  reducedMotion: boolean;
  isMobile: boolean;
}

export function AnalyticsArrivalSection({
  weekday,
  hourly,
  totalLeads,
  busiestHour,
  rangeLabel,
  reducedMotion,
  isMobile,
}: AnalyticsArrivalSectionProps) {
  const isEmpty = totalLeads === 0;
  const weekdaySummary = weekday
    .map((point) => `${point.label} ${formatNumber(point.value)}`)
    .join(", ");
  const hourlyAria =
    totalLeads === 0
      ? "Hourly arrivals: no leads in this range."
      : `Hourly arrivals in local time: ${totalLeads} leads. Busiest hour ${
          busiestHour ? `${busiestHour.label}:00 with ${busiestHour.value}` : "none"
        }.`;

  return (
    <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-2">
      <ChartCard eyebrow="WHEN LEADS ARRIVE" title="Arrivals by weekday">
        <p className="mt-1 text-[12.5px] leading-[18px] text-[var(--text-faint)]">
          Local time · {rangeLabel}
        </p>
        {isEmpty ? (
          <EmptyChart
            icon={Clock3}
            title="No arrivals in this range"
            description="Weekday arrival patterns will appear when leads are captured in the active scope."
          />
        ) : (
          <ArrivalPatternChart
            points={weekday}
            ariaLabel={`Arrivals by weekday: ${weekdaySummary}.`}
            reducedMotion={reducedMotion}
            height={isMobile ? 240 : 260}
            interval={0}
            className="mt-3"
          />
        )}
      </ChartCard>

      <ChartCard
        eyebrow="WHEN LEADS ARRIVE"
        title="Hourly activity"
        right={
          !isEmpty && busiestHour ? (
            <Badge tone="info">
              <Clock3 size={14} aria-hidden="true" />
              {busiestHour.label}:00
            </Badge>
          ) : undefined
        }
      >
        <p className="mt-1 text-[12.5px] leading-[18px] text-[var(--text-faint)]">
          Local time · {rangeLabel}
        </p>
        {isEmpty ? (
          <EmptyChart
            icon={Clock3}
            title="No arrivals in this range"
            description="Hourly arrival patterns will appear when leads are captured in the active scope."
          />
        ) : (
          <>
            <ArrivalPatternChart
              points={hourly}
              ariaLabel={hourlyAria}
              reducedMotion={reducedMotion}
              height={isMobile ? 240 : 260}
              interval={isMobile ? 3 : 1}
              className="mt-3"
            />
            {busiestHour ? (
              <p className="mt-2 text-[12px] leading-[18px] text-[var(--text-faint)]">
                Busiest hour:{" "}
                <span className="text-[var(--text-muted)]">
                  {busiestHour.label}:00
                </span>{" "}
                · {formatNumber(busiestHour.value)}{" "}
                {busiestHour.value === 1 ? "lead" : "leads"}
              </p>
            ) : null}
          </>
        )}
      </ChartCard>
    </div>
  );
}
