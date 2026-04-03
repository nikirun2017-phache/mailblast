import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { extractVariables } from "@/lib/template";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const template = await db.template.findUnique({ where: { id } });
  if (!template) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(template);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { name, subject, bodyHtml, bodyText } = body;
  const variables = extractVariables(
    [subject, bodyHtml, bodyText].filter(Boolean).join(" ")
  );

  const template = await db.template.update({
    where: { id },
    data: { name, subject, bodyHtml, bodyText, variables },
  });

  return NextResponse.json(template);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await db.template.delete({ where: { id } });
  return new NextResponse(null, { status: 204 });
}
