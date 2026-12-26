import { Suspense } from "react";
import CampaignDetailView from "@/components/campaigns/CampaignDetailView";
import { CampaignDetailSkeleton } from "@/components/loading/CampaignDetailSkeleton";

export const instant = false;

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<CampaignDetailSkeleton />}>
      <CampaignDetailView campaignId={id} />
    </Suspense>
  );
}
