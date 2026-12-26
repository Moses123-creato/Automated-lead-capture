"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { formatNumber, formatPercent, truncateText } from "@/lib/format";
import type { TopCampaign } from "@/lib/overview";
import { useIsMobile } from "@/lib/useMediaQuery";
import { GlassTooltip } from "@/components/ui/ChartCard";

function CampaignTooltip({
  active,
  payload,
}: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload as TopCampaign | undefined;
  if (!row) return null;
  return (
    <GlassTooltip
      title={row.name}
      rows={[
        {
          label: row.count === 1 ? "lead" : "leads",
          value: `${formatNumber(row.count)} · ${formatPercent(row.share, 1)}`,
          color: "#37D5FF",
        },
      ]}
    />
  );
}

interface CampaignTickProps {
  x?: number;
  y?: number;
  payload?: { value?: string | number; index?: number };
  rows: TopCampaign[];
  maxChars: number;
}

function CampaignTick({
  x = 0,
  y = 0,
  payload,
  rows,
  maxChars,
}: CampaignTickProps) {
  const index = typeof payload?.index === "number" ? payload.index : -1;
  const row =
    rows[index] ?? rows.find((item) => item.name === String(payload?.value ?? ""));
  if (!row) return null;
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={-8} y={1} textAnchor="end" dominantBaseline="middle">
        <tspan fill="#6F7C9E" fontSize={11.5} fontWeight={700} letterSpacing="0.04em">
          {row.rank}
        </tspan>
        <tspan dx={8} fill="#F4F7FF" fontSize={13} fontWeight={600}>
          {truncateText(row.name, maxChars)}
        </tspan>
      </text>
    </g>
  );
}

export interface CampaignRankBarProps {
  rows: TopCampaign[];
  ariaLabel: string;
  reducedMotion: boolean;
  onSelect?: (row: TopCampaign) => void;
  className?: string;
}

export function CampaignRankBar({
  rows,
  ariaLabel,
  reducedMotion,
  onSelect,
  className,
}: CampaignRankBarProps) {
  const isMobile = useIsMobile();
  const chartHeight = Math.max(rows.length, 1) * 44 + 4;
  const tick = useMemo(
    () => <CampaignTick rows={rows} maxChars={isMobile ? 12 : 17} />,
    [rows, isMobile],
  );

  return (
    <div className={className} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height={chartHeight} minWidth={10} minHeight={10}>
        <BarChart
          layout="vertical"
          data={rows}
          margin={{ top: 0, right: 36, bottom: 0, left: 0 }}
          barCategoryGap={10}
          accessibilityLayer
        >
          <defs>
            <linearGradient id="topCampaignGradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#4F7CFF" />
              <stop offset="100%" stopColor="#37D5FF" />
            </linearGradient>
          </defs>
          <XAxis
            type="number"
            dataKey="count"
            hide
            allowDecimals={false}
            domain={[0, (max: number) => Math.max(1, Math.ceil(max * 1.12))]}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={isMobile ? 132 : 164}
            axisLine={false}
            tickLine={false}
            tick={tick}
          />
          <Tooltip
            content={<CampaignTooltip />}
            cursor={{ fill: "rgba(255,255,255,0.035)" }}
            wrapperStyle={{ outline: "none" }}
          />
          <Bar
            dataKey="count"
            fill="url(#topCampaignGradient)"
            radius={[0, 6, 6, 0]}
            barSize={16}
            background={{ fill: "rgba(255,255,255,0.045)" }}
            animationDuration={1000}
            animationEasing="ease-out"
            isAnimationActive={!reducedMotion}
            style={{ cursor: onSelect ? "pointer" : undefined }}
            onClick={(entry) => {
              const row = entry as unknown as TopCampaign;
              if (row?.id) onSelect?.(row);
            }}
          >
            <LabelList
              dataKey="count"
              position="right"
              fill="#F4F7FF"
              fontSize={13}
              fontWeight={700}
              formatter={(value) => formatNumber(Number(value))}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
