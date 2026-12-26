import Link from "next/link";
import { formatNumber, formatPercent } from "@/lib/format";
import type { StatusKey, StatusRow } from "@/lib/overview";
import { cn } from "@/lib/cn";

export const STATUS_COLORS: Record<StatusKey, string> = {
  new: "#37D5FF",
  contacted: "#5FA8FF",
  qualified: "#A78BFA",
  converted: "#3DDC97",
  archived: "#7B86A3",
};

export interface PipelineBarsProps {
  rows: StatusRow[];
  hrefForRow?: (row: StatusRow) => string;
  colors?: Record<string, string>;
  className?: string;
}

export function PipelineBars({
  rows,
  hrefForRow = (row) => `/dashboard/leads?status=${row.key}`,
  colors = STATUS_COLORS,
  className,
}: PipelineBarsProps) {
  return (
    <div className={cn("flex flex-1 flex-col gap-0.5", className)}>
      {rows.map((row) => {
        const color = colors[row.key] ?? STATUS_COLORS[row.key];
        return (
          <Link
            key={row.key}
            href={hrefForRow(row)}
            className="pipeline-row"
            aria-label={`${row.label}: ${formatNumber(row.value)} leads, ${formatPercent(row.share, 1)} of total`}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2 text-[13px] font-semibold">
                <span
                  className="dot"
                  style={{ background: color }}
                  aria-hidden="true"
                />
                <span className="truncate">{row.label}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2 text-[12px] tabular">
                <span className="font-bold text-[var(--text)]">
                  {formatNumber(row.value)}
                </span>
                <span className="w-12 text-right text-[var(--text-faint)]">
                  {formatPercent(row.share, 1)}
                </span>
              </span>
            </div>
            <div className="progress-track" aria-hidden="true">
              <div
                className="progress-fill"
                style={{
                  width: `${Math.min(100, row.share * 100)}%`,
                  backgroundColor: color,
                }}
              />
            </div>
          </Link>
        );
      })}
    </div>
  );
}
