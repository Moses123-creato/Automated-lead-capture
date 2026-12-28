"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Download,
  ListChecks,
  Megaphone,
  RefreshCw,
  Trash2,
  Users,
} from "lucide-react";
import { publicFormUrl, qrArtifactFilename, type CampaignDTO } from "@/lib/api";
import { formatLongDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Button, buttonVariants } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { GlassCard } from "@/components/ui/Glass";
import { useToast } from "@/components/ui/Toast";
import { usePrimaryQr } from "@/components/qr/usePrimaryQr";

export type LeadCountState =
  | { status: "loading" }
  | { status: "ready"; total: number }
  | { status: "error"; message: string };

interface CampaignCardProps {
  campaign: CampaignDTO;
  count: LeadCountState;
  highlighted?: boolean;
  onRetryCount: () => void;
  onDelete: (campaign: CampaignDTO) => void;
}

export function CampaignCard({
  campaign,
  count,
  highlighted = false,
  onRetryCount,
  onDelete,
}: CampaignCardProps) {
  const { toast } = useToast();
  const [qrPending, setQrPending] = useState(false);
  const primaryQr = usePrimaryQr(campaign.id);
  const publicUrl = primaryQr.qr
    ? primaryQr.qr.campaignSlug
      ? publicFormUrl(primaryQr.qr.campaignSlug)
      : primaryQr.qr.publicUrl
    : null;
  const qrLoading = primaryQr.status === "loading";
  const qrUnavailableTitle =
    primaryQr.status === "loading"
      ? "Loading stored QR code…"
      : primaryQr.status === "empty"
        ? "No active QR code yet. Open QR Codes to create one."
        : primaryQr.status === "error"
          ? primaryQr.error ?? "Could not load the stored QR code."
          : undefined;
  const fieldCount = campaign.fieldSchema.length;
  const countReady = count.status === "ready";
  const deleteDisabled = !countReady;

  async function handleDownloadQr() {
    if (qrPending || !primaryQr.qr || !primaryQr.blob) return;
    setQrPending(true);
    try {
      const dataUrl = URL.createObjectURL(primaryQr.blob);
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = qrArtifactFilename(
        primaryQr.qr.campaignName,
        primaryQr.qr.label,
        primaryQr.qr.publicToken,
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(dataUrl), 1000);
      toast("PNG downloaded", "success");
    } catch {
      toast("Could not download the QR code. Please try again.", "error");
    } finally {
      setQrPending(false);
    }
  }

  const deleteTitle = deleteDisabled
    ? count.status === "loading"
      ? "Lead count is still loading — refresh before deleting"
      : "Lead count unavailable — refresh before deleting"
    : undefined;

  return (
    <GlassCard
      as="article"
      padding="none"
      className={cn(
        "flex min-w-0 flex-col p-[22px]",
        highlighted && "campaign-card-highlight",
      )}
      aria-labelledby={`campaign-${campaign.id}-name`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="kpi-icon chip-cyan" aria-hidden="true">
          <Megaphone size={19} strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          <p className="eyebrow eyebrow-muted">CAMPAIGN</p>
          <h3
            id={`campaign-${campaign.id}-name`}
            className="mt-1 break-words text-[16px] leading-[23px] font-bold tracking-[-0.01em] text-[var(--text)]"
          >
            {campaign.name}
          </h3>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="min-w-0">
          <dt className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase leading-4 tracking-[0.06em] text-[var(--text-faint)]">
            <CalendarDays size={13} strokeWidth={2} aria-hidden="true" />
            Created
          </dt>
          <dd className="mt-1.5 text-[13px] leading-[18px] font-semibold text-[var(--text-muted)]">
            {formatLongDate(campaign.createdAt)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase leading-4 tracking-[0.06em] text-[var(--text-faint)]">
            <Users size={13} strokeWidth={2} aria-hidden="true" />
            Leads
          </dt>
          <dd className="mt-1.5 text-[13px] leading-[18px] font-semibold text-[var(--text-muted)]">
            {count.status === "ready" ? (
              <span className="tabular">
                {formatNumber(count.total)}{" "}
                {count.total === 1 ? "lead" : "leads"}
              </span>
            ) : count.status === "loading" ? (
              <span
                className="inline-flex items-center gap-2"
                role="status"
                aria-label="Loading lead count"
              >
                <span className="skeleton h-3 w-10" aria-hidden="true" />
                <span aria-hidden="true">…</span>
              </span>
            ) : (
              <span
                className="inline-flex flex-wrap items-center gap-2"
                aria-label={`Lead count unavailable. ${count.message}`}
              >
                <span className="text-[var(--text-faint)]">Unavailable</span>
                <button
                  type="button"
                  onClick={onRetryCount}
                  className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[11.5px] font-semibold leading-4 text-[var(--text)] transition-colors hover:bg-white/[0.08]"
                  aria-label={`Retry lead count for ${campaign.name}`}
                >
                  <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
                  Retry
                </button>
              </span>
            )}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase leading-4 tracking-[0.06em] text-[var(--text-faint)]">
            <ListChecks size={13} strokeWidth={2} aria-hidden="true" />
            Fields
          </dt>
          <dd className="mt-1.5 text-[13px] leading-[18px] font-semibold text-[var(--text-muted)]">
            {formatNumber(fieldCount)} {fieldCount === 1 ? "field" : "fields"}
          </dd>
        </div>
      </dl>

      <div className="mt-5 flex flex-wrap gap-2 border-t border-white/[0.07] pt-4">
        <Link
          href={`/dashboard/campaigns/${campaign.id}`}
          className={buttonVariants({ variant: "glass" })}
        >
          Open campaign
          <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
        </Link>
        <Link
          href={`/dashboard/leads?campaign=${encodeURIComponent(campaign.id)}`}
          className={buttonVariants({ variant: "glass" })}
        >
          <Users size={16} strokeWidth={2} aria-hidden="true" />
          View leads
        </Link>
        <CopyButton
          value={publicUrl ?? ""}
          label="Copy link"
          variant="glass"
          size="md"
          disabled={!publicUrl}
          onCopy={() => toast("QR link copied", "success")}
          onError={() =>
            toast("Couldn't copy the link. Copy it manually instead.", "error")
          }
        />
        <Button
          variant="glass"
          onClick={handleDownloadQr}
          loading={qrPending || qrLoading}
          disabled={qrPending || qrLoading || !primaryQr.qr || !primaryQr.blob}
          title={qrUnavailableTitle}
          icon={<Download size={16} strokeWidth={2} aria-hidden="true" />}
          aria-label={`Download QR code for ${campaign.name}`}
        >
          Download QR
        </Button>
        <Button
          variant="ghost"
          onClick={() => onDelete(campaign)}
          disabled={deleteDisabled}
          title={deleteTitle}
          aria-describedby={
            deleteDisabled ? `delete-hint-${campaign.id}` : undefined
          }
          className="text-[#ff9aae] hover:bg-[rgba(255,92,122,0.12)] hover:text-[#ffb3c2]"
          icon={<Trash2 size={16} strokeWidth={2} aria-hidden="true" />}
          aria-label={`Delete ${campaign.name}`}
        >
          Delete
        </Button>
        {deleteDisabled ? (
          <span id={`delete-hint-${campaign.id}`} className="sr-only">
            Lead count unavailable — refresh before deleting.
          </span>
        ) : null}
      </div>
    </GlassCard>
  );
}
