import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const campaign = await db.campaign.findUnique({
    where: { id },
    include: {
      template: true,
      sendLogs: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { contact: { select: { email: true, firstName: true, lastName: true } } },
      },
    },
  });
  if (!campaign) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(campaign);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (campaign.status === "SENDING") {
    return NextResponse.json(
      { error: "Cannot delete a campaign that is currently sending" },
      { status: 409 }
    );
  }

  await db.campaign.delete({ where: { id } });
  return new NextResponse(null, { status: 204 });
}
