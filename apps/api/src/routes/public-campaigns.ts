import { Router, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import {
  buildLeadSubmissionValidator,
  LEAD_CREATED_EVENT,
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
}

interface LeadInsertRow {
  id: string;
  campaign_id: string;
  client_uuid: string;
  status: string;
  created_at: Date;
}

function mapCreatedLead(row: LeadInsertRow): CreatedLeadDTO {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    clientUuid: row.client_uuid,
    status: row.status,
    createdAt: row.created_at.toISOString(),
  };
}

export const publicCampaignsRouter = Router();

publicCampaignsRouter.get("/:id", async (req, res) => {
  const id = idParamSchema.parse(req.params.id);

  const result = await getPool().query<CampaignFormRow>(
    "SELECT id, name, field_schema FROM campaigns WHERE id = $1",
    [id],
  );
  const campaign = result.rows[0];
  if (!campaign) {
    throw new HttpError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found.");
  }

  const fields = [...campaign.field_schema].sort((a, b) => a.order - b.order);
  res.status(200).json({ id: campaign.id, name: campaign.name, fields });
});

publicCampaignsRouter.post("/:id/leads", leadRateLimiter, async (req, res) => {
  const id = idParamSchema.parse(req.params.id);

  const campaignResult = await getPool().query<CampaignFormRow>(
    "SELECT id, name, field_schema FROM campaigns WHERE id = $1",
    [id],
  );
  const campaign = campaignResult.rows[0];
  if (!campaign) {
    throw new HttpError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found.");
  }

  const validator = buildLeadSubmissionValidator(campaign.field_schema);
  const submission = validator.parse(req.body);

  const insertResult = await getPool().query<LeadInsertRow>(
    `INSERT INTO leads (campaign_id, client_uuid, data)
     VALUES ($1, $2, $3::jsonb)
     ON CONFLICT (client_uuid) DO NOTHING
     RETURNING id, campaign_id, client_uuid, status, created_at`,
    [id, submission.client_uuid, JSON.stringify(submission.data)],
  );

  const inserted = insertResult.rows[0];
  if (inserted) {
    const lead = mapCreatedLead(inserted);
    const eventLead: LeadDTO = {
      ...lead,
      campaignName: campaign.name,
      data: submission.data as Record<string, unknown>,
      score: null,
    };
    emitToAdmins(LEAD_CREATED_EVENT, eventLead);
    logger.info(
      { campaignId: lead.campaignId, leadId: lead.id, clientUuid: lead.clientUuid },
      "Lead created",
    );
    res.status(201).json({ lead });
    return;
  }

  const existingResult = await getPool().query<LeadInsertRow>(
    "SELECT id, campaign_id, client_uuid, status, created_at FROM leads WHERE client_uuid = $1",
    [submission.client_uuid],
  );
  const existing = existingResult.rows[0];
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
