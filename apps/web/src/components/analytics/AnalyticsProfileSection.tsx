import { Users } from "lucide-react";
import type { ProfileBreakdown } from "@/lib/analytics";
import { ChartCard } from "@/components/ui/ChartCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProfileBreakdownBars } from "@/components/charts/ProfileBreakdownBars";

export function AnalyticsProfileSection({
  breakdowns,
}: {
  breakdowns: ProfileBreakdown[];
}) {
  const visible = breakdowns.filter(
    (breakdown) => breakdown.total > 0 && breakdown.items.length > 0,
  );

  if (visible.length === 0) {
    return (
      <ChartCard eyebrow="PROFILE" title="Profile breakdowns">
        <EmptyState
          icon={Users}
          title="No profile data yet"
          description="Profile breakdowns appear when leads include country, course, program or education fields."
          className="py-10"
        />
      </ChartCard>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-[18px] md:grid-cols-2 min-[1280px]:grid-cols-4">
      {visible.map((breakdown) => (
        <ChartCard
          key={breakdown.key}
          eyebrow="PROFILE"
          title={breakdown.title}
        >
          <ProfileBreakdownBars
            items={breakdown.items}
            total={breakdown.total}
            className="mt-3"
          />
        </ChartCard>
      ))}
    </div>
  );
}
