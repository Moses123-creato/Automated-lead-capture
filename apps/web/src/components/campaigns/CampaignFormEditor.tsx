"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Info,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { CampaignFormPreview, type PreviewField } from "./CampaignFormPreview";
import { Badge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/FormFields";
import { GlassCard } from "@/components/ui/Glass";
import { useToast } from "@/components/ui/Toast";
import {
  ApiError,
  updateCampaign,
  type CampaignDTO,
  type FieldDefinition,
} from "@/lib/api";
import { getToken } from "@/lib/auth";

interface DraftField extends FieldDefinition {
  rowId: string;
}

interface FieldErrors {
  label?: string;
  key?: string;
  options?: string;
}

const FIELD_KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{0,99}$/;

function fieldsFromSchema(schema: FieldDefinition[]): DraftField[] {
  return schema.map((field, index) => ({
    ...field,
    options: [...field.options],
    rowId: `field-${index}`,
  }));
}

function serializeFields(fields: DraftField[]): FieldDefinition[] {
  return fields.map((field, index) => ({
    key: field.key.trim(),
    label: field.label.trim(),
    type: field.type,
    required: field.required,
    options:
      field.type === "select"
        ? field.options.map((option) => option.trim()).filter(Boolean)
        : [],
    order: index + 1,
  }));
}

function validateFields(fields: DraftField[]): Record<string, FieldErrors> {
  const errors: Record<string, FieldErrors> = {};
  const keyCounts = new Map<string, number>();
  for (const field of fields) {
    const key = field.key.trim();
    if (key) keyCounts.set(key, (keyCounts.get(key) ?? 0) + 1);
  }

  for (const field of fields) {
    const row: FieldErrors = {};
    const label = field.label.trim();
    if (!label) row.label = "Label is required.";
    else if (label.length > 200) row.label = "Label must be 200 characters or fewer.";

    const key = field.key.trim();
    if (!key) row.key = "Field key is required.";
    else if (!FIELD_KEY_PATTERN.test(key)) {
      row.key =
        "Start with a letter and use only letters, numbers and underscores (max 100 characters).";
    } else if ((keyCounts.get(key) ?? 0) > 1) {
      row.key = "Field keys must be unique.";
    }

    if (field.type === "select") {
      const options = field.options
        .map((option) => option.trim())
        .filter(Boolean);
      if (options.length === 0) {
        row.options = "Add at least one option for a select field.";
      } else if (options.some((option) => option.length > 200)) {
        row.options = "Each option must be 200 characters or fewer.";
      }
    }

    if (row.label || row.key || row.options) errors[field.rowId] = row;
  }

  return errors;
}

export function CampaignFormEditor({
  campaign,
  onUpdated,
  onUnauthorized,
  onMissing,
}: {
  campaign: CampaignDTO;
  onUpdated: (campaign: CampaignDTO) => void;
  onUnauthorized: () => void;
  onMissing: () => void;
}) {
  const { toast } = useToast();
  const [fields, setFields] = useState<DraftField[]>(() =>
    fieldsFromSchema(campaign.fieldSchema),
  );
  const [errors, setErrors] = useState<Record<string, FieldErrors>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const addSeq = useRef(0);

  const payload = serializeFields(fields);
  const savedPayload = serializeFields(fieldsFromSchema(campaign.fieldSchema));
  const dirty = JSON.stringify(payload) !== JSON.stringify(savedPayload);

  const clearRowError = (rowId: string) => {
    setErrors((previous) => {
      if (!previous[rowId]) return previous;
      const next = { ...previous };
      delete next[rowId];
      return next;
    });
    setFormError(null);
  };

  const updateField = (rowId: string, patch: Partial<DraftField>) => {
    setFields((previous) =>
      previous.map((field) =>
        field.rowId === rowId ? { ...field, ...patch } : field,
      ),
    );
    clearRowError(rowId);
  };

  const handleTypeChange = (rowId: string, type: FieldDefinition["type"]) => {
    setFields((previous) =>
      previous.map((field) => {
        if (field.rowId !== rowId) return field;
        if (type === "select") {
          return {
            ...field,
            type,
            options: field.options.length > 0 ? field.options : ["Option 1"],
          };
        }
        return { ...field, type, options: [] };
      }),
    );
    clearRowError(rowId);
  };

  const moveField = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    setFields((previous) => {
      const next = [...previous];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setFormError(null);
  };

  const removeField = (rowId: string) => {
    if (fields.length <= 1) return;
    setFields((previous) => previous.filter((field) => field.rowId !== rowId));
    setErrors((previous) => {
      if (!previous[rowId]) return previous;
      const next = { ...previous };
      delete next[rowId];
      return next;
    });
    setFormError(null);
  };

  const addField = () => {
    let number = fields.length + 1;
    const keys = new Set(fields.map((field) => field.key.trim()));
    while (keys.has(`customField${number}`)) number += 1;
    const rowId = `added-${addSeq.current++}`;
    setFields((previous) => [
      ...previous,
      {
        rowId,
        key: `customField${number}`,
        label: `Custom field ${number}`,
        type: "text",
        required: false,
        options: [],
        order: previous.length + 1,
      },
    ]);
    setFormError(null);
    requestAnimationFrame(() => {
      document.getElementById(`field-${rowId}-label`)?.focus();
    });
  };

  const handleDiscard = () => {
    setFields(fieldsFromSchema(campaign.fieldSchema));
    setErrors({});
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const validation = validateFields(fields);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      setFormError("Fix the highlighted fields before saving.");
      const firstInvalid = fields.find((field) => validation[field.rowId]);
      if (firstInvalid) {
        requestAnimationFrame(() => {
          const row = document.querySelector<HTMLElement>(
            `[data-row-id="${firstInvalid.rowId}"]`,
          );
          const target =
            row?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
            row?.querySelector<HTMLElement>("input, textarea, select");
          target?.focus();
        });
      }
      return;
    }

    const token = getToken();
    if (!token) {
      onUnauthorized();
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const response = await updateCampaign(token, campaign.id, {
        field_schema: serializeFields(fields),
      });
      const updated = response.campaign;
      const previousRowIds = fields.map((field) => field.rowId);
      setFields(
        updated.fieldSchema.map((field, index) => ({
          ...field,
          options: [...field.options],
          rowId:
            previousRowIds[index] ??
            `saved-${index}-${Date.now()}`,
        })),
      );
      setErrors({});
      onUpdated(updated);
      toast("Form saved", "success");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized();
        return;
      }
      if (error instanceof ApiError && error.status === 404) {
        onMissing();
        return;
      }
      const detail =
        error instanceof ApiError ? error.message : null;
      setFormError(
        `Couldn't save the form. ${detail ?? "Check your connection and try again."}`,
      );
    } finally {
      setSaving(false);
    }
  };

  const previewFields: PreviewField[] = fields;

  return (
    <section
      className="flex flex-col gap-4"
      aria-labelledby="form-builder-heading"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">FORM BUILDER</p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h2 id="form-builder-heading" className="card-title">
              Public form
            </h2>
            <Badge tone="neutral">{fields.length} fields</Badge>
          </div>
          <p className="mt-1.5 max-w-2xl text-[13.5px] leading-[20px] text-muted">
            Shape the form visitors see. Changes apply to new submissions only
            — existing lead data is never changed.
          </p>
        </div>
      </div>

      <div className="campaign-builder-grid">
        <GlassCard className="p-[22px]" aria-labelledby="form-fields-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 id="form-fields-heading" className="card-title-sm">
                Form fields
              </h3>
              <p className="mt-1 text-[13px] leading-[19px] text-muted">
                Edit labels, field keys, field types and dropdown options.
              </p>
            </div>
            <Badge tone={dirty ? "warning" : "positive"}>
              {dirty ? "Unsaved changes" : "Saved"}
            </Badge>
          </div>

          <div className="campaign-form-note mt-4">
            <Info size={15} className="mt-[2px] shrink-0 text-[var(--cyan)]" aria-hidden="true" />
            <p className="text-[12.5px] leading-[18px] text-muted">
              Saving updates the public form for new submissions. Existing lead
              responses are never changed.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-5">
            <div className="flex flex-col gap-3">
              {fields.map((field, index) => {
                const rowError = errors[field.rowId] ?? {};
                const position = String(index + 1).padStart(2, "0");
                return (
                  <div
                    key={field.rowId}
                    className="campaign-field-card"
                    data-row-id={field.rowId}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="eyebrow">FIELD {position}</p>
                      <div className="flex items-center gap-1">
                        <IconButton
                          label={`Move field ${index + 1} up`}
                          icon={<ArrowUp size={15} aria-hidden="true" />}
                          size="sm"
                          disabled={index === 0 || saving}
                          onClick={() => moveField(index, -1)}
                        />
                        <IconButton
                          label={`Move field ${index + 1} down`}
                          icon={<ArrowDown size={15} aria-hidden="true" />}
                          size="sm"
                          disabled={index === fields.length - 1 || saving}
                          onClick={() => moveField(index, 1)}
                        />
                        <IconButton
                          label={`Remove field ${index + 1}`}
                          icon={<Trash2 size={15} aria-hidden="true" />}
                          size="sm"
                          disabled={fields.length <= 1 || saving}
                          className="icon-btn-danger text-[#ff9aae] hover:bg-[rgba(255,92,122,0.12)] hover:text-[#ffb3c2]"
                          onClick={() => removeField(field.rowId)}
                        />
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Input
                        id={`field-${field.rowId}-label`}
                        label="Label"
                        value={field.label}
                        maxLength={200}
                        disabled={saving}
                        error={rowError.label}
                        onChange={(event) =>
                          updateField(field.rowId, { label: event.target.value })
                        }
                      />
                      <Input
                        id={`field-${field.rowId}-key`}
                        label="Field key"
                        value={field.key}
                        maxLength={100}
                        disabled={saving}
                        error={rowError.key}
                        className="font-mono text-[12.5px]"
                        onChange={(event) =>
                          updateField(field.rowId, { key: event.target.value })
                        }
                      />
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-start">
                      <Select
                        id={`field-${field.rowId}-type`}
                        label="Type"
                        value={field.type}
                        disabled={saving}
                        onChange={(event) =>
                          handleTypeChange(
                            field.rowId,
                            event.target.value as FieldDefinition["type"],
                          )
                        }
                      >
                        <option value="text">Short text</option>
                        <option value="email">Email address</option>
                        <option value="date">Date</option>
                        <option value="select">Dropdown select</option>
                        <option value="boolean">Checkbox (yes / no)</option>
                      </Select>
                      <div className="sm:pt-[27px]">
                        <Checkbox
                          id={`field-${field.rowId}-required`}
                          label="Required"
                          description="Visitors must complete this field."
                          checked={field.required}
                          disabled={saving}
                          onChange={(event) =>
                            updateField(field.rowId, {
                              required: event.target.checked,
                            })
                          }
                        />
                      </div>
                    </div>

                    {field.type === "select" ? (
                      <Textarea
                        id={`field-${field.rowId}-options`}
                        label="Options"
                        hint="One option per line. At least one option is required."
                        value={field.options.join("\n")}
                        rows={3}
                        disabled={saving}
                        error={rowError.options}
                        fieldClassName="mt-3"
                        onChange={(event) =>
                          updateField(field.rowId, {
                            options: event.target.value.split("\n"),
                          })
                        }
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              className="btn btn-glass mt-4 w-full"
              disabled={saving}
              onClick={addField}
            >
              <Plus size={16} aria-hidden="true" />
              Add field
            </button>

            {formError ? (
              <div className="error-card mt-4" role="alert">
                {formError}
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
              <p className="text-[12.5px] leading-[18px] text-faint" aria-live="polite">
                {dirty
                  ? "You have unsaved form changes."
                  : "Form matches what visitors currently see."}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!dirty || saving}
                  onClick={handleDiscard}
                >
                  Discard
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={saving}
                  disabled={!dirty || saving}
                  icon={<Save size={16} aria-hidden="true" />}
                >
                  Save form
                </Button>
              </div>
            </div>
          </form>
        </GlassCard>

        <CampaignFormPreview name={campaign.name} fields={previewFields} />
      </div>
    </section>
  );
}
