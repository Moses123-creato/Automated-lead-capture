"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ApiError,
  fetchQrArtifact,
  listQrCodes,
  type QrCodeDTO,
} from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";

export type PrimaryQrStatus = "loading" | "ready" | "empty" | "error";

export interface PrimaryQrState {
  status: PrimaryQrStatus;
  qr: QrCodeDTO | null;
  blob: Blob | null;
  previewUrl: string | null;
  error: string | null;
  retry: () => void;
}

interface InternalState {
  status: PrimaryQrStatus;
  qr: QrCodeDTO | null;
  blob: Blob | null;
  previewUrl: string | null;
  error: string | null;
}

const INITIAL: InternalState = {
  status: "loading",
  qr: null,
  blob: null,
  previewUrl: null,
  error: null,
};

/**
 * Loads the persisted active primary QR for one campaign and its stored PNG
 * artifact. Never generates a QR in the browser.
 */
export function usePrimaryQr(campaignId: string): PrimaryQrState {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<InternalState>(INITIAL);
  const urlRef = useRef<string | null>(null);

  const revokeUrl = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset to loading when the campaign changes or the user retries.
    setState(INITIAL);

    async function load() {
      const token = getToken();
      if (!token) {
        clearToken();
        router.replace("/login");
        if (active) {
          setState({
            ...INITIAL,
            status: "error",
            error: "Your session has expired. Sign in again.",
          });
        }
        return;
      }

      try {
        const { qrCodes } = await listQrCodes(
          token,
          campaignId,
          controller.signal,
        );
        if (!active) return;
        const primary =
          qrCodes.find((qr) => qr.isPrimary && qr.active) ?? null;
        if (!primary) {
          setState({
            ...INITIAL,
            status: "empty",
          });
          return;
        }
        const blob = await fetchQrArtifact(
          token,
          primary.id,
          "png",
          controller.signal,
        );
        if (!active) return;
        revokeUrl();
        const previewUrl = URL.createObjectURL(blob);
        urlRef.current = previewUrl;
        setState({
          status: "ready",
          qr: primary,
          blob,
          previewUrl,
          error: null,
        });
      } catch (error) {
        if (!active) return;
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          clearToken();
          router.replace("/login");
          setState({
            ...INITIAL,
            status: "error",
            error: "Your session has expired. Sign in again.",
          });
          return;
        }
        setState({
          ...INITIAL,
          status: "error",
          error:
            error instanceof Error && error.message
              ? error.message
              : "Could not load the QR code.",
        });
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
      revokeUrl();
    };
  }, [attempt, campaignId, revokeUrl, router]);

  const retry = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  return { ...state, retry };
}
