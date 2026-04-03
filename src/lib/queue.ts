import { Queue, Worker, Job } from "bullmq";
import IORedis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

export const connection = new IORedis(REDIS_URL, {
  maxRetriesPerRequest: null,
});

export const CAMPAIGN_QUEUE = "campaign-send";
export const BATCH_SIZE = 100; // emails per job

export interface CampaignJobData {
  campaignId: string;
  contactIds: string[];
  batchIndex: number;
}

export const campaignQueue = new Queue<CampaignJobData>(CAMPAIGN_QUEUE, {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: { count: 1000 },
    removeOnFail: { count: 500 },
  },
});

/**
 * Enqueue all contacts for a campaign in batches of BATCH_SIZE.
 * Returns the total number of jobs enqueued.
 */
export async function enqueueCampaign(
  campaignId: string,
  contactIds: string[]
): Promise<number> {
  const jobs: { name: string; data: CampaignJobData }[] = [];

  for (let i = 0; i < contactIds.length; i += BATCH_SIZE) {
    const batch = contactIds.slice(i, i + BATCH_SIZE);
    jobs.push({
      name: `campaign:${campaignId}:batch:${i / BATCH_SIZE}`,
      data: { campaignId, contactIds: batch, batchIndex: i / BATCH_SIZE },
    });
  }

  await campaignQueue.addBulk(jobs);
  return jobs.length;
}
