import {
  API_URL,
  ApiError,
  parseRetryAfterMs,
  type CreatedLead,
  type FieldDefinition,
  type PublicLeadSubmission,
} from "./offline/transport";

export { API_URL, ApiError, parseRetryAfterMs };
export type { CreatedLead, FieldDefinition, PublicLeadSubmission };

export type LeadScore = "hot" | "warm" | "cold";

export interface AdminUser {
  id: string;
  email: string;
}

export interface CampaignDTO {
  id: string;
  name: string;
  slug: string | null;
  fieldSchema: FieldDefinition[];
  createdAt: string;
  updatedAt: string;
}

export interface LeadDTO {
  id: string;
  campaignId: string;
  campaignName: string;
  clientUuid: string;
  data: Record<string, unknown>;
  score: LeadScore | null;
  status: string;
  createdAt: string;
  qrCodeId: string | null;
  qrLabel: string | null;
}

export interface QrCodeDTO {
  id: string;
  campaignId: string;
  campaignName: string;
  campaignSlug: string | null;
  label: string;
  publicToken: string;
  publicUrl: string;
  isPrimary: boolean;
  active: boolean;
  leadCount: number;
  lastLeadAt: string | null;
  createdAt: string;
  deactivatedAt: string | null;
  artifactSha256: string;
  artifactSizePx: number;
}

export interface LoginResponse {
  token: string;
  expiresIn: number;
  admin: AdminUser;
}

export interface LeadListResponse {
  leads: LeadDTO[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface LeadQueryParams {
  page?: number;
  pageSize?: number;
  campaign?: string;
  qrCodeId?: string;
  status?: string;
  score?: LeadScore;
  from?: string;
  to?: string;
  search?: string;
}

export const OVERVIEW_LEAD_LIMIT = 5000;
const OVERVIEW_PAGE_SIZE = 100;

interface RequestOptions {
  token?: string;
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(
      "Could not reach the server. Check your connection and try again.",
      "NETWORK_ERROR",
      0,
    );
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const envelope = payload as {
      error?: { code?: string; message?: string; details?: unknown };
    } | null;
    throw new ApiError(
      envelope?.error?.message ?? `Request failed with status ${response.status}.`,
      envelope?.error?.code ?? "REQUEST_FAILED",
      response.status,
      envelope?.error?.details,
      parseRetryAfterMs(response.headers.get("Retry-After")),
    );
  }

  return payload as T;
}

export async function loginAdmin(
  email: string,
  password: string,
): Promise<LoginResponse> {
  return request<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export async function getMe(
  token: string,
  signal?: AbortSignal,
): Promise<{ admin: AdminUser }> {
  return request<{ admin: AdminUser }>("/api/auth/me", { token, signal });
}

export async function listCampaigns(
  token: string,
  signal?: AbortSignal,
): Promise<{ campaigns: CampaignDTO[] }> {
  return request<{ campaigns: CampaignDTO[] }>("/api/campaigns", { token, signal });
}

export async function createCampaign(
  token: string,
  name: string,
): Promise<{ campaign: CampaignDTO }> {
  return request<{ campaign: CampaignDTO }>("/api/campaigns", {
    token,
    method: "POST",
    body: { name },
  });
}

export async function getCampaign(
  token: string,
  id: string,
  signal?: AbortSignal,
): Promise<{ campaign: CampaignDTO }> {
  return request<{ campaign: CampaignDTO }>(
    `/api/campaigns/${encodeURIComponent(id)}`,
    { token, signal },
  );
}

export interface CampaignUpdateInput {
  name?: string;
  field_schema?: FieldDefinition[];
}

export async function updateCampaign(
  token: string,
  id: string,
  input: CampaignUpdateInput,
  signal?: AbortSignal,
): Promise<{ campaign: CampaignDTO }> {
  return request<{ campaign: CampaignDTO }>(
    `/api/campaigns/${encodeURIComponent(id)}`,
    { token, method: "PATCH", body: input, signal },
  );
}

export async function deleteCampaign(
  token: string,
  id: string,
  signal?: AbortSignal,
): Promise<void> {
  await request<void>(`/api/campaigns/${encodeURIComponent(id)}`, {
    token,
    method: "DELETE",
    signal,
  });
}

export async function listLeads(
  token: string,
  params: LeadQueryParams = {},
  signal?: AbortSignal,
): Promise<LeadListResponse> {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return request<LeadListResponse>(`/api/leads${query ? `?${query}` : ""}`, {
    token,
    signal,
  });
}

export interface LeadExportParams {
  campaign?: string;
  qrCodeId?: string;
  status?: string;
  score?: LeadScore;
  from?: string;
  to?: string;
  search?: string;
}

export interface DownloadedFile {
  blob: Blob;
  filename: string;
}

function filenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded);
    } catch {
      return encoded;
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header)?.[1];
  return plain ? plain.trim() : null;
}

export async function downloadLeadsExport(
  token: string,
  params: LeadExportParams = {},
  signal?: AbortSignal,
): Promise<DownloadedFile> {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const query = search.toString();

  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/leads/export${query ? `?${query}` : ""}`, {
      headers: {
        Accept:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        Authorization: `Bearer ${token}`,
      },
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(
      "Could not reach the server. Check your connection and try again.",
      "NETWORK_ERROR",
      0,
    );
  }

  if (!response.ok) {
    const text = await response.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text) as unknown;
      } catch {
        payload = null;
      }
    }
    const envelope = payload as {
      error?: { code?: string; message?: string; details?: unknown };
    } | null;
    throw new ApiError(
      envelope?.error?.message ?? `Export failed with status ${response.status}.`,
      envelope?.error?.code ?? "EXPORT_FAILED",
      response.status,
      envelope?.error?.details,
    );
  }

  const blob = await response.blob();
  const filename =
    filenameFromDisposition(response.headers.get("Content-Disposition")) ??
    `leads-export-${new Date().toISOString().slice(0, 10)}.xlsx`;
  return { blob, filename };
}

export interface OverviewSnapshot {
  campaigns: CampaignDTO[];
  leads: LeadDTO[];
  truncated: boolean;
}

/**
 * One overview snapshot: campaigns plus every lead page up to the 5,000-lead cap.
 */
export async function fetchOverviewSnapshot(
  token: string,
  signal?: AbortSignal,
): Promise<OverviewSnapshot> {
  const campaignsResponse = await listCampaigns(token, signal);
  const first = await listLeads(
    token,
    { page: 1, pageSize: OVERVIEW_PAGE_SIZE },
    signal,
  );

  const reportedTotal = first.pagination.total;
  const maxPages = Math.ceil(OVERVIEW_LEAD_LIMIT / OVERVIEW_PAGE_SIZE);
  const pagesToFetch = Math.min(
    Math.max(first.pagination.totalPages, 1),
    maxPages,
  );

  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pagesToFetch - 1) }, (_, index) =>
      listLeads(
        token,
        { page: index + 2, pageSize: OVERVIEW_PAGE_SIZE },
        signal,
      ),
    ),
  );

  const leads = [
    ...first.leads,
    ...rest.flatMap((page) => page.leads),
  ].slice(0, OVERVIEW_LEAD_LIMIT);

  return {
    campaigns: campaignsResponse.campaigns,
    leads,
    truncated: reportedTotal > OVERVIEW_LEAD_LIMIT,
  };
}

export interface PublicCampaign {
  id: string;
  name: string;
  fields: FieldDefinition[];
}

export async function getPublicCampaign(
  id: string,
  signal?: AbortSignal,
): Promise<PublicCampaign> {
  return request<PublicCampaign>(
    `/api/public/campaigns/${encodeURIComponent(id)}`,
    { signal },
  );
}

export async function getPublicCampaignBySlug(
  slug: string,
  signal?: AbortSignal,
): Promise<PublicCampaign> {
  return request<PublicCampaign>(
    `/api/public/campaigns/slug/${encodeURIComponent(slug)}`,
    { signal },
  );
}

export async function submitPublicLead(
  id: string,
  submission: PublicLeadSubmission,
  signal?: AbortSignal,
): Promise<{ lead: CreatedLead }> {
  return request<{ lead: CreatedLead }>(
    `/api/public/campaigns/${encodeURIComponent(id)}/leads`,
    { method: "POST", body: submission, signal },
  );
}

export interface PublicQrResponse {
  campaign: {
    id: string;
    name: string;
    fields: FieldDefinition[];
    updatedAt: string;
  };
  qr: { token: string; label: string };
}

export async function getPublicQr(
  token: string,
  signal?: AbortSignal,
): Promise<PublicQrResponse> {
  return request<PublicQrResponse>(
    `/api/public/qr/${encodeURIComponent(token)}`,
    { signal },
  );
}

export async function listQrCodes(
  token: string,
  campaignId?: string,
  signal?: AbortSignal,
): Promise<{ qrCodes: QrCodeDTO[] }> {
  const query = campaignId ? `?campaign=${encodeURIComponent(campaignId)}` : "";
  return request<{ qrCodes: QrCodeDTO[] }>(`/api/qr-codes${query}`, {
    token,
    signal,
  });
}

export async function createQrCode(
  token: string,
  campaignId: string,
  input: { label: string; makePrimary?: boolean },
  signal?: AbortSignal,
): Promise<{ qrCode: QrCodeDTO }> {
  return request<{ qrCode: QrCodeDTO }>(
    `/api/campaigns/${encodeURIComponent(campaignId)}/qr-codes`,
    { token, method: "POST", body: input, signal },
  );
}

export async function updateQrCode(
  token: string,
  id: string,
  input: { active?: boolean; isPrimary?: boolean },
  signal?: AbortSignal,
): Promise<{ qrCode: QrCodeDTO }> {
  return request<{ qrCode: QrCodeDTO }>(
    `/api/qr-codes/${encodeURIComponent(id)}`,
    { token, method: "PATCH", body: input, signal },
  );
}

export async function fetchQrArtifact(
  token: string,
  id: string,
  format: "png" | "svg" = "png",
  signal?: AbortSignal,
): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(
      `${API_URL}/api/qr-codes/${encodeURIComponent(id)}/artifact?format=${format}`,
      {
        headers: {
          Accept: format === "png" ? "image/png" : "image/svg+xml",
          Authorization: `Bearer ${token}`,
        },
        signal,
      },
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(
      "Could not reach the server. Check your connection and try again.",
      "NETWORK_ERROR",
      0,
    );
  }
  if (!response.ok) {
    let payload: {
      error?: { code?: string; message?: string; details?: unknown };
    } | null = null;
    try {
      payload = (await response.json()) as {
        error?: { code?: string; message?: string; details?: unknown };
      };
    } catch {
      payload = null;
    }
    throw new ApiError(
      payload?.error?.message ?? `QR image failed with status ${response.status}.`,
      payload?.error?.code ?? "QR_ARTIFACT_FAILED",
      response.status,
      payload?.error?.details,
    );
  }
  return response.blob();
}

export function qrArtifactFilename(
  campaignName: string,
  label: string,
  publicToken: string,
): string {
  const slug = (value: string) =>
    value
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36) || "qr";
  return `qr-${slug(campaignName)}-${slug(label)}-${publicToken}.png`;
}

export function publicFormUrl(campaignId: string): string {
  const configured = process.env.NEXT_PUBLIC_PUBLIC_URL;
  const origin =
    configured && configured.length > 0
      ? configured
      : typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost:3001";
  return `${origin.replace(/\/$/, "")}/f/${campaignId}`;
}

export function qrDownloadFilename(campaign: CampaignDTO): string {
  const slug = campaign.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `qr-${slug || "campaign"}-${campaign.id}.png`;
}
