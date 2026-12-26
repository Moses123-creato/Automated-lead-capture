"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { clearToken, useAdminSession } from "@/lib/auth";
import { RealtimeProvider } from "@/lib/realtime";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { ToastProvider } from "@/components/ui/Toast";
import AuroraLayer from "./AuroraLayer";
import { MobileDrawer } from "./MobileDrawer";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

function ShellBoot() {
  return (
    <div className="dashboard-shell">
      <AuroraLayer />
      <div className="shell-boot" aria-busy="true" aria-label="Loading dashboard">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
    </div>
  );
}

function SessionError({
  message,
  onRetry,
  onSignOut,
}: {
  message: string;
  onRetry: () => void;
  onSignOut: () => void;
}) {
  return (
    <div className="dashboard-shell">
      <AuroraLayer />
      <main className="shell-boot">
        <div className="glass glass-elevated error-card w-[min(100%,440px)] p-6">
          <div className="flex items-center gap-3">
            <span className="kpi-icon chip-rose">
              <TriangleAlert size={20} aria-hidden="true" />
            </span>
            <h1 className="card-title">Could not verify your session</h1>
          </div>
          <p className="mt-4 text-[14px] leading-[22px] text-[var(--text-muted)]">
            {message}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={onRetry}>Try again</Button>
            <Button variant="glass" onClick={onSignOut}>
              Sign out
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function DashboardShell({ children }: { children: ReactNode }) {
  const session = useAdminSession();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleUnauthorized = useCallback(() => {
    clearToken();
    setMobileOpen(false);
    router.replace("/login");
  }, [router]);

  const handleSignOut = useCallback(() => {
    clearToken();
    setMobileOpen(false);
    router.replace("/login");
  }, [router]);

  useEffect(() => {
    if (session.status === "unauthenticated") {
      clearToken();
      router.replace("/login");
    }
  }, [session.status, router]);

  if (session.status === "loading" || session.status === "unauthenticated") {
    return <ShellBoot />;
  }

  if (session.status === "error") {
    return (
      <SessionError
        message={session.message}
        onRetry={session.retry}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <RealtimeProvider token={session.token} onUnauthorized={handleUnauthorized}>
      <ToastProvider>
        <div
          className="dashboard-shell"
          data-collapsed={collapsed ? "true" : "false"}
        >
          <AuroraLayer />
          <Sidebar
            variant="desktop"
            admin={session.admin}
            collapsed={collapsed}
            onToggleCollapsed={() => setCollapsed((value) => !value)}
            onSignOut={handleSignOut}
          />

          <MobileDrawer
            open={mobileOpen}
            admin={session.admin}
            onClose={() => setMobileOpen(false)}
            onSignOut={handleSignOut}
          />

          <main className="shell-main">
            <Topbar
              admin={session.admin}
              onOpenMobileNav={() => setMobileOpen(true)}
            />
            <div className="page-container">{children}</div>
          </main>
        </div>
      </ToastProvider>
    </RealtimeProvider>
  );
}
