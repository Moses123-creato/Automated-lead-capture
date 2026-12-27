import { Router } from "express";
import { z } from "zod";
import { qrCodeCreateSchema, qrCodePatchSchema } from "@lead-capture/shared";
import { requireAdmin } from "../middleware/require-admin.js";
import { HttpError } from "../lib/http-error.js";
import {
  createQrCode,
  getQrArtifactRecord,
  listQrCodes,
  updateQrCode,
} from "../lib/qr-codes.js";

const campaignIdParamSchema = z.uuid({ error: "Campaign id must be a valid UUID." });
const qrIdParamSchema = z.uuid({ error: "QR code id must be a valid UUID." });

const listQuerySchema = z.object({
  campaign: z.uuid({ error: "campaign must be a valid UUID." }).optional(),
});

const artifactQuerySchema = z.object({
  format: z.enum(["png", "svg"]).default("png"),
  download: z.literal("1").optional(),
});

function safeArtifactFilename(label: string, format: "png" | "svg"): string {
  const slug =
    label
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "qr-code";
  return `${slug}.${format}`;
}

export const qrCodesRouter = Router();

qrCodesRouter.get("/qr-codes", requireAdmin, async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  const qrCodes = await listQrCodes(query.campaign);
  res.status(200).json({ qrCodes });
});

qrCodesRouter.post("/campaigns/:campaignId/qr-codes", requireAdmin, async (req, res) => {
  const campaignId = campaignIdParamSchema.parse(req.params.campaignId);
  const input = qrCodeCreateSchema.parse(req.body);
  const qrCode = await createQrCode({
    campaignId,
    label: input.label,
    makePrimary: input.makePrimary ?? true,
    createdBy: req.admin?.id ?? null,
  });
  res.status(201).json({ qrCode });
});

qrCodesRouter.get("/qr-codes/:id/artifact", requireAdmin, async (req, res) => {
  const id = qrIdParamSchema.parse(req.params.id);
  const query = artifactQuerySchema.parse(req.query);

  const artifact = await getQrArtifactRecord(id);
  if (!artifact) {
    throw new HttpError(404, "QR_NOT_FOUND", "QR code not found.");
  }

  const isPng = query.format === "png";
  const body = isPng ? artifact.png : Buffer.from(artifact.svg, "utf8");
  const contentType = isPng ? "image/png" : "image/svg+xml";

  res.setHeader("Content-Type", contentType);
  res.setHeader("Content-Length", String(Buffer.byteLength(body)));
  res.setHeader("ETag", `"${artifact.artifactSha256}"`);
  res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
  if (query.download === "1") {
    const filename = safeArtifactFilename(artifact.label, query.format);
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  }
  res.status(200).send(body);
});

qrCodesRouter.patch("/qr-codes/:id", requireAdmin, async (req, res) => {
  const id = qrIdParamSchema.parse(req.params.id);
  const input = qrCodePatchSchema.parse(req.body);
  const qrCode = await updateQrCode(id, input);
  res.status(200).json({ qrCode });
});
