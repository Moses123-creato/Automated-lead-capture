"use client";

import Link from "next/link";
import { Megaphone, Plus, QrCode, Radio } from "lucide-react";
import { buttonVariants } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { ChartHeading } from "@/components/ui/ChartCard";
import { GlassCard } from "@/components/ui/Glass";

const STEPS = [
  {
    number: "1",
    title: "Create a campaign",
    description: "Name the campaign and get the default admissions form.",
    icon: Megaphone,
  },
  {
    number: "2",
    title: "Share its QR",
    description: "Download the QR or copy the public form link.",
    icon: QrCode,
  },
  {
    number: "3",
    title: "Watch leads arrive live",
    description: "Every submission lands here the moment it happens.",
    icon: Radio,
  },
];

export function Onboarding() {
  return (
    <GlassCard
      as="section"
      padding="lg"
      rise
      className="flex flex-col gap-6"
      aria-labelledby="onboarding-title"
    >
      <div className="max-w-2xl">
        <ChartHeading
          eyebrow="GET STARTED"
          title="Start capturing leads"
          titleId="onboarding-title"
        />
        <p className="mt-2 text-[14.5px] leading-[22px] text-[var(--text-muted)]">
          No campaigns exist yet. Create your first campaign, share its QR code,
          and watch leads arrive here live.
        </p>
      </div>

      <ol className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <li key={step.number} className="onboarding-step">
              <span className="step-num" aria-hidden="true">
                {step.number}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Icon
                    size={18}
                    strokeWidth={2}
                    className="shrink-0 text-[var(--accent-2)]"
                    aria-hidden="true"
                  />
                  <h3 className="text-[14px] leading-[20px] font-bold text-[var(--text)]">
                    {step.title}
                  </h3>
                </div>
                <p className="mt-1.5 text-[13px] leading-[19px] text-[var(--text-muted)]">
                  {step.description}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      <div>
        <Link
          href="/dashboard/campaigns#create-campaign"
          className={cn(buttonVariants({ variant: "primary" }), "max-sm:w-full")}
        >
          <Plus size={18} strokeWidth={2} aria-hidden="true" />
          Create your first campaign
        </Link>
      </div>
    </GlassCard>
  );
}
