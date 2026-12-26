const AVATAR_COUNT = 10;

export const LEAD_AVATARS: string[] = Array.from(
  { length: AVATAR_COUNT },
  (_, index) => `/avatars/lead-${String(index + 1).padStart(2, "0")}.jpg`,
);

/**
 * Stable, deterministic avatar assignment for a lead, shared by SSR and client.
 * Names and emails are the only identity fields available on every LeadDTO.
 */
export function leadAvatarIndex(
  name?: string | null,
  email?: string | null,
): number {
  const key = `${name ?? ""}|${email ?? ""}`.trim().toLowerCase() || "lead";
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % LEAD_AVATARS.length;
}

export function leadAvatarUrl(
  name?: string | null,
  email?: string | null,
): string {
  return LEAD_AVATARS[leadAvatarIndex(name, email)];
}
