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

export default async function PublicQrFormPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <Suspense
      fallback={
        <PublicFormShell>
          <PublicFormSkeleton />
        </PublicFormShell>
      }
    >
      <PublicForm key={token} mode="qr" token={token} />
    </Suspense>
  );
}
