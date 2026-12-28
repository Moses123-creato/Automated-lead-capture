"use client";

import {
  Download,
  ExternalLink,
  Printer,
} from "lucide-react";
import { publicFormUrl, qrArtifactFilename, type CampaignDTO } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { ChartHeading } from "@/components/ui/ChartCard";
import { CopyButton } from "@/components/ui/CopyButton";
import { GlassCard } from "@/components/ui/Glass";
import { useToast } from "@/components/ui/Toast";
import { usePrimaryQr } from "@/components/qr/usePrimaryQr";

export function CampaignQrPanel({ campaign }: { campaign: CampaignDTO }) {
  const { toast } = useToast();
  const primaryQr = usePrimaryQr(campaign.id);
  const tokenPublicUrl = primaryQr.qr?.publicUrl ?? null;
  const publicUrl =
    primaryQr.qr?.campaignSlug
      ? publicFormUrl(primaryQr.qr.campaignSlug)
      : tokenPublicUrl;
  const loading = primaryQr.status === "loading";
  const ready =
    primaryQr.status === "ready" &&
    Boolean(primaryQr.qr) &&
    Boolean(primaryQr.blob) &&
    Boolean(primaryQr.previewUrl);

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
    <>
      <GlassCard
        as="section"
        variant="glow"
        className="flex min-w-0 flex-col p-[22px]"
        aria-labelledby="campaign-share-heading"
      >
        <ChartHeading
          eyebrow="SHARE"
          title="Share this campaign"
          titleId="campaign-share-heading"
        />
        <p className="mt-2 text-[13px] leading-[19px] text-muted">
          Share the stored QR code or open the public form so people can scan
          or tap through.
        </p>

        <div className="mt-4 flex justify-center">
          <div className="qr-tile">
            {ready && primaryQr.previewUrl && primaryQr.qr ? (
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

        <div className="mt-4 min-w-0 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--text-faint)]">
            Public form link
          </p>
          {loading ? (
            <span
              className="mt-1 block"
              aria-busy="true"
              aria-label="Loading public QR link"
            >
              <span className="skeleton block h-4 w-full max-w-[220px]" />
            </span>
          ) : (
            <p
              className="mt-1 truncate text-[12.5px] leading-[18px] text-[var(--text-muted)]"
              title={publicUrl ?? undefined}
            >
              {publicUrl ?? "No active QR link available"}
            </p>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 min-[390px]:grid-cols-2">
          <CopyButton
            value={publicUrl ?? ""}
            label="Copy link"
            copiedLabel="Link copied"
            variant="glass"
            size="sm"
            disabled={!publicUrl}
            className="w-full"
            onCopy={() => toast("QR link copied", "success")}
            onError={() =>
              toast(
                "Couldn't copy the link. Copy it manually instead.",
                "error",
              )
            }
          />
          <Button
            type="button"
            variant="glass"
            size="sm"
            className="w-full"
            loading={loading}
            disabled={!ready}
            icon={<Download size={15} aria-hidden="true" />}
            aria-label={`Download QR code for ${campaign.name}`}
            onClick={handleDownload}
          >
            Download PNG
          </Button>
          <Button
            type="button"
            variant="glass"
            size="sm"
            className="w-full"
            disabled={!ready}
            icon={<Printer size={15} aria-hidden="true" />}
            aria-label={`Print QR sheet for ${campaign.name}`}
            onClick={() => window.print()}
          >
            Print sheet
          </Button>
          {publicUrl ? (
            <a
              className="btn btn-glass btn-sm w-full"
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open public form for ${campaign.name} in a new tab`}
            >
              <ExternalLink size={15} aria-hidden="true" />
              Open form
            </a>
          ) : (
            <Button
              type="button"
              variant="glass"
              size="sm"
              className="w-full"
              disabled
              icon={<ExternalLink size={15} aria-hidden="true" />}
              aria-label={`Open public form for ${campaign.name} (unavailable)`}
            >
              Open form
            </Button>
          )}
        </div>
      </GlassCard>

      {ready && primaryQr.qr && primaryQr.previewUrl && tokenPublicUrl ? (
        <div className="campaign-print-sheet" aria-hidden="true">
          <div className="campaign-print-sheet-inner">
            <p className="campaign-print-kicker">PUBLIC FORM QR</p>
            <p className="campaign-print-name">{campaign.name}</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- Stored QR PNG for print sheet */}
            <img
              className="campaign-print-qr"
              src={primaryQr.previewUrl}
              alt=""
              width={264}
              height={264}
            />
            <p className="campaign-print-hint">Scan to open the public form</p>
            <p className="campaign-print-url">{tokenPublicUrl}</p>
          </div>
        </div>
      ) : null}
    </>
  );
}
