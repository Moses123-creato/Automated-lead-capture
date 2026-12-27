"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { QrCodeDTO } from "@/lib/api";
import { formatDateTime, formatLongDate, formatNumber } from "@/lib/format";
import { QrActions } from "./QrActions";
import { QrTile } from "./QrTile";
import type { QrActionProps, QrArtifactState } from "./types";

interface QrCurrentCardProps
  extends Omit<QrActionProps, "isPrimary"> {
  qr: QrCodeDTO;
  artifact?: QrArtifactState;
  onRetryArtifact: QrActionProps["onRetryArtifact"];
}

export function QrCurrentCard({
  qr,
  artifact,
  pending,
  onDownload,
  onPrint,
  onCopy,
  onRetryArtifact,
  onMakeCurrent,
  onRequestPause,
  onRequestReactivate,
}: QrCurrentCardProps) {
  const labelId = `qr-current-label-${qr.id}`;

  return (
    <article className="qr-current-card" aria-labelledby={labelId}>
      <div className="qr-current-main">
        <QrTile qr={qr} artifact={artifact} onRetry={onRetryArtifact} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={labelId} className="card-title-sm break-words">
              {qr.label}
            </h3>
            <span
              className="qr-status-pill"
              data-active={qr.active ? "true" : "false"}
            >
              {qr.active ? "Active" : "Paused"}
            </span>
            <span className="badge badge-accent">Current</span>
          </div>
          <p className="mt-1 text-[12.5px] leading-[18px] text-[var(--text-faint)]">
            Created {formatLongDate(qr.createdAt)}
          </p>

          <div className="qr-lead-stats">
            <div>
              <p className="qr-lead-label">Leads via this QR</p>
              <p className="qr-lead-count tabular">
                {formatNumber(qr.leadCount)}
              </p>
            </div>
            <p className="qr-lead-last">
              {qr.lastLeadAt
                ? `Last lead ${formatDateTime(qr.lastLeadAt)}`
                : "No leads yet"}
            </p>
          </div>

          <div className="qr-url-row">
            <span className="qr-url-label">Public URL</span>
            <code className="qr-url-text" title={qr.publicUrl}>
              {qr.publicUrl}
            </code>
          </div>

          <Link
            href={`/dashboard/leads?qrCodeId=${encodeURIComponent(qr.id)}`}
            className="qr-view-leads"
            aria-label={`View leads from ${qr.label} of ${qr.campaignName}`}
          >
            View leads
            <ArrowUpRight size={14} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {!qr.active ? (
        <p className="qr-paused-note">
          Paused — new scans will not open the form.
        </p>
      ) : null}

      <QrActions
        variant="current"
        qr={qr}
        artifact={artifact}
        isPrimary
        pending={pending}
        onDownload={onDownload}
        onPrint={onPrint}
        onCopy={onCopy}
        onRetryArtifact={onRetryArtifact}
        onMakeCurrent={onMakeCurrent}
        onRequestPause={onRequestPause}
        onRequestReactivate={onRequestReactivate}
      />
    </article>
  );
}
