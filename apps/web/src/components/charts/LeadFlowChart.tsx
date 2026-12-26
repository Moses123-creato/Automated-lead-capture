"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { formatCompact, formatNumber } from "@/lib/format";
import type { FlowPoint } from "@/lib/overview";
import { GlassTooltip } from "@/components/ui/ChartCard";

function FlowTooltip({
  active,
  payload,
}: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload as FlowPoint | undefined;
  if (!point) return null;
  return (
    <GlassTooltip
      title={point.fullLabel}
      rows={[
        {
          label: point.leads === 1 ? "lead" : "leads",
          value: formatNumber(point.leads),
          color: "#37D5FF",
        },
      ]}
    />
  );
}

export interface LeadFlowChartProps {
  points: FlowPoint[];
  tickInterval: number;
  ariaLabel: string;
  reducedMotion: boolean;
  className?: string;
}

export function LeadFlowChart({
  points,
  tickInterval,
  ariaLabel,
  reducedMotion,
  className,
}: LeadFlowChartProps) {
  const id = useId().replace(/:/g, "");
  const strokeId = `lead-flow-stroke-${id}`;
  const fillId = `lead-flow-fill-${id}`;

  return (
    <div className={className} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%" minWidth={10} minHeight={10}>
        <AreaChart
          data={points}
          margin={{ top: 12, right: 8, left: -18, bottom: 0 }}
          accessibilityLayer
        >
          <defs>
            <linearGradient id={strokeId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#4F7CFF" />
              <stop offset="100%" stopColor="#37D5FF" />
            </linearGradient>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#37D5FF" stopOpacity={0.28} />
              <stop offset="55%" stopColor="#4F7CFF" stopOpacity={0.1} />
              <stop offset="100%" stopColor="#4F7CFF" stopOpacity={0} />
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
            interval={tickInterval}
            minTickGap={8}
            tickMargin={10}
            tick={{
              fill: "var(--text-faint)",
              fontSize: 11.5,
              fontWeight: 600,
            }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={38}
            tick={{
              fill: "var(--text-faint)",
              fontSize: 11.5,
              fontWeight: 600,
            }}
            tickFormatter={(value) => formatCompact(Number(value))}
          />
          <Tooltip
            content={<FlowTooltip />}
            cursor={{
              stroke: "var(--chart-cursor)",
              strokeWidth: 1,
              strokeDasharray: "4 4",
            }}
            isAnimationActive={!reducedMotion}
            wrapperStyle={{ outline: "none" }}
          />
          <Area
            type="monotone"
            dataKey="leads"
            stroke={`url(#${strokeId})`}
            strokeWidth={2.5}
            fill={`url(#${fillId})`}
            fillOpacity={1}
            dot={false}
            activeDot={{
              r: 5,
              fill: "#37D5FF",
              stroke: "#04060B",
              strokeWidth: 2,
            }}
            isAnimationActive={!reducedMotion}
            animationDuration={1000}
            animationEasing="ease-out"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
