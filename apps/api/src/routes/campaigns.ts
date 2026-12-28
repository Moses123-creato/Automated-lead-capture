import { Router } from "express";
import { z } from "zod";
import {
  campaignCreateSchema,
  campaignUpdateSchema,
  DEFAULT_CAMPAIGN_FIELD_SCHEMA,
  type CampaignDTO,
  type FieldDefinition,
} from "@lead-capture/shared";
import { getPool } from "@lead-capture/db";
import { logger } from "../config/logger.js";
import { HttpError } from "../lib/http-error.js";
import { generateQrArtifacts, insertQrCode } from "../lib/qr-codes.js";
import { slugifyCampaignName } from "../lib/slug.js";
import { requireAdmin } from "../middleware/require-admin.js";

interface CampaignRow {
  id: string;
  name: string;
  slug: string | null;
  field_schema: FieldDefinition[];
  created_at: Date;
  updated_at: Date;
}

const CAMPAIGN_COLUMNS = "id, name, slug, field_schema, created_at, updated_at";

const idParamSchema = z.uuid({ error: "Campaign id must be a valid UUID." });

function mapCampaign(row: CampaignRow): CampaignDTO {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    fieldSchema: row.field_schema,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export const campaignsRouter = Router();

campaignsRouter.use(requireAdmin);

campaignsRouter.post("/", async (req, res) => {
  const input = campaignCreateSchema.parse(req.body);
  const artifacts = await generateQrArtifacts();

  const client = await getPool().connect();
  let row: CampaignRow | undefined;
  try {
    await client.query("BEGIN");
    const slugBase = slugifyCampaignName(input.name);
    for (let attempt = 1; attempt <= 100; attempt += 1) {
      const slug = attempt === 1 ? slugBase : `${slugBase}-${attempt}`;
      const result = await client.query<CampaignRow>(
        `INSERT INTO campaigns (name, slug, field_schema)
         VALUES ($1, $2, $3::jsonb)
         ON CONFLICT (slug) DO NOTHING
         RETURNING ${CAMPAIGN_COLUMNS}`,
        [input.name, slug, JSON.stringify(DEFAULT_CAMPAIGN_FIELD_SCHEMA)],
      );
      row = result.rows[0];
      if (row) break;
    }
    if (!row) {
      throw new HttpError(500, "INTERNAL_ERROR", "Campaign could not be created.");
    }
    await insertQrCode(client, {
      campaignId: row.id,
      clientId: null,
      label: "Main QR",
      makePrimary: true,
      createdBy: req.admin?.id ?? null,
      artifacts,
    });
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }

  logger.info({ campaignId: row.id }, "Campaign created");
  res.status(201).json({ campaign: mapCampaign(row) });
});

campaignsRouter.get("/", async (_req, res) => {
  const result = await getPool().query<CampaignRow>(
    `SELECT ${CAMPAIGN_COLUMNS} FROM campaigns ORDER BY created_at DESC`,
  );

  res.status(200).json({ campaigns: result.rows.map(mapCampaign) });
});

campaignsRouter.get("/:id", async (req, res) => {
  const id = idParamSchema.parse(req.params.id);

  const result = await getPool().query<CampaignRow>(
    `SELECT ${CAMPAIGN_COLUMNS} FROM campaigns WHERE id = $1`,
    [id],
  );
  const row = result.rows[0];
  if (!row) {
    throw new HttpError(404, "NOT_FOUND", "Campaign not found.");
  }

  res.status(200).json({ campaign: mapCampaign(row) });
});

campaignsRouter.patch("/:id", async (req, res) => {
  const id = idParamSchema.parse(req.params.id);
  const input = campaignUpdateSchema.parse(req.body);

  const sets: string[] = [];
  const values: unknown[] = [];
  if (input.name !== undefined) {
    values.push(input.name);
    sets.push(`name = $${values.length}`);
  }
  if (input.field_schema !== undefined) {
    values.push(JSON.stringify(input.field_schema));
    sets.push(`field_schema = $${values.length}::jsonb`);
  }
  values.push(id);

  const result = await getPool().query<CampaignRow>(
    `UPDATE campaigns
     SET ${sets.join(", ")}, updated_at = now()
     WHERE id = $${values.length}
     RETURNING ${CAMPAIGN_COLUMNS}`,
    values,
  );
  const row = result.rows[0];
  if (!row) {
    throw new HttpError(404, "NOT_FOUND", "Campaign not found.");
  }

  logger.info({ campaignId: row.id }, "Campaign updated");
  res.status(200).json({ campaign: mapCampaign(row) });
});

campaignsRouter.delete("/:id", async (req, res) => {
  const id = idParamSchema.parse(req.params.id);
  const pool = getPool();

  const countResult = await pool.query<{ count: string }>(
    "SELECT COUNT(*) AS count FROM leads WHERE campaign_id = $1",
    [id],
  );
  const leadCount = Number(countResult.rows[0]?.count ?? 0);
  if (leadCount > 0) {
    throw new HttpError(409, "CAMPAIGN_HAS_LEADS", "Campaign has leads and cannot be deleted.", {
      leadCount,
    });
  }

  let deletedId: string | undefined;
  try {
    const result = await pool.query<{ id: string }>(
      "DELETE FROM campaigns WHERE id = $1 RETURNING id",
      [id],
    );
    deletedId = result.rows[0]?.id;
  } catch (error) {
    if ((error as { code?: string }).code === "23503") {
      throw new HttpError(409, "CAMPAIGN_HAS_LEADS", "Campaign has leads and cannot be deleted.", {
        leadCount,
      });
    }
    throw error;
  }

  if (!deletedId) {
    throw new HttpError(404, "NOT_FOUND", "Campaign not found.");
  }

  logger.info({ campaignId: deletedId }, "Campaign deleted");
  res.status(204).send();
});
