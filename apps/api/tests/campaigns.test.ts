import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import {
  DEFAULT_CAMPAIGN_FIELD_SCHEMA,
  type CampaignDTO,
  type FieldDefinition,
} from "@lead-capture/shared";
import {
  adminHeaders,
  createCampaign,
  defaultLeadData,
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

describe("admin campaign endpoints require a valid admin session", () => {
  const adminRoutes = [
    { method: "POST", path: () => "/api/campaigns" },
    { method: "GET", path: () => "/api/campaigns" },
    { method: "GET", path: () => `/api/campaigns/${randomUUID()}` },
    { method: "PATCH", path: () => `/api/campaigns/${randomUUID()}` },
    { method: "DELETE", path: () => `/api/campaigns/${randomUUID()}` },
    { method: "GET", path: () => "/api/leads" },
  ] as const;

  for (const route of adminRoutes) {
    it(`rejects ${route.method} ${route.path().split("?")[0]} without a token (401)`, async () => {
      const response = await fetch(`${testServer.baseUrl}${route.path()}`, {
        method: route.method,
        headers: { "content-type": "application/json" },
        body: route.method === "GET" || route.method === "DELETE" ? undefined : "{}",
      });
      assert.equal(response.status, 401);
      const body = (await response.json()) as { error: { code: string } };
      assert.equal(body.error.code, "UNAUTHORIZED");
    });

    it(`rejects ${route.method} ${route.path().split("?")[0]} with a bad token (401)`, async () => {
      const response = await fetch(`${testServer.baseUrl}${route.path()}`, {
        method: route.method,
        headers: {
          "content-type": "application/json",
          authorization: "Bearer not-a-real-token",
        },
        body: route.method === "GET" || route.method === "DELETE" ? undefined : "{}",
      });
      assert.equal(response.status, 401);
      const body = (await response.json()) as { error: { code: string } };
      assert.equal(body.error.code, "UNAUTHORIZED");
    });
  }
});

describe("campaign creation", () => {
  it("applies the default field schema to every new campaign", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Default Schema Campaign");

    assert.ok(campaign.id);
    assert.equal(campaign.name, "Default Schema Campaign");
    assert.deepEqual(campaign.fieldSchema, DEFAULT_CAMPAIGN_FIELD_SCHEMA);
    assert.ok(campaign.createdAt);
    assert.ok(campaign.updatedAt);
  });

  it("generates a readable unique slug and keeps it stable on rename", async () => {
    const first = await createCampaign(testServer.baseUrl, "Slug Test Campaign!");
    assert.equal(first.slug, "slug-test-campaign");

    const second = await createCampaign(testServer.baseUrl, "Slug Test Campaign");
    assert.equal(second.slug, "slug-test-campaign-2");

    const response = await fetch(`${testServer.baseUrl}/api/campaigns/${first.id}`, {
      method: "PATCH",
      headers: await adminHeaders(testServer.baseUrl),
      body: JSON.stringify({ name: "Renamed Campaign" }),
    });
    assert.equal(response.status, 200);
    const body = (await response.json()) as { campaign: CampaignDTO };
    assert.equal(body.campaign.name, "Renamed Campaign");
    assert.equal(body.campaign.slug, "slug-test-campaign");
  });

  it("rejects an empty name (400)", async () => {
    const response = await fetch(`${testServer.baseUrl}/api/campaigns`, {
      method: "POST",
      headers: await adminHeaders(testServer.baseUrl),
      body: JSON.stringify({ name: "   " }),
    });
    assert.equal(response.status, 400);
  });
});

describe("campaign retrieval", () => {
  it("lists campaigns newest first", async () => {
    const first = await createCampaign(testServer.baseUrl, "List Campaign A");
    const second = await createCampaign(testServer.baseUrl, "List Campaign B");

    const response = await fetch(`${testServer.baseUrl}/api/campaigns`, {
      headers: await adminHeaders(testServer.baseUrl),
    });
    assert.equal(response.status, 200);
    const body = (await response.json()) as { campaigns: CampaignDTO[] };

    const ids = body.campaigns.map((campaign) => campaign.id);
    assert.ok(ids.includes(first.id));
    assert.ok(ids.includes(second.id));
    assert.ok(ids.indexOf(second.id) < ids.indexOf(first.id));
  });

  it("returns a single campaign", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Single Campaign");

    const response = await fetch(`${testServer.baseUrl}/api/campaigns/${campaign.id}`, {
      headers: await adminHeaders(testServer.baseUrl),
    });
    assert.equal(response.status, 200);
    const body = (await response.json()) as { campaign: CampaignDTO };
    assert.equal(body.campaign.id, campaign.id);
    assert.equal(body.campaign.name, "Single Campaign");
  });

  it("returns 404 for an unknown campaign", async () => {
    const response = await fetch(`${testServer.baseUrl}/api/campaigns/${randomUUID()}`, {
      headers: await adminHeaders(testServer.baseUrl),
    });
    assert.equal(response.status, 404);
    const body = (await response.json()) as { error: { code: string } };
    assert.equal(body.error.code, "NOT_FOUND");
  });

  it("returns 400 for an invalid campaign id", async () => {
    const response = await fetch(`${testServer.baseUrl}/api/campaigns/not-a-uuid`, {
      headers: await adminHeaders(testServer.baseUrl),
    });
    assert.equal(response.status, 400);
  });
});

describe("campaign updates", () => {
  it("updates the name and field_schema and bumps updated_at", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Patch Campaign");

    const replacementSchema: FieldDefinition[] = [
      { key: "fullName", label: "Full name", type: "text", required: true, options: [], order: 1 },
      { key: "email", label: "Email address", type: "email", required: true, options: [], order: 2 },
    ];

    const response = await fetch(`${testServer.baseUrl}/api/campaigns/${campaign.id}`, {
      method: "PATCH",
      headers: await adminHeaders(testServer.baseUrl),
      body: JSON.stringify({ name: "Patched Campaign", field_schema: replacementSchema }),
    });
    assert.equal(response.status, 200);
    const body = (await response.json()) as { campaign: CampaignDTO };

    assert.equal(body.campaign.name, "Patched Campaign");
    assert.deepEqual(body.campaign.fieldSchema, replacementSchema);
    assert.ok(Date.parse(body.campaign.updatedAt) > Date.parse(campaign.updatedAt));
  });

  it("never retro-applies schema changes to stored leads", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Retro Campaign");
    const clientUuid = randomUUID();

    const submitted = await submitLead(
      testServer.baseUrl,
      campaign.id,
      clientUuid,
      defaultLeadData({ firstName: "OriginalName" }),
    );
    assert.equal(submitted.status, 201);

    // Rename the firstName field after the lead was stored.
    const renamedSchema = campaign.fieldSchema.map((field) =>
      field.key === "firstName" ? { ...field, key: "givenName", label: "Given name" } : field,
    );
    const patch = await fetch(`${testServer.baseUrl}/api/campaigns/${campaign.id}`, {
      method: "PATCH",
      headers: await adminHeaders(testServer.baseUrl),
      body: JSON.stringify({ field_schema: renamedSchema }),
    });
    assert.equal(patch.status, 200);

    const leadsResponse = await fetch(
      `${testServer.baseUrl}/api/leads?campaign=${campaign.id}`,
      { headers: await adminHeaders(testServer.baseUrl) },
    );
    assert.equal(leadsResponse.status, 200);
    const leadsBody = (await leadsResponse.json()) as {
      leads: { data: Record<string, unknown> }[];
    };

    assert.equal(leadsBody.leads.length, 1);
    assert.equal(leadsBody.leads[0]?.data.firstName, "OriginalName");
    assert.equal(leadsBody.leads[0]?.data.givenName, undefined);
  });

  it("returns 404 when patching an unknown campaign", async () => {
    const response = await fetch(`${testServer.baseUrl}/api/campaigns/${randomUUID()}`, {
      method: "PATCH",
      headers: await adminHeaders(testServer.baseUrl),
      body: JSON.stringify({ name: "Nope" }),
    });
    assert.equal(response.status, 404);
  });

  it("rejects an invalid field_schema (400)", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Bad Schema Campaign");

    const response = await fetch(`${testServer.baseUrl}/api/campaigns/${campaign.id}`, {
      method: "PATCH",
      headers: await adminHeaders(testServer.baseUrl),
      body: JSON.stringify({
        field_schema: [{ key: "x", label: "X", type: "select", required: false, options: [], order: 1 }],
      }),
    });
    assert.equal(response.status, 400);
  });
});

describe("campaign deletion", () => {
  it("deletes a campaign without leads (204)", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Deletable Campaign");

    const response = await fetch(`${testServer.baseUrl}/api/campaigns/${campaign.id}`, {
      method: "DELETE",
      headers: await adminHeaders(testServer.baseUrl),
    });
    assert.equal(response.status, 204);

    const check = await fetch(`${testServer.baseUrl}/api/campaigns/${campaign.id}`, {
      headers: await adminHeaders(testServer.baseUrl),
    });
    assert.equal(check.status, 404);
  });

  it("refuses to delete a campaign that has leads (409)", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Protected Campaign");
    const submitted = await submitLead(
      testServer.baseUrl,
      campaign.id,
      randomUUID(),
      defaultLeadData(),
    );
    assert.equal(submitted.status, 201);

    const response = await fetch(`${testServer.baseUrl}/api/campaigns/${campaign.id}`, {
      method: "DELETE",
      headers: await adminHeaders(testServer.baseUrl),
    });
    assert.equal(response.status, 409);
    const body = (await response.json()) as {
      error: { code: string; details?: { leadCount?: number } };
    };
    assert.equal(body.error.code, "CAMPAIGN_HAS_LEADS");
    assert.equal(body.error.details?.leadCount, 1);

    const check = await fetch(`${testServer.baseUrl}/api/campaigns/${campaign.id}`, {
      headers: await adminHeaders(testServer.baseUrl),
    });
    assert.equal(check.status, 200);
  });
});
