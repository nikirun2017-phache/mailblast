import { db } from "@/lib/db";
import { formatNumber } from "@/lib/utils";
import { ContactsClient } from "./contacts-client";

export const dynamic = "force-dynamic";

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: { page?: string; search?: string };
}) {
  const page = Math.max(1, Number(searchParams.page ?? 1));
  const search = searchParams.search ?? "";
  const limit = 50;

  const where = search
    ? {
        OR: [
          { email: { contains: search, mode: "insensitive" as const } },
          { firstName: { contains: search, mode: "insensitive" as const } },
          { lastName: { contains: search, mode: "insensitive" as const } },
        ],
      }
    : {};

  const [contacts, total, unsubscribed] = await Promise.all([
    db.contact.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.contact.count({ where }),
    db.contact.count({ where: { unsubscribed: true } }),
  ]);

  return (
    <ContactsClient
      contacts={contacts}
      total={total}
      unsubscribed={unsubscribed}
      page={page}
      limit={limit}
      search={search}
    />
  );
}
