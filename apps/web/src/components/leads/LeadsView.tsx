"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { RefreshCw, SearchX, TriangleAlert, Users, X } from "lucide-react";
import {
  ApiError,
  listCampaigns,
  listLeads,
  listQrCodes,
  type CampaignDTO,
  type LeadDTO,
  type LeadListResponse,
} from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import { leadAvatarUrl } from "@/lib/avatars";
import {
  formatDateTime,
  getLeadEmail,
  getLeadName,
  getLeadProgram,
} from "@/lib/format";
import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZE_OPTIONS,
  hasActiveLeadFilters,
  leadMatchesQuery,
  leadsQueryKey,
  parseLeadsQuery,
  serializeLeadsQuery,
  toLeadQueryParams,
  type LeadsQuery,
} from "@/lib/leads";
import { mergeLeadLists } from "@/lib/overview";
import { useLeadStream, useRealtime } from "@/lib/realtime";
import { Avatar } from "@/components/ui/Avatar";
import { LivePill, ScoreBadge, StatusPill } from "@/components/ui/Badges";
import { Button, buttonVariants } from "@/components/ui/Button";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { GlassCard } from "@/components/ui/Glass";
import { PageHeader } from "@/components/ui/PageHeader";
import { LeadDrawer } from "@/components/overview/LeadDrawer";
import { LeadsSkeleton } from "@/components/loading/LeadsSkeleton";
import { LeadsFilters } from "./LeadsFilters";

interface LeadsResult {
  key: string;
  leads: LeadDTO[];
  pagination: LeadListResponse["pagination"];
}

interface LeadsError {
  key: string;
  message: string;
}

const FLASH_DURATION_MS = 1600;

export default function LeadsView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchString = searchParams.toString();
  const query = useMemo(
    () => parseLeadsQuery(new URLSearchParams(searchString)),
    [searchString],
  );
  const queryKey = useMemo(() => leadsQueryKey(query), [query]);
  const { status, reconnectCount, reconnect } = useRealtime();

  const [campaigns, setCampaigns] = useState<CampaignDTO[] | null>(null);
  const [campaignsError, setCampaignsError] = useState<string | null>(null);
  const [qrLabel, setQrLabel] = useState<string | null>(null);
  const [result, setResult] = useState<LeadsResult | null>(null);
  const [leadsError, setLeadsError] = useState<LeadsError | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [searchInput, setSearchInput] = useState(query.search);
  const [selectedLead, setSelectedLead] = useState<LeadDTO | null>(null);
  const [flashingIds, setFlashingIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const flashTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  const requestKey = `${queryKey}|r${reloadToken}|c${reconnectCount}`;

  const pushQuery = useCallback(
    (next: LeadsQuery) => {
      const queryString = serializeLeadsQuery(next);
      router.replace(
        queryString ? `${pathname}?${queryString}` : pathname,
        { scroll: false },
      );
    },
    [pathname, router],
  );

  useEffect(() => {
    const token = getToken();
    if (!token) {
      clearToken();
      router.replace("/login");
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    listCampaigns(token, controller.signal)
      .then(({ campaigns: nextCampaigns }) => {
        if (cancelled) return;
        setCampaigns(nextCampaigns);
        setCampaignsError(null);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        if (caught instanceof DOMException && caught.name === "AbortError") {
          return;
        }
        if (caught instanceof ApiError && caught.status === 401) {
          clearToken();
          router.replace("/login");
          return;
        }
        setCampaigns((previous) => previous ?? []);
        setCampaignsError(
          caught instanceof ApiError
            ? caught.message
            : "Could not load campaigns for the filter.",
        );
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [reloadToken, reconnectCount, router]);

  useEffect(() => {
    if (!query.qrCodeId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Clear the chip label when the QR filter is removed from the URL.
      setQrLabel(null);
      return;
    }
    const token = getToken();
    if (!token) return;
    let cancelled = false;
    const controller = new AbortController();
    listQrCodes(token, undefined, controller.signal)
      .then(({ qrCodes }) => {
        if (cancelled) return;
        const match = qrCodes.find((qr) => qr.id === query.qrCodeId);
        setQrLabel(match?.label ?? null);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        if (caught instanceof DOMException && caught.name === "AbortError") {
          return;
        }
        if (caught instanceof ApiError && caught.status === 401) {
          clearToken();
          router.replace("/login");
        }
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [query.qrCodeId, router]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      clearToken();
      router.replace("/login");
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    const params = toLeadQueryParams(query);

    listLeads(token, params, controller.signal)
      .then((response) => {
        if (cancelled) return;
        const lastPage = Math.max(1, response.pagination.totalPages);
        if (response.pagination.totalPages > 0 && query.page > lastPage) {
          const queryString = serializeLeadsQuery({ ...query, page: lastPage });
          router.replace(
            queryString ? `${pathname}?${queryString}` : pathname,
            { scroll: false },
          );
          return;
        }
        setResult({
          key: requestKey,
          leads: response.leads,
          pagination: response.pagination,
        });
        setLeadsError(null);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        if (caught instanceof DOMException && caught.name === "AbortError") {
          return;
        }
        if (caught instanceof ApiError && caught.status === 401) {
          clearToken();
          router.replace("/login");
          return;
        }
        setLeadsError({
          key: requestKey,
          message:
            caught instanceof ApiError
              ? caught.message
              : "Could not load leads. Please try again.",
        });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [pathname, query, requestKey, router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Keep the controlled search box aligned with URL changes such as back/forward.
    setSearchInput((previous) =>
      previous.trim() === query.search ? previous : query.search,
    );
  }, [query.search]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === query.search) return;
    const timer = setTimeout(() => {
      pushQuery({ ...query, search: trimmed, page: 1 });
    }, 350);
    return () => clearTimeout(timer);
  }, [pushQuery, query, searchInput]);

  useEffect(() => {
    const timers = flashTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const handleFilterChange = useCallback(
    (patch: Partial<LeadsQuery>) => {
      const next: LeadsQuery = {
        ...query,
        search: searchInput.trim(),
        ...patch,
      };
      if (patch.page === undefined) next.page = 1;
      if (patch.pageSize !== undefined) next.page = 1;
      pushQuery(next);
    },
    [pushQuery, query, searchInput],
  );

  const handleClearFilters = useCallback(() => {
    setSearchInput("");
    pushQuery({
      ...query,
      search: "",
      campaign: "",
      qrCodeId: "",
      score: "",
      status: "",
      from: "",
      to: "",
      page: 1,
    });
  }, [pushQuery, query]);

  const handleRefresh = useCallback(() => {
    setReloadToken((value) => value + 1);
  }, []);

  const handleLivePillClick = useCallback(() => {
    reconnect();
    setReloadToken((value) => value + 1);
  }, [reconnect]);

  const handleLiveLead = useCallback(
    (lead: LeadDTO) => {
      if (!leadMatchesQuery(lead, query)) return;

      setResult((previous) => {
        if (!previous || previous.key !== requestKey) return previous;
        const duplicate = previous.leads.some(
          (item) =>
            item.id === lead.id || item.clientUuid === lead.clientUuid,
        );
        if (duplicate) return previous;

        const total = previous.pagination.total + 1;
        const leads =
          query.page === 1
            ? mergeLeadLists([lead], previous.leads).slice(
                0,
                previous.pagination.pageSize,
              )
            : previous.leads;
        return {
          ...previous,
          leads,
          pagination: {
            ...previous.pagination,
            total,
            totalPages: Math.ceil(total / previous.pagination.pageSize),
          },
        };
      });

      setFlashingIds((previous) => {
        const next = new Set(previous);
        next.add(lead.id);
        return next;
      });
      const existing = flashTimersRef.current.get(lead.id);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => {
        setFlashingIds((previous) => {
          if (!previous.has(lead.id)) return previous;
          const next = new Set(previous);
          next.delete(lead.id);
          return next;
        });
        flashTimersRef.current.delete(lead.id);
      }, FLASH_DURATION_MS);
      flashTimersRef.current.set(lead.id, timer);
    },
    [query, requestKey],
  );

  useLeadStream(handleLiveLead);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (query.search) count += 1;
    if (query.campaign) count += 1;
    if (query.qrCodeId) count += 1;
    if (query.score) count += 1;
    if (query.status) count += 1;
    if (query.from) count += 1;
    if (query.to) count += 1;
    return count;
  }, [query]);

  const activeError =
    leadsError && leadsError.key === requestKey ? leadsError.message : null;
  const pending =
    result?.key !== requestKey && leadsError?.key !== requestKey;
  const initialLoading = result === null && pending;

  const columns = useMemo<DataTableColumn<LeadDTO>[]>(
    () => [
      {
        key: "lead",
        header: "Lead",
        render: (lead) => {
          const name = getLeadName(lead.data);
          const email = getLeadEmail(lead.data);
          const hasName = name !== "Unnamed lead";
          return (
            <div className="flex min-w-[210px] items-center gap-3">
              <Avatar
                name={hasName ? name : null}
                email={email || null}
                src={leadAvatarUrl(hasName ? name : null, email || null)}
                shape="circle"
              />
              <div className="min-w-0">
                <div
                  className="truncate text-[13.5px] leading-[19px] font-semibold text-[var(--text)]"
                  title={name}
                >
                  {name}
                </div>
                {email ? (
                  <div
                    className="mt-0.5 truncate text-[12px] leading-[17px] text-[var(--text-faint)]"
                    title={email}
                  >
                    {email}
                  </div>
                ) : null}
              </div>
            </div>
          );
        },
      },
      {
        key: "campaign",
        header: "Campaign",
        render: (lead) => (
          <div className="max-w-[210px] min-w-0">
            <span
              className="block truncate text-[13px] font-medium text-[var(--text-muted)]"
              title={lead.campaignName}
            >
              {lead.campaignName || "—"}
            </span>
            <span
              className="leads-source-line"
              title={
                lead.qrCodeId
                  ? lead.qrLabel ?? "QR code"
                  : "Direct form or pre-feature submission"
              }
            >
              {lead.qrCodeId ? (
                <>
                  <span className="leads-source-dot" aria-hidden="true" />
                  QR · {lead.qrLabel ?? "QR code"}
                </>
              ) : (
                "Direct"
              )}
            </span>
          </div>
        ),
      },
      {
        key: "program",
        header: "Program / course",
        render: (lead) => {
          const { primary, secondary } = getLeadProgram(lead.data);
          if (!primary) {
            return <span className="text-[var(--text-faint)]">—</span>;
          }
          return (
            <div className="min-w-[150px] max-w-[220px]">
              <span
                className="block truncate text-[13px] font-medium text-[var(--text)]"
                title={primary}
              >
                {primary}
              </span>
              {secondary ? (
                <span
                  className="mt-0.5 block truncate text-[12px] leading-[17px] text-[var(--text-faint)]"
                  title={secondary}
                >
                  {secondary}
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        key: "score",
        header: "Score",
        render: (lead) => <ScoreBadge score={lead.score} />,
      },
      {
        key: "status",
        header: "Status",
        render: (lead) => <StatusPill status={lead.status} />,
      },
      {
        key: "created",
        header: "Created",
        render: (lead) => (
          <time
            dateTime={lead.createdAt}
            title={formatDateTime(lead.createdAt)}
            className="whitespace-nowrap text-[12.5px] leading-[18px] font-medium text-[var(--text-muted)] tabular"
          >
            {formatDateTime(lead.createdAt)}
          </time>
        ),
      },
    ],
    [],
  );

  if (initialLoading) {
    return <LeadsSkeleton />;
  }

  const selectedCampaign = selectedLead
    ? campaigns?.find((campaign) => campaign.id === selectedLead.campaignId)
    : undefined;

  const filtersActive = hasActiveLeadFilters(query);
  const total = result?.pagination.total ?? 0;
  const displayedQrLabel =
    qrLabel ??
    result?.leads.find((lead) => lead.qrCodeId === query.qrCodeId)?.qrLabel ??
    null;

  const emptyState = filtersActive ? (
    <EmptyState
      icon={SearchX}
      title="No leads match these filters"
      description="Try adjusting your search or clearing one of the active filters."
      className="py-4"
    >
      <Button
        variant="glass"
        size="sm"
        onClick={handleClearFilters}
        icon={<X size={15} aria-hidden="true" />}
      >
        Clear filters
      </Button>
    </EmptyState>
  ) : (
    <EmptyState
      icon={Users}
      title="No leads yet"
      description="When someone submits a campaign form or scans its QR code, their lead appears here in real time."
      className="py-4"
    >
      <Link
        href="/dashboard/campaigns#create-campaign"
        className={buttonVariants({ variant: "glass", size: "sm" })}
      >
        Create a campaign
      </Link>
    </EmptyState>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        overline="LEADS"
        title="Leads"
        meta={<LivePill status={status} onClick={handleLivePillClick} />}
        subtitle="Search, filter and review every lead captured at your events."
        actions={
          <Button
            variant="glass"
            disabled={pending}
            onClick={handleRefresh}
            icon={<RefreshCw size={16} strokeWidth={2} aria-hidden="true" />}
          >
            Refresh
          </Button>
        }
      />

      {activeError ? (
        <div
          role="alert"
          className="glass error-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className="kpi-icon chip-rose" aria-hidden="true">
              <TriangleAlert size={20} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] leading-[20px] font-bold text-[var(--text)]">
                {result ? "Could not refresh leads" : "Could not load leads"}
              </p>
              <p className="mt-1 break-words text-[13px] leading-[19px] text-[var(--text-muted)]">
                {activeError}
              </p>
            </div>
          </div>
          <Button
            variant="glass"
            className="shrink-0 self-start sm:self-auto"
            onClick={handleRefresh}
            icon={<RefreshCw size={16} strokeWidth={2} aria-hidden="true" />}
          >
            Try again
          </Button>
        </div>
      ) : null}

      {campaignsError ? (
        <div
          role="status"
          className="glass-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[12.5px] leading-[18px] font-medium text-[var(--text-muted)]"
        >
          <span>{campaignsError}</span>
          <Button variant="ghost" size="sm" onClick={handleRefresh}>
            Retry
          </Button>
        </div>
      ) : null}

      {result ? (
        <GlassCard padding="none" className="overflow-hidden">
          <LeadsFilters
            query={query}
            campaigns={campaigns}
            qrLabel={displayedQrLabel}
            searchInput={searchInput}
            pending={pending}
            activeFilterCount={activeFilterCount}
            onSearchChange={setSearchInput}
            onFilterChange={handleFilterChange}
            onClear={handleClearFilters}
          />

          <div className="border-t border-white/[0.06]">
            <DataTable<LeadDTO>
              className="leads-table"
              columns={columns}
              rows={result.leads}
              getRowId={(lead) => lead.id}
              ariaLabel="Leads"
              loading={pending}
              empty={emptyState}
              onRowClick={setSelectedLead}
              getRowClassName={(lead) =>
                flashingIds.has(lead.id) ? "lead-row-flash" : undefined
              }
              page={query.page}
              pageSize={query.pageSize ?? DEFAULT_PAGE_SIZE}
              total={total}
              onPageChange={(page) => handleFilterChange({ page })}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              onPageSizeChange={(pageSize) =>
                handleFilterChange({
                  pageSize: pageSize as LeadsQuery["pageSize"],
                })
              }
            />
          </div>
        </GlassCard>
      ) : null}

      <LeadDrawer
        lead={selectedLead}
        campaign={selectedCampaign}
        onClose={() => setSelectedLead(null)}
      />
    </div>
  );
}
