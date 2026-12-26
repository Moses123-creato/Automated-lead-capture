import { ScanLine } from "lucide-react";
import { cn } from "@/lib/cn";

export function BrandMark({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("brand-tile", className)} aria-hidden="true">
      <ScanLine size={size} strokeWidth={2} />
    </span>
  );
}
