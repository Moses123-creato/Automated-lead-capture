import Link from "next/link";
import { LayoutDashboard, type LucideIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/Button";
import { GlassCard } from "@/components/ui/Glass";
import { PageHeader } from "@/components/ui/PageHeader";
import { cn } from "@/lib/cn";

interface PagePlaceholderProps {
  icon: LucideIcon;
  overline: string;
  title: string;
  description: string;
}

export function PagePlaceholder({
  icon: Icon,
  overline,
  title,
  description,
}: PagePlaceholderProps) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader overline={overline} title={title} subtitle={description} />

      <GlassCard as="section" padding="lg" rise className="flex flex-col items-start gap-4">
        <span className="kpi-icon chip-cyan" aria-hidden="true">
          <Icon size={20} strokeWidth={2} />
        </span>
        <div>
          <h2 className="card-title">Temporary placeholder</h2>
          <p className="mt-2 max-w-2xl text-[14px] leading-[22px] text-[var(--text-muted)]">
            Gate 1 covers the Overview page, sign-in and the dashboard shell.
            This workspace has not been built yet, so no mock data or inactive
            controls are shown here.
          </p>
        </div>
        <Link
          href="/dashboard"
          className={cn(buttonVariants({ variant: "glass", size: "sm" }))}
        >
          <LayoutDashboard size={16} strokeWidth={2} aria-hidden="true" />
          Back to Overview
        </Link>
      </GlassCard>
    </div>
  );
}
