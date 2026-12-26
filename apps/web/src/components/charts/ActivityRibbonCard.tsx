"use client";

import { useMemo, useState } from "react";
import { ChartColumn } from "lucide-react";
import { formatNumber } from "@/lib/format";
import type { HourlyPoint } from "@/lib/overview";
import { EmptyChart } from "@/components/ui/ChartCard";
import ActivityRibbon from "./ActivityRibbon";

export interface ActivityRibbonCardProps {
  hourly: HourlyPoint[];
  hourlyTotal: number;
  busiestHour: HourlyPoint | null;
  totalLeads: number;
  className?: string;
}

export function ActivityRibbonCard({
  hourly,
  hourlyTotal,
  busiestHour,
  totalLeads,
  className,
}: ActivityRibbonCardProps) {
  const lastIndex = Math.max(0, hourly.length - 1);
  const [selectedIndex, setSelectedIndex] = useState(lastIndex);
  const safeIndex = Math.min(selectedIndex, lastIndex);
  const selected = hourly[safeIndex];

  const ribbonData = useMemo(
    () => hourly.map((point) => ({ label: point.label, value: point.value })),
    [hourly],
  );

  return (
    <section
      className={`glass rise flex h-full flex-col p-[22px] xl:col-span-1${className ? ` ${className}` : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="eyebrow">TODAY&apos;S RHYTHM</div>
          <h2 className="card-title mt-1.5">Arrivals by hour</h2>
        </div>
        <span className="mt-1 shrink-0 text-[12px] leading-4 font-semibold text-[var(--text-faint)]">
          last 24h
        </span>
      </div>

      {totalLeads === 0 ? (
        <div className="flex flex-1 items-center justify-center py-4">
          <EmptyChart
            icon={ChartColumn}
            title="No arrivals yet"
            description="Hourly arrivals will appear here once leads start coming in."
            className="w-full"
          />
        </div>
      ) : (
        <>
          <div className="mt-3 flex flex-1 flex-col justify-center">
            <ActivityRibbon
              data={ribbonData}
              label="Arrivals by hour"
              unit="leads"
              defaultIndex={lastIndex}
              onIndexChange={(index) => setSelectedIndex(index)}
              formatValue={(value) => value.toLocaleString("en-US")}
              color="#37D5FF"
              width={360}
              height={120}
              className="!px-0 !pt-1 !pb-0"
            />
          </div>

          <div className="mt-4 border-t border-white/[0.07] pt-3.5 text-[12.5px] leading-[18px]">
            {hourlyTotal === 0 || !selected ? (
              <p className="font-semibold text-[var(--text-muted)]">
                Waiting for the first lead
              </p>
            ) : (
              <p className="font-semibold text-[var(--text-muted)]">
                Selected:{" "}
                <span className="tabular text-[var(--text)]">
                  {selected.label} · {formatNumber(selected.value)}{" "}
                  {selected.value === 1 ? "lead" : "leads"}
                </span>
              </p>
            )}
            <p className="mt-1.5 text-[var(--text-faint)]">
              {busiestHour && hourlyTotal > 0 ? (
                <>
                  Busiest hour:{" "}
                  <span className="tabular text-[var(--text-muted)]">
                    {busiestHour.label} · {formatNumber(busiestHour.value)}{" "}
                    {busiestHour.value === 1 ? "lead" : "leads"}
                  </span>
                </>
              ) : (
                "Busiest hour: —"
              )}
            </p>
          </div>
        </>
      )}
    </section>
  );
}
