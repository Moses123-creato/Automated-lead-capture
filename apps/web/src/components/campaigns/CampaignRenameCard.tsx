"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import type { LeadCountState } from "./CampaignCard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormFields";
import { GlassCard } from "@/components/ui/Glass";
import { ChartHeading } from "@/components/ui/ChartCard";
import { useToast } from "@/components/ui/Toast";
import {
  ApiError,
  updateCampaign,
  type CampaignDTO,
} from "@/lib/api";
import { getToken } from "@/lib/auth";
import { formatDateTime, formatLongDate, formatNumber } from "@/lib/format";

export function CampaignRenameCard({
  campaign,
  count,
  onRetryCount,
  onDelete,
  onUpdated,
  onUnauthorized,
  onMissing,
}: {
  campaign: CampaignDTO;
  count: LeadCountState;
  onRetryCount: () => void;
  onDelete: () => void;
  onUpdated: (campaign: CampaignDTO) => void;
  onUnauthorized: () => void;
  onMissing: () => void;
}) {
  const { toast } = useToast();
  const [name, setName] = useState(campaign.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Keep the controlled input aligned when the saved campaign changes.
    setName(campaign.name);
    setNameError(null);
  }, [campaign.id, campaign.name]);

  const trimmedName = name.trim();
  const dirty = trimmedName !== campaign.name;
  const countReady = count.status === "ready";
  const deleteDisabled = !countReady;
  const deleteHint =
    count.status === "loading"
      ? "Loading lead count — refresh before deleting."
      : count.status === "error"
        ? "Lead count unavailable — refresh before deleting."
        : null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    if (!trimmedName) {
      setNameError("Campaign name is required.");
      return;
    }
    if (trimmedName.length > 200) {
      setNameError("Campaign name must be 200 characters or fewer.");
      return;
    }
    if (trimmedName === campaign.name) {
      setName(campaign.name);
      setNameError(null);
      return;
    }

    const token = getToken();
    if (!token) {
      onUnauthorized();
      return;
    }

    setSaving(true);
    setNameError(null);
    try {
      const response = await updateCampaign(token, campaign.id, {
        name: trimmedName,
      });
      const updated = response.campaign;
      setName(updated.name);
      setNameError(null);
      onUpdated(updated);
      toast("Campaign name updated", "success");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized();
        return;
      }
      if (error instanceof ApiError && error.status === 404) {
        onMissing();
        return;
      }
      const detail = error instanceof ApiError ? error.message : null;
      setNameError(
        `Couldn't update campaign name. ${detail ?? "Check your connection and try again."}`,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlassCard
      as="section"
      className="p-[22px]"
      aria-labelledby="campaign-settings-heading"
    >
      <ChartHeading
        eyebrow="SETTINGS"
        title="Campaign details"
        titleId="campaign-settings-heading"
      />

      <form onSubmit={handleSubmit} noValidate className="mt-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <Input
            id="campaign-rename-input"
            label="Campaign name"
            value={name}
            maxLength={200}
            disabled={saving}
            error={nameError}
            autoComplete="off"
            fieldClassName="min-w-0 flex-1"
            onChange={(event) => {
              setName(event.target.value);
              if (nameError) setNameError(null);
            }}
          />
          <Button
            type="submit"
            variant="glass"
            className="shrink-0 sm:mt-[26px]"
            loading={saving}
            disabled={!dirty || saving}
          >
            Save name
          </Button>
        </div>
        <p className="mt-2 text-[12px] leading-[17px] text-faint">
          Shown on the public form, share links and campaign lists. 1–200
          characters.
        </p>
      </form>

      <dl className="campaign-meta-grid mt-5">
        <div>
          <dt>Created</dt>
          <dd>{formatLongDate(campaign.createdAt)}</dd>
        </div>
        <div>
          <dt>Last updated</dt>
          <dd>{formatDateTime(campaign.updatedAt)}</dd>
        </div>
        <div>
          <dt>Leads attached</dt>
          <dd>
            {count.status === "loading" ? (
              <span
                className="skeleton inline-block h-3.5 w-16 align-middle"
                role="status"
                aria-label="Loading lead count"
              />
            ) : count.status === "error" ? (
              <span
                className="flex flex-wrap items-center gap-1.5"
                aria-label={`Lead count unavailable. ${count.message}`}
              >
                <span>Unavailable</span>
                <button
                  type="button"
                  className="text-[12px] font-semibold text-[var(--cyan)] underline underline-offset-2"
                  aria-label={`Retry lead count for ${campaign.name}`}
                  onClick={onRetryCount}
                >
                  Retry
                </button>
              </span>
            ) : (
              <span>
                {formatNumber(count.total)}{" "}
                {count.total === 1 ? "lead" : "leads"}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Form fields</dt>
          <dd>
            {campaign.fieldSchema.length}{" "}
            {campaign.fieldSchema.length === 1 ? "field" : "fields"}
          </dd>
        </div>
      </dl>

      <div className="campaign-danger-zone mt-5">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[var(--text)]">
            Danger zone
          </p>
          <p className="mt-1 max-w-md text-[12.5px] leading-[18px] text-muted">
            Deleting removes the campaign and its public form. Campaigns with
            leads can&apos;t be deleted.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          disabled={deleteDisabled}
          title={deleteHint ?? undefined}
          aria-describedby={deleteHint ? "detail-delete-hint" : undefined}
          className="shrink-0 text-[#ff9aae] hover:bg-[rgba(255,92,122,0.12)] hover:text-[#ffb3c2]"
          icon={<Trash2 size={15} aria-hidden="true" />}
          onClick={onDelete}
        >
          Delete campaign
        </Button>
        {deleteHint ? (
          <span id="detail-delete-hint" className="sr-only">
            {deleteHint}
          </span>
        ) : null}
      </div>
    </GlassCard>
  );
}
