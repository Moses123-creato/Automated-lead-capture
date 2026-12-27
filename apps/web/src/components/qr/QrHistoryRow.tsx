"use client";

import { formatDateTime, formatLongDate, formatNumber } from "@/lib/format";
import { QrActions } from "./QrActions";
import { QrTile } from "./QrTile";
import type { QrActionProps, QrArtifactState } from "./types";

interface QrHistoryRowProps extends QrActionProps {
  artifact?: QrArtifactState;
}

export function QrHistoryRow({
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
}: QrHistoryRowProps) {
  const labelId = `qr-history-label-${qr.id}`;

  return (
    <li className="qr-history-row" aria-labelledby={labelId}>
      <div className="qr-history-main">
        <QrTile
          qr={qr}
          artifact={artifact}
          onRetry={onRetryArtifact}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 id={labelId} className="qr-history-label break-words">
              {qr.label}
            </h4>
            <span
              className="qr-status-pill"
              data-active={qr.active ? "true" : "false"}
            >
              {qr.active ? "Active" : "Paused"}
            </span>
          </div>
          <p className="mt-1 text-[12.5px] leading-[18px] text-[var(--text-faint)]">
            Created {formatLongDate(qr.createdAt)}
          </p>
          <p className="qr-history-count">
            <span className="tabular font-semibold text-[var(--text)]">
              {formatNumber(qr.leadCount)}
            </span>{" "}
            {qr.leadCount === 1 ? "lead" : "leads"} via this QR
            <span aria-hidden="true"> · </span>
            {qr.lastLeadAt
              ? `Last lead ${formatDateTime(qr.lastLeadAt)}`
              : "No leads yet"}
          </p>
          <code className="qr-history-url" title={qr.publicUrl}>
            {qr.publicUrl}
          </code>
          {!qr.active ? (
            <p className="qr-paused-note">
              Paused — new scans will not open the form.
            </p>
          ) : null}
        </div>
      </div>

      <QrActions
        variant="history"
        qr={qr}
        artifact={artifact}
        isPrimary={false}
        pending={pending}
        onDownload={onDownload}
        onPrint={onPrint}
        onCopy={onCopy}
        onRetryArtifact={onRetryArtifact}
        onMakeCurrent={onMakeCurrent}
        onRequestPause={onRequestPause}
        onRequestReactivate={onRequestReactivate}
      />
    </li>
  );
}
