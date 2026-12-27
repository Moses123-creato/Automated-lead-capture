import type { QrCodeDTO } from "@/lib/api";

interface QrPrintSheetsProps {
  qrCodes: QrCodeDTO[];
  artifacts: Record<string, { status: string; url?: string }>;
}

export function QrPrintSheets({ qrCodes, artifacts }: QrPrintSheetsProps) {
  if (qrCodes.length === 0) return null;

  return (
    <div className="qr-print-root" aria-hidden="true">
      {qrCodes.map((qr) => {
        const url = artifacts[qr.id]?.url;
        return (
          <article key={qr.id} className="qr-print-sheet">
            <p className="qr-print-kicker">PUBLIC FORM QR</p>
            <h2 className="qr-print-campaign">{qr.campaignName}</h2>
            <p className="qr-print-label">{qr.label}</p>
            {url ? (
              // eslint-disable-next-line @next/next/no-img-element -- Print-only stored QR PNG object URL
              <img
                className="qr-print-image"
                src={url}
                alt={`QR code for ${qr.campaignName} — ${qr.label}`}
              />
            ) : null}
            <p className="qr-print-hint">Scan to open the public form</p>
            <p className="qr-print-url">{qr.publicUrl}</p>
          </article>
        );
      })}
    </div>
  );
}
