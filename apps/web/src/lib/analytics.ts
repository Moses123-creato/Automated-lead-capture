import type { CampaignDTO, LeadDTO } from "./api";
import { formatDayLabel, titleCaseStatus } from "./format";
import {
  SCORE_LABELS,
  SCORE_ORDER,
  STATUS_LABELS,
  STATUS_ORDER,
  addLocalDays,
  startOfLocalDay,
  type FlowPoint,
  type ScoreKey,
  type ScoreSlice,
  type StatusKey,
  type StatusRow,
  type TopCampaign,
} from "./overview";

export const ANALYTICS_RANGE_KEYS = [
  "month",
  "year",
  "last12",
  "all",
  "custom",
] as const;
export type AnalyticsRangeKey = (typeof ANALYTICS_RANGE_KEYS)[number];

export const ANALYTICS_GRANULARITY_KEYS = [
  "monthly",
  "yearly",
  "daily",
] as const;
export type AnalyticsGranularity =
  (typeof ANALYTICS_GRANULARITY_KEYS)[number];

export interface AnalyticsQuery {
  range: AnalyticsRangeKey;
  from: string;
  to: string;
  campaign: string;
  granularity: AnalyticsGranularity;
}

export const DEFAULT_ANALYTICS_QUERY: AnalyticsQuery = {
  range: "all",
  from: "",
  to: "",
  campaign: "",
  granularity: "monthly",
};

export const ANALYTICS_QUERY_PARAMS = [
  "range",
  "from",
  "to",
  "campaign",
  "granularity",
] as const;

export const ANALYTICS_RANGE_LABELS: Record<AnalyticsRangeKey, string> = {
  month: "This month",
  year: "This year",
  last12: "Last 12 months",
  all: "All time",
  custom: "Custom range",
};

export const CUSTOM_RANGE_ERRORS = {
  missing: "Choose a start and end date",
  order: "Start date must be on or before end date",
} as const;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const longDateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const longMonthFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
});

export interface SearchParamsReader {
  get(name: string): string | null;
}

export function isValidAnalyticsDateKey(value: string): boolean {
  if (!DATE_KEY_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(2000, 0, 1);
  date.setFullYear(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function localDateFromKey(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(2000, 0, 1);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function localAnalyticsDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function localMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function parseAnalyticsQuery(
  reader: SearchParamsReader,
): AnalyticsQuery {
  const rawRange = reader.get("range");
  const range = ANALYTICS_RANGE_KEYS.includes(
    rawRange as AnalyticsRangeKey,
  )
    ? (rawRange as AnalyticsRangeKey)
    : "all";

  const rawGranularity = reader.get("granularity");
  const granularity = ANALYTICS_GRANULARITY_KEYS.includes(
    rawGranularity as AnalyticsGranularity,
  )
    ? (rawGranularity as AnalyticsGranularity)
    : "monthly";

  const rawCampaign = reader.get("campaign");
  const campaign =
    rawCampaign && UUID_RE.test(rawCampaign) ? rawCampaign : "";

  let from = "";
  let to = "";
  if (range === "custom") {
    const rawFrom = reader.get("from") ?? "";
    const rawTo = reader.get("to") ?? "";
    from = isValidAnalyticsDateKey(rawFrom) ? rawFrom : "";
    to = isValidAnalyticsDateKey(rawTo) ? rawTo : "";
  }

  return { range, from, to, campaign, granularity };
}

export function serializeAnalyticsQuery(query: AnalyticsQuery): string {
  const params = new URLSearchParams();

  if (query.range !== "all") {
    params.set("range", query.range);
  }

  if (query.range === "custom") {
    if (query.from && isValidAnalyticsDateKey(query.from)) {
      params.set("from", query.from);
    }
    if (query.to && isValidAnalyticsDateKey(query.to)) {
      params.set("to", query.to);
    }
  }

  if (query.campaign && UUID_RE.test(query.campaign)) {
    params.set("campaign", query.campaign);
  }

  if (query.granularity !== "monthly") {
    params.set("granularity", query.granularity);
  }

  return params.toString();
}

export function analyticsQueryKey(query: AnalyticsQuery): string {
  return [
    query.range,
    query.from,
    query.to,
    query.campaign,
    query.granularity,
  ].join("|");
}

export function analyticsQueryEquals(
  a: AnalyticsQuery,
  b: AnalyticsQuery,
): boolean {
  return (
    a.range === b.range &&
    a.from === b.from &&
    a.to === b.to &&
    a.campaign === b.campaign &&
    a.granularity === b.granularity
  );
}

export function hasActiveAnalyticsFilters(query: AnalyticsQuery): boolean {
  return query.range !== "all" || query.campaign !== "";
}

export interface ResolvedAnalyticsRange {
  start: Date | null;
  end: Date | null;
  effectiveRange: AnalyticsRangeKey;
  customError: string | null;
}

export function resolveAnalyticsRange(
  query: AnalyticsQuery,
  now: Date = new Date(),
): ResolvedAnalyticsRange {
  const year = now.getFullYear();
  const month = now.getMonth();

  switch (query.range) {
    case "month":
      return {
        start: new Date(year, month, 1),
        end: new Date(year, month + 1, 1),
        effectiveRange: "month",
        customError: null,
      };
    case "year":
      return {
        start: new Date(year, 0, 1),
        end: new Date(year + 1, 0, 1),
        effectiveRange: "year",
        customError: null,
      };
    case "last12":
      return {
        start: new Date(year, month - 11, 1),
        end: new Date(year, month + 1, 1),
        effectiveRange: "last12",
        customError: null,
      };
    case "custom": {
      const fromValid = isValidAnalyticsDateKey(query.from);
      const toValid = isValidAnalyticsDateKey(query.to);
      if (!fromValid || !toValid) {
        return {
          start: null,
          end: null,
          effectiveRange: "all",
          customError: CUSTOM_RANGE_ERRORS.missing,
        };
      }
      const from = localDateFromKey(query.from);
      const to = localDateFromKey(query.to);
      if (from.getTime() > to.getTime()) {
        return {
          start: null,
          end: null,
          effectiveRange: "all",
          customError: CUSTOM_RANGE_ERRORS.order,
        };
      }
      const end = new Date(
        to.getFullYear(),
        to.getMonth(),
        to.getDate() + 1,
      );
      return {
        start: from,
        end,
        effectiveRange: "custom",
        customError: null,
      };
    }
    case "all":
    default:
      return {
        start: null,
        end: null,
        effectiveRange: "all",
        customError: null,
      };
  }
}

export function analyticsRangeLabel(
  resolved: ResolvedAnalyticsRange,
): string {
  return ANALYTICS_RANGE_LABELS[resolved.effectiveRange];
}

function parseLeadDate(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isDateWithin(
  date: Date | null,
  start: Date | null,
  end: Date | null,
): boolean {
  if (!date) return false;
  const time = date.getTime();
  if (start && time < start.getTime()) return false;
  if (end && time >= end.getTime()) return false;
  return true;
}

export function isLeadInRange(
  lead: LeadDTO,
  resolved: ResolvedAnalyticsRange,
): boolean {
  return isDateWithin(
    parseLeadDate(lead.createdAt),
    resolved.start,
    resolved.end,
  );
}

export function isCampaignInRange(
  campaign: CampaignDTO,
  resolved: ResolvedAnalyticsRange,
): boolean {
  return isDateWithin(
    parseLeadDate(campaign.createdAt),
    resolved.start,
    resolved.end,
  );
}

function safeShare(value: number, total: number): number {
  return total > 0 ? value / total : 0;
}

export function normalizeLeadStatus(status: unknown): string {
  return typeof status === "string" ? status.trim().toLowerCase() : "";
}

export interface AnalyticsKpis {
  totalLeads: number;
  leadsThisMonth: number;
  leadsThisYear: number;
  campaignsInScope: number;
  campaignsCreatedInRange: number;
  avgLeadsPerCampaign: number | null;
  hotLeads: number;
  hotShare: number | null;
  convertedLeads: number;
  conversionRate: number | null;
}

export function computeAnalyticsKpis(
  campaigns: CampaignDTO[],
  leads: LeadDTO[],
  query: AnalyticsQuery,
  resolved: ResolvedAnalyticsRange,
  now: Date = new Date(),
): AnalyticsKpis {
  const scopedLeads = query.campaign
    ? leads.filter((lead) => lead.campaignId === query.campaign)
    : leads;
  const rangeLeads = scopedLeads.filter((lead) =>
    isLeadInRange(lead, resolved),
  );

  const year = now.getFullYear();
  const month = now.getMonth();
  const monthStart = new Date(year, month, 1);
  const monthEnd = new Date(year, month + 1, 1);
  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year + 1, 0, 1);

  const leadsThisMonth = scopedLeads.filter((lead) =>
    isDateWithin(parseLeadDate(lead.createdAt), monthStart, monthEnd),
  ).length;
  const leadsThisYear = scopedLeads.filter((lead) =>
    isDateWithin(parseLeadDate(lead.createdAt), yearStart, yearEnd),
  ).length;

  const scopedCampaigns = query.campaign
    ? campaigns.filter((campaign) => campaign.id === query.campaign)
    : campaigns;
  const campaignsInScope = scopedCampaigns.length;
  const campaignsCreatedInRange = scopedCampaigns.filter((campaign) =>
    isCampaignInRange(campaign, resolved),
  ).length;

  const totalLeads = rangeLeads.length;
  const hotLeads = rangeLeads.filter((lead) => lead.score === "hot").length;
  const convertedLeads = rangeLeads.filter(
    (lead) => normalizeLeadStatus(lead.status) === "converted",
  ).length;

  return {
    totalLeads,
    leadsThisMonth,
    leadsThisYear,
    campaignsInScope,
    campaignsCreatedInRange,
    avgLeadsPerCampaign:
      campaignsInScope > 0 ? totalLeads / campaignsInScope : null,
    hotLeads,
    hotShare: totalLeads > 0 ? hotLeads / totalLeads : null,
    convertedLeads,
    conversionRate:
      totalLeads > 0 ? convertedLeads / totalLeads : null,
  };
}

export function buildCampaignPerformance(
  campaigns: CampaignDTO[],
  leads: LeadDTO[],
  campaignId: string,
  resolved: ResolvedAnalyticsRange,
): TopCampaign[] {
  const rangeLeads = (
    campaignId
      ? leads.filter((lead) => lead.campaignId === campaignId)
      : leads
  ).filter((lead) => isLeadInRange(lead, resolved));

  if (rangeLeads.length === 0) return [];

  const counts = new Map<string, number>();
  for (const lead of rangeLeads) {
    counts.set(lead.campaignId, (counts.get(lead.campaignId) ?? 0) + 1);
  }

  const scopedCampaigns = campaignId
    ? campaigns.filter((campaign) => campaign.id === campaignId)
    : campaigns;

  return scopedCampaigns
    .map((campaign) => ({
      id: campaign.id,
      name: campaign.name,
      count: counts.get(campaign.id) ?? 0,
    }))
    .filter((row) => row.count > 0)
    .sort(
      (a, b) =>
        b.count - a.count || a.name.localeCompare(b.name, "en"),
    )
    .map((row, index) => ({
      ...row,
      share: safeShare(row.count, rangeLeads.length),
      rank: String(index + 1).padStart(2, "0"),
    }));
}

export interface AnalyticsSeriesPoint {
  label: string;
  value: number;
}

export interface CampaignCreationSeries {
  points: AnalyticsSeriesPoint[];
  total: number;
}

type CreationBucketMode = "daily" | "monthly" | "yearly";

interface CreationBucket {
  key: string;
  label: string;
}

function calendarDaySpan(start: Date, end: Date): number {
  const startUtc = Date.UTC(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
  );
  const endUtc = Date.UTC(
    end.getFullYear(),
    end.getMonth(),
    end.getDate(),
  );
  return Math.round((endUtc - startUtc) / 86_400_000);
}

function chooseCreationBucketMode(
  resolved: ResolvedAnalyticsRange,
): CreationBucketMode {
  // Deterministic bucketing rule: <=31 days -> daily; <=366 days -> monthly;
  // All time or longer -> yearly.
  if (!resolved.start || !resolved.end) return "yearly";
  const days = calendarDaySpan(resolved.start, resolved.end);
  if (days <= 31) return "daily";
  if (days <= 366) return "monthly";
  return "yearly";
}

function creationBucketKeyFor(
  date: Date,
  mode: CreationBucketMode,
): string {
  if (mode === "daily") return localAnalyticsDateKey(date);
  if (mode === "monthly") return localMonthKey(date);
  return String(date.getFullYear());
}

function buildCreationBuckets(
  mode: CreationBucketMode,
  resolved: ResolvedAnalyticsRange,
  createdDates: Date[],
  now: Date,
): CreationBucket[] {
  const buckets: CreationBucket[] = [];

  if (resolved.start && resolved.end) {
    if (mode === "daily") {
      const cursor = startOfLocalDay(resolved.start);
      const end = startOfLocalDay(resolved.end);
      while (cursor.getTime() < end.getTime()) {
        buckets.push({
          key: localAnalyticsDateKey(cursor),
          label: formatDayLabel(cursor),
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      return buckets;
    }

    if (mode === "monthly") {
      const lastDay = new Date(
        resolved.end.getFullYear(),
        resolved.end.getMonth(),
        resolved.end.getDate() - 1,
      );
      const cursor = new Date(
        resolved.start.getFullYear(),
        resolved.start.getMonth(),
        1,
      );
      while (cursor.getTime() <= lastDay.getTime()) {
        buckets.push({
          key: localMonthKey(cursor),
          label: `${MONTHS_SHORT[cursor.getMonth()]} ${String(
            cursor.getFullYear(),
          ).slice(-2)}`,
        });
        cursor.setMonth(cursor.getMonth() + 1);
      }
      return buckets;
    }

    const lastDay = new Date(
      resolved.end.getFullYear(),
      resolved.end.getMonth(),
      resolved.end.getDate() - 1,
    );
    for (
      let year = resolved.start.getFullYear();
      year <= lastDay.getFullYear();
      year += 1
    ) {
      buckets.push({ key: String(year), label: String(year) });
    }
    return buckets;
  }

  if (createdDates.length === 0) return buckets;
  const years = createdDates.map((date) => date.getFullYear());
  const startYear = Math.min(...years);
  const endYear = Math.max(now.getFullYear(), ...years);
  for (let year = startYear; year <= endYear; year += 1) {
    buckets.push({ key: String(year), label: String(year) });
  }
  return buckets;
}

export function buildCampaignCreationSeries(
  campaigns: CampaignDTO[],
  campaignId: string,
  resolved: ResolvedAnalyticsRange,
  now: Date = new Date(),
): CampaignCreationSeries {
  const scopedCampaigns = campaignId
    ? campaigns.filter((campaign) => campaign.id === campaignId)
    : campaigns;
  const createdInRange = scopedCampaigns.filter((campaign) =>
    isCampaignInRange(campaign, resolved),
  );

  if (createdInRange.length === 0) {
    return { points: [], total: 0 };
  }

  const mode = chooseCreationBucketMode(resolved);
  const createdDates = createdInRange
    .map((campaign) => parseLeadDate(campaign.createdAt))
    .filter((date): date is Date => date !== null);
  const buckets = buildCreationBuckets(
    mode,
    resolved,
    createdDates,
    now,
  );
  const counts = new Map<string, number>();
  for (const date of createdDates) {
    const key = creationBucketKeyFor(date, mode);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return {
    points: buckets.map((bucket) => ({
      label: bucket.label,
      value: counts.get(bucket.key) ?? 0,
    })),
    total: createdInRange.length,
  };
}

export interface LeadFlowSeries {
  points: FlowPoint[];
  total: number;
  windowLabel: string;
}

export function buildLeadFlowSeries(
  leads: LeadDTO[],
  granularity: AnalyticsGranularity,
  now: Date = new Date(),
): LeadFlowSeries {
  const dates = leads
    .map((lead) => parseLeadDate(lead.createdAt))
    .filter((date): date is Date => date !== null);

  if (granularity === "monthly") {
    const counts = new Map<string, number>();
    for (const date of dates) {
      const key = localMonthKey(date);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const firstMonth = new Date(
      now.getFullYear(),
      now.getMonth() - 11,
      1,
    );
    const points: FlowPoint[] = [];
    for (let index = 0; index < 12; index += 1) {
      const monthStart = new Date(
        firstMonth.getFullYear(),
        firstMonth.getMonth() + index,
        1,
      );
      const key = localMonthKey(monthStart);
      points.push({
        key,
        label: `${MONTHS_SHORT[monthStart.getMonth()]} ${String(
          monthStart.getFullYear(),
        ).slice(-2)}`,
        fullLabel: longMonthFormatter.format(monthStart),
        leads: counts.get(key) ?? 0,
      });
    }
    return {
      points,
      total: points.reduce((sum, point) => sum + point.leads, 0),
      windowLabel: "Last 12 months",
    };
  }

  if (granularity === "daily") {
    const counts = new Map<string, number>();
    for (const date of dates) {
      const key = localAnalyticsDateKey(date);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const today = startOfLocalDay(now);
    const firstDay = addLocalDays(today, -29);
    const points: FlowPoint[] = [];
    for (let index = 0; index < 30; index += 1) {
      const day = addLocalDays(firstDay, index);
      const key = localAnalyticsDateKey(day);
      points.push({
        key,
        label: formatDayLabel(day),
        fullLabel: longDateFormatter.format(day),
        leads: counts.get(key) ?? 0,
      });
    }
    return {
      points,
      total: points.reduce((sum, point) => sum + point.leads, 0),
      windowLabel: "Last 30 days",
    };
  }

  if (dates.length === 0) {
    return { points: [], total: 0, windowLabel: "All years" };
  }

  const counts = new Map<number, number>();
  let earliest = dates[0].getFullYear();
  let latest = earliest;
  for (const date of dates) {
    const year = date.getFullYear();
    earliest = Math.min(earliest, year);
    latest = Math.max(latest, year);
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  const lastYear = Math.max(now.getFullYear(), latest);
  const points: FlowPoint[] = [];
  for (let year = earliest; year <= lastYear; year += 1) {
    points.push({
      key: String(year),
      label: String(year),
      fullLabel: String(year),
      leads: counts.get(year) ?? 0,
    });
  }
  return {
    points,
    total: points.reduce((sum, point) => sum + point.leads, 0),
    windowLabel: "All years",
  };
}

export function buildScoreSlices(leads: LeadDTO[]): ScoreSlice[] {
  const counts: Record<ScoreKey, number> = {
    hot: 0,
    warm: 0,
    cold: 0,
    unscored: 0,
  };
  for (const lead of leads) {
    const key: ScoreKey =
      lead.score === "hot" ||
      lead.score === "warm" ||
      lead.score === "cold"
        ? lead.score
        : "unscored";
    counts[key] += 1;
  }
  return SCORE_ORDER.map((key) => ({
    key,
    label: SCORE_LABELS[key],
    value: counts[key],
    share: safeShare(counts[key], leads.length),
  }));
}

export function buildStatusRows(leads: LeadDTO[]): StatusRow[] {
  const counts = new Map<string, number>();
  for (const lead of leads) {
    const key = normalizeLeadStatus(lead.status) || "unknown";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const extras = [...counts.keys()]
    .filter(
      (key) => !(STATUS_ORDER as readonly string[]).includes(key),
    )
    .sort(
      (a, b) =>
        (counts.get(b) ?? 0) - (counts.get(a) ?? 0) ||
        a.localeCompare(b),
    );

  return [...STATUS_ORDER, ...extras].map((key) => {
    const value = counts.get(key) ?? 0;
    const label =
      (STATUS_LABELS as Record<string, string>)[key] ??
      titleCaseStatus(key);
    return {
      key: key as StatusKey,
      label,
      value,
      share: safeShare(value, leads.length),
    };
  });
}

export const PROFILE_DIMENSIONS = [
  { key: "country", title: "Top countries", limit: 6 },
  { key: "courseOfStudy", title: "Top courses of study", limit: 6 },
  { key: "program", title: "Programs", limit: null },
  { key: "levelOfEducation", title: "Education levels", limit: null },
] as const;

export type ProfileDimensionKey =
  (typeof PROFILE_DIMENSIONS)[number]["key"];

export interface ProfileBreakdownItemData {
  key: string;
  label: string;
  value: number;
  share: number;
}

export interface ProfileBreakdown {
  key: ProfileDimensionKey;
  title: string;
  total: number;
  items: ProfileBreakdownItemData[];
}

function readProfileValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function buildProfileBreakdowns(
  leads: LeadDTO[],
): ProfileBreakdown[] {
  return PROFILE_DIMENSIONS.map((dimension) => {
    const groups = new Map<string, { label: string; count: number }>();
    let total = 0;

    for (const lead of leads) {
      const raw = readProfileValue(lead.data?.[dimension.key]);
      if (!raw) continue;
      total += 1;
      const normalized = raw.toLowerCase();
      const existing = groups.get(normalized);
      if (existing) {
        existing.count += 1;
      } else {
        groups.set(normalized, { label: raw, count: 1 });
      }
    }

    if (total === 0) {
      return { key: dimension.key, title: dimension.title, total: 0, items: [] };
    }

    const sorted = [...groups.entries()]
      .map(([key, group]) => ({
        key,
        label: group.label,
        value: group.count,
      }))
      .sort(
        (a, b) =>
          b.value - a.value ||
          a.label.localeCompare(b.label, "en", {
            sensitivity: "base",
          }),
      );

    let items: ProfileBreakdownItemData[] = sorted.map((item) => ({
      ...item,
      share: safeShare(item.value, total),
    }));

    if (dimension.limit && items.length > dimension.limit) {
      const top = items.slice(0, dimension.limit);
      const rest = items.slice(dimension.limit);
      const otherValue = rest.reduce((sum, item) => sum + item.value, 0);
      items = [
        ...top,
        {
          key: "__other",
          label: "Other",
          value: otherValue,
          share: safeShare(otherValue, total),
        },
      ];
    }

    return {
      key: dimension.key,
      title: dimension.title,
      total,
      items,
    };
  });
}

const WEEKDAY_LABELS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

export function buildWeekdayArrival(
  leads: LeadDTO[],
): AnalyticsSeriesPoint[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const lead of leads) {
    const date = parseLeadDate(lead.createdAt);
    if (!date) continue;
    const index = (date.getDay() + 6) % 7;
    counts[index] += 1;
  }
  return WEEKDAY_LABELS.map((label, index) => ({
    label,
    value: counts[index],
  }));
}

export function buildHourlyArrival(
  leads: LeadDTO[],
): AnalyticsSeriesPoint[] {
  const counts = new Array<number>(24).fill(0);
  for (const lead of leads) {
    const date = parseLeadDate(lead.createdAt);
    if (!date) continue;
    counts[date.getHours()] += 1;
  }
  return counts.map((value, hour) => ({
    label: String(hour).padStart(2, "0"),
    value,
  }));
}

export function findBusiestHour(
  points: AnalyticsSeriesPoint[],
): AnalyticsSeriesPoint | null {
  let best: AnalyticsSeriesPoint | null = null;
  for (const point of points) {
    if (point.value <= 0) continue;
    if (!best || point.value > best.value) {
      best = point;
    }
  }
  return best;
}
