import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { PublicForm } from "@/components/public/PublicForm";
import { PublicFormShell } from "@/components/public/PublicFormShell";
import { PublicFormSkeleton } from "@/components/public/PublicFormSkeleton";

export const instant = false;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const metadata: Metadata = {
  title: "Public form · Lead Capture Engine",
  description: "Submit your details for an admissions event.",
  manifest: "/f/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#0b1428",
};

export default async function PublicFormPage({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  const looksLikeId = UUID_PATTERN.test(campaignId);
  return (
    <Suspense
      fallback={
        <PublicFormShell>
          <PublicFormSkeleton />
        </PublicFormShell>
      }
    >
      {looksLikeId ? (
        <PublicForm key={campaignId} mode="campaign" campaignId={campaignId} />
      ) : (
        <PublicForm key={campaignId} mode="slug" slug={campaignId} />
      )}
    </Suspense>
  );
}
