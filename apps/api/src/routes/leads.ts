import { Router } from "express";
import ExcelJS from "exceljs";
import {
  leadQuerySchema,
  type FieldDefinition,
  type LeadDTO,
  type LeadScore,
} from "@lead-capture/shared";
import { getPool } from "@lead-capture/db";
import { HttpError } from "../lib/http-error.js";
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

interface ExportLeadRow {
  id: string;
  campaign_id: string;
  campaign_name: string;
  client_uuid: string;
  data: Record<string, unknown>;
  score: string | null;
  status: string;
  created_at: Date;
}

interface CampaignSchemaRow {
  name: string;
  field_schema: FieldDefinition[];
}

interface ExportColumn {
  key: string;
  label: string;
  type?: FieldDefinition["type"];
  meta?: "score" | "status" | "campaign" | "arrived" | "leadId";
}

const exportQuerySchema = leadQuerySchema.omit({ page: true, pageSize: true });

function buildLeadFilters(
  query: {
    campaign?: string;
    status?: string;
    score?: LeadScore;
    from?: string;
    to?: string;
    search?: string;
  },
  where: string[],
  values: unknown[],
): void {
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
}

function exportCellValue(
  value: unknown,
  type?: FieldDefinition["type"],
): ExcelJS.CellValue {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (type === "date" && typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(date.getTime()) ? value : date;
  }
  if (value instanceof Date) return value;
  if (typeof value === "number" || typeof value === "string") return value;
  return JSON.stringify(value) ?? String(value);
}

function slugifyFilename(value: string): string {
  return (
    value
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "campaign"
  );
}

function exportScoreLabel(score: string | null): string {
  if (!score) return "Unscored";
  return score.charAt(0).toUpperCase() + score.slice(1);
}

function exportStatusLabel(status: string): string {
  return status
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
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

leadsRouter.get("/export", async (req, res) => {
  const query = exportQuerySchema.parse(req.query);

  let schemaFields: FieldDefinition[];
  let campaignName: string | null = null;
  let campaignSlug = "all-campaigns";

  if (query.campaign !== undefined) {
    const campaignResult = await getPool().query<CampaignSchemaRow>(
      `SELECT name, field_schema FROM campaigns WHERE id = $1`,
      [query.campaign],
    );
    const campaign = campaignResult.rows[0];
    if (!campaign) {
      throw new HttpError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found.");
    }
    campaignName = campaign.name;
    campaignSlug = slugifyFilename(campaign.name);
    schemaFields = [...(campaign.field_schema ?? [])].sort(
      (first, second) => first.order - second.order,
    );
  } else {
    const campaignResult = await getPool().query<CampaignSchemaRow>(
      `SELECT name, field_schema FROM campaigns ORDER BY created_at DESC`,
    );
    const merged = new Map<string, FieldDefinition>();
    for (const campaign of campaignResult.rows) {
      for (const field of campaign.field_schema ?? []) {
        if (!merged.has(field.key)) merged.set(field.key, field);
      }
    }
    schemaFields = [...merged.values()].sort(
      (first, second) =>
        first.order - second.order || first.label.localeCompare(second.label),
    );
  }

  const where: string[] = [];
  const values: unknown[] = [];
  buildLeadFilters(query, where, values);

  const result = await getPool().query<ExportLeadRow>(
    `SELECT l.id, l.campaign_id, l.client_uuid, l.data, l.score, l.status, l.created_at,
            c.name AS campaign_name
       FROM leads l
       JOIN campaigns c ON c.id = l.campaign_id
      ${where.length > 0 ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY l.created_at DESC, l.id DESC`,
    values,
  );

  const columns: ExportColumn[] = schemaFields.map((field) => ({
    key: field.key,
    label: field.label || field.key,
    type: field.type,
  }));
  const knownKeys = new Set(columns.map((column) => column.key));
  for (const lead of result.rows) {
    for (const key of Object.keys(lead.data ?? {})) {
      if (!knownKeys.has(key)) {
        knownKeys.add(key);
        columns.push({ key, label: key, type: "text" });
      }
    }
  }
  columns.push(
    { key: "__score", label: "Score", meta: "score" },
    { key: "__status", label: "Status", meta: "status" },
    { key: "__campaign", label: "Campaign", meta: "campaign" },
    { key: "__arrived", label: "Arrived at", meta: "arrived" },
    { key: "__lead_id", label: "Lead ID", meta: "leadId" },
  );

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Lead Capture Engine";
  workbook.title = campaignName ? `${campaignName} — leads export` : "All campaigns — leads export";
  workbook.created = new Date();

  const sheetName = (campaignName ? campaignName.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31) : "All leads") || "Leads";
  const worksheet = workbook.addWorksheet(sheetName, {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  const headerRow = worksheet.getRow(1);
  headerRow.height = 24;
  columns.forEach((column, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = column.label;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0B1220" },
    };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = {
      bottom: { style: "thin", color: { argb: "FF2A3650" } },
    };
  });

  const sampleValues: string[][] = columns.map((column) => [column.label]);
  result.rows.forEach((lead, rowIndex) => {
    const valuesForRow: ExcelJS.CellValue[] = columns.map((column) => {
      if (column.meta === "score") return exportScoreLabel(lead.score);
      if (column.meta === "status") return exportStatusLabel(lead.status);
      if (column.meta === "campaign") return lead.campaign_name;
      if (column.meta === "arrived") return lead.created_at;
      if (column.meta === "leadId") return lead.id;
      return exportCellValue(lead.data?.[column.key], column.type);
    });
    const row = worksheet.addRow(valuesForRow);
    columns.forEach((column, columnIndex) => {
      const cell = row.getCell(columnIndex + 1);
      if (column.meta === "arrived") {
        cell.numFmt = "yyyy-mm-dd hh:mm";
      } else if (column.type === "date" && cell.value instanceof Date) {
        cell.numFmt = "yyyy-mm-dd";
      }
      if (rowIndex % 2 === 1) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF4F7FB" },
        };
      }
      cell.alignment = { vertical: "top", wrapText: true };
      const text =
        cell.value instanceof Date
          ? cell.value.toISOString().slice(0, 10)
          : cell.value === null || cell.value === undefined
            ? ""
            : String(cell.value);
      sampleValues[columnIndex]?.push(text);
    });
  });

  columns.forEach((column, columnIndex) => {
    const longest = (sampleValues[columnIndex] ?? []).reduce(
      (max, value) => Math.max(max, value.length),
      column.label.length,
    );
    worksheet.getColumn(columnIndex + 1).width = Math.min(
      48,
      Math.max(14, longest + 3),
    );
  });

  if (columns.length > 0) {
    worksheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: columns.length },
    };
  }

  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `leads-${campaignSlug}-${dateStamp}.xlsx`;

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
  );
  res.setHeader("Content-Length", String(buffer.length));
  res.setHeader("Cache-Control", "no-store");
  res.status(200).send(buffer);
});

leadsRouter.get("/", async (req, res) => {
  const query = leadQuerySchema.parse(req.query);

  const where: string[] = [];
  const values: unknown[] = [];
  buildLeadFilters(query, where, values);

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
