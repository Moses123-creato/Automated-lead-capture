"use client";

import Link from "next/link";
import { ExternalLink, Inbox } from "lucide-react";
import type { LeadDTO } from "@/lib/api";
import { leadAvatarUrl } from "@/lib/avatars";
import {
  formatDateTime,
  formatRelativeTime,
  getLeadEmail,
  getLeadName,
  getLeadSecondary,
} from "@/lib/format";
import { useRealtime } from "@/lib/realtime";
import { LivePill, ScoreBadge, StatusPill } from "@/components/ui/Badges";
import { ChartCard, EmptyChart } from "@/components/ui/ChartCard";
import { Avatar } from "@/components/ui/Avatar";

interface LiveFeedCardProps {
  leads: LeadDTO[];
  now: Date;
  flashingIds: ReadonlySet<string>;
  onSelect: (lead: LeadDTO) => void;
  openFormUrl: string | null;
}

export function LiveFeedCard({
  leads,
  now,
  flashingIds,
  onSelect,
  openFormUrl,
}: LiveFeedCardProps) {
  const { status } = useRealtime();
  const items = leads.slice(0, 6);

  return (
    <ChartCard
      eyebrow="REALTIME"
      title="Live arrivals"
      titleId="live-feed-title"
      className="p-[22px] md:p-6"
      right={
        <div className="flex flex-wrap items-center gap-3">
          <LivePill status={status} />
          <Link
            href="/dashboard/leads"
            className="text-[12.5px] font-semibold text-[var(--text-muted)] underline-offset-4 transition-colors hover:text-[var(--text)] hover:underline"
          >
            View all leads →
          </Link>
        </div>
      }
      bodyClassName="mt-3 gap-0"
    >
      {items.length === 0 ? (
        <EmptyChart
          icon={Inbox}
          title="No leads yet"
          description="Open the campaign form or share its QR code to see the first arrival here."
        >
          {openFormUrl ? (
            <a
              className="btn btn-glass btn-sm"
              href={openFormUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open form
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          ) : null}
        </EmptyChart>
      ) : (
        <ul className="flex flex-col" aria-label="Newest lead arrivals">
          {items.map((lead) => {
            const name = getLeadName(lead.data);
            const hasName = name !== "Unnamed lead";
            const email = getLeadEmail(lead.data);
            const secondary = getLeadSecondary(lead.data);
            const isFlashing = flashingIds.has(lead.id);

            return (
              <li key={lead.id}>
                <button
                  type="button"
                  className={`feed-row ${isFlashing ? "feed-row-flash" : ""}`}
                  onClick={() => onSelect(lead)}
                  aria-label={`Open lead details for ${name}`}
                >
                  <Avatar
                    name={hasName ? name : null}
                    email={email || null}
                    src={leadAvatarUrl(hasName ? name : null, email || null)}
                    shape="circle"
                  />

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] leading-[19px] font-semibold text-[var(--text)]">
                      {name}
                    </span>
                    <span className="mt-0.5 block truncate text-[12.5px] leading-[17px] text-[var(--text-faint)]">
                      {lead.campaignName}
                      {secondary ? (
                        <span className="hidden md:inline"> · {secondary}</span>
                      ) : null}
                    </span>
                  </span>

                  <span className="flex shrink-0 items-center gap-2">
                    {lead.score ? (
                      <span className="hidden min-[420px]:inline-flex">
                        <ScoreBadge score={lead.score} />
                      </span>
                    ) : null}
                    <span className="hidden sm:inline-flex">
                      <StatusPill status={lead.status} />
                    </span>
                    <time
                      dateTime={lead.createdAt}
                      title={formatDateTime(lead.createdAt)}
                      className="w-[52px] shrink-0 text-right text-[12px] leading-[16px] font-medium text-[var(--text-faint)] tabular"
                    >
                      {formatRelativeTime(lead.createdAt, now)}
                    </time>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </ChartCard>
  );
}
