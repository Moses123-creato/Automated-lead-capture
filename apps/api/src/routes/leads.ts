import { Router } from "express";
import { leadQuerySchema, type LeadDTO, type LeadScore } from "@lead-capture/shared";
import { getPool } from "@lead-capture/db";
import { requireAdmin } from "../middleware/require-admin.js";

interface LeadRow {
  id: string;
  campaign_id: string;
  campaign_name: string;
  client_uuid: string;
  data: Record<string, unknown>;
  score: string | null;
  status: string;
  created_at: Date;
  total_count: string;
}

function mapLead(row: LeadRow): LeadDTO {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    campaignName: row.campaign_name,
    clientUuid: row.client_uuid,
    data: row.data,
    score: (row.score as LeadScore | null) ?? null,
    status: row.status,
    createdAt: row.created_at.toISOString(),
  };
}

function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export const leadsRouter = Router();

leadsRouter.use(requireAdmin);

leadsRouter.get("/", async (req, res) => {
  const query = leadQuerySchema.parse(req.query);

  const where: string[] = [];
  const values: unknown[] = [];

  if (query.campaign !== undefined) {
    values.push(query.campaign);
    where.push(`l.campaign_id = $${values.length}`);
  }
  if (query.status !== undefined) {
    values.push(query.status);
    where.push(`l.status = $${values.length}`);
  }
  if (query.score !== undefined) {
    values.push(query.score);
    where.push(`l.score = $${values.length}`);
  }
  if (query.from !== undefined) {
    values.push(query.from);
    where.push(`l.created_at >= $${values.length}`);
  }
  if (query.to !== undefined) {
    values.push(query.to);
    where.push(`l.created_at <= $${values.length}`);
  }
  if (query.search !== undefined) {
    values.push(`%${escapeLike(query.search)}%`);
    where.push(
      `(l.data::text ILIKE $${values.length} ESCAPE '\\' OR c.name ILIKE $${values.length} ESCAPE '\\')`,
    );
  }

  values.push(query.pageSize);
  const limitIndex = values.length;
  values.push((query.page - 1) * query.pageSize);
  const offsetIndex = values.length;

  const result = await getPool().query<LeadRow>(
    `SELECT l.id, l.campaign_id, l.client_uuid, l.data, l.score, l.status, l.created_at,
            c.name AS campaign_name,
            COUNT(*) OVER() AS total_count
       FROM leads l
       JOIN campaigns c ON c.id = l.campaign_id
      ${where.length > 0 ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY l.created_at DESC, l.id DESC
      LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    values,
  );

  const total = result.rows[0] ? Number(result.rows[0].total_count) : 0;

  res.status(200).json({
    leads: result.rows.map(mapLead),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  });
});
