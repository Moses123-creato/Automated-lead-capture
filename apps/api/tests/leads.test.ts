import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import type { LeadDTO } from "@lead-capture/shared";
import {
  adminHeaders,
  countLeadsByUuid,
  createCampaign,
  defaultLeadData,
  getLeadByUuid,
  startServer,
  stopServer,
  submitLead,
  truncateAll,
  closePool,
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

describe("public lead submission", () => {
  it("accepts a valid submission (201) and stores score NULL, status new", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Valid Lead Campaign");
    const clientUuid = randomUUID();

    const response = await submitLead(
      testServer.baseUrl,
      campaign.id,
      clientUuid,
      defaultLeadData(),
    );
    assert.equal(response.status, 201);

    const body = (await response.json()) as { lead: LeadDTO };
    assert.equal(body.lead.campaignId, campaign.id);
    assert.equal(body.lead.clientUuid, clientUuid);
    assert.equal(body.lead.status, "new");
    assert.ok(body.lead.id);
    assert.ok(body.lead.createdAt);

    const row = await getLeadByUuid(clientUuid);
    assert.ok(row);
    assert.equal(row.campaign_id, campaign.id);
    assert.equal(row.status, "new");
    assert.equal(row.score, null);
    assert.equal(row.data.email, "ama.owusu@example.com");
    assert.equal(row.data.consent, true);
  });

  it("rejects an unknown data key (400)", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Unknown Key Campaign");

    const response = await submitLead(
      testServer.baseUrl,
      campaign.id,
      randomUUID(),
      defaultLeadData({ nickname: "Ama" }),
    );
    assert.equal(response.status, 400);
  });

  it("rejects an invalid email (400)", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Bad Email Campaign");

    const response = await submitLead(
      testServer.baseUrl,
      campaign.id,
      randomUUID(),
      defaultLeadData({ email: "not-an-email" }),
    );
    assert.equal(response.status, 400);
  });

  it("rejects an invalid select option (400)", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Bad Option Campaign");

    const response = await submitLead(
      testServer.baseUrl,
      campaign.id,
      randomUUID(),
      defaultLeadData({ program: "PhD" }),
    );
    assert.equal(response.status, 400);
  });

  it("rejects a future date of birth (400)", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Future DOB Campaign");

    const response = await submitLead(
      testServer.baseUrl,
      campaign.id,
      randomUUID(),
      defaultLeadData({ dateOfBirth: "2999-01-01" }),
    );
    assert.equal(response.status, 400);
    const body = (await response.json()) as {
      error: { details?: { issues: { message: string }[] } };
    };
    const messages = body.error.details?.issues.map((issue) => issue.message) ?? [];
    assert.ok(messages.includes("Date of birth cannot be in the future."));
  });

  it("rejects a missing required field (400)", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Missing Field Campaign");

    const response = await submitLead(
      testServer.baseUrl,
      campaign.id,
      randomUUID(),
      defaultLeadData({ email: undefined }),
    );
    assert.equal(response.status, 400);
  });

  it("rejects a missing consent (400)", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Missing Consent Campaign");

    const response = await submitLead(
      testServer.baseUrl,
      campaign.id,
      randomUUID(),
      defaultLeadData({ consent: undefined }),
    );
    assert.equal(response.status, 400);
  });

  it("rejects consent false (400)", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "False Consent Campaign");

    const response = await submitLead(
      testServer.baseUrl,
      campaign.id,
      randomUUID(),
      defaultLeadData({ consent: false }),
    );
    assert.equal(response.status, 400);
    const body = (await response.json()) as {
      error: { details?: { issues: { message: string }[] } };
    };
    const messages = body.error.details?.issues.map((issue) => issue.message) ?? [];
    assert.ok(
      messages.includes(
        "I agree that my details may be stored and used to contact me about admission.",
      ),
    );
  });

  it("rejects an invalid client_uuid (400)", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Bad Uuid Campaign");

    const response = await fetch(
      `${testServer.baseUrl}/api/public/campaigns/${campaign.id}/leads`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ client_uuid: "not-a-uuid", data: defaultLeadData() }),
      },
    );
    assert.equal(response.status, 400);
  });

  it("returns 404 for an unknown campaign", async () => {
    const response = await submitLead(
      testServer.baseUrl,
      randomUUID(),
      randomUUID(),
      defaultLeadData(),
    );
    assert.equal(response.status, 404);
    const body = (await response.json()) as { error: { code: string } };
    assert.equal(body.error.code, "CAMPAIGN_NOT_FOUND");
  });

  it("returns 400 for an invalid campaign id", async () => {
    const response = await fetch(`${testServer.baseUrl}/api/public/campaigns/not-a-uuid/leads`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ client_uuid: randomUUID(), data: defaultLeadData() }),
    });
    assert.equal(response.status, 400);
  });
});

describe("duplicate submission idempotency", () => {
  it("answers the same body with 201 then 200 and stores one row", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Duplicate Campaign");
    const clientUuid = randomUUID();

    const first = await submitLead(
      testServer.baseUrl,
      campaign.id,
      clientUuid,
      defaultLeadData(),
    );
    assert.equal(first.status, 201);
    const firstBody = (await first.json()) as { lead: LeadDTO };

    const second = await submitLead(
      testServer.baseUrl,
      campaign.id,
      clientUuid,
      defaultLeadData({ firstName: "DifferentName" }),
    );
    assert.equal(second.status, 200);
    const secondBody = (await second.json()) as { lead: LeadDTO };

    assert.deepEqual(secondBody.lead, firstBody.lead);
    assert.equal(await countLeadsByUuid(clientUuid), 1);
  });

  it("stores exactly one row when 50 concurrent submissions share a client_uuid", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Concurrent Campaign");
    const clientUuid = randomUUID();

    const responses = await Promise.all(
      Array.from({ length: 50 }, () =>
        submitLead(testServer.baseUrl, campaign.id, clientUuid, defaultLeadData()),
      ),
    );

    const statuses = responses.map((response) => response.status);
    assert.ok(statuses.every((status) => status === 200 || status === 201));
    assert.equal(statuses.filter((status) => status === 201).length, 1);
    assert.equal(statuses.filter((status) => status === 200).length, 49);

    const bodies = await Promise.all(responses.map((response) => response.json()));
    const ids = new Set(
      bodies.map((body) => (body as { lead: LeadDTO }).lead.id),
    );
    assert.equal(ids.size, 1);

    assert.equal(await countLeadsByUuid(clientUuid), 1);
  });
});

describe("admin lead listing", () => {
  before(async () => {
    await truncateAll();
  });

  it("paginates newest first and applies filters", async () => {
    const campaignA = await createCampaign(testServer.baseUrl, "Filter Campaign Alpha");
    const campaignB = await createCampaign(testServer.baseUrl, "Filter Campaign Beta");

    const uuidOldest = randomUUID();
    const uuidMiddle = randomUUID();
    const uuidNewest = randomUUID();

    const oldest = await submitLead(
      testServer.baseUrl,
      campaignA.id,
      uuidOldest,
      defaultLeadData({ firstName: "OldestLead" }),
    );
    assert.equal(oldest.status, 201);
    const middle = await submitLead(
      testServer.baseUrl,
      campaignB.id,
      uuidMiddle,
      defaultLeadData({ firstName: "MiddleLead" }),
    );
    assert.equal(middle.status, 201);
    const newest = await submitLead(
      testServer.baseUrl,
      campaignA.id,
      uuidNewest,
      defaultLeadData({ firstName: "NewestLead" }),
    );
    assert.equal(newest.status, 201);

    const headers = await adminHeaders(testServer.baseUrl);

    const listResponse = await fetch(`${testServer.baseUrl}/api/leads`, { headers });
    assert.equal(listResponse.status, 200);
    const listBody = (await listResponse.json()) as {
      leads: LeadDTO[];
      pagination: { page: number; pageSize: number; total: number; totalPages: number };
    };
    assert.equal(listBody.pagination.total, 3);
    assert.deepEqual(
      listBody.leads.map((lead) => lead.clientUuid),
      [uuidNewest, uuidMiddle, uuidOldest],
    );

    const pageResponse = await fetch(`${testServer.baseUrl}/api/leads?page=2&pageSize=2`, {
      headers,
    });
    const pageBody = (await pageResponse.json()) as {
      leads: LeadDTO[];
      pagination: { page: number; pageSize: number; total: number; totalPages: number };
    };
    assert.equal(pageBody.leads.length, 1);
    assert.equal(pageBody.pagination.total, 3);
    assert.equal(pageBody.pagination.totalPages, 2);
    assert.equal(pageBody.leads[0]?.clientUuid, uuidOldest);

    const campaignResponse = await fetch(
      `${testServer.baseUrl}/api/leads?campaign=${campaignA.id}`,
      { headers },
    );
    const campaignBody = (await campaignResponse.json()) as { leads: LeadDTO[] };
    assert.equal(campaignBody.leads.length, 2);
    assert.ok(
      campaignBody.leads.every((lead) => lead.campaignId === campaignA.id),
    );

    const statusResponse = await fetch(`${testServer.baseUrl}/api/leads?status=new`, { headers });
    const statusBody = (await statusResponse.json()) as { leads: LeadDTO[] };
    assert.equal(statusBody.leads.length, 3);

    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const fromResponse = await fetch(`${testServer.baseUrl}/api/leads?from=${today}`, {
      headers,
    });
    const fromBody = (await fromResponse.json()) as { leads: LeadDTO[] };
    assert.equal(fromBody.leads.length, 3);

    const toResponse = await fetch(`${testServer.baseUrl}/api/leads?to=${yesterday}`, {
      headers,
    });
    const toBody = (await toResponse.json()) as { leads: LeadDTO[] };
    assert.equal(toBody.leads.length, 0);

    const searchResponse = await fetch(`${testServer.baseUrl}/api/leads?search=MiddleLead`, {
      headers,
    });
    const searchBody = (await searchResponse.json()) as { leads: LeadDTO[] };
    assert.equal(searchBody.leads.length, 1);
    assert.equal(searchBody.leads[0]?.clientUuid, uuidMiddle);

    const campaignSearchResponse = await fetch(
      `${testServer.baseUrl}/api/leads?search=Alpha`,
      { headers },
    );
    const campaignSearchBody = (await campaignSearchResponse.json()) as { leads: LeadDTO[] };
    assert.equal(campaignSearchBody.leads.length, 2);
    assert.deepEqual(
      campaignSearchBody.leads.map((lead) => lead.clientUuid),
      [uuidNewest, uuidOldest],
    );

    const likeEscapeResponse = await fetch(`${testServer.baseUrl}/api/leads?search=Am%25`, {
      headers,
    });
    const likeEscapeBody = (await likeEscapeResponse.json()) as { leads: LeadDTO[] };
    assert.equal(likeEscapeBody.leads.length, 0);

    const scoreResponse = await fetch(`${testServer.baseUrl}/api/leads?score=hot`, { headers });
    const scoreBody = (await scoreResponse.json()) as { leads: LeadDTO[] };
    assert.equal(scoreBody.leads.length, 0);
  });
});
