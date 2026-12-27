import type { QrCodeDTO } from "@/lib/api";

export type QrArtifactStatus = "loading" | "ready" | "error";

export interface QrArtifactState {
  status: QrArtifactStatus;
  blob?: Blob;
  url?: string;
  error?: string;
}

export interface QrPendingAction {
  id: string;
  action: "primary" | "pause" | "reactivate";
}

export interface QrActionProps {
  qr: QrCodeDTO;
  artifact?: QrArtifactState;
  isPrimary: boolean;
  pending: QrPendingAction | null;
  onDownload: (qr: QrCodeDTO) => void;
  onPrint: (qr: QrCodeDTO) => void;
  onCopy: (qr: QrCodeDTO) => void;
  onRetryArtifact: (qr: QrCodeDTO) => void;
  onMakeCurrent: (qr: QrCodeDTO) => void;
  onRequestPause: (qr: QrCodeDTO) => void;
  onRequestReactivate: (qr: QrCodeDTO) => void;
}
