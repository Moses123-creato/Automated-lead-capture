import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
  className?: string;
  iconClassName?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
  className,
  iconClassName = "chip-neutral",
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-4 text-center",
        className,
      )}
    >
      <span className={cn("kpi-icon", iconClassName)} aria-hidden="true">
        <Icon size={22} strokeWidth={1.75} />
      </span>
      <p className="mt-3 text-[14px] font-semibold text-[var(--text)]">{title}</p>
      <p className="mt-1 max-w-[280px] text-[13px] leading-[18px] text-[var(--text-faint)]">
        {description}
      </p>
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}
