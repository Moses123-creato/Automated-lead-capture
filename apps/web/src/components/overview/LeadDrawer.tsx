"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { CampaignDTO, LeadDTO } from "@/lib/api";
import { leadAvatarUrl } from "@/lib/avatars";
import {
  formatDateTime,
  formatDateOnly,
  getLeadEmail,
  getLeadName,
  titleCaseStatus,
} from "@/lib/format";
import { Avatar } from "@/components/ui/Avatar";
import { buttonVariants } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { ScoreBadge, StatusPill } from "@/components/ui/Badges";

interface LeadDrawerProps {
  lead: LeadDTO | null;
  campaign?: CampaignDTO;
  onClose: () => void;
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") {
    return /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? (formatDateOnly(value) ?? value)
      : value;
  }
  if (typeof value === "number") return String(value);
  return JSON.stringify(value) ?? String(value);
}

export function LeadDrawer({ lead, campaign, onClose }: LeadDrawerProps) {
  if (!lead) return null;

  const fields = campaign?.fieldSchema?.length
    ? [...campaign.fieldSchema].sort((a, b) => a.order - b.order)
    : Object.keys(lead.data).map((key, index) => ({
        key,
        label: key,
        order: index,
        type: "text" as const,
        required: false,
        options: [],
      }));

  const schemaKeys = new Set(fields.map((f) => f.key));
  const extraEntries = Object.entries(lead.data).filter(
    ([key]) => !schemaKeys.has(key),
  );
  const name = getLeadName(lead.data);
  const email = getLeadEmail(lead.data);
  const hasName = name !== "Unnamed lead";

  return (
    <Drawer open={Boolean(lead)} onClose={onClose} title="Lead details">
      <div className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <Avatar
              name={hasName ? name : null}
              email={email || null}
              src={leadAvatarUrl(hasName ? name : null, email || null)}
              size="lg"
              shape="circle"
            />
            <div className="min-w-0">
              <div className="eyebrow eyebrow-muted mb-1">LEAD</div>
              <h3 className="card-title break-words">{name}</h3>
              <p className="mt-1 text-[13px] leading-[18px] text-[var(--text-muted)]">
                {lead.campaignName || campaign?.name || "Campaign"}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <ScoreBadge score={lead.score} />
            <StatusPill status={lead.status} />
          </div>
        </div>

        <Link
          href={`/dashboard/campaigns/${lead.campaignId}`}
          className={`${buttonVariants({ variant: "glass", size: "sm" })} self-start`}
        >
          Open campaign
          <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
        </Link>

        <div className="glass-panel grid grid-cols-2 gap-4 p-4">
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--text-faint)]">
              Arrived
            </div>
            <div className="mt-1 text-[13px] font-semibold tabular">
              {formatDateTime(lead.createdAt)}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--text-faint)]">
              Status
            </div>
            <div className="mt-1 truncate text-[13px] font-semibold">
              {titleCaseStatus(lead.status)}
            </div>
          </div>
          <div className="col-span-2 min-w-0 border-t border-white/[0.06] pt-3">
            <div className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--text-faint)]">
              Source
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] font-semibold leading-[18px] text-[var(--text)]">
              {lead.qrCodeId ? (
                <>
                  <span className="badge badge-accent">QR code</span>
                  <span className="break-words">
                    {lead.qrLabel ?? "QR code"}
                  </span>
                </>
              ) : (
                <span className="text-[var(--text-muted)]">
                  Direct form or pre-feature submission
                </span>
              )}
            </div>
          </div>
        </div>

        <div>
          <div className="eyebrow eyebrow-muted mb-3">FORM RESPONSES</div>
          <dl className="glass-panel divide-y divide-white/[0.06] px-4">
            {fields.map((field) => (
              <div
                key={field.key}
                className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-4 py-3"
              >
                <dt className="text-[12px] font-semibold leading-[18px] text-[var(--text-faint)]">
                  {field.label}
                  {field.required ? (
                    <span className="ml-1 text-[var(--accent-2)]" aria-hidden>
                      *
                    </span>
                  ) : null}
                </dt>
                <dd className="break-words text-[13px] font-semibold leading-[18px] text-[var(--text)]">
                  {displayValue(lead.data[field.key])}
                </dd>
              </div>
            ))}
            {extraEntries.map(([key, value]) => (
              <div
                key={key}
                className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-4 py-3"
              >
                <dt className="break-words text-[12px] font-semibold leading-[18px] text-[var(--text-faint)]">
                  {key}
                </dt>
                <dd className="break-words text-[13px] font-semibold leading-[18px] text-[var(--text)]">
                  {displayValue(value)}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="text-[12px] leading-[18px] text-[var(--text-faint)]">
          Read-only view. Lead status editing is not available yet.
        </p>
      </div>
    </Drawer>
  );
}
