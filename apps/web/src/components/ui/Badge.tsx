import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeTone =
  | "neutral"
  | "positive"
  | "negative"
  | "warning"
  | "info"
  | "accent";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children?: ReactNode;
}

export function Badge({ tone = "neutral", className, children, ...rest }: BadgeProps) {
  return (
    <span className={cn("badge", `badge-${tone}`, className)} {...rest}>
      {children}
    </span>
  );
}

export function Pill({ tone = "neutral", className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={cn("pill", tone !== "neutral" && `badge-${tone}`, className)}
      {...rest}
    >
      {children}
    </span>
  );
}
