import Link from "next/link";
import { formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/cn";

export interface ProfileBreakdownItem {
  key?: string;
  label: string;
  value: number;
  share?: number;
  color?: string;
  href?: string;
}

export interface ProfileBreakdownBarsProps {
  items: ProfileBreakdownItem[];
  total: number;
  maxItems?: number;
  emptyLabel?: string;
  className?: string;
}

const DEFAULT_COLOR = "#37D5FF";

export function ProfileBreakdownBars({
  items,
  total,
  maxItems,
  emptyLabel = "No data for this breakdown yet.",
  className,
}: ProfileBreakdownBarsProps) {
  const visible = typeof maxItems === "number" ? items.slice(0, maxItems) : items;
  const maxValue = Math.max(1, ...visible.map((item) => item.value));

  if (visible.length === 0) {
    return (
      <p className={cn("text-[12.5px] leading-[18px] text-[var(--text-faint)]", className)}>
        {emptyLabel}
      </p>
    );
  }

  return (
    <div className={cn("flex flex-1 flex-col gap-1", className)}>
      {visible.map((item, index) => {
        const share =
          item.share ?? (total > 0 ? item.value / total : 0);
        const color = item.color ?? DEFAULT_COLOR;
        const key = item.key ?? `${item.label}-${index}`;
        const inner = (
          <>
            <div className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2 text-[13px] font-semibold text-[var(--text)]">
                <span className="dot" style={{ background: color }} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2 text-[12px] tabular">
                <span className="font-bold text-[var(--text)]">
                  {formatNumber(item.value)}
                </span>
                <span className="w-12 text-right text-[var(--text-faint)]">
                  {formatPercent(share, 1)}
                </span>
              </span>
            </div>
            <div className="progress-track" aria-hidden="true">
              <div
                className="progress-fill"
                style={{
                  width: `${Math.min(100, (item.value / maxValue) * 100)}%`,
                  backgroundColor: color,
                }}
              />
            </div>
          </>
        );

        if (item.href) {
          return (
            <Link
              key={key}
              href={item.href}
              className="pipeline-row"
              aria-label={`${item.label}: ${formatNumber(item.value)}, ${formatPercent(share, 1)} of total`}
            >
              {inner}
            </Link>
          );
        }

        return (
          <div key={key} className="pipeline-row" style={{ cursor: "default" }}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}
