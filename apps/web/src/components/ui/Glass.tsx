import type { ElementType, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type GlassVariant = "default" | "elevated" | "interactive" | "glow";
export type GlassPadding = "none" | "sm" | "md" | "lg";
export type GlassAccent =
  | "blue"
  | "cyan"
  | "green"
  | "amber"
  | "rose"
  | "violet"
  | "neutral";

const VARIANT_CLASS: Record<GlassVariant, string> = {
  default: "glass",
  elevated: "glass glass-elevated",
  interactive: "glass glass-interactive",
  glow: "glass glass-glow",
};

const PADDING_CLASS: Record<GlassPadding, string> = {
  none: "",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 md:p-8",
};

export interface GlassCardProps extends HTMLAttributes<HTMLElement> {
  variant?: GlassVariant;
  padding?: GlassPadding;
  accent?: GlassAccent;
  as?: ElementType;
  href?: string;
  target?: string;
  rel?: string;
  rise?: boolean;
  children?: ReactNode;
}

export function GlassCard({
  variant = "default",
  padding = "md",
  accent,
  as,
  rise = false,
  className,
  children,
  ...rest
}: GlassCardProps) {
  const Component = as ?? "div";
  return (
    <Component
      className={cn(
        VARIANT_CLASS[variant],
        PADDING_CLASS[padding],
        rise && "rise",
        className,
      )}
      data-accent={accent}
      {...rest}
    >
      {children}
    </Component>
  );
}

export interface GlassPanelProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
}

export function GlassPanel({ className, children, ...rest }: GlassPanelProps) {
  return (
    <div className={cn("glass-panel", className)} {...rest}>
      {children}
    </div>
  );
}
