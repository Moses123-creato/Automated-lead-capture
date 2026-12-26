"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { io, type Socket } from "socket.io-client";
import { API_URL, type LeadDTO } from "./api";

export const LEAD_CREATED_EVENT = "lead:created" as const;

export type RealtimeStatus = "live" | "reconnecting" | "offline";
export type LeadListener = (lead: LeadDTO) => void;

export function createAdminSocket(token: string): Socket {
  return io(API_URL, {
    auth: { token },
    reconnection: true,
    reconnectionDelay: 800,
    reconnectionDelayMax: 5000,
    randomizationFactor: 0.4,
  });
}

interface RealtimeContextValue {
  status: RealtimeStatus;
  reconnectCount: number;
  reconnect: () => void;
  subscribe: (listener: LeadListener) => () => void;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

interface RealtimeProviderProps {
  token: string;
  onUnauthorized: () => void;
  children: ReactNode;
}

export function RealtimeProvider({
  token,
  onUnauthorized,
  children,
}: RealtimeProviderProps) {
  const [status, setStatus] = useState<RealtimeStatus>("reconnecting");
  const [reconnectCount, setReconnectCount] = useState(0);
  const socketRef = useRef<Socket | null>(null);
  const listenersRef = useRef<Set<LeadListener>>(new Set());
  const hasConnectedRef = useRef(false);
  const onUnauthorizedRef = useRef(onUnauthorized);

  useEffect(() => {
    onUnauthorizedRef.current = onUnauthorized;
  }, [onUnauthorized]);

  useEffect(() => {
    const socket = createAdminSocket(token);
    socketRef.current = socket;

    const handleConnect = () => {
      setStatus("live");
      if (hasConnectedRef.current) {
        setReconnectCount((count) => count + 1);
      }
      hasConnectedRef.current = true;
    };

    const handleDisconnect = (reason: string) => {
      if (reason === "io client disconnect") return;
      setStatus(navigator.onLine ? "reconnecting" : "offline");
    };

    const handleConnectError = (error: Error) => {
      if (error.message === "UNAUTHORIZED") {
        socket.disconnect();
        onUnauthorizedRef.current();
        return;
      }
      setStatus(navigator.onLine ? "reconnecting" : "offline");
    };

    const handleLead = (lead: LeadDTO) => {
      if (!lead || typeof lead !== "object" || typeof lead.id !== "string") return;
      listenersRef.current.forEach((listener) => {
        try {
          listener(lead);
        } catch {
          // A broken listener must never take down the stream.
        }
      });
    };

    const handleOnline = () => {
      setStatus("reconnecting");
      if (!socket.connected) socket.connect();
    };

    const handleOffline = () => {
      setStatus("offline");
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on(LEAD_CREATED_EVENT, handleLead);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off(LEAD_CREATED_EVENT, handleLead);
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [token]);

  const reconnect = useCallback(() => {
    const socket = socketRef.current;
    if (!socket) return;
    if (!socket.connected) {
      socket.connect();
    }
  }, []);

  const subscribe = useCallback((listener: LeadListener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const value = useMemo<RealtimeContextValue>(
    () => ({ status, reconnectCount, reconnect, subscribe }),
    [status, reconnectCount, reconnect, subscribe],
  );

  // eslint-disable-next-line react-hooks/refs -- The provider value only exposes callbacks and state, never a ref.
  return createElement(RealtimeContext.Provider, { value }, children);
}

export function useRealtime(): RealtimeContextValue {
  const context = useContext(RealtimeContext);
  if (!context) {
    throw new Error("useRealtime must be used inside a RealtimeProvider.");
  }
  return context;
}

/** Subscribe to live lead:created events. Returns the realtime state too. */
export function useLeadStream(onLead: LeadListener): RealtimeContextValue | null {
  const context = useContext(RealtimeContext);
  const callbackRef = useRef(onLead);

  useEffect(() => {
    callbackRef.current = onLead;
  }, [onLead]);

  useEffect(() => {
    if (!context) return undefined;
    return context.subscribe((lead) => {
      callbackRef.current(lead);
    });
  }, [context]);

  return context;
}
