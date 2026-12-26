"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Download,
  ExternalLink,
  Printer,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChartHeading } from "@/components/ui/ChartCard";
import { CopyButton } from "@/components/ui/CopyButton";
import { GlassCard } from "@/components/ui/Glass";
import { useToast } from "@/components/ui/Toast";
import {
  publicFormUrl,
  qrDownloadFilename,
  type CampaignDTO,
} from "@/lib/api";

export function CampaignQrPanel({ campaign }: { campaign: CampaignDTO }) {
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
      toast("Couldn't generate QR code. Try again.", "error");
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
          Share the link or print the QR code so people can open the public
          form.
        </p>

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

        <div className="mt-4 min-w-0 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--text-faint)]">
            Public form link
          </p>
          <p
            className="mt-1 truncate text-[12.5px] leading-[18px] text-[var(--text-muted)]"
            title={url}
          >
            {url}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 min-[390px]:grid-cols-2">
          <CopyButton
            value={url}
            label="Copy link"
            copiedLabel="Link copied"
            variant="glass"
            size="sm"
            className="w-full"
            onCopy={() => toast("Link copied", "success")}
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
            disabled={!qrDataUrl}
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
            disabled={!qrDataUrl}
            icon={<Printer size={15} aria-hidden="true" />}
            aria-label={`Print QR sheet for ${campaign.name}`}
            onClick={() => window.print()}
          >
            Print sheet
          </Button>
          <a
            className="btn btn-glass btn-sm w-full"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open public form for ${campaign.name} in a new tab`}
          >
            <ExternalLink size={15} aria-hidden="true" />
            Open form
          </a>
        </div>
      </GlassCard>

      <div className="campaign-print-sheet" aria-hidden="true">
        <div className="campaign-print-sheet-inner">
          <p className="campaign-print-kicker">PUBLIC FORM QR</p>
          <p className="campaign-print-name">{campaign.name}</p>
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- Generated data URL QR for print sheet
            <img
              className="campaign-print-qr"
              src={qrDataUrl}
              alt=""
              width={264}
              height={264}
            />
          ) : null}
          <p className="campaign-print-hint">Scan to open the public form</p>
          <p className="campaign-print-url">{url}</p>
        </div>
      </div>
    </>
  );
}
