import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(1),
  templateId: z.string().min(1),
  scheduledAt: z.string().datetime().optional(),
});

export async function GET() {
  const campaigns = await db.campaign.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      template: { select: { name: true, subject: true } },
      _count: { select: { sendLogs: true } },
    },
  });
  return NextResponse.json(campaigns);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const { name, templateId, scheduledAt } = parsed.data;

  const template = await db.template.findUnique({ where: { id: templateId } });
  if (!template) {
    return NextResponse.json({ error: "Template not found" }, { status: 404 });
  }

  const campaign = await db.campaign.create({
    data: {
      name,
      templateId,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
    },
    include: { template: true },
  });

  return NextResponse.json(campaign, { status: 201 });
}
