import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { LeadScore } from "@/lib/api";
import type { RealtimeStatus } from "@/lib/realtime";
import { SCORE_LABELS, STATUS_LABELS, type ScoreKey, type StatusKey } from "@/lib/overview";
import { titleCaseStatus } from "@/lib/format";
import { cn } from "@/lib/cn";

const KNOWN_STATUSES: ReadonlySet<string> = new Set(STATUS_LABELS ? Object.keys(STATUS_LABELS) : []);

function isScoreKey(value: string): value is ScoreKey {
  return value in SCORE_LABELS;
}

function isStatusKey(value: string): value is StatusKey {
  return value in STATUS_LABELS;
}

export function ScoreBadge({
  score,
  className,
}: {
  score: LeadScore | null;
  className?: string;
}) {
  const key: ScoreKey = score && isScoreKey(score) ? score : "unscored";
  return (
    <span
      className={cn("badge score-badge", className)}
      data-score={key}
    >
      {SCORE_LABELS[key]}
    </span>
  );
}

export function StatusPill({
  status,
  className,
}: {
  status: string | null | undefined;
  className?: string;
}) {
  const normalized = typeof status === "string" ? status.toLowerCase() : "";
  const known = KNOWN_STATUSES.has(normalized) && isStatusKey(normalized);
  const label = normalized ? titleCaseStatus(normalized) : "Unknown";
  return (
    <span
      className={cn("badge status-pill", className)}
      data-status={known ? normalized : "other"}
    >
      {known ? STATUS_LABELS[normalized] : label}
    </span>
  );
}

const LIVE_LABELS: Record<RealtimeStatus, string> = {
  live: "Live",
  reconnecting: "Reconnecting…",
  offline: "Offline",
};

export function LivePill({
  status,
  onClick,
  className,
}: {
  status: RealtimeStatus;
  onClick?: () => void;
  className?: string;
}) {
  const content = (
    <>
      <span className="live-dot" aria-hidden="true" />
      <span>{LIVE_LABELS[status]}</span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={cn("live-pill", className)}
        data-status={status}
        onClick={onClick}
        title="Reconnect and refresh the live feed"
      >
        {content}
      </button>
    );
  }

  return (
    <span className={cn("live-pill", className)} data-status={status}>
      {content}
    </span>
  );
}

export function DeltaPill({
  value,
  suffix = "",
  className,
}: {
  value: number | null;
  suffix?: string;
  className?: string;
}) {
  if (value === null || !Number.isFinite(value)) {
    return (
      <span className={cn("badge badge-neutral", className)} title="Not enough data for a comparison">
        —
      </span>
    );
  }

  const safe = Math.abs(value) < 0.0005 ? 0 : value;
  const positive = safe >= 0;
  const digits = Math.abs(safe * 100).toFixed(1);
  return (
    <span
      className={cn(
        "badge",
        positive ? "badge-positive" : "badge-negative",
        className,
      )}
    >
      {positive ? (
        <ArrowUpRight size={13} aria-hidden="true" />
      ) : (
        <ArrowDownRight size={13} aria-hidden="true" />
      )}
      <span className="tabular">
        {positive ? "+" : "-"}
        {digits}%{suffix}
      </span>
    </span>
  );
}
