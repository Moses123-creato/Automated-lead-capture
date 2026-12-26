"use client";

import Link from "next/link";
import { ChartCard } from "@/components/ui/ChartCard";
import { ScoreDonutChart, SCORE_COLORS } from "@/components/charts/ScoreDonutChart";
import { formatNumber, formatPercent } from "@/lib/format";
import type { OverviewData } from "@/lib/overview";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";

export function ScoreMixCard({ overview }: { overview: OverviewData }) {
  const reducedMotion = usePrefersReducedMotion();
  const summary = overview.scores
    .map((slice) => `${slice.label} ${formatNumber(slice.value)}`)
    .join(", ");

  return (
    <ChartCard eyebrow="Lead quality" title="Score mix">
      <div className="mt-3 flex flex-1 items-center justify-center">
        <ScoreDonutChart
          slices={overview.scores}
          total={overview.totalLeads}
          reducedMotion={reducedMotion}
          ariaLabel={`Score mix donut chart. ${summary}.`}
        />
      </div>

      <div className="mt-4 flex flex-col gap-0.5">
        {overview.scores.map((slice) => {
          const href =
            slice.key === "unscored"
              ? "/dashboard/leads"
              : `/dashboard/leads?score=${slice.key}`;
          return (
            <Link
              key={slice.key}
              href={href}
              className="legend-row"
              aria-label={`${slice.label}: ${formatNumber(slice.value)} leads, ${formatPercent(slice.share, 1)}`}
            >
              <span
                className="dot"
                style={{ background: SCORE_COLORS[slice.key] }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate">{slice.label}</span>
              <span className="tabular w-9 text-right font-semibold text-[var(--text)]">
                {formatNumber(slice.value)}
              </span>
              <span className="tabular w-12 text-right text-[var(--text-faint)]">
                {formatPercent(slice.share, 1)}
              </span>
            </Link>
          );
        })}
      </div>

      {overview.allUnscored ? (
        <p className="mt-3 text-[12px] leading-[18px] text-[var(--text-faint)]">
          Scoring rules not configured yet.
        </p>
      ) : null}
    </ChartCard>
  );
}
