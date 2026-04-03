import { db } from "@/lib/db";
import { formatNumber, percent } from "@/lib/utils";
import { Users, Megaphone, Mail, TrendingUp } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [totalContacts, totalCampaigns, recentCampaigns] = await Promise.all([
    db.contact.count({ where: { unsubscribed: false } }),
    db.campaign.count(),
    db.campaign.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { template: { select: { name: true } } },
    }),
  ]);

  const sentEmails = recentCampaigns.reduce((s, c) => s + c.sentCount, 0);
  const openedEmails = recentCampaigns.reduce((s, c) => s + c.openCount, 0);

  const stats = [
    { label: "Active Contacts", value: formatNumber(totalContacts), icon: Users, color: "text-blue-600 bg-blue-50" },
    { label: "Total Campaigns", value: formatNumber(totalCampaigns), icon: Megaphone, color: "text-indigo-600 bg-indigo-50" },
    { label: "Emails Sent", value: formatNumber(sentEmails), icon: Mail, color: "text-green-600 bg-green-50" },
    { label: "Open Rate", value: percent(openedEmails, sentEmails), icon: TrendingUp, color: "text-orange-600 bg-orange-50" },
  ];

  const statusColor: Record<string, string> = {
    DRAFT: "text-gray-500",
    QUEUED: "text-yellow-600",
    SENDING: "text-blue-600",
    COMPLETED: "text-green-600",
    FAILED: "text-red-600",
    PAUSED: "text-orange-500",
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 text-sm mt-1">Overview of your campaign activity</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-200 p-5 flex items-center gap-4">
            <div className={`p-2.5 rounded-lg ${color}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-xl font-bold text-gray-900">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-800">Recent Campaigns</h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-left text-xs text-gray-500 uppercase tracking-wide">
              <th className="px-6 py-3">Name</th>
              <th className="px-6 py-3">Template</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3">Sent</th>
              <th className="px-6 py-3">Opens</th>
            </tr>
          </thead>
          <tbody>
            {recentCampaigns.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-gray-400">
                  No campaigns yet. Create one to get started.
                </td>
              </tr>
            ) : (
              recentCampaigns.map((c) => (
                <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-6 py-3 font-medium text-gray-800">{c.name}</td>
                  <td className="px-6 py-3 text-gray-500">{c.template.name}</td>
                  <td className={`px-6 py-3 font-medium ${statusColor[c.status]}`}>{c.status}</td>
                  <td className="px-6 py-3">{formatNumber(c.sentCount)} / {formatNumber(c.totalCount)}</td>
                  <td className="px-6 py-3">{percent(c.openCount, c.sentCount)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
