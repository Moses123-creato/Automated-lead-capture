import type { LeadDTO, LeadQueryParams, LeadScore } from "./api";
import { addLocalDays, startOfLocalDay, STATUS_ORDER, type StatusKey } from "./overview";

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZE_OPTIONS)[number];
export const DEFAULT_PAGE_SIZE: PageSize = 25;

export const SCORE_FILTER_OPTIONS: LeadScore[] = ["hot", "warm", "cold"];

export interface LeadsQuery {
  page: number;
  pageSize: PageSize;
  search: string;
  campaign: string;
  qrCodeId: string;
  score: "" | LeadScore;
  status: "" | StatusKey;
  from: string;
  to: string;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function localDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime());
}

/**
 * The backend accepts YYYY-MM-DD or ISO datetimes. Overview links also use
 * `today` / `yesterday`, which are resolved here against the local calendar.
 */
export function normalizeLeadsDate(
  value: string | null | undefined,
  now: Date = new Date(),
): string {
  const raw = (value ?? "").trim();
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (lower === "today") return localDateKey(startOfLocalDay(now));
  if (lower === "yesterday") {
    return localDateKey(addLocalDays(startOfLocalDay(now), -1));
  }
  const candidate = raw.slice(0, 10);
  return isValidDateKey(candidate) ? candidate : "";
}

function parsePageSize(value: string | null): PageSize {
  const parsed = Number(value);
  return (PAGE_SIZE_OPTIONS as readonly number[]).includes(parsed)
    ? (parsed as PageSize)
    : DEFAULT_PAGE_SIZE;
}

export function parseLeadsQuery(
  params: URLSearchParams,
  now: Date = new Date(),
): LeadsQuery {
  const rawPage = Number(params.get("page") ?? "");
  const page =
    Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const rawCampaign = (params.get("campaign") ?? "").trim();
  const rawQrCodeId = (params.get("qrCodeId") ?? "").trim();
  const rawScore = (params.get("score") ?? "").trim().toLowerCase();
  const rawStatus = (params.get("status") ?? "").trim().toLowerCase();
  const score: "" | LeadScore =
    rawScore === "hot" || rawScore === "warm" || rawScore === "cold"
      ? rawScore
      : "";
  const status: "" | StatusKey = (STATUS_ORDER as readonly string[]).includes(
    rawStatus,
  )
    ? (rawStatus as StatusKey)
    : "";

  return {
    page,
    pageSize: parsePageSize(params.get("pageSize")),
    search: (params.get("search") ?? "").trim().slice(0, 200),
    campaign: UUID_RE.test(rawCampaign) ? rawCampaign : "",
    qrCodeId: UUID_RE.test(rawQrCodeId) ? rawQrCodeId : "",
    score,
    status,
    from: normalizeLeadsDate(params.get("from"), now),
    to: normalizeLeadsDate(params.get("to"), now),
  };
}

export function serializeLeadsQuery(query: LeadsQuery): string {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.campaign) params.set("campaign", query.campaign);
  if (query.qrCodeId) params.set("qrCodeId", query.qrCodeId);
  if (query.score) params.set("score", query.score);
  if (query.status) params.set("status", query.status);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.page > 1) params.set("page", String(query.page));
  if (query.pageSize !== DEFAULT_PAGE_SIZE) {
    params.set("pageSize", String(query.pageSize));
  }
  return params.toString();
}

export function leadsQueryKey(query: LeadsQuery): string {
  return JSON.stringify([
    query.page,
    query.pageSize,
    query.search,
    query.campaign,
    query.qrCodeId,
    query.score,
    query.status,
    query.from,
    query.to,
  ]);
}

export function toLeadQueryParams(query: LeadsQuery): LeadQueryParams {
  return {
    page: query.page,
    pageSize: query.pageSize,
    search: query.search || undefined,
    campaign: query.campaign || undefined,
    qrCodeId: query.qrCodeId || undefined,
    score: query.score || undefined,
    status: query.status || undefined,
    from: query.from || undefined,
    to: query.to || undefined,
  };
}

export function hasActiveLeadFilters(query: LeadsQuery): boolean {
  return Boolean(
    query.search ||
      query.campaign ||
      query.qrCodeId ||
      query.score ||
      query.status ||
      query.from ||
      query.to,
  );
}

/** Mirrors the backend filters so live socket arrivals respect the current view. */
export function leadMatchesQuery(lead: LeadDTO, query: LeadsQuery): boolean {
  if (query.campaign && lead.campaignId !== query.campaign) return false;
  if (query.qrCodeId && lead.qrCodeId !== query.qrCodeId) return false;
  if (query.score && lead.score !== query.score) return false;
  if (query.status && lead.status !== query.status) return false;

  if (query.search) {
    const haystack = `${lead.campaignName} ${JSON.stringify(lead.data)}`.toLowerCase();
    if (!haystack.includes(query.search.toLowerCase())) return false;
  }

  const created = Date.parse(lead.createdAt);
  if (!Number.isFinite(created)) return false;
  if (query.from) {
    const fromTime = Date.parse(`${query.from}T00:00:00.000Z`);
    if (Number.isFinite(fromTime) && created < fromTime) return false;
  }
  if (query.to) {
    const toTime = Date.parse(`${query.to}T23:59:59.999Z`);
    if (Number.isFinite(toTime) && created > toTime) return false;
  }
  return true;
}
