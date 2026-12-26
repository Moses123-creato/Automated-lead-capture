"use client";

import { useId } from "react";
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

export interface TimeSeriesPoint {
  label: string;
  value: number;
}

function ValueTooltip({
  active,
  payload,
  unit,
}: Partial<TooltipContentProps<number, string>> & { unit: string }) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload as TimeSeriesPoint | undefined;
  if (!point) return null;
  return (
    <GlassTooltip
      title={point.label}
      rows={[
        {
          label: unit,
          value: formatNumber(point.value),
          color: "#37D5FF",
        },
      ]}
    />
  );
}

export interface CampaignsCreatedChartProps {
  points: TimeSeriesPoint[];
  ariaLabel: string;
  reducedMotion: boolean;
  unit?: string;
  height?: number;
  className?: string;
}

export function CampaignsCreatedChart({
  points,
  ariaLabel,
  reducedMotion,
  unit = "campaigns",
  height = 260,
  className,
}: CampaignsCreatedChartProps) {
  const gradientId = `campaign-bar-${useId().replace(/:/g, "")}`;
  return (
    <div className={className} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height={height} minWidth={10} minHeight={10}>
        <BarChart
          data={points}
          margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
          accessibilityLayer
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#37D5FF" />
              <stop offset="100%" stopColor="#4F7CFF" stopOpacity={0.55} />
            </linearGradient>
          </defs>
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
            minTickGap={8}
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
            content={<ValueTooltip unit={unit} />}
            cursor={{ fill: "rgba(55, 213, 255, 0.08)" }}
            wrapperStyle={{ outline: "none" }}
          />
          <Bar
            dataKey="value"
            fill={`url(#${gradientId})`}
            radius={[6, 6, 0, 0]}
            barSize={18}
            animationDuration={1000}
            animationEasing="ease-out"
            isAnimationActive={!reducedMotion}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
