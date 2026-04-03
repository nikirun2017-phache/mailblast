import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// 1x1 transparent GIF
const PIXEL = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const contactId = searchParams.get("cid");
  const campaignId = searchParams.get("campaign");

  if (contactId && campaignId) {
    // Fire-and-forget — don't block the response
    db.sendLog
      .updateMany({
        where: { contactId, campaignId, openedAt: null },
        data: { openedAt: new Date(), status: "OPENED" },
      })
      .then(() =>
        db.campaign.update({
          where: { id: campaignId },
          data: { openCount: { increment: 1 } },
        })
      )
      .catch(() => {});
  }

  return new NextResponse(PIXEL, {
    headers: {
      "Content-Type": "image/gif",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
