"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  ArrowRight,
  Download,
  ExternalLink,
  Plus,
  Users,
} from "lucide-react";
import {
  publicFormUrl,
  qrDownloadFilename,
  type CampaignDTO,
} from "@/lib/api";
import { formatLongDate } from "@/lib/format";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { ChartHeading } from "@/components/ui/ChartCard";
import { CopyButton } from "@/components/ui/CopyButton";
import { GlassCard } from "@/components/ui/Glass";

interface ShareCardProps {
  campaign: CampaignDTO;
  hasLeads: boolean;
}

export function ShareCard({ campaign, hasLeads }: ShareCardProps) {
  const { toast } = useToast();
  const url = publicFormUrl(campaign.id);
  const [attempt, setAttempt] = useState(0);
  const qrKey = `${campaign.id}:${attempt}`;
  const [qr, setQr] = useState<{
    key: string;
    dataUrl: string | null;
    error: string | null;
  }>({ key: qrKey, dataUrl: null, error: null });

  useEffect(() => {
    const key = `${campaign.id}:${attempt}`;
    let cancelled = false;

    QRCode.toDataURL(publicFormUrl(campaign.id), {
      width: 264,
      margin: 1,
      errorCorrectionLevel: "M",
    })
      .then((dataUrl) => {
        if (!cancelled) setQr({ key, dataUrl, error: null });
      })
      .catch(() => {
        if (!cancelled) {
          setQr({
            key,
            dataUrl: null,
            error: "Could not generate the QR code.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [campaign.id, attempt]);

  const currentQr = qr.key === qrKey ? qr : null;
  const qrDataUrl = currentQr?.dataUrl ?? null;
  const qrError = currentQr?.error ?? null;

  const copyFailed = () =>
    toast("Could not copy the link. Copy it manually instead.", "error");
  const copied = () => toast("Link copied", "success");

  function handleDownload() {
    if (!qrDataUrl) return;
    try {
      const link = document.createElement("a");
      link.href = qrDataUrl;
      link.download = qrDownloadFilename(campaign);
      document.body.appendChild(link);
      link.click();
      link.remove();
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
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- Generated data URL QR preview
            <img
              src={qrDataUrl}
              alt={`QR code for ${campaign.name}`}
              width={132}
              height={132}
            />
          ) : qrError ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-xl bg-[#f4f6fb] px-2 text-center">
              <p className="text-[11.5px] font-semibold leading-4 text-[#3c4560]">
                {qrError}
              </p>
              <button
                type="button"
                className="rounded-lg border border-[#c9d2e6] px-2.5 py-1 text-[11.5px] font-semibold text-[#1c2742]"
                onClick={() => setAttempt((value) => value + 1)}
              >
                Try again
              </button>
            </div>
          ) : (
            <div
              className="skeleton h-[132px] w-[132px] rounded-xl"
              aria-label="Generating QR code"
              role="status"
            />
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-1.5 rounded-xl border border-white/[0.07] bg-white/[0.035] py-2 pl-3 pr-1.5">
        <span
          className="min-w-0 flex-1 truncate text-[12px] leading-[18px] font-medium text-[var(--text-muted)]"
          title={url}
        >
          {url}
        </span>
        <CopyButton
          value={url}
          label="Copy campaign link"
          iconOnly
          className="shrink-0"
          onCopy={copied}
          onError={copyFailed}
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <CopyButton
          value={url}
          label="Copy link"
          variant="glass"
          size="sm"
          className="flex-1 whitespace-nowrap"
          onCopy={copied}
          onError={copyFailed}
        />
        <Button
          variant="glass"
          size="sm"
          className="flex-1 whitespace-nowrap"
          onClick={handleDownload}
          disabled={!qrDataUrl}
          icon={<Download size={16} strokeWidth={2} aria-hidden="true" />}
        >
          Download PNG
        </Button>
        <a
          className="btn btn-glass btn-sm flex-1 whitespace-nowrap"
          href={url || publicFormUrl(campaign.id)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink size={16} strokeWidth={2} aria-hidden="true" />
          Open form
        </a>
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
          <a
            className="quick-action"
            href={url || publicFormUrl(campaign.id)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={16} strokeWidth={2} aria-hidden="true" />
            Open form
          </a>
          <Link className="quick-action" href="/dashboard/leads">
            <Users size={16} strokeWidth={2} aria-hidden="true" />
            View leads
          </Link>
        </div>
      </div>
    </GlassCard>
  );
}
