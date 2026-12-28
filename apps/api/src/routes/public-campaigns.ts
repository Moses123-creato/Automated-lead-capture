import { Router, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import {
  buildLeadSubmissionValidator,
  CAMPAIGN_SLUG_PATTERN,
  LEAD_CREATED_EVENT,
  QR_TOKEN_PATTERN,
  type CampaignFieldSchema,
  type CreatedLeadDTO,
  type LeadDTO,
} from "@lead-capture/shared";
import { getPool } from "@lead-capture/db";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { emitToAdmins } from "../realtime/socket.js";
import { HttpError } from "../lib/http-error.js";

const idParamSchema = z.uuid({ error: "Campaign id must be a valid UUID." });
const slugParamSchema = z
  .string({ error: "Campaign slug must be text." })
  .regex(CAMPAIGN_SLUG_PATTERN, { error: "Campaign slug is invalid." });

/**
 * Public submission endpoint limiter. Defaults are sized for a whole
 * cohort (1,000 students) sharing one network IP; tune via
 * LEAD_RATE_LIMIT_MAX and LEAD_RATE_LIMIT_WINDOW_MS.
 */
const leadRateLimiter: RequestHandler = rateLimit({
  windowMs: env.LEAD_RATE_LIMIT_WINDOW_MS,
  limit: env.LEAD_RATE_LIMIT_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.setHeader(
      "Retry-After",
      String(Math.max(1, Math.ceil(env.LEAD_RATE_LIMIT_WINDOW_MS / 1000))),
    );
    res.status(429).json({
      error: {
        code: "RATE_LIMITED",
        message: "Too many submissions from this network. Please try again later.",
      },
    });
  },
});

interface CampaignFormRow {
  id: string;
  name: string;
  field_schema: CampaignFieldSchema;
  updated_at: Date;
}

interface LeadInsertRow {
  id: string;
  campaign_id: string;
  client_uuid: string;
  status: string;
  created_at: Date;
  qr_code_id: string | null;
}

interface LeadWithQrRow extends LeadInsertRow {
  qr_label: string | null;
}

interface QrLookupRow {
  id: string;
  label: string;
}

interface PublicQrRow {
  id: string;
  label: string;
  public_token: string;
  active: boolean;
  campaign_id: string;
  name: string;
  field_schema: CampaignFieldSchema;
  updated_at: Date;
}

function mapCreatedLead(row: LeadWithQrRow): CreatedLeadDTO {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    clientUuid: row.client_uuid,
    status: row.status,
    createdAt: row.created_at.toISOString(),
    qrCodeId: row.qr_code_id,
    qrLabel: row.qr_label,
  };
}

async function findLeadByUuid(clientUuid: string): Promise<LeadWithQrRow | null> {
  const result = await getPool().query<LeadWithQrRow>(
    `SELECT l.id, l.campaign_id, l.client_uuid, l.status, l.created_at,
            l.qr_code_id, q.label AS qr_label
       FROM leads l
       LEFT JOIN qr_codes q ON q.id = l.qr_code_id
      WHERE l.client_uuid = $1`,
    [clientUuid],
  );
  return result.rows[0] ?? null;
}

export const publicCampaignsRouter = Router();

publicCampaignsRouter.get("/:id", async (req, res) => {
  const id = idParamSchema.parse(req.params.id);

  const result = await getPool().query<CampaignFormRow>(
    "SELECT id, name, field_schema, updated_at FROM campaigns WHERE id = $1",
    [id],
  );
  const campaign = result.rows[0];
  if (!campaign) {
    throw new HttpError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found.");
  }

  const fields = [...campaign.field_schema].sort((a, b) => a.order - b.order);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ id: campaign.id, name: campaign.name, fields });
});

publicCampaignsRouter.get("/slug/:slug", async (req, res) => {
  const slug = slugParamSchema.parse(req.params.slug);

  const result = await getPool().query<CampaignFormRow>(
    "SELECT id, name, field_schema, updated_at FROM campaigns WHERE slug = $1",
    [slug],
  );
  const campaign = result.rows[0];
  if (!campaign) {
    throw new HttpError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found.");
  }

  const fields = [...campaign.field_schema].sort((a, b) => a.order - b.order);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ id: campaign.id, name: campaign.name, fields });
});

publicCampaignsRouter.post("/:id/leads", leadRateLimiter, async (req, res) => {
  const id = idParamSchema.parse(req.params.id);

  const campaignResult = await getPool().query<CampaignFormRow>(
    "SELECT id, name, field_schema, updated_at FROM campaigns WHERE id = $1",
    [id],
  );
  const campaign = campaignResult.rows[0];
  if (!campaign) {
    throw new HttpError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found.");
  }

  const validator = buildLeadSubmissionValidator(campaign.field_schema);
  const submission = validator.parse(req.body);

  let qrCode: QrLookupRow | null = null;
  if (submission.qr_token !== undefined) {
    const qrResult = await getPool().query<QrLookupRow>(
      `SELECT id, label FROM qr_codes
        WHERE public_token = $1 AND campaign_id = $2`,
      [submission.qr_token, id],
    );
    qrCode = qrResult.rows[0] ?? null;
    if (!qrCode) {
      throw new HttpError(
        400,
        "INVALID_QR_TOKEN",
        "This QR code is not valid for this form. Please scan the current code again.",
      );
    }
  }

  const insertResult = await getPool().query<LeadInsertRow>(
    `INSERT INTO leads (campaign_id, client_uuid, data, qr_code_id)
     VALUES ($1, $2, $3::jsonb, $4)
     ON CONFLICT (client_uuid) DO NOTHING
     RETURNING id, campaign_id, client_uuid, status, created_at, qr_code_id`,
    [id, submission.client_uuid, JSON.stringify(submission.data), qrCode?.id ?? null],
  );

  const inserted = insertResult.rows[0];
  if (inserted) {
    const lead = mapCreatedLead({ ...inserted, qr_label: qrCode?.label ?? null });
    const eventLead: LeadDTO = {
      id: lead.id,
      campaignId: lead.campaignId,
      campaignName: campaign.name,
      clientUuid: lead.clientUuid,
      data: submission.data as Record<string, unknown>,
      score: null,
      status: lead.status,
      createdAt: lead.createdAt,
      qrCodeId: lead.qrCodeId,
      qrLabel: lead.qrLabel,
    };
    emitToAdmins(LEAD_CREATED_EVENT, eventLead);
    logger.info(
      {
        campaignId: lead.campaignId,
        leadId: lead.id,
        clientUuid: lead.clientUuid,
        qrCodeId: lead.qrCodeId,
      },
      "Lead created",
    );
    res.status(201).json({ lead });
    return;
  }

  const existing = await findLeadByUuid(submission.client_uuid);
  if (!existing) {
    throw new HttpError(500, "INTERNAL_ERROR", "Lead could not be created.");
  }

  const lead = mapCreatedLead(existing);
  logger.info(
    { campaignId: id, leadId: lead.id, clientUuid: lead.clientUuid, duplicate: true },
    "Duplicate lead submission ignored",
  );
  res.status(200).json({ lead });
});

export const publicQrRouter = Router();

publicQrRouter.get("/:token", async (req, res) => {
  const token = req.params.token;
  if (typeof token !== "string" || !QR_TOKEN_PATTERN.test(token)) {
    throw new HttpError(404, "QR_NOT_FOUND", "This QR code was not found.");
  }

  const result = await getPool().query<PublicQrRow>(
    `SELECT q.id, q.label, q.public_token, q.active,
            c.id AS campaign_id, c.name, c.field_schema, c.updated_at
       FROM qr_codes q
       JOIN campaigns c ON c.id = q.campaign_id
      WHERE q.public_token = $1`,
    [token],
  );
  const row = result.rows[0];
  if (!row) {
    throw new HttpError(404, "QR_NOT_FOUND", "This QR code was not found.");
  }
  if (!row.active) {
    throw new HttpError(
      410,
      "QR_INACTIVE",
      "This QR code is no longer active. Please ask the admissions team for the current code.",
    );
  }

  const fields = [...row.field_schema].sort((a, b) => a.order - b.order);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    campaign: {
      id: row.campaign_id,
      name: row.name,
      fields,
      updatedAt: row.updated_at.toISOString(),
    },
    qr: { token: row.public_token, label: row.label },
  });
});
