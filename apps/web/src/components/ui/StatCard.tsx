import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { GlassCard } from "./Glass";

export type ChipTone =
  | "blue"
  | "cyan"
  | "hot"
  | "green"
  | "amber"
  | "rose"
  | "violet"
  | "neutral";

export interface StatCardProps {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  chip?: ChipTone;
  sub?: ReactNode;
  href?: string;
  ariaLabel?: string;
  delay?: number;
  className?: string;
}

export function StatCard({
  label,
  value,
  icon: Icon,
  chip = "blue",
  sub,
  href,
  ariaLabel,
  delay = 0,
  className,
}: StatCardProps) {
  const body = (
    <>
      <div className="flex items-start gap-3">
        <span className={cn("kpi-icon", `chip-${chip}`)} aria-hidden="true">
          <Icon size={20} strokeWidth={2} />
        </span>
        <span className="pt-2 text-[12px] font-bold uppercase leading-4 tracking-[0.02em] text-[var(--text-muted)]">
          {label}
        </span>
      </div>
      <div className="mt-auto pt-5">
        <div className="big-number">{value}</div>
        <div className="mt-2 flex min-h-[24px] flex-wrap items-center gap-2 text-[12.5px] leading-[18px] text-[var(--text-muted)]">
          {sub}
        </div>
      </div>
    </>
  );

  const cardClassName = cn("kpi-card", className);

  if (href) {
    return (
      <GlassCard
        as={Link}
        href={href}
        variant="interactive"
        padding="none"
        rise
        className={cardClassName}
        style={{ animationDelay: `${delay}ms` }}
        aria-label={ariaLabel ?? `${label}: ${typeof value === "string" ? value : ""}`}
      >
        {body}
      </GlassCard>
    );
  }

  return (
    <GlassCard
      padding="none"
      rise
      className={cardClassName}
      style={{ animationDelay: `${delay}ms` }}
      aria-label={ariaLabel ?? `${label}: ${typeof value === "string" ? value : ""}`}
    >
      {body}
    </GlassCard>
  );
}
