import { Suspense } from "react";
import LeadsView from "@/components/leads/LeadsView";
import { LeadsSkeleton } from "@/components/loading/LeadsSkeleton";

export const instant = false;

export default function LeadsPage() {
  return (
    <Suspense fallback={<LeadsSkeleton />}>
      <LeadsView />
    </Suspense>
  );
}
