import { db } from "@/lib/db";
import { notFound } from "next/navigation";

interface Props {
  searchParams: { cid?: string; campaign?: string };
}

export default async function UnsubscribePage({ searchParams }: Props) {
  const { cid, campaign } = searchParams;

  if (!cid) notFound();

  const contact = await db.contact.findUnique({ where: { id: cid } });
  if (!contact) notFound();

  if (!contact.unsubscribed) {
    await db.contact.update({
      where: { id: cid },
      data: { unsubscribed: true },
    });
    if (campaign) {
      await db.sendLog
        .updateMany({
          where: { contactId: cid, campaignId: campaign },
          data: { status: "BOUNCED" },
        })
        .catch(() => {});
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-2xl shadow p-10 max-w-md text-center space-y-4">
        <h1 className="text-2xl font-semibold text-gray-800">You&apos;ve been unsubscribed</h1>
        <p className="text-gray-500 text-sm">
          <strong>{contact.email}</strong> has been removed from our mailing list.
          You will no longer receive marketing emails from us.
        </p>
      </div>
    </main>
  );
}
