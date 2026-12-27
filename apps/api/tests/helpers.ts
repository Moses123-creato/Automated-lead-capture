import { once } from "node:events";
import { fileURLToPath } from "node:url";
import type { Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import dotenv from "dotenv";
import type { CampaignDTO } from "@lead-capture/shared";

// Load the repo .env first, then stage the test environment BEFORE any
// src/ module (which reads env at import time) is loaded.
dotenv.config({
  path: fileURLToPath(new URL("../../../../.env", import.meta.url)),
  quiet: true,
});

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://lead_capture:lead_capture_dev@localhost:5432/lead_capture_test";
export const TEST_ADMIN_EMAIL =
  process.env.TEST_ADMIN_EMAIL ?? "admin@lead-capture-test.local";
export const TEST_ADMIN_PASSWORD =
  process.env.TEST_ADMIN_PASSWORD ?? "test-admin-password-123";

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "error";

let appPromise: Promise<typeof import("../src/app.js")> | null = null;

function loadApp(): Promise<typeof import("../src/app.js")> {
  appPromise ??= import("../src/app.js");
  return appPromise;
}

export interface TestServer {
  server: HttpServer;
  baseUrl: string;
  io?: import("socket.io").Server;
}

export async function startServer(
  options: { realtime?: boolean } = {},
): Promise<TestServer> {
  const { createApp } = await loadApp();
  const app = createApp();
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;

  let io: import("socket.io").Server | undefined;
  if (options.realtime) {
    const { attachRealtime } = await import("../src/realtime/socket.js");
    io = attachRealtime(server);
  }

  return { server, baseUrl: `http://127.0.0.1:${address.port}`, io };
}

export async function stopServer(testServer: TestServer): Promise<void> {
  if (testServer.io) {
    await new Promise<void>((resolve) => {
      testServer.io?.close(() => resolve());
    });
    return;
  }

  const closed = once(testServer.server, "close");
  testServer.server.close();
  await closed;
}

let cachedToken: string | null = null;

export async function getAdminToken(baseUrl: string): Promise<string> {
  if (cachedToken) {
    return cachedToken;
  }

  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PASSWORD }),
  });
  if (!response.ok) {
    throw new Error(`Test admin login failed (${response.status}).`);
  }

  const body = (await response.json()) as { token: string };
  cachedToken = body.token;
  return cachedToken;
}

export async function adminHeaders(baseUrl: string): Promise<Record<string, string>> {
  const token = await getAdminToken(baseUrl);
  return { "content-type": "application/json", authorization: `Bearer ${token}` };
}

export async function createCampaign(baseUrl: string, name: string): Promise<CampaignDTO> {
  const response = await fetch(`${baseUrl}/api/campaigns`, {
    method: "POST",
    headers: await adminHeaders(baseUrl),
    body: JSON.stringify({ name }),
  });
  if (response.status !== 201) {
    throw new Error(`Test campaign creation failed (${response.status}).`);
  }

  const body = (await response.json()) as { campaign: CampaignDTO };
  return body.campaign;
}

export function defaultLeadData(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    firstName: "Ama",
    lastName: "Owusu",
    dateOfBirth: "2005-04-12",
    email: "ama.owusu@example.com",
    country: "Ghana",
    courseOfStudy: "Computer Science",
    program: "Bachelor's",
    levelOfEducation: "Secondary school certificate",
    academicReferee: "Mr. Kofi Mensah",
    consent: true,
    ...overrides,
  };
}

export async function submitLead(
  baseUrl: string,
  campaignId: string,
  clientUuid: string,
  data: Record<string, unknown>,
  qrToken?: string,
): Promise<Response> {
  return fetch(`${baseUrl}/api/public/campaigns/${campaignId}/leads`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_uuid: clientUuid,
      data,
      ...(qrToken === undefined ? {} : { qr_token: qrToken }),
    }),
  });
}

export async function closePool(): Promise<void> {
  const { closePool: closeDbPool } = await import("@lead-capture/db");
  await closeDbPool();
}

export async function truncateAll(): Promise<void> {
  const { getPool } = await import("@lead-capture/db");
  await getPool().query("TRUNCATE leads, qr_codes, campaigns");
}

export async function countLeads(): Promise<number> {
  const { getPool } = await import("@lead-capture/db");
  const result = await getPool().query<{ count: string }>(
    "SELECT COUNT(*) AS count FROM leads",
  );
  return Number(result.rows[0]?.count ?? 0);
}

export async function countLeadsByUuid(clientUuid: string): Promise<number> {
  const { getPool } = await import("@lead-capture/db");
  const result = await getPool().query<{ count: string }>(
    "SELECT COUNT(*) AS count FROM leads WHERE client_uuid = $1",
    [clientUuid],
  );
  return Number(result.rows[0]?.count ?? 0);
}

export interface LeadRow {
  id: string;
  campaign_id: string;
  client_uuid: string;
  data: Record<string, unknown>;
  score: string | null;
  status: string;
  created_at: Date;
}

export async function getLeadByUuid(clientUuid: string): Promise<LeadRow | undefined> {
  const { getPool } = await import("@lead-capture/db");
  const result = await getPool().query<LeadRow>(
    "SELECT id, campaign_id, client_uuid, data, score, status, created_at FROM leads WHERE client_uuid = $1",
    [clientUuid],
  );
  return result.rows[0];
}
