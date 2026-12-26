"use client";

import { useState } from "react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
} from "recharts";
import { formatNumber, formatPercent } from "@/lib/format";
import type { ScoreKey, ScoreSlice } from "@/lib/overview";
import { GlassTooltip } from "@/components/ui/ChartCard";

export const SCORE_COLORS: Record<ScoreKey, string> = {
  hot: "#FF6B5E",
  warm: "#FFB547",
  cold: "#5FA8FF",
  unscored: "#6F7C9E",
};

function ScoreTooltip({
  active,
  payload,
}: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null;
  const slice = payload[0]?.payload as ScoreSlice | undefined;
  if (!slice) return null;
  return (
    <GlassTooltip
      title={slice.label}
      rows={[
        {
          label: slice.value === 1 ? "lead" : "leads",
          value: `${formatNumber(slice.value)} · ${formatPercent(slice.share, 1)}`,
          color: SCORE_COLORS[slice.key],
        },
      ]}
    />
  );
}

export interface ScoreDonutChartProps {
  slices: ScoreSlice[];
  total: number;
  ariaLabel: string;
  reducedMotion: boolean;
  className?: string;
}

export function ScoreDonutChart({
  slices,
  total,
  ariaLabel,
  reducedMotion,
  className,
}: ScoreDonutChartProps) {
  const [activeIndex, setActiveIndex] = useState(-1);

  return (
    <div
      className={`relative h-[200px] w-[200px] max-w-full shrink-0${className ? ` ${className}` : ""}`}
      role="img"
      aria-label={ariaLabel}
    >
      <div className="donut-track" aria-hidden="true" />
      <ResponsiveContainer width="100%" height="100%" minWidth={10} minHeight={10}>
        <PieChart>
          <Pie
            data={slices}
            dataKey="value"
            nameKey="label"
            cx="50%"
            cy="50%"
            innerRadius={64}
            outerRadius={88}
            paddingAngle={3}
            cornerRadius={6}
            stroke="#04060B"
            strokeWidth={2}
            animationDuration={1000}
            animationBegin={120}
            animationEasing="ease-out"
            isAnimationActive={!reducedMotion}
            onMouseEnter={(_, index) => setActiveIndex(index)}
            onMouseLeave={() => setActiveIndex(-1)}
          >
            {slices.map((slice, index) => (
              <Cell
                key={slice.key}
                fill={SCORE_COLORS[slice.key]}
                fillOpacity={activeIndex === -1 || activeIndex === index ? 1 : 0.45}
                style={{
                  transition: "fill-opacity 160ms ease",
                  filter: activeIndex === index ? "brightness(1.18)" : undefined,
                }}
              />
            ))}
          </Pie>
          <Tooltip content={<ScoreTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="donut-center">
        <span className="tabular text-[26px] font-extrabold leading-[32px] text-[var(--text)]">
          {formatNumber(total)}
        </span>
        <span className="text-[12px] font-semibold text-[var(--text-muted)]">
          leads
        </span>
      </div>
    </div>
  );
}
