const MAX_SLUG_BASE_LENGTH = 50;

/**
 * Turns a campaign name into a readable, URL-safe slug base.
 * Examples: "US-leads-Students" -> "us-leads-students".
 */
export function slugifyCampaignName(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_BASE_LENGTH)
    .replace(/-+$/g, "");
  return base || "campaign";
}
