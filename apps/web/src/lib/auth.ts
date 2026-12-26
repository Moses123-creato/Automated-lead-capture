"use client";

import { useEffect, useState } from "react";
import { ApiError, getMe, type AdminUser } from "./api";

export const TOKEN_KEY = "lce.token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Storage may be unavailable; the login page handles that naturally.
  }
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage access failures.
  }
}

type SessionBase =
  | { status: "loading" }
  | { status: "authenticated"; admin: AdminUser; token: string }
  | { status: "unauthenticated" }
  | { status: "error"; message: string };

export type AdminSession = SessionBase & { retry: () => void };

export function useAdminSession(): AdminSession {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<SessionBase>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const token = getToken();

    if (!token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount.
      setState({ status: "unauthenticated" });
      return () => {
        cancelled = true;
        controller.abort();
      };
    }

    getMe(token, controller.signal)
      .then(({ admin }) => {
        if (!cancelled) setState({ status: "authenticated", admin, token });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (error instanceof ApiError && error.status === 401) {
          clearToken();
          setState({ status: "unauthenticated" });
          return;
        }
        const message =
          error instanceof Error
            ? error.message
            : "Could not verify your session.";
        setState({ status: "error", message });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [attempt]);

  return {
    ...state,
    retry: () => {
      setState({ status: "loading" });
      setAttempt((value) => value + 1);
    },
  };
}
