"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import type { QrCodeDTO } from "@/lib/api";
import { formatLongDate } from "@/lib/format";
import { Button, buttonVariants } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { QrCurrentCard } from "./QrCurrentCard";
import { QrHistoryRow } from "./QrHistoryRow";
import type { QrActionProps, QrArtifactState } from "./types";

export interface QrCampaignGroupData {
  campaignId: string;
  campaignName: string;
  campaignCreatedAt: string | null;
  qrCodes: QrCodeDTO[];
}

interface QrCampaignGroupProps {
  group: QrCampaignGroupData;
  artifacts: Record<string, QrArtifactState>;
  pending: QrActionProps["pending"];
  onNewQr: (group: QrCampaignGroupData) => void;
  onDownload: QrActionProps["onDownload"];
  onPrint: QrActionProps["onPrint"];
  onCopy: QrActionProps["onCopy"];
  onRetryArtifact: QrActionProps["onRetryArtifact"];
  onMakeCurrent: QrActionProps["onMakeCurrent"];
  onRequestPause: QrActionProps["onRequestPause"];
  onRequestReactivate: QrActionProps["onRequestReactivate"];
}

export function QrCampaignGroup({
  group,
  artifacts,
  pending,
  onNewQr,
  onDownload,
  onPrint,
  onCopy,
  onRetryArtifact,
  onMakeCurrent,
  onRequestPause,
  onRequestReactivate,
}: QrCampaignGroupProps) {
  const headingId = `qr-campaign-${group.campaignId}`;
  const current = group.qrCodes.find((qr) => qr.isPrimary) ?? null;
  const history = group.qrCodes.filter((qr) => !qr.isPrimary);

  return (
    <section
      className="glass qr-group"
      aria-labelledby={headingId}
      data-campaign-id={group.campaignId}
    >
      <header className="qr-group-head">
        <div className="min-w-0">
          <p className="eyebrow eyebrow-muted">Campaign</p>
          <h2 id={headingId} className="card-title mt-1 break-words">
            {group.campaignName}
          </h2>
          {group.campaignCreatedAt ? (
            <p className="mt-1 text-[12.5px] leading-[18px] text-[var(--text-faint)]">
              Created {formatLongDate(group.campaignCreatedAt)}
            </p>
          ) : null}
        </div>
        <div className="qr-group-actions">
          <Link
            href={`/dashboard/campaigns/${group.campaignId}`}
            className={cn(
              buttonVariants({ variant: "glass" }),
              "qr-action-btn",
            )}
            aria-label={`Open campaign ${group.campaignName}`}
          >
            Open campaign
          </Link>
          <Button
            variant="glass"
            icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
            onClick={() => onNewQr(group)}
            aria-label={`New QR code for ${group.campaignName}`}
            className="qr-action-btn"
          >
            New QR code
          </Button>
        </div>
      </header>

      {current ? (
        <QrCurrentCard
          qr={current}
          artifact={artifacts[current.id]}
          pending={pending}
          onDownload={onDownload}
          onPrint={onPrint}
          onCopy={onCopy}
          onRetryArtifact={onRetryArtifact}
          onMakeCurrent={onMakeCurrent}
          onRequestPause={onRequestPause}
          onRequestReactivate={onRequestReactivate}
        />
      ) : (
        <div className="qr-no-current">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-[var(--text)]">
              No current QR code
            </p>
            <p className="mt-1 text-[13px] leading-[19px] text-[var(--text-muted)]">
              {group.qrCodes.length === 0
                ? "No QR code yet for this campaign."
                : "Choose an active QR code below to make it current, or create a new one."}
            </p>
          </div>
          {group.qrCodes.length === 0 ? (
            <Button
              variant="glass"
              icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
              onClick={() => onNewQr(group)}
              aria-label={`Create QR code for ${group.campaignName}`}
              className="qr-action-btn"
            >
              Create QR code
            </Button>
          ) : null}
        </div>
      )}

      {history.length > 0 ? (
        <div className="qr-history">
          <h3 className="card-title-sm">
            QR code history ({history.length})
          </h3>
          <ul className="qr-history-list">
            {history.map((qr) => (
              <QrHistoryRow
                key={qr.id}
                qr={qr}
                artifact={artifacts[qr.id]}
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
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
