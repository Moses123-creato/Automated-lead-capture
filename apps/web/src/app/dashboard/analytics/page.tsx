import { Suspense } from "react";
import AnalyticsView from "@/components/analytics/AnalyticsView";
import { AnalyticsSkeleton } from "@/components/loading/AnalyticsSkeleton";

export const instant = false;

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<AnalyticsSkeleton />}>
      <AnalyticsView />
    </Suspense>
  );
}
