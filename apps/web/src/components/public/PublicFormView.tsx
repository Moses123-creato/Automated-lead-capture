"use client";

import { PublicForm } from "./PublicForm";

export default function PublicFormView({
  campaignId,
}: {
  campaignId: string;
}) {
  return <PublicForm mode="campaign" campaignId={campaignId} />;
}
