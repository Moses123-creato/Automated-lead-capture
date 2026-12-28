"use client";

import Link from "next/link";
import {
  ArrowRight,
  Download,
  ExternalLink,
  Plus,
  Users,
} from "lucide-react";
import { publicFormUrl, qrArtifactFilename, type CampaignDTO } from "@/lib/api";
import { formatLongDate } from "@/lib/format";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { ChartHeading } from "@/components/ui/ChartCard";
import { CopyButton } from "@/components/ui/CopyButton";
import { GlassCard } from "@/components/ui/Glass";
import { usePrimaryQr } from "@/components/qr/usePrimaryQr";

interface ShareCardProps {
  campaign: CampaignDTO;
  hasLeads: boolean;
}

export function ShareCard({ campaign, hasLeads }: ShareCardProps) {
  const { toast } = useToast();
  const primaryQr = usePrimaryQr(campaign.id);
  const publicUrl = primaryQr.qr
    ? primaryQr.qr.campaignSlug
      ? publicFormUrl(primaryQr.qr.campaignSlug)
      : primaryQr.qr.publicUrl
    : null;
  const loading = primaryQr.status === "loading";

  const copyFailed = () =>
    toast("Could not copy the QR link. Copy it manually instead.", "error");
  const copied = () => toast("QR link copied", "success");

  function handleDownload() {
    if (!primaryQr.qr || !primaryQr.blob) return;
    try {
      const downloadUrl = URL.createObjectURL(primaryQr.blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = qrArtifactFilename(
        primaryQr.qr.campaignName,
        primaryQr.qr.label,
        primaryQr.qr.publicToken,
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      toast("PNG downloaded", "success");
    } catch {
      toast("Could not download the QR code. Please try again.", "error");
    }
  }

  return (
    <GlassCard
      as="section"
      variant="glow"
      padding="none"
      rise
      className="flex h-full flex-col p-[22px]"
      aria-labelledby="share-card-heading"
    >
      <ChartHeading
        eyebrow="SHARE"
        title="Latest campaign"
        titleId="share-card-heading"
      />

      <div className="mt-3">
        <h3
          id="share-card-title"
          className="break-words text-[16px] leading-[24px] font-bold tracking-[-0.01em] text-[var(--text)]"
        >
          {campaign.name}
        </h3>
        <p className="mt-1 text-[12.5px] leading-[18px] text-[var(--text-faint)]">
          Created {formatLongDate(campaign.createdAt)}
        </p>
        {!hasLeads ? (
          <span className="badge badge-warning mt-2">
            Waiting for first lead
          </span>
        ) : null}
      </div>

      <div className="mt-4 flex justify-center">
        <div className="qr-tile">
          {primaryQr.status === "ready" && primaryQr.previewUrl && primaryQr.qr ? (
            // eslint-disable-next-line @next/next/no-img-element -- Stored authenticated QR PNG blob URL
            <img
              src={primaryQr.previewUrl}
              alt={`QR code for ${campaign.name} — ${primaryQr.qr.label}`}
              width={132}
              height={132}
            />
          ) : primaryQr.status === "empty" ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-xl bg-[#f4f6fb] px-2 text-center">
              <p className="text-[11.5px] font-semibold leading-4 text-[#3c4560]">
                No active QR code yet
              </p>
              <Link
                href="/dashboard/qr"
                className="text-[11px] font-semibold leading-4 text-[#1c2742] underline"
              >
                Open QR Codes
              </Link>
            </div>
          ) : primaryQr.status === "error" ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-xl bg-[#f4f6fb] px-2 text-center">
              <p className="text-[11.5px] font-semibold leading-4 text-[#3c4560]">
                {primaryQr.error ?? "Could not load the QR code."}
              </p>
              <button
                type="button"
                className="rounded-lg border border-[#c9d2e6] px-2.5 py-1 text-[11.5px] font-semibold text-[#1c2742]"
                onClick={primaryQr.retry}
              >
                Try again
              </button>
            </div>
          ) : (
            <div
              className="skeleton h-[132px] w-[132px] rounded-xl"
              aria-label="Loading stored QR code"
              role="status"
            />
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-1.5 rounded-xl border border-white/[0.07] bg-white/[0.035] py-2 pl-3 pr-1.5">
        {loading ? (
          <span
            className="min-w-0 flex-1"
            aria-busy="true"
            aria-label="Loading public QR link"
          >
            <span className="skeleton block h-4 w-full max-w-[220px]" />
          </span>
        ) : (
          <span
            className="min-w-0 flex-1 truncate text-[12px] leading-[18px] font-medium text-[var(--text-muted)]"
            title={publicUrl ?? undefined}
          >
            {publicUrl ?? "No active QR link available"}
          </span>
        )}
        <CopyButton
          value={publicUrl ?? ""}
          label="Copy QR link"
          iconOnly
          disabled={!publicUrl}
          className="shrink-0"
          onCopy={copied}
          onError={copyFailed}
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <CopyButton
          value={publicUrl ?? ""}
          label="Copy link"
          variant="glass"
          size="sm"
          disabled={!publicUrl}
          className="flex-1 whitespace-nowrap"
          onCopy={copied}
          onError={copyFailed}
        />
        <Button
          variant="glass"
          size="sm"
          className="flex-1 whitespace-nowrap"
          onClick={handleDownload}
          loading={loading}
          disabled={!primaryQr.blob || !primaryQr.qr}
          icon={<Download size={16} strokeWidth={2} aria-hidden="true" />}
        >
          Download PNG
        </Button>
        {publicUrl ? (
          <a
            className="btn btn-glass btn-sm flex-1 whitespace-nowrap"
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={16} strokeWidth={2} aria-hidden="true" />
            Open form
          </a>
        ) : (
          <Button
            variant="glass"
            size="sm"
            className="flex-1 whitespace-nowrap"
            disabled
            icon={<ExternalLink size={16} strokeWidth={2} aria-hidden="true" />}
          >
            Open form
          </Button>
        )}
      </div>

      <Link
        href="/dashboard/qr"
        className="mt-3 inline-flex min-h-8 items-center gap-1.5 self-start rounded-lg text-[12.5px] font-semibold text-[var(--text-muted)] underline-offset-4 transition-colors hover:text-[var(--text)] hover:underline"
      >
        All QR codes
        <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
      </Link>

      <div className="mt-4 border-t border-white/[0.07] pt-3">
        <p className="mb-1.5 text-[11.5px] font-bold uppercase leading-4 tracking-[0.09em] text-[var(--text-faint)]">
          Quick actions
        </p>
        <div className="flex flex-col gap-0.5">
          <Link
            className="quick-action"
            href="/dashboard/campaigns#create-campaign"
          >
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            New campaign
          </Link>
          {publicUrl ? (
            <a
              className="quick-action"
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={16} strokeWidth={2} aria-hidden="true" />
              Open form
            </a>
          ) : (
            <span
              className="quick-action"
              aria-disabled="true"
              title="No active QR code available."
              style={{ opacity: 0.5, cursor: "not-allowed" }}
            >
              <ExternalLink size={16} strokeWidth={2} aria-hidden="true" />
              Open form
            </span>
          )}
          <Link className="quick-action" href="/dashboard/leads">
            <Users size={16} strokeWidth={2} aria-hidden="true" />
            View leads
          </Link>
        </div>
      </div>
    </GlassCard>
  );
}
