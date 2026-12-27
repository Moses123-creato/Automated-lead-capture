import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { io as createClient, type Socket } from "socket.io-client";
import { LEAD_CREATED_EVENT, type LeadDTO } from "@lead-capture/shared";
import {
  createCampaign,
  defaultLeadData,
  getAdminToken,
  getLeadByUuid,
  startServer,
  stopServer,
  submitLead,
  truncateAll,
  closePool,
  type TestServer,
} from "./helpers.js";

let testServer: TestServer;
const sockets: Socket[] = [];

before(async () => {
  await truncateAll();
  testServer = await startServer({ realtime: true });
});

after(async () => {
  for (const socket of sockets) {
    socket.disconnect();
  }
  await stopServer(testServer);
  await truncateAll();
  await closePool();
});

function connect(auth: Record<string, unknown>): Socket {
  const socket = createClient(testServer.baseUrl, {
    auth,
    transports: ["websocket"],
    reconnection: false,
    forceNew: true,
  });
  sockets.push(socket);
  return socket;
}

function expectConnectError(socket: Socket): Promise<string> {
  return new Promise((resolve, reject) => {
    socket.once("connect_error", (error) => resolve(error.message));
    socket.once("connect", () => reject(new Error("Socket connected unexpectedly.")));
  });
}

function waitForConnect(socket: Socket): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("connect_error", (error) =>
      reject(new Error(`Socket connection failed: ${error.message}`)),
    );
  });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("realtime lead events", () => {
  it("rejects sockets with a missing or invalid admin token", async () => {
    const missingToken = connect({});
    assert.equal(await expectConnectError(missingToken), "UNAUTHORIZED");

    const badToken = connect({ token: "not-a-valid-token" });
    assert.equal(await expectConnectError(badToken), "UNAUTHORIZED");
  });

  it("delivers lead:created to authenticated admins after commit, once per lead", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Realtime Campaign");
    const token = await getAdminToken(testServer.baseUrl);
    const socket = connect({ token });
    await waitForConnect(socket);

    const clientUuid = randomUUID();
    const data = defaultLeadData({ firstName: "Realtime" });
    const events: LeadDTO[] = [];
    const received = new Promise<LeadDTO>((resolve) => {
      socket.on(LEAD_CREATED_EVENT, (payload: LeadDTO) => {
        events.push(payload);
        resolve(payload);
      });
    });

    const response = await submitLead(testServer.baseUrl, campaign.id, clientUuid, data);
    assert.equal(response.status, 201);
    const body = (await response.json()) as { lead: { id: string } };

    const event = await received;
    assert.equal(event.id, body.lead.id);
    assert.equal(event.campaignId, campaign.id);
    assert.equal(event.campaignName, "Realtime Campaign");
    assert.equal(event.clientUuid, clientUuid);
    assert.deepEqual(event.data, data);
    assert.equal(event.score, null);
    assert.equal(event.status, "new");

    // The row must already be committed when the event is delivered.
    const row = await getLeadByUuid(clientUuid);
    assert.ok(row);
    assert.equal(row.id, event.id);

    // A duplicate submission answers 200 with the same body and emits nothing.
    const duplicate = await submitLead(testServer.baseUrl, campaign.id, clientUuid, data);
    assert.equal(duplicate.status, 200);
    const duplicateBody = await duplicate.json();
    assert.deepEqual(duplicateBody, body);

    await wait(300);
    assert.equal(events.length, 1);

    socket.disconnect();
  });

  it("emits QR attribution once for a new lead and never for duplicates", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Realtime QR Campaign");
    const token = await getAdminToken(testServer.baseUrl);
    const qrResponse = await fetch(
      `${testServer.baseUrl}/api/qr-codes?campaign=${campaign.id}`,
      { headers: { authorization: `Bearer ${token}` } },
    );
    assert.equal(qrResponse.status, 200);
    const qrBody = (await qrResponse.json()) as {
      qrCodes: Array<{ id: string; publicToken: string; label: string }>;
    };
    const qr = qrBody.qrCodes[0];
    assert.ok(qr);

    const socket = connect({ token });
    await waitForConnect(socket);
    const events: LeadDTO[] = [];
    socket.on(LEAD_CREATED_EVENT, (payload: LeadDTO) => events.push(payload));

    const clientUuid = randomUUID();
    const data = defaultLeadData({ firstName: "QrRealtime" });
    const first = await submitLead(
      testServer.baseUrl,
      campaign.id,
      clientUuid,
      data,
      qr.publicToken,
    );
    assert.equal(first.status, 201);
    const firstBody = (await first.json()) as { lead: { id: string } };
    assert.equal(events.length <= 1, true);

    await wait(300);
    assert.equal(events.length, 1);
    const event = events[0];
    assert.ok(event);
    assert.equal(event.id, firstBody.lead.id);
    assert.equal(event.qrCodeId, qr.id);
    assert.equal(event.qrLabel, qr.label);

    const duplicate = await submitLead(
      testServer.baseUrl,
      campaign.id,
      clientUuid,
      data,
      qr.publicToken,
    );
    assert.equal(duplicate.status, 200);
    await wait(300);
    assert.equal(events.length, 1);

    socket.disconnect();
  });

  it("does not fail lead submissions when realtime is unavailable", async () => {
    const campaign = await createCampaign(testServer.baseUrl, "Realtime Down Campaign");

    // Simulate a broadcast failure (broken transport, closed engine, etc.).
    assert.ok(testServer.io);
    testServer.io.emit = () => {
      throw new Error("realtime unavailable");
    };

    const response = await submitLead(
      testServer.baseUrl,
      campaign.id,
      randomUUID(),
      defaultLeadData(),
    );
    assert.equal(response.status, 201);
  });
});
