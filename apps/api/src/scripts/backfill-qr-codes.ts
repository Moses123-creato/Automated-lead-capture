import { closePool } from "@lead-capture/db";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { backfillMissingQrCodes } from "../lib/qr-codes.js";

async function main(): Promise<void> {
  try {
    const created = await backfillMissingQrCodes();
    logger.info(
      {
        environment: env.NODE_ENV,
        publicUrl: env.PUBLIC_URL,
        createdCount: created.length,
        createdCampaignIds: created.map((item) => item.campaignId),
      },
      "QR code backfill complete",
    );
  } finally {
    await closePool();
  }
}

main().catch((error: unknown) => {
  logger.error({ err: error }, "QR code backfill failed");
  process.exitCode = 1;
});
