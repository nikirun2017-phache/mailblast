import { db } from "@/lib/db";
import { CampaignsClient } from "./campaigns-client";

export const dynamic = "force-dynamic";

export default async function CampaignsPage() {
  const [campaigns, templates] = await Promise.all([
    db.campaign.findMany({
      orderBy: { createdAt: "desc" },
      include: { template: { select: { id: true, name: true, subject: true } } },
    }),
    db.template.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return <CampaignsClient campaigns={campaigns} templates={templates} />;
}
