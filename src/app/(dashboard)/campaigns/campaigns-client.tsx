"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatNumber, percent } from "@/lib/utils";
import { Plus, Send, Trash2, X, BarChart2 } from "lucide-react";

type CampaignStatus = "DRAFT" | "QUEUED" | "SENDING" | "COMPLETED" | "FAILED" | "PAUSED";

interface Campaign {
  id: string;
  name: string;
  status: CampaignStatus;
  template: { id: string; name: string; subject: string };
  totalCount: number;
  sentCount: number;
  failedCount: number;
  openCount: number;
  createdAt: Date;
  completedAt: Date | null;
}

interface Template { id: string; name: string }

interface Props { campaigns: Campaign[]; templates: Template[] }

const statusBadge: Record<CampaignStatus, "gray" | "yellow" | "blue" | "green" | "red" | "purple"> = {
  DRAFT: "gray",
  QUEUED: "yellow",
  SENDING: "blue",
  COMPLETED: "green",
  FAILED: "red",
  PAUSED: "purple",
};

export function CampaignsClient({ campaigns: initial, templates }: Props) {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState(initial);
  const [creating, setCreating] = useState(false);

  // Poll every 3s while any campaign is QUEUED or SENDING
  const pollCampaigns = useCallback(async () => {
    const res = await fetch("/api/campaigns");
    if (res.ok) {
      const data = await res.json();
      setCampaigns(data);
    }
  }, []);

  useEffect(() => {
    const hasActive = campaigns.some((c) => c.status === "SENDING" || c.status === "QUEUED");
    if (!hasActive) return;
    const timer = setInterval(pollCampaigns, 3000);
    return () => clearInterval(timer);
  }, [campaigns, pollCampaigns]);
  const [form, setForm] = useState({ name: "", templateId: "" });
  const [sending, setSending] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState<Campaign | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setSaving(false);
    if (res.ok) {
      const c = await res.json();
      setCampaigns((prev) => [c, ...prev]);
      setCreating(false);
      setForm({ name: "", templateId: "" });
    } else {
      const err = await res.json();
      alert(JSON.stringify(err));
    }
  }

  async function handleSend(id: string, name: string) {
    if (!confirm(`Send campaign "${name}" to all active contacts?`)) return;
    setSending(id);
    const res = await fetch(`/api/campaigns/${id}/send`, { method: "POST" });
    setSending(null);
    const data = await res.json();
    if (res.ok) {
      alert(`Queued! ${formatNumber(data.totalContacts)} contacts in ${data.jobsEnqueued} jobs.`);
      router.refresh();
    } else {
      alert(data.error ?? "Failed to send");
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete campaign "${name}"?`)) return;
    const res = await fetch(`/api/campaigns/${id}`, { method: "DELETE" });
    if (res.ok) {
      setCampaigns((prev) => prev.filter((c) => c.id !== id));
    } else {
      const err = await res.json();
      alert(err.error);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Campaigns</h1>
          <p className="text-gray-500 text-sm mt-1">{campaigns.length} total campaigns</p>
        </div>
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" /> New Campaign
        </Button>
      </div>

      {creating && (
        <form onSubmit={handleCreate} className="bg-white rounded-xl border border-indigo-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-gray-800">New Campaign</h2>
            <button type="button" onClick={() => setCreating(false)}>
              <X className="h-5 w-5 text-gray-400" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Campaign Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full"
                placeholder="e.g. April Newsletter" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Template *</label>
              <select required value={form.templateId}
                onChange={(e) => setForm({ ...form, templateId: e.target.value })}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full bg-white">
                <option value="">Select a template…</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          </div>
          {templates.length === 0 && (
            <p className="text-sm text-yellow-600">No templates found. Create a template first.</p>
          )}
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="secondary" size="sm" onClick={() => setCreating(false)}>Cancel</Button>
            <Button type="submit" size="sm" loading={saving} disabled={templates.length === 0}>
              Create Campaign
            </Button>
          </div>
        </form>
      )}

      {/* Detail modal */}
      {detail && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="font-semibold">{detail.name}</h3>
              <button onClick={() => setDetail(null)}><X className="h-5 w-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {[
                  ["Status", detail.status],
                  ["Template", detail.template.name],
                  ["Total", formatNumber(detail.totalCount)],
                  ["Sent", formatNumber(detail.sentCount)],
                  ["Failed", formatNumber(detail.failedCount)],
                  ["Open Rate", percent(detail.openCount, detail.sentCount)],
                ].map(([label, value]) => (
                  <div key={label} className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500">{label}</p>
                    <p className="text-sm font-semibold text-gray-800 mt-0.5">{value}</p>
                  </div>
                ))}
              </div>
              {detail.totalCount > 0 && (
                <div>
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>Progress</span>
                    <span>{percent(detail.sentCount + detail.failedCount, detail.totalCount)}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-indigo-600 h-2 rounded-full transition-all"
                      style={{ width: `${((detail.sentCount + detail.failedCount) / detail.totalCount) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {campaigns.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-400">
            No campaigns yet. Create one to get started.
          </div>
        ) : (
          campaigns.map((c) => (
            <div key={c.id} className="bg-white rounded-xl border border-gray-200 p-5 flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-gray-800">{c.name}</p>
                  <Badge color={statusBadge[c.status]}>{c.status}</Badge>
                  {(c.status === "SENDING" || c.status === "QUEUED") && (
                    <svg className="animate-spin h-3.5 w-3.5 text-indigo-500" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                    </svg>
                  )}
                </div>
                <p className="text-sm text-gray-500 mt-0.5">{c.template.name} — {c.template.subject.slice(0, 60)}</p>
                {c.totalCount > 0 && (
                  <>
                    <div className="flex items-center gap-2 mt-1.5">
                      <div className="flex-1 bg-gray-200 rounded-full h-1.5 max-w-xs">
                        <div
                          className="bg-indigo-500 h-1.5 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, ((c.sentCount + c.failedCount) / c.totalCount) * 100)}%` }}
                        />
                      </div>
                      <p className="text-xs text-gray-400 shrink-0">
                        {formatNumber(c.sentCount)}/{formatNumber(c.totalCount)} sent &bull; {percent(c.openCount, c.sentCount)} opens
                      </p>
                    </div>
                  </>
                )}
              </div>
              <div className="flex gap-1.5 shrink-0">
                <Button variant="ghost" size="sm" onClick={() => setDetail(c)} title="Stats">
                  <BarChart2 className="h-4 w-4" />
                </Button>
                {c.status === "DRAFT" && (
                  <Button size="sm" loading={sending === c.id} onClick={() => handleSend(c.id, c.name)}>
                    <Send className="h-4 w-4" /> Send
                  </Button>
                )}
                {!["SENDING", "QUEUED"].includes(c.status) && (
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(c.id, c.name)}>
                    <Trash2 className="h-4 w-4 text-red-400" />
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
