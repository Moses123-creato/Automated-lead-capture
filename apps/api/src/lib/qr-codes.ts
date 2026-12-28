import { createHash, randomBytes } from "node:crypto";
import QRCode from "qrcode";
import type { PoolClient } from "pg";
import {
  type QrCodeDTO,
  type QrCodePatchInput,
} from "@lead-capture/shared";
import { getPool } from "@lead-capture/db";
import { env } from "../config/env.js";
import { HttpError } from "./http-error.js";

export const QR_ARTIFACT_SIZE_PX = 1024;
export const QR_ERROR_CORRECTION = "M";
export const QR_QUIET_ZONE = 4;

export interface QrArtifactBundle {
  publicToken: string;
  publicUrl: string;
  png: Buffer;
  svg: string;
  artifactSha256: string;
}

export async function generateQrArtifacts(): Promise<QrArtifactBundle> {
  const publicToken = randomBytes(9).toString("base64url");
  const baseUrl = env.PUBLIC_URL.replace(/\/+$/, "");
  const publicUrl = `${baseUrl}/f/q/${publicToken}`;

  const png = await QRCode.toBuffer(publicUrl, {
    type: "png",
    width: QR_ARTIFACT_SIZE_PX,
    margin: QR_QUIET_ZONE,
    errorCorrectionLevel: QR_ERROR_CORRECTION,
  });
  const svg = await QRCode.toString(publicUrl, {
    type: "svg",
    margin: QR_QUIET_ZONE,
    errorCorrectionLevel: QR_ERROR_CORRECTION,
  });
  const artifactSha256 = createHash("sha256").update(png).digest("hex");

  return { publicToken, publicUrl, png, svg, artifactSha256 };
}

export interface InsertQrCodeOptions {
  campaignId: string;
  clientId: string | null;
  label: string;
  makePrimary: boolean;
  createdBy: string | null;
  artifacts: QrArtifactBundle;
}

/**
 * Inserts a QR code inside an existing transaction. The caller must already
 * hold a row lock on the parent campaign (`SELECT ... FOR UPDATE`).
 */
export async function insertQrCode(
  client: PoolClient,
  options: InsertQrCodeOptions,
): Promise<string> {
  const { artifacts } = options;

  const primaryResult = await client.query<{ id: string }>(
    "SELECT id FROM qr_codes WHERE campaign_id = $1 AND is_primary FOR UPDATE",
    [options.campaignId],
  );
  const makePrimary = options.makePrimary || primaryResult.rows.length === 0;

  if (makePrimary && primaryResult.rows.length > 0) {
    await client.query(
      "UPDATE qr_codes SET is_primary = false WHERE campaign_id = $1 AND is_primary",
      [options.campaignId],
    );
  }

  const insertResult = await client.query<{ id: string }>(
    `INSERT INTO qr_codes (
       campaign_id, client_id, public_token, label, is_primary, active,
       public_url, png, svg, artifact_sha256, artifact_size_px,
       error_correction, quiet_zone, created_by
     )
     VALUES ($1, $2, $3, $4, $5, true, $6, $7, $8, $9, $10, $11, $12, $13)
     RETURNING id`,
    [
      options.campaignId,
      options.clientId,
      artifacts.publicToken,
      options.label,
      makePrimary,
      artifacts.publicUrl,
      artifacts.png,
      artifacts.svg,
      artifacts.artifactSha256,
      QR_ARTIFACT_SIZE_PX,
      QR_ERROR_CORRECTION,
      QR_QUIET_ZONE,
      options.createdBy,
    ],
  );
  const row = insertResult.rows[0];
  if (!row) {
    throw new HttpError(500, "INTERNAL_ERROR", "QR code could not be created.");
  }
  return row.id;
}

interface QrCodeRow {
  id: string;
  campaign_id: string;
  campaign_name: string;
  campaign_slug: string | null;
  label: string;
  public_token: string;
  public_url: string;
  is_primary: boolean;
  active: boolean;
  lead_count: string;
  last_lead_at: Date | null;
  created_at: Date;
  deactivated_at: Date | null;
  artifact_sha256: string;
  artifact_size_px: number;
}

const QR_CODE_SELECT = `
  SELECT
    q.id,
    q.campaign_id,
    c.name AS campaign_name,
    c.slug AS campaign_slug,
    q.label,
    q.public_token,
    q.public_url,
    q.is_primary,
    q.active,
    q.artifact_sha256,
    q.artifact_size_px,
    q.created_at,
    q.deactivated_at,
    COUNT(l.id)::text AS lead_count,
    MAX(l.created_at) AS last_lead_at
  FROM qr_codes q
  JOIN campaigns c ON c.id = q.campaign_id
  LEFT JOIN leads l ON l.qr_code_id = q.id
`;

const QR_CODE_GROUP_BY = "GROUP BY q.id, c.id, c.name, c.slug, c.created_at";

function mapQrCode(row: QrCodeRow): QrCodeDTO {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    campaignName: row.campaign_name,
    campaignSlug: row.campaign_slug,
    label: row.label,
    publicToken: row.public_token,
    publicUrl: row.public_url,
    isPrimary: row.is_primary,
    active: row.active,
    leadCount: Number(row.lead_count ?? 0),
    lastLeadAt: row.last_lead_at ? row.last_lead_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
    deactivatedAt: row.deactivated_at ? row.deactivated_at.toISOString() : null,
    artifactSha256: row.artifact_sha256,
    artifactSizePx: row.artifact_size_px,
  };
}

export async function getQrCodeById(id: string): Promise<QrCodeDTO | null> {
  const result = await getPool().query<QrCodeRow>(
    `${QR_CODE_SELECT} WHERE q.id = $1 ${QR_CODE_GROUP_BY}`,
    [id],
  );
  const row = result.rows[0];
  return row ? mapQrCode(row) : null;
}

export async function listQrCodes(campaignId?: string): Promise<QrCodeDTO[]> {
  const result = await getPool().query<QrCodeRow>(
    `${QR_CODE_SELECT}
     ${campaignId ? "WHERE q.campaign_id = $1" : ""}
     ${QR_CODE_GROUP_BY}
     ORDER BY c.created_at DESC, c.id DESC, q.is_primary DESC, q.created_at DESC, q.id DESC`,
    campaignId ? [campaignId] : [],
  );
  return result.rows.map(mapQrCode);
}

export interface CreateQrCodeOptions {
  campaignId: string;
  label: string;
  makePrimary?: boolean;
  createdBy: string | null;
}

export async function createQrCode(options: CreateQrCodeOptions): Promise<QrCodeDTO> {
  // Generate before opening the transaction so generation failure never
  // leaves a transaction or a QR row without stored artifacts.
  const artifacts = await generateQrArtifacts();
  const client = await getPool().connect();
  let qrCodeId: string;
  try {
    await client.query("BEGIN");
    const campaignResult = await client.query<{ id: string; client_id: string | null }>(
      "SELECT id, client_id FROM campaigns WHERE id = $1 FOR UPDATE",
      [options.campaignId],
    );
    const campaign = campaignResult.rows[0];
    if (!campaign) {
      throw new HttpError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found.");
    }
    qrCodeId = await insertQrCode(client, {
      campaignId: campaign.id,
      clientId: campaign.client_id,
      label: options.label,
      makePrimary: options.makePrimary ?? true,
      createdBy: options.createdBy,
      artifacts,
    });
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }

  const qrCode = await getQrCodeById(qrCodeId);
  if (!qrCode) {
    throw new HttpError(500, "INTERNAL_ERROR", "Created QR code could not be loaded.");
  }
  return qrCode;
}

export async function updateQrCode(
  id: string,
  input: QrCodePatchInput,
): Promise<QrCodeDTO> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const locationResult = await client.query<{ campaign_id: string }>(
      "SELECT campaign_id FROM qr_codes WHERE id = $1",
      [id],
    );
    const campaignId = locationResult.rows[0]?.campaign_id;
    if (!campaignId) {
      throw new HttpError(404, "QR_NOT_FOUND", "QR code not found.");
    }

    await client.query("SELECT id FROM campaigns WHERE id = $1 FOR UPDATE", [campaignId]);

    const targetResult = await client.query<{
      id: string;
      campaign_id: string;
      active: boolean;
      is_primary: boolean;
    }>("SELECT id, campaign_id, active, is_primary FROM qr_codes WHERE id = $1 FOR UPDATE", [id]);
    const current = targetResult.rows[0];
    if (!current) {
      throw new HttpError(404, "QR_NOT_FOUND", "QR code not found.");
    }

    let nextActive = current.active;
    let nextPrimary = current.is_primary;

    if (input.active === false) {
      nextActive = false;
      nextPrimary = false;
    } else if (input.active === true) {
      nextActive = true;
    }

    if (input.isPrimary === true) {
      if (!nextActive) {
        throw new HttpError(
          409,
          "QR_INACTIVE",
          "QR code is paused and cannot be made current.",
        );
      }
      nextPrimary = true;
    } else if (input.isPrimary === false) {
      nextPrimary = false;
    }

    if (
      current.active === false &&
      input.active === true &&
      input.isPrimary === undefined
    ) {
      const primaryResult = await client.query<{ id: string }>(
        "SELECT id FROM qr_codes WHERE campaign_id = $1 AND is_primary",
        [campaignId],
      );
      if (primaryResult.rows.length === 0) {
        nextPrimary = true;
      }
    }

    if (nextPrimary && !current.is_primary) {
      await client.query(
        "UPDATE qr_codes SET is_primary = false WHERE campaign_id = $1 AND is_primary AND id <> $2",
        [campaignId, id],
      );
    }

    await client.query(
      `UPDATE qr_codes
       SET active = $2::boolean,
           is_primary = $3::boolean,
           deactivated_at = CASE
             WHEN $2::boolean THEN NULL
             WHEN deactivated_at IS NULL THEN now()
             ELSE deactivated_at
           END
       WHERE id = $1`,
      [id, nextActive, nextPrimary],
    );

    if (current.is_primary && !nextPrimary) {
      await client.query(
        `UPDATE qr_codes
         SET is_primary = true
         WHERE id = (
           SELECT id FROM qr_codes
           WHERE campaign_id = $1 AND active = true AND id <> $2
           ORDER BY created_at DESC, id DESC
           LIMIT 1
         )`,
        [campaignId, id],
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }

  const qrCode = await getQrCodeById(id);
  if (!qrCode) {
    throw new HttpError(404, "QR_NOT_FOUND", "QR code not found.");
  }
  return qrCode;
}

export interface QrArtifactRecord {
  id: string;
  label: string;
  publicToken: string;
  png: Buffer;
  svg: string;
  artifactSha256: string;
}

export async function getQrArtifactRecord(id: string): Promise<QrArtifactRecord | null> {
  const result = await getPool().query<{
    id: string;
    label: string;
    public_token: string;
    png: Buffer;
    svg: string;
    artifact_sha256: string;
  }>(
    `SELECT id, label, public_token, png, svg, artifact_sha256
     FROM qr_codes WHERE id = $1`,
    [id],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    label: row.label,
    publicToken: row.public_token,
    png: row.png,
    svg: row.svg,
    artifactSha256: row.artifact_sha256,
  };
}

export interface BackfilledQrCode {
  campaignId: string;
  campaignName: string;
  qrCodeId: string;
}

export async function backfillMissingQrCodes(): Promise<BackfilledQrCode[]> {
  const candidates = await getPool().query<{
    id: string;
    name: string;
    client_id: string | null;
  }>(
    `SELECT c.id, c.name, c.client_id
     FROM campaigns c
     WHERE NOT EXISTS (SELECT 1 FROM qr_codes q WHERE q.campaign_id = c.id)
     ORDER BY c.created_at ASC, c.id ASC`,
  );

  const created: BackfilledQrCode[] = [];
  for (const campaign of candidates.rows) {
    const artifacts = await generateQrArtifacts();
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const locked = await client.query<{ id: string }>(
        "SELECT id FROM campaigns WHERE id = $1 FOR UPDATE",
        [campaign.id],
      );
      if (locked.rows.length === 0) {
        await client.query("ROLLBACK");
        continue;
      }
      const existing = await client.query<{ id: string }>(
        "SELECT id FROM qr_codes WHERE campaign_id = $1 LIMIT 1",
        [campaign.id],
      );
      if (existing.rows.length > 0) {
        await client.query("ROLLBACK");
        continue;
      }
      const qrCodeId = await insertQrCode(client, {
        campaignId: campaign.id,
        clientId: campaign.client_id,
        label: "Main QR",
        makePrimary: true,
        createdBy: null,
        artifacts,
      });
      await client.query("COMMIT");
      created.push({
        campaignId: campaign.id,
        campaignName: campaign.name,
        qrCodeId,
      });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
  return created;
}
