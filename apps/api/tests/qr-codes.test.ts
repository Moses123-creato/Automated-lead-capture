import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import ExcelJS from "exceljs";
import type { LeadDTO, QrCodeDTO } from "@lead-capture/shared";
import {
  adminHeaders,
  closePool,
  countLeadsByUuid,
  createCampaign,
  defaultLeadData,
  startServer,
  stopServer,
  submitLead,
  truncateAll,
  type TestServer,
} from "./helpers.js";

let testServer: TestServer;

before(async () => {
  await truncateAll();
  testServer = await startServer();
});

after(async () => {
  await stopServer(testServer);
  await truncateAll();
  await closePool();
});

async function createQr(
  campaignId: string,
  body: Record<string, unknown>,
): Promise<Response> {
  return fetch(`${testServer.baseUrl}/api/campaigns/${campaignId}/qr-codes`, {
    method: "POST",
    headers: await adminHeaders(testServer.baseUrl),
    body: JSON.stringify(body),
  });
}

async function patchQr(id: string, body: Record<string, unknown>): Promise<Response> {
  return fetch(`${testServer.baseUrl}/api/qr-codes/${id}`, {
    method: "PATCH",
    headers: await adminHeaders(testServer.baseUrl),
    body: JSON.stringify(body),
  });
}

async function listQr(query = ""): Promise<QrCodeDTO[]> {
  const response = await fetch(`${testServer.baseUrl}/api/qr-codes${query}`, {
    headers: await adminHeaders(testServer.baseUrl),
  });
  assert.equal(response.status, 200);
  const body = (await response.json()) as { qrCodes: QrCodeDTO[] };
  return body.qrCodes;
}

async function leadRow(clientUuid: string): Promise<{
  id: string;
  qr_code_id: string | null;
} | null> {
  const { getPool } = await import("@lead-capture/db");
  const result = await getPool().query<{ id: string; qr_code_id: string | null }>(
    "SELECT id, qr_code_id FROM leads WHERE client_uuid = $1",
    [clientUuid],
  );
  return result.rows[0] ?? null;
}

describe("QR code admin auth", () => {
  it("requires admin auth for every QR admin route", async () => {
    const id = randomUUID();
    const cases: Array<{ method: string; path: string; body?: unknown }> = [
      { method: "GET", path: "/api/qr-codes" },
      { method: "GET", path: `/api/qr-codes?campaign=${id}` },
      { method: "POST", path: `/api/campaigns/${id}/qr-codes`, body: { label: "Main QR" } },
      { method: "GET", path: `/api/qr-codes/${id}/artifact?format=png` },
      { method: "GET", path: `/api/qr-codes/${id}/artifact?format=svg` },
      { method: "PATCH", path: `/api/qr-codes/${id}`, body: { active: false } },
    ];
    for (const testCase of cases) {
      const response = await fetch(`${testServer.baseUrl}${testCase.path}`, {
        method: testCase.method,
        headers: testCase.body ? { "content-type": "application/json" } : undefined,
        body: testCase.body ? JSON.stringify(testCase.body) : undefined,
      });
      assert.equal(response.status, 401, `${testCase.method} ${testCase.path}`);
      const body = (await response.json()) as { error: { code: string } };
      assert.equal(body.error.code, "UNAUTHORIZED");
    }
  });
});

describe("QR code creation and storage", () => {
  it("creates a default primary QR with stored PNG/SVG when a campaign is created", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Auto QR Campaign");
    assert.deepEqual(Object.keys(campaign).sort(), [
      "createdAt",
      "fieldSchema",
      "id",
      "name",
      "slug",
      "updatedAt",
    ]);

    const qrCodes = await listQr(`?campaign=${campaign.id}`);
    assert.equal(qrCodes.length, 1);
    const qr = qrCodes[0];
    assert.ok(qr);
    assert.equal(qr.campaignId, campaign.id);
    assert.equal(qr.campaignName, "Auto QR Campaign");
    assert.equal(qr.label, "Main QR");
    assert.match(qr.publicToken, /^[A-Za-z0-9_-]{12,32}$/);
    assert.equal(
      qr.publicUrl,
      `http://localhost:3001/f/q/${qr.publicToken}`,
    );
    assert.equal(qr.isPrimary, true);
    assert.equal(qr.active, true);
    assert.equal(qr.leadCount, 0);
    assert.equal(qr.lastLeadAt, null);
    assert.equal(qr.deactivatedAt, null);
    assert.equal(qr.artifactSizePx, 1024);
    assert.match(qr.artifactSha256, /^[0-9a-f]{64}$/);
    assert.equal("png" in qr, false);
    assert.equal("svg" in qr, false);

    const pngResponse = await fetch(
      `${testServer.baseUrl}/api/qr-codes/${qr.id}/artifact?format=png`,
      { headers: await adminHeaders(testServer.baseUrl) },
    );
    assert.equal(pngResponse.status, 200);
    assert.equal(pngResponse.headers.get("content-type"), "image/png");
    assert.equal(pngResponse.headers.get("etag"), `"${qr.artifactSha256}"`);
    assert.equal(
      pngResponse.headers.get("cache-control"),
      "private, max-age=31536000, immutable",
    );
    const png = Buffer.from(await pngResponse.arrayBuffer());
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(createHash("sha256").update(png).digest("hex"), qr.artifactSha256);
    assert.equal(pngResponse.headers.get("content-disposition"), null);

    const svgResponse = await fetch(
      `${testServer.baseUrl}/api/qr-codes/${qr.id}/artifact?format=svg&download=1`,
      { headers: await adminHeaders(testServer.baseUrl) },
    );
    assert.equal(svgResponse.status, 200);
    assert.equal(svgResponse.headers.get("content-type"), "image/svg+xml");
    assert.equal(svgResponse.headers.get("etag"), `"${qr.artifactSha256}"`);
    assert.match(
      svgResponse.headers.get("content-disposition") ?? "",
      /^attachment; filename="main-qr\.svg"$/,
    );
    const svg = await svgResponse.text();
    assert.match(svg, /<svg[\s>]/);
    assert.match(svg, /^<\?xml|^<svg/);
  });

  it("validates campaign, label, and format errors on creation and artifact download", async () => {
    const unknown = randomUUID();
    const missing = await createQr(unknown, { label: "Main QR" });
    assert.equal(missing.status, 404);
    assert.equal(((await missing.json()) as { error: { code: string } }).error.code, "CAMPAIGN_NOT_FOUND");

    const campaign = await createCampaign(testServer.baseUrl, "Validation QR Campaign");
    for (const body of [
      {},
      { label: "   " },
      { label: "x".repeat(81) },
      { label: "Main QR", extra: true },
    ]) {
      const response = await createQr(campaign.id, body);
      assert.equal(response.status, 400);
      assert.equal(((await response.json()) as { error: { code: string } }).error.code, "VALIDATION_ERROR");
    }

    const qrCodes = await listQr(`?campaign=${campaign.id}`);
    const qr = qrCodes[0];
    assert.ok(qr);

    const badFormat = await fetch(
      `${testServer.baseUrl}/api/qr-codes/${qr.id}/artifact?format=jpg`,
      { headers: await adminHeaders(testServer.baseUrl) },
    );
    assert.equal(badFormat.status, 400);

    const unknownId = await fetch(
      `${testServer.baseUrl}/api/qr-codes/${randomUUID()}/artifact?format=png`,
      { headers: await adminHeaders(testServer.baseUrl) },
    );
    assert.equal(unknownId.status, 404);
    assert.equal(((await unknownId.json()) as { error: { code: string } }).error.code, "QR_NOT_FOUND");
  });
});

describe("QR code lifecycle", () => {
  it("enforces primary/active invariants transactionally and preserves artifacts", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Lifecycle QR Campaign");
    const q1 = (await listQr(`?campaign=${campaign.id}`))[0];
    assert.ok(q1);

    const q2Response = await createQr(campaign.id, {
      label: "  Second QR  ",
      makePrimary: false,
    });
    assert.equal(q2Response.status, 201);
    const q2 = ((await q2Response.json()) as { qrCode: QrCodeDTO }).qrCode;
    assert.equal(q2.label, "Second QR");
    assert.equal(q2.isPrimary, false);
    assert.equal(q2.active, true);

    let current = await listQr(`?campaign=${campaign.id}`);
    assert.equal(current.find((item) => item.id === q1.id)?.isPrimary, true);
    assert.equal(current.find((item) => item.id === q2.id)?.isPrimary, false);

    const q3Response = await createQr(campaign.id, {
      label: "Third QR",
      makePrimary: true,
    });
    assert.equal(q3Response.status, 201);
    const q3 = ((await q3Response.json()) as { qrCode: QrCodeDTO }).qrCode;
    assert.equal(q3.isPrimary, true);

    current = await listQr(`?campaign=${campaign.id}`);
    assert.equal(current[0]?.isPrimary, true, "primary is listed first");
    assert.equal(current.filter((item) => item.isPrimary).length, 1);
    assert.equal(current.find((item) => item.id === q1.id)?.isPrimary, false);
    assert.equal(current.find((item) => item.id === q2.id)?.isPrimary, false);

    // Pausing a non-primary code leaves the current primary untouched.
    const pauseQ2 = await patchQr(q2.id, { active: false });
    assert.equal(pauseQ2.status, 200);
    const pausedQ2 = ((await pauseQ2.json()) as { qrCode: QrCodeDTO }).qrCode;
    assert.equal(pausedQ2.active, false);
    assert.equal(pausedQ2.isPrimary, false);
    assert.ok(pausedQ2.deactivatedAt);
    assert.equal(pausedQ2.artifactSha256, q2.artifactSha256);
    assert.equal((await listQr(`?campaign=${campaign.id}`)).find((item) => item.id === q3.id)?.isPrimary, true);

    // Pausing the primary promotes the newest remaining active code.
    const pauseQ3 = await patchQr(q3.id, { active: false });
    assert.equal(pauseQ3.status, 200);
    const pausedQ3 = ((await pauseQ3.json()) as { qrCode: QrCodeDTO }).qrCode;
    assert.equal(pausedQ3.active, false);
    assert.equal(pausedQ3.isPrimary, false);
    assert.ok(pausedQ3.deactivatedAt);
    current = await listQr(`?campaign=${campaign.id}`);
    assert.equal(current.find((item) => item.id === q1.id)?.isPrimary, true);
    assert.equal(current.find((item) => item.id === q3.id)?.active, false);

    // A paused code cannot be made current.
    const promotePaused = await patchQr(q3.id, { isPrimary: true });
    assert.equal(promotePaused.status, 409);
    assert.equal(((await promotePaused.json()) as { error: { code: string } }).error.code, "QR_INACTIVE");

    // Reactivating does not steal an existing primary.
    const reactivateQ3 = await patchQr(q3.id, { active: true });
    assert.equal(reactivateQ3.status, 200);
    const activeQ3 = ((await reactivateQ3.json()) as { qrCode: QrCodeDTO }).qrCode;
    assert.equal(activeQ3.active, true);
    assert.equal(activeQ3.isPrimary, false);
    assert.equal(activeQ3.deactivatedAt, null);
    assert.equal(activeQ3.artifactSha256, q3.artifactSha256);

    // Promoting an active code demotes the current primary.
    const promoteQ3 = await patchQr(q3.id, { isPrimary: true });
    assert.equal(promoteQ3.status, 200);
    current = await listQr(`?campaign=${campaign.id}`);
    assert.equal(current.find((item) => item.id === q3.id)?.isPrimary, true);
    assert.equal(current.find((item) => item.id === q1.id)?.isPrimary, false);

    // Pausing q1 promotes the newest remaining active code (q2). Pausing q2
    // then leaves no active primary; reactivating q3 promotes it automatically.
    await patchQr(q3.id, { active: false });
    current = await listQr(`?campaign=${campaign.id}`);
    assert.equal(current.find((item) => item.id === q1.id)?.isPrimary, true);

    const reactivateQ2 = await patchQr(q2.id, { active: true });
    assert.equal(reactivateQ2.status, 200);
    current = await listQr(`?campaign=${campaign.id}`);
    assert.equal(current.find((item) => item.id === q2.id)?.isPrimary, false);
    assert.equal(current.find((item) => item.id === q1.id)?.isPrimary, true);

    const pauseLast = await patchQr(q1.id, { active: false });
    assert.equal(pauseLast.status, 200);
    current = await listQr(`?campaign=${campaign.id}`);
    assert.equal(current.find((item) => item.id === q2.id)?.isPrimary, true);
    assert.equal(current.find((item) => item.id === q2.id)?.active, true);

    const pauseQ2Final = await patchQr(q2.id, { active: false });
    assert.equal(pauseQ2Final.status, 200);
    current = await listQr(`?campaign=${campaign.id}`);
    assert.equal(current.filter((item) => item.active).length, 0);
    assert.equal(current.filter((item) => item.isPrimary).length, 0);

    const reactivateQ3Final = await patchQr(q3.id, { active: true });
    assert.equal(reactivateQ3Final.status, 200);
    const q3Final = ((await reactivateQ3Final.json()) as { qrCode: QrCodeDTO }).qrCode;
    assert.equal(q3Final.isPrimary, true);
    assert.equal(q3Final.active, true);
    current = await listQr(`?campaign=${campaign.id}`);
    assert.equal(current.filter((item) => item.isPrimary).length, 1);
    assert.equal(current.find((item) => item.id === q3.id)?.isPrimary, true);

    const notFound = await patchQr(randomUUID(), { active: false });
    assert.equal(notFound.status, 404);
    assert.equal(((await notFound.json()) as { error: { code: string } }).error.code, "QR_NOT_FOUND");

    for (const body of [{}, { label: "Nope" }, { active: "yes" }]) {
      const invalid = await patchQr(q2.id, body);
      assert.equal(invalid.status, 400);
    }

    const artifactResponse = await fetch(
      `${testServer.baseUrl}/api/qr-codes/${q2.id}/artifact?format=png`,
      { headers: await adminHeaders(testServer.baseUrl) },
    );
    assert.equal(artifactResponse.status, 200);
    const bytes = Buffer.from(await artifactResponse.arrayBuffer());
    assert.equal(createHash("sha256").update(bytes).digest("hex"), q2.artifactSha256);
  });

  it("creates a primary QR when a campaign has no active primary", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "No Primary Campaign");
    const q1 = (await listQr(`?campaign=${campaign.id}`))[0];
    assert.ok(q1);
    await patchQr(q1.id, { active: false });

    const response = await createQr(campaign.id, { label: "Rescue QR", makePrimary: false });
    assert.equal(response.status, 201);
    const q2 = ((await response.json()) as { qrCode: QrCodeDTO }).qrCode;
    assert.equal(q2.isPrimary, true);
    assert.equal(q2.active, true);
  });
});

describe("public QR endpoint and attribution", () => {
  it("serves active public definitions, rejects unknown and paused tokens", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Public QR Campaign");
    const qr = (await listQr(`?campaign=${campaign.id}`))[0];
    assert.ok(qr);

    const active = await fetch(`${testServer.baseUrl}/api/public/qr/${qr.publicToken}`);
    assert.equal(active.status, 200);
    assert.equal(active.headers.get("cache-control"), "no-store");
    const body = (await active.json()) as {
      campaign: {
        id: string;
        name: string;
        fields: Array<{ order: number }>;
        updatedAt: string;
      };
      qr: { token: string; label: string };
    };
    assert.equal(body.campaign.id, campaign.id);
    assert.equal(body.campaign.name, "Public QR Campaign");
    assert.deepEqual(body.campaign.fields, campaign.fieldSchema);
    assert.deepEqual(
      body.campaign.fields.map((field) => field.order),
      [...body.campaign.fields].sort((a, b) => a.order - b.order).map((field) => field.order),
    );
    assert.equal(body.campaign.updatedAt, campaign.updatedAt);
    assert.deepEqual(body.qr, { token: qr.publicToken, label: "Main QR" });
    assert.equal("leadCount" in body.qr, false);
    assert.equal("id" in body.qr, false);

    const unknown = await fetch(
      `${testServer.baseUrl}/api/public/qr/${"A".repeat(24)}`,
    );
    assert.equal(unknown.status, 404);
    assert.equal(((await unknown.json()) as { error: { code: string } }).error.code, "QR_NOT_FOUND");

    const malformed = await fetch(`${testServer.baseUrl}/api/public/qr/nope`);
    assert.equal(malformed.status, 404);
    assert.equal(((await malformed.json()) as { error: { code: string } }).error.code, "QR_NOT_FOUND");

    await patchQr(qr.id, { active: false });
    const paused = await fetch(`${testServer.baseUrl}/api/public/qr/${qr.publicToken}`);
    assert.equal(paused.status, 410);
    const pausedBody = (await paused.json()) as { error: { code: string; message: string } };
    assert.equal(pausedBody.error.code, "QR_INACTIVE");
    assert.match(pausedBody.error.message, /no longer active/i);

    const direct = await fetch(`${testServer.baseUrl}/api/public/campaigns/${campaign.id}`);
    assert.equal(direct.status, 200);
    assert.equal(direct.headers.get("cache-control"), "no-store");
    const directBody = (await direct.json()) as Record<string, unknown>;
    assert.deepEqual(Object.keys(directBody).sort(), ["fields", "id", "name"]);
    assert.equal(directBody.id, campaign.id);
    assert.equal(directBody.name, "Public QR Campaign");

    assert.ok(campaign.slug);
    const bySlug = await fetch(
      `${testServer.baseUrl}/api/public/campaigns/slug/${campaign.slug}`,
    );
    assert.equal(bySlug.status, 200);
    assert.equal(bySlug.headers.get("cache-control"), "no-store");
    const bySlugBody = (await bySlug.json()) as Record<string, unknown>;
    assert.deepEqual(Object.keys(bySlugBody).sort(), ["fields", "id", "name"]);
    assert.equal(bySlugBody.id, campaign.id);
    assert.equal(bySlugBody.name, "Public QR Campaign");

    const unknownSlug = await fetch(
      `${testServer.baseUrl}/api/public/campaigns/slug/no-such-campaign`,
    );
    assert.equal(unknownSlug.status, 404);
    assert.equal(
      ((await unknownSlug.json()) as { error: { code: string } }).error.code,
      "CAMPAIGN_NOT_FOUND",
    );

    const invalidSlug = await fetch(
      `${testServer.baseUrl}/api/public/campaigns/slug/NOT_A_SLUG`,
    );
    assert.equal(invalidSlug.status, 400);
  });

  it("attributes leads by QR token, validates mismatches, accepts paused tokens, and preserves duplicates", async () => {
    const campaignA = await createCampaign(testServer.baseUrl, "Attribution Campaign A");
    const campaignB = await createCampaign(testServer.baseUrl, "Attribution Campaign B");
    const qrA1 = (await listQr(`?campaign=${campaignA.id}`))[0];
    assert.ok(qrA1);

    const attributedUuid = randomUUID();
    const attributedResponse = await submitLead(
      testServer.baseUrl,
      campaignA.id,
      attributedUuid,
      defaultLeadData({ firstName: "Attributed" }),
      qrA1.publicToken,
    );
    assert.equal(attributedResponse.status, 201);
    const attributedBody = (await attributedResponse.json()) as {
      lead: { id: string; qrCodeId: string | null; qrLabel: string | null };
    };
    assert.equal(attributedBody.lead.qrCodeId, qrA1.id);
    assert.equal(attributedBody.lead.qrLabel, "Main QR");
    const attributedRow = await leadRow(attributedUuid);
    assert.equal(attributedRow?.qr_code_id, qrA1.id);

    const directUuid = randomUUID();
    const directResponse = await submitLead(
      testServer.baseUrl,
      campaignA.id,
      directUuid,
      defaultLeadData({ firstName: "Direct" }),
    );
    assert.equal(directResponse.status, 201);
    const directBody = (await directResponse.json()) as {
      lead: { qrCodeId: string | null; qrLabel: string | null };
    };
    assert.equal(directBody.lead.qrCodeId, null);
    assert.equal(directBody.lead.qrLabel, null);
    assert.equal((await leadRow(directUuid))?.qr_code_id, null);

    const unknownTokenResponse = await submitLead(
      testServer.baseUrl,
      campaignA.id,
      randomUUID(),
      defaultLeadData(),
      "ZZZZZZZZZZZZ",
    );
    assert.equal(unknownTokenResponse.status, 400);
    assert.equal(
      ((await unknownTokenResponse.json()) as { error: { code: string } }).error.code,
      "INVALID_QR_TOKEN",
    );

    const crossCampaignUuid = randomUUID();
    const crossCampaignResponse = await submitLead(
      testServer.baseUrl,
      campaignB.id,
      crossCampaignUuid,
      defaultLeadData(),
      qrA1.publicToken,
    );
    assert.equal(crossCampaignResponse.status, 400);
    assert.equal(
      ((await crossCampaignResponse.json()) as { error: { code: string } }).error.code,
      "INVALID_QR_TOKEN",
    );
    assert.equal(await leadRow(crossCampaignUuid), null);

    const qrA2Response = await createQr(campaignA.id, {
      label: "Second Attribution QR",
      makePrimary: false,
    });
    assert.equal(qrA2Response.status, 201);
    const qrA2 = ((await qrA2Response.json()) as { qrCode: QrCodeDTO }).qrCode;

    // A paused QR still accepts attributed submissions (offline queue safety)
    // and keeps counting previous leads.
    await patchQr(qrA1.id, { active: false });
    const pausedUuid = randomUUID();
    const pausedResponse = await submitLead(
      testServer.baseUrl,
      campaignA.id,
      pausedUuid,
      defaultLeadData(),
      qrA1.publicToken,
    );
    assert.equal(pausedResponse.status, 201);
    const pausedBody = (await pausedResponse.json()) as {
      lead: { qrCodeId: string | null; qrLabel: string | null };
    };
    assert.equal(pausedBody.lead.qrCodeId, qrA1.id);

    // Duplicate submission keeps the original source and does not increment
    // the QR code supplied on the retry.
    const duplicateResponse = await submitLead(
      testServer.baseUrl,
      campaignA.id,
      attributedUuid,
      defaultLeadData({ firstName: "Attributed" }),
      qrA2.publicToken,
    );
    assert.equal(duplicateResponse.status, 200);
    const duplicateBody = (await duplicateResponse.json()) as {
      lead: { id: string; qrCodeId: string | null; qrLabel: string | null };
    };
    assert.equal(duplicateBody.lead.id, attributedBody.lead.id);
    assert.equal(duplicateBody.lead.qrCodeId, qrA1.id);
    assert.equal(duplicateBody.lead.qrLabel, "Main QR");
    assert.equal(await countLeadsByUuid(attributedUuid), 1);
    assert.equal((await leadRow(attributedUuid))?.qr_code_id, qrA1.id);

    const qrCodes = await listQr(`?campaign=${campaignA.id}`);
    const listedA1 = qrCodes.find((item) => item.id === qrA1.id);
    const listedA2 = qrCodes.find((item) => item.id === qrA2.id);
    assert.equal(listedA1?.leadCount, 2);
    assert.ok(listedA1?.lastLeadAt);
    assert.equal(new Date(listedA1.lastLeadAt).toISOString(), listedA1.lastLeadAt);
    assert.equal(listedA2?.leadCount, 0);
    assert.equal(listedA2?.lastLeadAt, null);
    assert.equal(listedA2?.isPrimary, true);

    const headers = await adminHeaders(testServer.baseUrl);
    const filtered = await fetch(
      `${testServer.baseUrl}/api/leads?qrCodeId=${qrA1.id}`,
      { headers },
    );
    assert.equal(filtered.status, 200);
    const filteredBody = (await filtered.json()) as { leads: LeadDTO[] };
    assert.equal(filteredBody.leads.length, 2);
    assert.ok(filteredBody.leads.every((lead) => lead.qrCodeId === qrA1.id));
    assert.ok(filteredBody.leads.every((lead) => lead.qrLabel === "Main QR"));

    const otherFilter = await fetch(
      `${testServer.baseUrl}/api/leads?qrCodeId=${qrA2.id}`,
      { headers },
    );
    assert.equal(((await otherFilter.json()) as { leads: LeadDTO[] }).leads.length, 0);

    const directFilter = await fetch(
      `${testServer.baseUrl}/api/leads?campaign=${campaignA.id}`,
      { headers },
    );
    const allLeads = ((await directFilter.json()) as { leads: LeadDTO[] }).leads;
    const directLead = allLeads.find((lead) => lead.clientUuid === directUuid);
    assert.equal(directLead?.qrCodeId, null);
    assert.equal(directLead?.qrLabel, null);

    const invalidFilter = await fetch(`${testServer.baseUrl}/api/leads?qrCodeId=not-a-uuid`, {
      headers,
    });
    assert.equal(invalidFilter.status, 400);
    assert.equal(
      ((await invalidFilter.json()) as { error: { code: string } }).error.code,
      "VALIDATION_ERROR",
    );
  });

});

describe("lead export QR filtering", () => {
  it("exports only submitted form fields and honours the qrCodeId filter", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Export QR Campaign");
    const qr = (await listQr(`?campaign=${campaign.id}`))[0];
    assert.ok(qr);
    const customQr = ((await (
      await createQr(campaign.id, { label: "Science Fair QR", makePrimary: false })
    ).json()) as { qrCode: QrCodeDTO }).qrCode;

    const attributedUuid = randomUUID();
    const attributed = await submitLead(
      testServer.baseUrl,
      campaign.id,
      attributedUuid,
      defaultLeadData({ firstName: "ExportAttributed" }),
      customQr.publicToken,
    );
    assert.equal(attributed.status, 201);

    const directUuid = randomUUID();
    const direct = await submitLead(
      testServer.baseUrl,
      campaign.id,
      directUuid,
      defaultLeadData({ firstName: "ExportDirect" }),
    );
    assert.equal(direct.status, 201);
    assert.notEqual(qr.id, customQr.id);

    const headers = await adminHeaders(testServer.baseUrl);
    const exportResponse = await fetch(
      `${testServer.baseUrl}/api/leads/export?campaign=${campaign.id}`,
      { headers },
    );
    assert.equal(exportResponse.status, 200);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await exportResponse.arrayBuffer());
    const worksheet = workbook.worksheets[0];
    assert.ok(worksheet);
    const headerValues = worksheet.getRow(1).values as Array<string | undefined>;
    const headersRow = headerValues.slice(1);
    assert.equal(headersRow.length, 10);
    for (const systemColumn of ["Score", "Status", "Campaign", "QR code", "Arrived at", "Lead ID"]) {
      assert.equal(headersRow.includes(systemColumn), false);
    }

    const filteredResponse = await fetch(
      `${testServer.baseUrl}/api/leads/export?campaign=${campaign.id}&qrCodeId=${customQr.id}`,
      { headers },
    );
    assert.equal(filteredResponse.status, 200);
    const filteredWorkbook = new ExcelJS.Workbook();
    await filteredWorkbook.xlsx.load(await filteredResponse.arrayBuffer());
    const filteredSheet = filteredWorkbook.worksheets[0];
    assert.ok(filteredSheet);
    assert.equal(filteredSheet.rowCount, 2);
    const firstNameIndex = headersRow.indexOf("First name") + 1;
    assert.equal(filteredSheet.getRow(2).getCell(firstNameIndex).value, "ExportAttributed");
  });
});

describe("QR backfill", () => {
  it("creates Main QR only for campaigns without one and is idempotent", async () => {
    const { backfillMissingQrCodes } = await import("../src/lib/qr-codes.js");
    const { getPool } = await import("@lead-capture/db");

    const campaign = await createCampaign(testServer.baseUrl, "Backfill Campaign");
    const untouched = await createCampaign(testServer.baseUrl, "Already Has QR Campaign");
    const existing = (await listQr(`?campaign=${untouched.id}`))[0];
    assert.ok(existing);

    const directUuid = randomUUID();
    const directResponse = await submitLead(
      testServer.baseUrl,
      campaign.id,
      directUuid,
      defaultLeadData({ firstName: "OldDirect" }),
    );
    assert.equal(directResponse.status, 201);

    await getPool().query("DELETE FROM qr_codes WHERE campaign_id = $1", [campaign.id]);
    assert.equal((await listQr(`?campaign=${campaign.id}`)).length, 0);

    const firstRun = await backfillMissingQrCodes();
    assert.equal(firstRun.length, 1);
    const created = firstRun[0];
    assert.ok(created);
    assert.equal(created.campaignId, campaign.id);

    const backfilled = await listQr(`?campaign=${campaign.id}`);
    assert.equal(backfilled.length, 1);
    const qr = backfilled[0];
    assert.ok(qr);
    assert.equal(qr.label, "Main QR");
    assert.equal(qr.isPrimary, true);
    assert.equal(qr.active, true);
    assert.equal(qr.leadCount, 0);

    const oldLead = await leadRow(directUuid);
    assert.ok(oldLead);
    assert.equal(oldLead.qr_code_id, null);

    const untouchedAfter = await listQr(`?campaign=${untouched.id}`);
    assert.equal(untouchedAfter.length, 1);
    assert.equal(untouchedAfter[0]?.id, existing.id);
    assert.equal(untouchedAfter[0]?.artifactSha256, existing.artifactSha256);

    const secondRun = await backfillMissingQrCodes();
    assert.equal(secondRun.length, 0);

    // Token issued by backfill opens the public form.
    const publicResponse = await fetch(
      `${testServer.baseUrl}/api/public/qr/${qr.publicToken}`,
    );
    assert.equal(publicResponse.status, 200);
  });
});
