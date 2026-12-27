"use client";

import { ImageOff, RefreshCw } from "lucide-react";
import type { QrCodeDTO } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { QrArtifactState } from "./types";

interface QrTileProps {
  qr: QrCodeDTO;
  artifact?: QrArtifactState;
  onRetry: (qr: QrCodeDTO) => void;
  size?: "lg" | "sm";
}

export function QrTile({ qr, artifact, onRetry, size = "lg" }: QrTileProps) {
  const altText = `QR code for ${qr.campaignName} — ${qr.label}`;
  const isSmall = size === "sm";

  return (
    <div
      className={cn("qr-tile", isSmall && "qr-tile-sm")}
      data-state={artifact?.status ?? "loading"}
    >
      {artifact?.status === "ready" && artifact.url ? (
        // eslint-disable-next-line @next/next/no-img-element -- Stored authenticated QR PNG blob URL
        <img src={artifact.url} alt={altText} width={1024} height={1024} />
      ) : artifact?.status === "error" ? (
        <div
          className="qr-tile-error"
          role="group"
          aria-label={`QR image unavailable for ${qr.label}`}
        >
          <ImageOff
            size={isSmall ? 16 : 22}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          {!isSmall ? <span>Image failed to load</span> : null}
          <Button
            variant="glass"
            size="sm"
            className="qr-tile-retry"
            icon={<RefreshCw size={13} strokeWidth={2} aria-hidden="true" />}
            onClick={() => onRetry(qr)}
            aria-label={`Retry QR image for ${qr.label} of ${qr.campaignName}`}
          >
            Retry
          </Button>
        </div>
      ) : (
        <div
          className="qr-tile-loading"
          aria-busy="true"
          aria-label={`Loading QR image for ${qr.label} of ${qr.campaignName}`}
        >
          <div className="skeleton qr-tile-skeleton" />
        </div>
      )}
    </div>
  );
}
