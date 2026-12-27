import { Suspense } from "react";
import QrCodesView from "@/components/qr/QrCodesView";
import { QrCodesSkeleton } from "@/components/loading/QrCodesSkeleton";

export const instant = false;

export default function QrCodesPage() {
  return (
    <Suspense fallback={<QrCodesSkeleton />}>
      <QrCodesView />
    </Suspense>
  );
}
