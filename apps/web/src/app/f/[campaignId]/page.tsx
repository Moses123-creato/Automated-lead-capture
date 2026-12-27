import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { PublicForm } from "@/components/public/PublicForm";
import { PublicFormShell } from "@/components/public/PublicFormShell";
import { PublicFormSkeleton } from "@/components/public/PublicFormSkeleton";

export const instant = false;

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
  return (
    <Suspense
      fallback={
        <PublicFormShell>
          <PublicFormSkeleton />
        </PublicFormShell>
      }
    >
      <PublicForm key={campaignId} mode="campaign" campaignId={campaignId} />
    </Suspense>
  );
}
