import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import {
  countLeads,
  createCampaign,
  defaultLeadData,
  startServer,
  stopServer,
  submitLead,
  truncateAll,
  closePool,
  type TestServer,
} from "./helpers.js";

const TOTAL_SUBMISSIONS = 1000;
const CONCURRENCY = 500;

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

describe("public lead submission load test", () => {
  it(`stores ${TOTAL_SUBMISSIONS} submissions (${CONCURRENCY} concurrent, one IP) with no 5xx, no 429, and no duplicates`, async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Load Test Campaign");

    const uuids = Array.from({ length: TOTAL_SUBMISSIONS }, () => randomUUID());

    const statuses: number[] = [];
    for (
      let waveStart = 0;
      waveStart < uuids.length;
      waveStart += CONCURRENCY
    ) {
      const wave = uuids.slice(waveStart, waveStart + CONCURRENCY);
      const responses = await Promise.all(
        wave.map((clientUuid, index) =>
          submitLead(
            testServer.baseUrl,
            campaign.id,
            clientUuid,
            defaultLeadData({
              firstName: `Load${waveStart + index}`,
              email: `load${waveStart + index}@example.com`,
            }),
          ),
        ),
      );
      statuses.push(...responses.map((response) => response.status));
    }

    assert.equal(statuses.length, TOTAL_SUBMISSIONS);
    assert.equal(
      statuses.filter((status) => status === 201).length,
      TOTAL_SUBMISSIONS,
      "every unique submission should be a new lead",
    );
    assert.equal(
      statuses.filter((status) => status === 429).length,
      0,
      "the cohort rate limit must not reject this load",
    );
    assert.equal(
      statuses.filter((status) => status >= 500).length,
      0,
      "no server errors under load",
    );

    const storedRows = await countLeads();
    assert.equal(storedRows, TOTAL_SUBMISSIONS, "stored rows must equal unique client_uuids");
  });
});
