"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu } from "lucide-react";
import type { AdminUser } from "@/lib/api";
import { formatToday, initialsFromEmail } from "@/lib/format";
import { useRealtime } from "@/lib/realtime";
import { LivePill } from "@/components/ui/Badges";

function sectionForPath(pathname: string | null): { title: string; parent?: string } {
  if (!pathname) return { title: "Overview" };
  if (pathname === "/dashboard") return { title: "Overview" };
  if (pathname === "/dashboard/leads") return { title: "Leads" };
  if (pathname === "/dashboard/campaigns") return { title: "Campaigns" };
  if (pathname.startsWith("/dashboard/campaigns/")) {
    return { parent: "Campaigns", title: "Campaign detail" };
  }
  if (pathname === "/dashboard/analytics") return { title: "Analytics" };
  if (pathname === "/dashboard/qr") return { title: "QR Codes" };
  if (pathname === "/dashboard/export") return { title: "Export" };
  return { title: "Overview" };
}

export function Topbar({
  admin,
  onOpenMobileNav,
}: {
  admin: AdminUser;
  onOpenMobileNav: () => void;
}) {
  const pathname = usePathname();
  const { status } = useRealtime();
  const [now] = useState(() => new Date());
  const section = sectionForPath(pathname);
  const initials = initialsFromEmail(admin.email);

  return (
    <header className="topbar">
      <div className="flex min-w-0 items-center gap-1.5">
        <button
          type="button"
          className="icon-btn -ml-2 lg:hidden"
          aria-label="Open navigation"
          onClick={onOpenMobileNav}
        >
          <Menu size={20} strokeWidth={2} aria-hidden="true" />
        </button>
        <div className="flex min-w-0 items-center gap-1.5 text-[14px] font-bold leading-5 tracking-[-0.01em] text-[var(--text)]">
          {section.parent ? (
            <>
              <span className="truncate text-[var(--text-muted)]">{section.parent}</span>
              <ChevronRight
                size={15}
                strokeWidth={2}
                className="shrink-0 text-[var(--text-faint)]"
                aria-hidden="true"
              />
              <span className="truncate">{section.title}</span>
            </>
          ) : (
            <span className="truncate">{section.title}</span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <LivePill status={status} />
        <span className="hidden whitespace-nowrap text-[12.5px] font-semibold leading-[18px] text-[var(--text-muted)] md:inline">
          {formatToday(now)}
        </span>
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-[linear-gradient(135deg,rgba(79,124,255,0.28),rgba(55,213,255,0.16))] text-[11.5px] font-bold tracking-[0.02em] text-[var(--text)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
          title={admin.email}
          aria-label={`Signed in as ${admin.email}`}
        >
          {initials}
        </span>
      </div>
    </header>
  );
}
