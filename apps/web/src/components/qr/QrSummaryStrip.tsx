import { formatNumber } from "@/lib/format";

interface QrSummaryStripProps {
  campaignsWithQr: number;
  storedQrCodes: number;
  leadsViaQr: number;
}

export function QrSummaryStrip({
  campaignsWithQr,
  storedQrCodes,
  leadsViaQr,
}: QrSummaryStripProps) {
  return (
    <section className="glass qr-summary" aria-label="QR code summary">
      <div className="qr-summary-cell">
        <p className="qr-summary-label">Campaigns with QR codes</p>
        <p className="qr-summary-value tabular">
          {formatNumber(campaignsWithQr)}
        </p>
        <p className="qr-summary-note">Across all campaigns</p>
      </div>
      <div className="qr-summary-cell">
        <p className="qr-summary-label">Stored QR codes</p>
        <p className="qr-summary-value tabular">
          {formatNumber(storedQrCodes)}
        </p>
        <p className="qr-summary-note">Including paused versions</p>
      </div>
      <div className="qr-summary-cell">
        <p className="qr-summary-label">Leads via QR</p>
        <p className="qr-summary-value tabular">{formatNumber(leadsViaQr)}</p>
        <p className="qr-summary-note">All QR codes</p>
      </div>
    </section>
  );
}
