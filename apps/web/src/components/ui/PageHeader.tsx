import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface PageHeaderProps {
  overline: string;
  title: string;
  subtitle?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  overline,
  title,
  subtitle,
  meta,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="eyebrow">{overline}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="page-title">{title}</h1>
          {meta}
        </div>
        {subtitle ? (
          <p className="mt-1.5 max-w-xl text-[14.5px] leading-[22px] text-[var(--text-muted)]">
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions ? <div className="shrink-0">{actions}</div> : null}
    </header>
  );
}
