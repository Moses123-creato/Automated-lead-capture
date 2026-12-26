import type { ReactNode } from "react";
import DashboardShell from "@/components/layout/DashboardShell";

// Auth state lives in browser localStorage, so this shell cannot produce an
// instant prerendered navigation; opt the segment out of instant validation.
export const instant = false;

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardShell>{children}</DashboardShell>;
}
