import { Suspense } from "react";
import CampaignsView from "@/components/campaigns/CampaignsView";
import { CampaignsSkeleton } from "@/components/loading/CampaignsSkeleton";

export const instant = false;

export default function CampaignsPage() {
  return (
    <Suspense fallback={<CampaignsSkeleton />}>
      <CampaignsView />
    </Suspense>
  );
}
