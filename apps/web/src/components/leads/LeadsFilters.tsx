"use client";

import { LoaderCircle, Search, X } from "lucide-react";
import type { CampaignDTO } from "@/lib/api";
import {
  SCORE_FILTER_OPTIONS,
  hasActiveLeadFilters,
  type LeadsQuery,
} from "@/lib/leads";
import { SCORE_LABELS, STATUS_LABELS, STATUS_ORDER } from "@/lib/overview";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/FormFields";

interface LeadsFiltersProps {
  query: LeadsQuery;
  campaigns: CampaignDTO[] | null;
  qrLabel: string | null;
  searchInput: string;
  pending: boolean;
  activeFilterCount: number;
  onSearchChange: (value: string) => void;
  onFilterChange: (patch: Partial<LeadsQuery>) => void;
  onClear: () => void;
}

export function LeadsFilters({
  query,
  campaigns,
  qrLabel,
  searchInput,
  pending,
  activeFilterCount,
  onSearchChange,
  onFilterChange,
  onClear,
}: LeadsFiltersProps) {
  const canClear =
    activeFilterCount > 0 ||
    query.search.length > 0 ||
    searchInput.trim().length > 0;
  const selectedCampaignMissing =
    Boolean(query.campaign) &&
    campaigns !== null &&
    !campaigns.some((campaign) => campaign.id === query.campaign);

  return (
    <div className="leads-toolbar">
      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="field sm:col-span-2 lg:col-span-4">
          <label className="input-label" htmlFor="leads-search">
            Search leads
          </label>
          <div className="leads-search-wrap">
            <Search
              size={16}
              strokeWidth={2}
              className="leads-search-icon"
              aria-hidden="true"
            />
            <input
              id="leads-search"
              type="search"
              className="input leads-search-input"
              value={searchInput}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Name, email, course or campaign…"
              autoComplete="off"
              spellCheck={false}
              maxLength={200}
            />
            {searchInput ? (
              <button
                type="button"
                className="leads-search-clear"
                aria-label="Clear search"
                title="Clear search"
                onClick={() => onSearchChange("")}
              >
                <X size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <Select
          id="leads-campaign"
          label="Campaign"
          value={query.campaign}
          disabled={campaigns === null}
          fieldClassName="lg:col-span-3"
          onChange={(event) =>
            onFilterChange({ campaign: event.target.value })
          }
        >
          <option value="">
            {campaigns === null ? "Loading campaigns…" : "All campaigns"}
          </option>
          {selectedCampaignMissing ? (
            <option value={query.campaign}>
              Selected campaign
            </option>
          ) : null}
          {campaigns?.map((campaign) => (
            <option key={campaign.id} value={campaign.id}>
              {campaign.name}
            </option>
          ))}
        </Select>

        <Select
          id="leads-score"
          label="Score"
          value={query.score}
          fieldClassName="lg:col-span-2"
          onChange={(event) =>
            onFilterChange({
              score: event.target.value as LeadsQuery["score"],
            })
          }
        >
          <option value="">All scores</option>
          {SCORE_FILTER_OPTIONS.map((score) => (
            <option key={score} value={score}>
              {SCORE_LABELS[score]}
            </option>
          ))}
        </Select>

        <Select
          id="leads-status"
          label="Status"
          value={query.status}
          fieldClassName="lg:col-span-3"
          onChange={(event) =>
            onFilterChange({
              status: event.target.value as LeadsQuery["status"],
            })
          }
        >
          <option value="">All statuses</option>
          {STATUS_ORDER.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </Select>

        <Input
          id="leads-from"
          type="date"
          label="From"
          value={query.from}
          fieldClassName="lg:col-span-2"
          onChange={(event) => onFilterChange({ from: event.target.value })}
        />

        <Input
          id="leads-to"
          type="date"
          label="To"
          value={query.to}
          fieldClassName="lg:col-span-2"
          onChange={(event) => onFilterChange({ to: event.target.value })}
        />

        <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-8 lg:justify-end">
          <div className="flex flex-wrap items-center gap-3">
            {pending ? (
              <span className="leads-updating" role="status">
                <LoaderCircle
                  size={14}
                  className="animate-spin"
                  aria-hidden="true"
                />
                Updating…
              </span>
            ) : activeFilterCount > 0 ? (
              <span className="leads-filter-count">
                {activeFilterCount}{" "}
                {activeFilterCount === 1 ? "filter" : "filters"} active
              </span>
            ) : (
              <span className="leads-filter-count">
                Newest leads first
              </span>
            )}
          </div>
          {canClear || hasActiveLeadFilters(query) ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={onClear}
              icon={<X size={14} aria-hidden="true" />}
            >
              Clear filters
            </Button>
          ) : null}
        </div>
      </div>
      {query.qrCodeId ? (
        <div className="leads-qr-filter-row">
          <span className="leads-filter-chip leads-qr-chip">
            <span className="min-w-0 truncate" title={qrLabel ?? "Selected QR code"}>
              QR: {qrLabel ?? "Selected QR code"}
            </span>
            <button
              type="button"
              className="leads-qr-chip-clear"
              aria-label="Clear QR code filter"
              title="Clear QR code filter"
              onClick={() => onFilterChange({ qrCodeId: "" })}
            >
              <X size={13} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </span>
        </div>
      ) : null}
    </div>
  );
}
