"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { formatCompact, formatNumber } from "@/lib/format";
import { GlassTooltip } from "@/components/ui/ChartCard";
import type { TimeSeriesPoint } from "./CampaignsCreatedChart";

function ArrivalTooltip({
  active,
  payload,
}: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload as TimeSeriesPoint | undefined;
  if (!point) return null;
  return (
    <GlassTooltip
      title={point.label}
      rows={[
        {
          label: point.value === 1 ? "lead" : "leads",
          value: formatNumber(point.value),
          color: "#4F7CFF",
        },
      ]}
    />
  );
}

export interface ArrivalPatternChartProps {
  points: TimeSeriesPoint[];
  ariaLabel: string;
  reducedMotion: boolean;
  height?: number;
  interval?: number;
  className?: string;
}

export function ArrivalPatternChart({
  points,
  ariaLabel,
  reducedMotion,
  height = 260,
  interval = 0,
  className,
}: ArrivalPatternChartProps) {
  return (
    <div className={className} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height={height} minWidth={10} minHeight={10}>
        <BarChart
          data={points}
          margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
          accessibilityLayer
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--chart-grid)"
            strokeDasharray="4 6"
          />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tickMargin={10}
            interval={interval}
            minTickGap={6}
            tick={{ fill: "var(--text-faint)", fontSize: 11.5, fontWeight: 600 }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={38}
            tick={{ fill: "var(--text-faint)", fontSize: 11.5, fontWeight: 600 }}
            tickFormatter={(value) => formatCompact(Number(value))}
          />
          <Tooltip
            content={<ArrivalTooltip />}
            cursor={{ fill: "rgba(79, 124, 255, 0.1)" }}
            wrapperStyle={{ outline: "none" }}
          />
          <Bar
            dataKey="value"
            fill="#4F7CFF"
            radius={[6, 6, 0, 0]}
            barSize={14}
            animationDuration={1000}
            animationEasing="ease-out"
            isAnimationActive={!reducedMotion}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
