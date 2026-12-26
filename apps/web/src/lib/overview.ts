import type { CampaignDTO, LeadDTO, LeadScore } from "./api";
import { formatDayLabel } from "./format";

export const SCORE_ORDER = ["hot", "warm", "cold", "unscored"] as const;
export type ScoreKey = (typeof SCORE_ORDER)[number];

export const STATUS_ORDER = [
  "new",
  "contacted",
  "qualified",
  "converted",
  "archived",
] as const;
export type StatusKey = (typeof STATUS_ORDER)[number];

export const SCORE_LABELS: Record<ScoreKey, string> = {
  hot: "Hot",
  warm: "Warm",
  cold: "Cold",
  unscored: "Unscored",
};

export const STATUS_LABELS: Record<StatusKey, string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  converted: "Converted",
  archived: "Archived",
};

export type FlowRange = 7 | 14 | 30;

export interface FlowPoint {
  key: string;
  label: string;
  fullLabel: string;
  leads: number;
}

export interface FlowWindow {
  days: FlowRange;
  points: FlowPoint[];
  total: number;
  previousTotal: number;
  deltaPct: number | null;
}

export interface HourlyPoint {
  label: string;
  value: number;
}

export interface ScoreSlice {
  key: ScoreKey;
  label: string;
  value: number;
  share: number;
}

export interface StatusRow {
  key: StatusKey;
  label: string;
  value: number;
  share: number;
}

export interface TopCampaign {
  id: string;
  name: string;
  count: number;
  share: number;
  rank: string;
}

export interface OverviewData {
  totalLeads: number;
  leadsToday: number;
  leadsYesterday: number;
  todayDeltaPct: number | null;
  leadsThisWeek: number;
  hotLeads: number;
  hotShare: number;
  scoredCount: number;
  unscoredCount: number;
  allUnscored: boolean;
  converted: number;
  conversionRate: number;
  flows: Record<FlowRange, FlowWindow>;
  hourly: HourlyPoint[];
  hourlyTotal: number;
  busiestHour: HourlyPoint | null;
  scores: ScoreSlice[];
  statuses: StatusRow[];
  topCampaigns: TopCampaign[];
  topCampaignsEmpty: boolean;
  campaignCount: number;
}

const HOUR_MS = 60 * 60 * 1000;

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addLocalDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function hourLabel(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:00`;
}

function safeShare(value: number, total: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(total) || total <= 0) return 0;
  return value / total;
}

interface ParsedLead {
  lead: LeadDTO;
  time: number;
}

function buildFlow(
  days: FlowRange,
  parsed: ParsedLead[],
  todayStart: Date,
): FlowWindow {
  const windowEnd = addLocalDays(todayStart, 1);
  const windowStart = addLocalDays(todayStart, -(days - 1));
  const previousStart = addLocalDays(windowStart, -days);

  const buckets = new Map<string, FlowPoint>();
  const points: FlowPoint[] = [];
  for (let index = 0; index < days; index += 1) {
    const date = addLocalDays(windowStart, index);
    const point: FlowPoint = {
      key: dayKey(date),
      label: formatDayLabel(date),
      fullLabel: formatDayLabel(date),
      leads: 0,
    };
    points.push(point);
    buckets.set(point.key, point);
  }

  const startTime = windowStart.getTime();
  const endTime = windowEnd.getTime();
  const previousStartTime = previousStart.getTime();
  let previousTotal = 0;

  for (const item of parsed) {
    if (item.time >= startTime && item.time < endTime) {
      const key = dayKey(new Date(item.time));
      const bucket = buckets.get(key);
      if (bucket) bucket.leads += 1;
    } else if (item.time >= previousStartTime && item.time < startTime) {
      previousTotal += 1;
    }
  }

  const total = points.reduce((sum, point) => sum + point.leads, 0);
  return {
    days,
    points,
    total,
    previousTotal,
    deltaPct: previousTotal > 0 ? (total - previousTotal) / previousTotal : null,
  };
}

function buildHourly(parsed: ParsedLead[], now: Date): HourlyPoint[] {
  const endHour = new Date(now);
  endHour.setMinutes(0, 0, 0);
  const startHour = new Date(endHour.getTime() - 23 * HOUR_MS);

  const points: HourlyPoint[] = [];
  for (let index = 0; index < 24; index += 1) {
    const bucketStart = new Date(startHour.getTime() + index * HOUR_MS);
    points.push({ label: hourLabel(bucketStart), value: 0 });
  }

  for (const item of parsed) {
    const offset = Math.floor((item.time - startHour.getTime()) / HOUR_MS);
    if (offset >= 0 && offset < 24) {
      points[offset].value += 1;
    }
  }

  return points;
}

export function buildOverview(
  campaigns: CampaignDTO[],
  leads: LeadDTO[],
  now: Date = new Date(),
): OverviewData {
  const parsed: ParsedLead[] = [];
  for (const lead of leads) {
    const time = Date.parse(lead.createdAt);
    if (Number.isFinite(time)) parsed.push({ lead, time });
  }

  const totalLeads = leads.length;
  const todayStart = startOfLocalDay(now);
  const tomorrowStart = addLocalDays(todayStart, 1);
  const yesterdayStart = addLocalDays(todayStart, -1);
  const weekStart = addLocalDays(todayStart, -6);

  let leadsToday = 0;
  let leadsYesterday = 0;
  let leadsThisWeek = 0;
  let hotLeads = 0;
  let warmLeads = 0;
  let coldLeads = 0;
  let scoredCount = 0;
  let unscoredCount = 0;
  let converted = 0;

  const statusCounts: Record<StatusKey, number> = {
    new: 0,
    contacted: 0,
    qualified: 0,
    converted: 0,
    archived: 0,
  };

  for (const lead of leads) {
    const time = Date.parse(lead.createdAt);
    if (Number.isFinite(time)) {
      if (time >= todayStart.getTime() && time < tomorrowStart.getTime()) {
        leadsToday += 1;
      }
      if (time >= yesterdayStart.getTime() && time < todayStart.getTime()) {
        leadsYesterday += 1;
      }
      if (time >= weekStart.getTime() && time < tomorrowStart.getTime()) {
        leadsThisWeek += 1;
      }
    }

    const score = (lead.score ?? null) as LeadScore | null;
    if (score === "hot" || score === "warm" || score === "cold") {
      scoredCount += 1;
      if (score === "hot") hotLeads += 1;
      if (score === "warm") warmLeads += 1;
      if (score === "cold") coldLeads += 1;
    } else {
      unscoredCount += 1;
    }

    const status = lead.status.toLowerCase() as StatusKey;
    if (status in statusCounts) {
      statusCounts[status] += 1;
      if (status === "converted") converted += 1;
    }
  }

  const todayDeltaPct =
    leadsYesterday > 0 ? (leadsToday - leadsYesterday) / leadsYesterday : null;

  const hourly = buildHourly(parsed, now);
  const hourlyTotal = hourly.reduce((sum, point) => sum + point.value, 0);
  let busiestHour: HourlyPoint | null = null;
  for (const point of hourly) {
    if (point.value > 0 && (!busiestHour || point.value > busiestHour.value)) {
      busiestHour = point;
    }
  }

  const scoreCounts: Record<ScoreKey, number> = {
    hot: hotLeads,
    warm: warmLeads,
    cold: coldLeads,
    unscored: unscoredCount,
  };
  const scores: ScoreSlice[] = SCORE_ORDER.map((key) => ({
    key,
    label: SCORE_LABELS[key],
    value: scoreCounts[key],
    share: safeShare(scoreCounts[key], totalLeads),
  }));

  const statuses: StatusRow[] = STATUS_ORDER.map((key) => ({
    key,
    label: STATUS_LABELS[key],
    value: statusCounts[key],
    share: safeShare(statusCounts[key], totalLeads),
  }));

  const campaignCounts = new Map<string, number>();
  for (const lead of leads) {
    campaignCounts.set(lead.campaignId, (campaignCounts.get(lead.campaignId) ?? 0) + 1);
  }

  const ranked = campaigns
    .map((campaign, index) => ({
      campaign,
      count: campaignCounts.get(campaign.id) ?? 0,
      index,
    }))
    .sort((a, b) => b.count - a.count || a.index - b.index);

  const anyCampaignLeads = ranked.some((row) => row.count > 0);
  const topCampaigns: TopCampaign[] = (anyCampaignLeads
    ? ranked.filter((row) => row.count > 0)
    : ranked
  )
    .slice(0, 5)
    .map((row, index) => ({
      id: row.campaign.id,
      name: row.campaign.name,
      count: row.count,
      share: safeShare(row.count, totalLeads),
      rank: String(index + 1).padStart(2, "0"),
    }));

  return {
    totalLeads,
    leadsToday,
    leadsYesterday,
    todayDeltaPct,
    leadsThisWeek,
    hotLeads,
    hotShare: safeShare(hotLeads, totalLeads),
    scoredCount,
    unscoredCount,
    allUnscored: totalLeads > 0 && scoredCount === 0,
    converted,
    conversionRate: safeShare(converted, totalLeads),
    flows: {
      7: buildFlow(7, parsed, todayStart),
      14: buildFlow(14, parsed, todayStart),
      30: buildFlow(30, parsed, todayStart),
    },
    hourly,
    hourlyTotal,
    busiestHour,
    scores,
    statuses,
    topCampaigns,
    topCampaignsEmpty: anyCampaignLeads === false,
    campaignCount: campaigns.length,
  };
}

function leadKeys(lead: LeadDTO): string[] {
  const keys = [`id:${lead.id}`];
  if (lead.clientUuid) keys.push(`uuid:${lead.clientUuid}`);
  return keys;
}

export function isSameLead(a: LeadDTO, b: LeadDTO): boolean {
  if (a.id === b.id) return true;
  return Boolean(a.clientUuid && b.clientUuid && a.clientUuid === b.clientUuid);
}

/** Merge lead lists newest-first, de-duplicating by id and clientUuid. */
export function mergeLeadLists(
  primary: LeadDTO[],
  secondary: LeadDTO[],
): LeadDTO[] {
  const seen = new Set<string>();
  const merged: LeadDTO[] = [];
  for (const lead of [...primary, ...secondary]) {
    const keys = leadKeys(lead);
    if (keys.some((key) => seen.has(key))) continue;
    keys.forEach((key) => seen.add(key));
    merged.push(lead);
  }
  return merged.sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}
