"use client";

import Link from "next/link";
import {
  Copy,
  Download,
  ExternalLink,
  Pause,
  Printer,
  RotateCcw,
  Star,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { QrActionProps } from "./types";

interface QrActionsProps extends QrActionProps {
  variant: "current" | "history";
}

export function QrActions({
  qr,
  artifact,
  isPrimary,
  pending,
  onDownload,
  onPrint,
  onCopy,
  onMakeCurrent,
  onRequestPause,
  onRequestReactivate,
  variant,
}: QrActionsProps) {
  const name = `${qr.label} of ${qr.campaignName}`;
  const artifactReady = artifact?.status === "ready" && Boolean(artifact.blob);
  const artifactLoading = !artifact || artifact.status === "loading";
  const anyPending = pending !== null;
  const thisPending = pending?.id === qr.id ? pending.action : null;
  const busyOther = anyPending && !thisPending;

  const artifactTitle = artifactReady
    ? undefined
    : artifactLoading
      ? "The QR image is still loading."
      : "Retry loading the QR image before using it.";

  const printDisabled = !qr.active || !artifactReady || busyOther;
  const printTitle = !qr.active
    ? "Reactivate this QR code to print its sheet."
    : artifactTitle;

  const downloadTitle = artifactTitle;

  return (
    <div
      className={cn("qr-actions", variant === "history" && "qr-actions-history")}
      role="group"
      aria-label={`Actions for ${name}`}
    >
      <Button
        variant="glass"
        icon={<Download size={16} strokeWidth={2} aria-hidden="true" />}
        onClick={() => onDownload(qr)}
        disabled={!artifactReady || busyOther}
        title={downloadTitle}
        aria-label={`Download PNG for ${name}`}
        className="qr-action-btn"
      >
        Download PNG
      </Button>

      <Button
        variant="glass"
        icon={<Printer size={16} strokeWidth={2} aria-hidden="true" />}
        onClick={() => onPrint(qr)}
        disabled={printDisabled}
        title={printTitle}
        aria-label={`Print sheet for ${name}`}
        className="qr-action-btn"
      >
        Print sheet
      </Button>

      <Button
        variant="glass"
        icon={<Copy size={16} strokeWidth={2} aria-hidden="true" />}
        onClick={() => onCopy(qr)}
        aria-label={`Copy public link for ${name}`}
        className="qr-action-btn"
      >
        Copy link
      </Button>

      {qr.active ? (
        <a
          href={qr.publicUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: "glass" }),
            "qr-action-btn",
            busyOther && "pointer-events-none opacity-50",
          )}
          aria-label={`Open public form for ${name} in a new tab`}
        >
          <ExternalLink size={16} strokeWidth={2} aria-hidden="true" />
          Open form
        </a>
      ) : (
        <Button
          variant="glass"
          icon={<ExternalLink size={16} strokeWidth={2} aria-hidden="true" />}
          disabled
          title="Reactivate this QR code to open its form."
          aria-label={`Open public form for ${name} (paused)`}
          className="qr-action-btn"
        >
          Open form
        </Button>
      )}

      {variant === "history" ? (
        <>
          {qr.active && !isPrimary ? (
            <Button
              variant="glass"
              icon={<Star size={16} strokeWidth={2} aria-hidden="true" />}
              loading={thisPending === "primary"}
              onClick={() => onMakeCurrent(qr)}
              disabled={busyOther}
              aria-label={`Make ${name} the current QR code`}
              className="qr-action-btn"
            >
              Make current
            </Button>
          ) : null}

          {qr.active ? (
            <Button
              variant="glass"
              icon={<Pause size={16} strokeWidth={2} aria-hidden="true" />}
              loading={thisPending === "pause"}
              onClick={() => onRequestPause(qr)}
              disabled={busyOther}
              aria-label={`Pause ${name}`}
              className="qr-action-btn"
            >
              Pause
            </Button>
          ) : (
            <Button
              variant="glass"
              icon={<RotateCcw size={16} strokeWidth={2} aria-hidden="true" />}
              loading={thisPending === "reactivate"}
              onClick={() => onRequestReactivate(qr)}
              disabled={busyOther}
              aria-label={`Reactivate ${name}`}
              className="qr-action-btn"
            >
              Reactivate
            </Button>
          )}

          <Link
            href={`/dashboard/leads?qrCodeId=${encodeURIComponent(qr.id)}`}
            className={cn(
              buttonVariants({ variant: "ghost" }),
              "qr-action-btn",
            )}
            aria-label={`View leads from ${name}`}
          >
            View leads
          </Link>
        </>
      ) : null}
    </div>
  );
}
