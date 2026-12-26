const numberFormatter = new Intl.NumberFormat("en-US");
const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const shortDayFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
});
const longDayFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const topbarDateFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
});
const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatNumber(value: number): string {
  return Number.isFinite(value) ? numberFormatter.format(value) : "0";
}

export function formatCompact(value: number): string {
  return Number.isFinite(value) ? compactFormatter.format(value) : "0";
}

/** Formats a ratio (0.333) as a percentage (33.3%). */
export function formatPercent(ratio: number, digits = 1): string {
  if (!Number.isFinite(ratio)) return `${(0).toFixed(digits)}%`;
  return `${(ratio * 100).toFixed(digits)}%`;
}

export function formatDayLabel(date: Date): string {
  return shortDayFormatter.format(date);
}

export function formatLongDate(iso: string | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return longDayFormatter.format(date);
}

export function formatDateTime(iso: string | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFormatter.format(date);
}

export function formatToday(date: Date): string {
  return topbarDateFormatter.format(date);
}

export function formatRelativeTime(iso: string, now: Date): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "—";
  const seconds = Math.max(0, Math.floor((now.getTime() - then.getTime()) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${Math.max(1, minutes)}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDayLabel(then);
}

export function formatDateOnly(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  return longDayFormatter.format(date);
}

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function initialsFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "";
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (local.slice(0, 2) || "AD").toUpperCase();
}

export function getLeadName(data: Record<string, unknown>): string {
  const first = asText(data.firstName);
  const last = asText(data.lastName);
  const full = `${first} ${last}`.trim();
  if (full) return full;
  const email = asText(data.email);
  if (email) return email;
  return "Unnamed lead";
}

export function getLeadEmail(data: Record<string, unknown>): string {
  return asText(data.email);
}

export function getLeadSecondary(data: Record<string, unknown>): string {
  const course = asText(data.courseOfStudy);
  if (course) return course;
  const program = asText(data.program);
  if (program) return program;
  return "";
}

export function getLeadProgram(data: Record<string, unknown>): {
  primary: string;
  secondary: string;
} {
  const course = asText(data.courseOfStudy);
  const program = asText(data.program);
  if (course && program) return { primary: course, secondary: program };
  return { primary: course || program, secondary: "" };
}

export function truncateText(value: string, max = 42): string {
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}

const AVATAR_TINTS = [
  { bg: "rgba(79, 124, 255, 0.18)", border: "rgba(79, 124, 255, 0.34)", color: "#B7C8FF" },
  { bg: "rgba(55, 213, 255, 0.16)", border: "rgba(55, 213, 255, 0.32)", color: "#9EEBFF" },
  { bg: "rgba(167, 139, 250, 0.18)", border: "rgba(167, 139, 250, 0.34)", color: "#D5C6FF" },
  { bg: "rgba(61, 220, 151, 0.16)", border: "rgba(61, 220, 151, 0.32)", color: "#A4F2D0" },
  { bg: "rgba(255, 181, 71, 0.16)", border: "rgba(255, 181, 71, 0.32)", color: "#FFD79A" },
  { bg: "rgba(255, 107, 94, 0.16)", border: "rgba(255, 107, 94, 0.32)", color: "#FFB5AE" },
];

export function avatarTintForName(name: string): (typeof AVATAR_TINTS)[number] {
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }
  return AVATAR_TINTS[hash % AVATAR_TINTS.length];
}

export function titleCaseStatus(status: string): string {
  if (!status) return "Unknown";
  return status
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
