import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { enqueueCampaign } from "@/lib/queue";

/**
 * POST /api/campaigns/:id/send
 * Fetches all active contacts, creates SendLog stubs, and
 * enqueues batched jobs for the worker to process.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const campaign = await db.campaign.findUnique({
    where: { id },
    include: { template: true },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  if (!["DRAFT", "FAILED"].includes(campaign.status)) {
    return NextResponse.json(
      { error: `Campaign is already ${campaign.status}` },
      { status: 409 }
    );
  }

  // Fetch all subscribed contacts
  const contacts = await db.contact.findMany({
    where: { unsubscribed: false },
    select: { id: true },
  });

  if (contacts.length === 0) {
    return NextResponse.json({ error: "No contacts to send to" }, { status: 400 });
  }

  const contactIds = contacts.map((c) => c.id);

  // Create SendLog stubs in bulk (upsert to allow re-sends after failure)
  await db.sendLog.createMany({
    data: contactIds.map((contactId) => ({
      campaignId: id,
      contactId,
      status: "PENDING",
    })),
    skipDuplicates: true,
  });

  // Update campaign state
  await db.campaign.update({
    where: { id: id },
    data: {
      status: "QUEUED",
      totalCount: contactIds.length,
      sentCount: 0,
      failedCount: 0,
      startedAt: new Date(),
    },
  });

  // Enqueue batched jobs
  const jobCount = await enqueueCampaign(id, contactIds);

  // Immediately mark as SENDING
  await db.campaign.update({
    where: { id: id },
    data: { status: "SENDING" },
  });

  return NextResponse.json({
    message: "Campaign queued",
    totalContacts: contactIds.length,
    jobsEnqueued: jobCount,
  });
}
