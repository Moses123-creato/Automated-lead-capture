"use client";

import { Eye, Info } from "lucide-react";
import { GlassCard } from "@/components/ui/Glass";
import { Badge } from "@/components/ui/Badge";
import type { FieldDefinition } from "@/lib/api";

export type PreviewField = Pick<
  FieldDefinition,
  "key" | "label" | "type" | "required" | "options"
>;

const PLACEHOLDERS: Record<Exclude<FieldDefinition["type"], "select" | "boolean">, string> = {
  text: "Type your answer",
  email: "name@example.com",
  date: "DD / MM / YYYY",
};

export function CampaignFormPreview({
  name,
  fields,
}: {
  name: string;
  fields: PreviewField[];
}) {
  const displayName = name.trim() || "Untitled campaign";

  return (
    <GlassCard
      as="section"
      variant="elevated"
      className="campaign-preview-card p-[22px]"
      aria-labelledby="form-preview-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-1.5">
            <Eye size={12} aria-hidden="true" />
            LIVE PREVIEW
          </p>
          <h3 id="form-preview-heading" className="card-title-sm mt-1">
            Public form preview
          </h3>
        </div>
        <Badge tone="info">Preview</Badge>
      </div>
      <p className="mt-2 text-[13px] leading-[19px] text-muted">
        Fields update live as you edit. This preview is not connected to a live form.
      </p>

      <div
        className="campaign-preview-canvas mt-4"
        role="region"
        aria-label="Public form live preview"
      >
        <div className="campaign-preview-form">
          <p className="eyebrow">PUBLIC FORM</p>
          <p className="mt-2 break-words text-[21px] font-semibold leading-[27px] text-[var(--text)]">
            {displayName}
          </p>
          <p className="mt-1 text-[12.5px] leading-[18px] text-faint">
            Fields marked with <span aria-hidden="true">*</span>
            <span className="sr-only">an asterisk</span> are required.
          </p>

          <div className="mt-5 flex flex-col gap-4">
            {fields.map((field, index) => {
              const label = field.label.trim() || "Untitled field";
              const options = field.options
                .map((option) => option.trim())
                .filter(Boolean);

              if (field.type === "boolean") {
                return (
                  <div
                    key={`${field.key}-${index}`}
                    className="campaign-preview-boolean"
                  >
                    <span className="checkbox campaign-preview-checkbox" aria-hidden="true" />
                    <span className="min-w-0 break-words text-[13px] leading-[19px] text-[var(--text)]">
                      {label}
                      {field.required ? (
                        <span className="campaign-required-mark" aria-hidden="true"> *</span>
                      ) : null}
                    </span>
                  </div>
                );
              }

              return (
                <div key={`${field.key}-${index}`}>
                  <p className="input-label break-words">
                    {label}
                    {field.required ? (
                      <span className="campaign-required-mark" aria-hidden="true"> *</span>
                    ) : null}
                  </p>
                  {field.type === "select" ? (
                    <select
                      className="input campaign-preview-control mt-2"
                      disabled
                      defaultValue={options[0] ?? ""}
                      tabIndex={-1}
                      aria-label={`${label} preview`}
                    >
                      {options.length > 0 ? (
                        options.map((option, index) => (
                          <option key={`${option}-${index}`} value={index === 0 ? option : `preview-${index}`}>
                            {option}
                          </option>
                        ))
                      ) : (
                        <option value="">No options yet</option>
                      )}
                    </select>
                  ) : (
                    <p
                      className="input campaign-preview-control mt-2"
                      aria-label={`${label} preview`}
                    >
                      <span className="text-faint">
                        {PLACEHOLDERS[field.type]}
                      </span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col gap-2">
            <span className="btn btn-primary campaign-preview-submit" aria-hidden="true">
              Submit response
            </span>
            <p className="flex items-start gap-1.5 text-[12px] leading-[17px] text-faint">
              <Info size={13} className="mt-[1.5px] shrink-0" aria-hidden="true" />
              Preview only — responses aren&apos;t saved here.
            </p>
          </div>
        </div>
      </div>
    </GlassCard>
  );
}
