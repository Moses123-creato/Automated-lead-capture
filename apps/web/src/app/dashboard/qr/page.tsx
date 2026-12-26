import { QrCode } from "lucide-react";
import { PagePlaceholder } from "@/components/layout/PagePlaceholder";

export const instant = false;

export default function QrCodesPage() {
  return (
    <PagePlaceholder
      icon={QrCode}
      overline="QR CODES"
      title="QR Codes"
      description="Download, copy and open the public form for every campaign."
    />
  );
}
