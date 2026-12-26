"use client";

import { LoaderCircle, X } from "lucide-react";
import type { CampaignDTO } from "@/lib/api";
import {
  ANALYTICS_RANGE_LABELS,
  type AnalyticsQuery,
  type AnalyticsRangeKey,
  type ResolvedAnalyticsRange,
} from "@/lib/analytics";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormFields";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

const RANGE_OPTIONS = (
  Object.keys(ANALYTICS_RANGE_LABELS) as AnalyticsRangeKey[]
).map((key) => ({
  value: key,
  label: ANALYTICS_RANGE_LABELS[key],
}));

interface AnalyticsFiltersProps {
  query: AnalyticsQuery;
  resolved: ResolvedAnalyticsRange;
  campaigns: CampaignDTO[] | null;
  activeFilterCount: number;
  updating: boolean;
  onRangeChange: (range: AnalyticsRangeKey) => void;
  onCustomDateChange: (patch: Partial<Pick<AnalyticsQuery, "from" | "to">>) => void;
  onCampaignChange: (campaign: string) => void;
  onClear: () => void;
}

export function AnalyticsFilters({
  query,
  resolved,
  campaigns,
  activeFilterCount,
  updating,
  onRangeChange,
  onCustomDateChange,
  onCampaignChange,
  onClear,
}: AnalyticsFiltersProps) {
  const customError = resolved.customError;
  const sortedCampaigns = campaigns
    ? [...campaigns].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime(),
      )
    : null;
  const selectedMissing =
    query.campaign &&
    sortedCampaigns !== null &&
    !sortedCampaigns.some((campaign) => campaign.id === query.campaign);

  return (
    <section className="glass overflow-hidden" aria-label="Analytics filters">
      <div className="leads-toolbar flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
          <div className="min-w-0 lg:col-span-7">
            <span className="input-label">Date range</span>
            <SegmentedControl
              options={RANGE_OPTIONS}
              value={query.range}
              onChange={onRangeChange}
              ariaLabel="Date range"
              className="max-w-full flex-wrap"
            />

            {query.range === "custom" ? (
              <div className="mt-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    id="analytics-from"
                    type="date"
                    label="From"
                    value={query.from}
                    onChange={(event) =>
                      onCustomDateChange({ from: event.target.value })
                    }
                    aria-invalid={customError ? "true" : undefined}
                    aria-describedby={
                      customError ? "analytics-custom-error" : undefined
                    }
                  />
                  <Input
                    id="analytics-to"
                    type="date"
                    label="To"
                    value={query.to}
                    onChange={(event) =>
                      onCustomDateChange({ to: event.target.value })
                    }
                    aria-invalid={customError ? "true" : undefined}
                    aria-describedby={
                      customError ? "analytics-custom-error" : undefined
                    }
                  />
                </div>
                {customError ? (
                  <p
                    id="analytics-custom-error"
                    role="alert"
                    className="input-error-text"
                  >
                    {customError}
                  </p>
                ) : (
                  <p className="input-hint">
                    Dates are inclusive in your local timezone.
                  </p>
                )}
              </div>
            ) : null}
          </div>

          <div className="min-w-0 lg:col-span-3">
            <Select
              label="Campaign"
              value={query.campaign || "all"}
              onChange={(event) =>
                onCampaignChange(
                  event.target.value === "all" ? "" : event.target.value,
                )
              }
              disabled={sortedCampaigns === null}
            >
              <option value="all">
                {sortedCampaigns === null
                  ? "Loading campaigns…"
                  : "All campaigns"}
              </option>
              {selectedMissing ? (
                <option value={query.campaign}>
                  Unavailable campaign
                </option>
              ) : null}
              {sortedCampaigns?.map((campaign) => (
                <option key={campaign.id} value={campaign.id}>
                  {campaign.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:col-span-2 lg:justify-end">
            {activeFilterCount > 0 ? (
              <span className="leads-filter-count">
                {activeFilterCount} active
              </span>
            ) : null}
            {updating ? (
              <span
                className="leads-updating"
                role="status"
                aria-live="polite"
              >
                <LoaderCircle
                  size={14}
                  className="animate-spin"
                  aria-hidden="true"
                />
                Updating…
              </span>
            ) : null}
            {activeFilterCount > 0 ? (
              <Button
                variant="glass"
                size="md"
                icon={<X size={16} aria-hidden="true" />}
                onClick={onClear}
                disabled={updating}
              >
                Clear filters
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
