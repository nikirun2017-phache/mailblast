import { db } from "@/lib/db";
import { TemplatesClient } from "./templates-client";

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  const templates = await db.template.findMany({
    orderBy: { updatedAt: "desc" },
  });

  return <TemplatesClient templates={templates} />;
}
