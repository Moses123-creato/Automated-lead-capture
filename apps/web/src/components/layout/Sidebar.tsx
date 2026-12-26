"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartNoAxesCombined,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Megaphone,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { AdminUser } from "@/lib/api";
import { cn } from "@/lib/cn";
import { BrandMark } from "@/components/ui/BrandMark";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Leads", href: "/dashboard/leads", icon: Users },
  { label: "Campaigns", href: "/dashboard/campaigns", icon: Megaphone },
  { label: "Analytics", href: "/dashboard/analytics", icon: ChartNoAxesCombined },
  { label: "QR Codes", href: "/dashboard/qr", icon: QrCode },
  { label: "Export", href: "/dashboard/export", icon: FileSpreadsheet },
];

function isItemActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface SidebarProps {
  admin: AdminUser;
  variant: "desktop" | "mobile";
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  onSignOut: () => void;
  onNavigate?: () => void;
}

export function Sidebar({
  admin,
  variant,
  collapsed = false,
  onToggleCollapsed,
  onSignOut,
  onNavigate,
}: SidebarProps) {
  const pathname = usePathname();
  const compact = variant === "desktop" && collapsed;

  return (
    <aside
      className={cn(
        variant === "desktop" ? "shell-sidebar glass desktop-sidebar" : "mobile-sidebar glass",
      )}
      data-collapsed={compact ? "true" : "false"}
      aria-label="Sidebar"
    >
      <Link
        href="/dashboard"
        onClick={onNavigate}
        className={cn(
          "flex items-center gap-3 rounded-xl px-2 pb-5 pt-1 no-underline",
          compact && "justify-center px-0",
        )}
        aria-label="Lead Capture Engine — Overview"
      >
        <BrandMark size={20} />
        {!compact ? (
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-bold leading-5 tracking-[-0.01em] text-[var(--text)]">
              Lead Capture Engine
            </span>
            <span className="mt-0.5 block truncate text-[10.5px] font-bold uppercase leading-4 tracking-[0.09em] text-[var(--text-faint)]">
              LCE · Admissions
            </span>
          </span>
        ) : null}
      </Link>

      <div className="mx-2 mb-4 h-px bg-white/[0.06]" aria-hidden="true" />

      <nav aria-label="Main navigation" className="flex flex-col gap-1.5">
        {NAV_ITEMS.map((item) => {
          const active = isItemActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className="nav-item"
              data-active={active ? "true" : "false"}
              data-collapsed={compact ? "true" : "false"}
              aria-current={active ? "page" : undefined}
              title={compact ? item.label : undefined}
            >
              <Icon size={18} strokeWidth={2} aria-hidden="true" className="shrink-0" />
              <span className={cn("truncate", compact && "sr-only")}>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-3 pt-4">
        {variant === "desktop" && onToggleCollapsed ? (
          <>
            <button
              type="button"
              className="nav-item w-full cursor-pointer border-0 bg-transparent text-left"
              data-collapsed={compact ? "true" : "false"}
              onClick={onToggleCollapsed}
              aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
              title={compact ? "Expand sidebar" : undefined}
            >
              {compact ? (
                <PanelLeftOpen size={18} strokeWidth={2} aria-hidden="true" />
              ) : (
                <PanelLeftClose size={18} strokeWidth={2} aria-hidden="true" />
              )}
              <span className={cn("truncate", compact && "sr-only")}>
                {compact ? "Expand" : "Collapse"}
              </span>
            </button>
            <div className="mx-2 h-px bg-white/[0.06]" aria-hidden="true" />
          </>
        ) : null}

        {!compact ? (
          <div className="min-w-0 px-2">
            <p className="eyebrow eyebrow-muted">Signed in</p>
            <p
              className="mt-1 truncate text-[12.5px] font-semibold leading-[18px] text-[var(--text-muted)]"
              title={admin.email}
            >
              {admin.email}
            </p>
          </div>
        ) : null}

        <button
          type="button"
          className="nav-item w-full cursor-pointer border-0 bg-transparent text-left"
          data-collapsed={compact ? "true" : "false"}
          onClick={onSignOut}
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut size={18} strokeWidth={2} aria-hidden="true" className="shrink-0" />
          <span className={cn("truncate", compact && "sr-only")}>Sign out</span>
        </button>
      </div>
    </aside>
  );
}
