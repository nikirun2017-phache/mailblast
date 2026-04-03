import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { z } from "zod";
import { parse } from "csv-parse/sync";

const createSchema = z.object({
  email: z.string().email(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  metadata: z.record(z.string()).optional(),
});

// GET /api/contacts?page=1&limit=50&search=foo
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const limit = Math.min(100, Number(searchParams.get("limit") ?? 50));
  const search = searchParams.get("search") ?? "";

  const where = search
    ? {
        OR: [
          { email: { contains: search, mode: "insensitive" as const } },
          { firstName: { contains: search, mode: "insensitive" as const } },
          { lastName: { contains: search, mode: "insensitive" as const } },
        ],
      }
    : {};

  const [contacts, total] = await Promise.all([
    db.contact.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.contact.count({ where }),
  ]);

  return NextResponse.json({ contacts, total, page, limit });
}

// POST /api/contacts — single or bulk CSV
export async function POST(req: NextRequest) {
  const contentType = req.headers.get("content-type") ?? "";

  if (contentType.includes("text/csv") || contentType.includes("multipart/form-data")) {
    // CSV import
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) return NextResponse.json({ error: "No file uploaded" }, { status: 400 });

    const text = await file.text();
    const records: Record<string, string>[] = parse(text, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    const created: string[] = [];
    const skipped: string[] = [];

    for (const row of records) {
      const email = (row.email ?? row.Email ?? "").toLowerCase().trim();
      if (!email) continue;

      try {
        await db.contact.upsert({
          where: { email },
          create: {
            email,
            firstName: row.firstName ?? row.first_name ?? row["First Name"],
            lastName: row.lastName ?? row.last_name ?? row["Last Name"],
            metadata: Object.fromEntries(
              Object.entries(row).filter(
                ([k]) => !["email", "firstName", "lastName", "first_name", "last_name", "Email", "First Name", "Last Name"].includes(k)
              )
            ),
          },
          update: {},
        });
        created.push(email);
      } catch {
        skipped.push(email);
      }
    }

    return NextResponse.json({ created: created.length, skipped: skipped.length });
  }

  // Single contact JSON
  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const contact = await db.contact.create({ data: parsed.data });
  return NextResponse.json(contact, { status: 201 });
}
