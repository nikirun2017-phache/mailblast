/**
 * Email Campaign Worker
 *
 * Run independently: `npx ts-node worker/index.ts`
 * Or via: `npm run worker`
 *
 * Processes batches of contacts for a campaign, rendering templates
 * and sending emails via the configured provider.
 */

import { Worker, Job } from "bullmq";
import { PrismaClient } from "@prisma/client";
import IORedis from "ioredis";
import { renderTemplate, buildContactVars } from "../src/lib/template";
import { sendEmail } from "../src/lib/email";
import type { CampaignJobData } from "../src/lib/queue";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
const CAMPAIGN_QUEUE = "campaign-send";
const CONCURRENCY = 5; // process 5 batches in parallel

const connection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
const db = new PrismaClient();

async function processBatch(job: Job<CampaignJobData>): Promise<void> {
  const { campaignId, contactIds } = job.data;

  const campaign = await db.campaign.findUnique({
    where: { id: campaignId },
    include: { template: true },
  });

  if (!campaign || campaign.status === "PAUSED" || campaign.status === "FAILED") {
    console.log(`[worker] Campaign ${campaignId} not found or paused, skipping.`);
    return;
  }

  const contacts = await db.contact.findMany({
    where: { id: { in: contactIds }, unsubscribed: false },
  });

  let sent = 0;
  let failed = 0;

  for (const contact of contacts) {
    const vars = buildContactVars(
      {
        id: contact.id,
        email: contact.email,
        firstName: contact.firstName,
        lastName: contact.lastName,
        metadata: contact.metadata as Record<string, string> | null,
      },
      campaignId
    );

    const subject = renderTemplate(campaign.template.subject, vars);
    const html = renderTemplate(campaign.template.bodyHtml, vars);
    const text = campaign.template.bodyText
      ? renderTemplate(campaign.template.bodyText, vars)
      : undefined;

    const result = await sendEmail({
      to: contact.email,
      subject,
      html,
      text,
      headers: {
        "List-Unsubscribe": `<${vars.unsubscribeUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        "X-Campaign-ID": campaignId,
      },
    });

    await db.sendLog.upsert({
      where: { campaignId_contactId: { campaignId, contactId: contact.id } },
      create: {
        campaignId,
        contactId: contact.id,
        status: result.error ? "FAILED" : "SENT",
        messageId: result.messageId,
        error: result.error,
        sentAt: result.error ? undefined : new Date(),
      },
      update: {
        status: result.error ? "FAILED" : "SENT",
        messageId: result.messageId,
        error: result.error,
        sentAt: result.error ? undefined : new Date(),
      },
    });

    if (result.error) {
      failed++;
    } else {
      sent++;
    }

    // Polite delay between individual sends (50ms = ~20/s per batch)
    await new Promise((r) => setTimeout(r, 50));
  }

  // Update campaign counters atomically
  await db.campaign.update({
    where: { id: campaignId },
    data: {
      sentCount: { increment: sent },
      failedCount: { increment: failed },
    },
  });

  // Check if all batches are done
  await checkCompletion(campaignId);

  console.log(
    `[worker] Batch ${job.data.batchIndex} for campaign ${campaignId}: ` +
      `sent=${sent}, failed=${failed}`
  );
}

async function checkCompletion(campaignId: string) {
  const campaign = await db.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign) return;

  if (campaign.sentCount + campaign.failedCount >= campaign.totalCount) {
    await db.campaign.update({
      where: { id: campaignId },
      data: {
        status: campaign.failedCount === campaign.totalCount ? "FAILED" : "COMPLETED",
        completedAt: new Date(),
      },
    });
    console.log(`[worker] Campaign ${campaignId} completed.`);
  }
}

const worker = new Worker<CampaignJobData>(CAMPAIGN_QUEUE, processBatch, {
  connection,
  concurrency: CONCURRENCY,
});

worker.on("completed", (job) => {
  console.log(`[worker] Job ${job.id} completed.`);
});

worker.on("failed", (job, err) => {
  console.error(`[worker] Job ${job?.id} failed:`, err.message);
});

worker.on("error", (err) => {
  console.error("[worker] Worker error:", err);
});

process.on("SIGTERM", async () => {
  await worker.close();
  await db.$disconnect();
  process.exit(0);
});

console.log(`[worker] Listening on queue "${CAMPAIGN_QUEUE}" (concurrency=${CONCURRENCY})`);
