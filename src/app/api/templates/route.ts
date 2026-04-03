import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { extractVariables } from "@/lib/template";
import { z } from "zod";

const templateSchema = z.object({
  name: z.string().min(1),
  subject: z.string().min(1),
  bodyHtml: z.string().min(1),
  bodyText: z.string().optional(),
});

export async function GET() {
  const templates = await db.template.findMany({
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { campaigns: true } } },
  });
  return NextResponse.json(templates);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = templateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const { name, subject, bodyHtml, bodyText } = parsed.data;
  const variables = extractVariables(subject + " " + bodyHtml + " " + (bodyText ?? ""));

  const template = await db.template.create({
    data: { name, subject, bodyHtml, bodyText, variables },
  });

  return NextResponse.json(template, { status: 201 });
}
