import type { LucideIcon } from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { GlassCard } from "./Glass";

export interface ChartHeadingProps {
  eyebrow: string;
  title: string;
  titleId?: string;
  right?: ReactNode;
  className?: string;
}

export function ChartHeading({
  eyebrow,
  title,
  titleId,
  right,
  className,
}: ChartHeadingProps) {
  return (
    <div className={cn("flex items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <div className="eyebrow">{eyebrow}</div>
        <h2 id={titleId} className="card-title mt-1">
          {title}
        </h2>
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </div>
  );
}

export interface ChartCardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  eyebrow: string;
  title: string;
  titleId?: string;
  right?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
  variant?: "default" | "glow";
  padding?: "none" | "sm" | "md" | "lg";
}

export function ChartCard({
  eyebrow,
  title,
  titleId,
  right,
  children,
  className,
  bodyClassName,
  variant = "default",
  padding = "none",
  ...rest
}: ChartCardProps) {
  return (
    <GlassCard
      as="section"
      variant={variant === "glow" ? "glow" : "default"}
      padding={padding}
      className={cn("flex h-full flex-col p-[22px]", className)}
      aria-labelledby={titleId}
      {...rest}
    >
      <ChartHeading
        eyebrow={eyebrow}
        title={title}
        titleId={titleId}
        right={right}
      />
      <div className={cn("flex min-h-0 flex-1 flex-col", bodyClassName)}>
        {children}
      </div>
    </GlassCard>
  );
}

export interface EmptyChartProps {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
  className?: string;
}

export function EmptyChart({
  icon: Icon,
  title,
  description,
  children,
  className,
}: EmptyChartProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-4 text-center",
        className,
      )}
    >
      <span className="kpi-icon chip-neutral" aria-hidden="true">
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

export interface GlassTooltipRow {
  label: ReactNode;
  value: ReactNode;
  color?: string;
}

export interface GlassTooltipProps {
  title?: ReactNode;
  rows?: GlassTooltipRow[];
  footer?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function GlassTooltip({
  title,
  rows,
  footer,
  children,
  className,
}: GlassTooltipProps) {
  return (
    <div className={cn("chart-tooltip", className)}>
      {title ? <div className="font-bold">{title}</div> : null}
      {rows?.length ? (
        <div className={cn("flex flex-col gap-0.5", title && "mt-1")}>
          {rows.map((row, index) => (
            <div key={index} className="flex items-center gap-2">
              {row.color ? (
                <span
                  className="dot"
                  style={{ background: row.color }}
                  aria-hidden="true"
                />
              ) : null}
              <span className="text-muted">{row.label}</span>
              <span className="tabular ml-auto pl-3 font-semibold text-[var(--text)]">
                {row.value}
              </span>
            </div>
          ))}
        </div>
      ) : null}
      {children}
      {footer ? (
        <div className="mt-1 text-[12px] text-[var(--text-faint)]">{footer}</div>
      ) : null}
    </div>
  );
}
