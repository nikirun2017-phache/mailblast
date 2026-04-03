"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Plus, Edit2, Trash2, Eye, X, Code, Monitor } from "lucide-react";

interface Template {
  id: string;
  name: string;
  subject: string;
  bodyHtml: string;
  bodyText: string | null;
  variables: string[];
  updatedAt: Date;
}

interface Props { templates: Template[] }

const FONTS = [
  { label: "Arial (default)", value: "Arial,Helvetica,sans-serif" },
  { label: "Georgia", value: "Georgia,'Times New Roman',serif" },
  { label: "Verdana", value: "Verdana,Geneva,sans-serif" },
  { label: "Trebuchet MS", value: "'Trebuchet MS',Helvetica,sans-serif" },
  { label: "Tahoma", value: "Tahoma,Geneva,sans-serif" },
  { label: "Courier New", value: "'Courier New',Courier,monospace" },
];

const DEFAULT_FONT = FONTS[0].value;

function buildHtml(font: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>{{subject}}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:${font};">

  <!-- Preheader (hidden preview text in inbox) -->
  <span style="display:none;max-height:0;overflow:hidden;">
    Here's what's new this month — we think you'll love it.
  </span>

  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f5;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden;border:1px solid #e5e7eb;">

          <!-- Header -->
          <tr>
            <td style="background-color:#4f46e5;padding:28px 40px;">
              <p style="margin:0;font-size:22px;font-weight:bold;color:#ffffff;letter-spacing:-0.5px;font-family:${font};">Summon Translator</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:36px 40px 24px;">
              <p style="margin:0 0 16px;font-size:16px;color:#111827;line-height:1.6;font-family:${font};">
                Hi {{firstName}},
              </p>
              <p style="margin:0 0 16px;font-size:15px;color:#374151;line-height:1.7;font-family:${font};">
                We hope you're having a great month. We've been working hard behind the scenes and have some exciting updates we'd love to share with you.
              </p>

              <!-- Feature block -->
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border-radius:8px;margin:24px 0;">
                <tr>
                  <td style="padding:24px;">
                    <p style="margin:0 0 8px;font-size:14px;font-weight:bold;color:#4f46e5;text-transform:uppercase;letter-spacing:0.5px;font-family:${font};">What's New</p>
                    <p style="margin:0 0 12px;font-size:16px;font-weight:bold;color:#111827;font-family:${font};">Faster translations, smarter results</p>
                    <p style="margin:0 0 16px;font-size:15px;color:#374151;line-height:1.7;font-family:${font};">
                      Our latest update brings significant speed improvements and better context-aware translations across 50+ languages. Whether you're translating documents, websites, or conversations — it's now noticeably faster and more accurate.
                    </p>
                    <a href="https://summontranslator.com" style="display:inline-block;background-color:#4f46e5;color:#ffffff;font-size:14px;font-weight:bold;padding:12px 24px;border-radius:6px;text-decoration:none;font-family:${font};">Try It Now</a>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 16px;font-size:15px;color:#374151;line-height:1.7;font-family:${font};">
                As always, your feedback shapes everything we build. Hit reply and let us know what you think — we read every response.
              </p>
              <p style="margin:0 0 4px;font-size:15px;color:#374151;font-family:${font};">Warm regards,</p>
              <p style="margin:0;font-size:15px;font-weight:bold;color:#111827;font-family:${font};">Jason &amp; the Summon Team</p>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:0 40px;">
              <hr style="border:none;border-top:1px solid #e5e7eb;margin:0;" />
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px;background:#f9fafb;">
              <p style="margin:0 0 8px;font-size:12px;color:#9ca3af;line-height:1.6;text-align:center;font-family:${font};">
                You are receiving this email because you signed up for updates from Summon Translator.
              </p>
              <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;font-family:${font};">
                Summon Translator Inc. · 123 Main Street · San Francisco, CA 94105
                &nbsp;|&nbsp;
                <a href="{{unsubscribeUrl}}" style="color:#6b7280;text-decoration:underline;">Unsubscribe</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>

  {{{trackingPixel}}}
</body>
</html>`;
}

const DEFAULT_TEXT = `Hi {{firstName}},

We hope you're having a great month. We've been working hard and have some exciting updates to share.

WHAT'S NEW: Faster translations, smarter results
-----------------------------------------------------
Our latest update brings significant speed improvements and better context-aware translations across 50+ languages. Whether you're translating documents, websites, or conversations — it's now noticeably faster and more accurate.

Try it now: https://summontranslator.com

As always, your feedback shapes everything we build. Hit reply and let us know what you think — we read every response.

Warm regards,
Jason & the Summon Team

--
Summon Translator Inc. · 123 Main Street · San Francisco, CA 94105
To unsubscribe: {{unsubscribeUrl}}`;

/** Replace {{var}} with [var] for preview so it renders without real data */
function previewHtml(html: string) {
  return html
    .replace(/\{\{\{(\w+)\}\}\}/g, "")           // remove {{{trackingPixel}}}
    .replace(/\{\{(\w+)\}\}/g, (_, k) => `[${k}]`);
}

/** Detect font in existing HTML body tag */
function detectFont(html: string): string {
  const match = html.match(/font-family:([^;"]+)/);
  if (!match) return DEFAULT_FONT;
  const found = match[1].trim();
  return FONTS.find((f) => f.value === found)?.value ?? DEFAULT_FONT;
}

export function TemplatesClient({ templates: initial }: Props) {
  const router = useRouter();
  const [templates, setTemplates] = useState(initial);
  const [editing, setEditing] = useState<Template | null>(null);
  const [creating, setCreating] = useState(false);
  const [preview, setPreview] = useState<Template | null>(null);
  const [editorTab, setEditorTab] = useState<"code" | "preview">("code");
  const [font, setFont] = useState(DEFAULT_FONT);
  const [form, setForm] = useState({ name: "", subject: "", bodyHtml: buildHtml(DEFAULT_FONT), bodyText: DEFAULT_TEXT });
  const [saving, setSaving] = useState(false);

  // Re-generate preview with resolved variables
  const livePreview = useMemo(() => previewHtml(form.bodyHtml), [form.bodyHtml]);

  function openCreate() {
    const f = DEFAULT_FONT;
    setFont(f);
    setForm({ name: "", subject: "", bodyHtml: buildHtml(f), bodyText: DEFAULT_TEXT });
    setEditorTab("code");
    setCreating(true);
    setEditing(null);
  }

  function openEdit(t: Template) {
    const f = detectFont(t.bodyHtml);
    setFont(f);
    setForm({ name: t.name, subject: t.subject, bodyHtml: t.bodyHtml, bodyText: t.bodyText ?? "" });
    setEditorTab("code");
    setEditing(t);
    setCreating(false);
  }

  function handleFontChange(newFont: string) {
    setFont(newFont);
    // Replace all font-family occurrences in the current HTML
    const updated = form.bodyHtml.replace(/font-family:[^;"]+/g, `font-family:${newFont}`);
    setForm({ ...form, bodyHtml: updated });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    const url = editing ? `/api/templates/${editing.id}` : "/api/templates";
    const method = editing ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    setSaving(false);

    if (res.ok) {
      setCreating(false);
      setEditing(null);
      const saved = await res.json();
      if (editing) {
        setTemplates((prev) => prev.map((t) => (t.id === saved.id ? saved : t)));
      } else {
        setTemplates((prev) => [saved, ...prev]);
      }
      router.refresh();
    } else {
      const err = await res.json();
      alert(JSON.stringify(err));
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete template "${name}"?`)) return;
    await fetch(`/api/templates/${id}`, { method: "DELETE" });
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  }

  const showForm = creating || editing !== null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Templates</h1>
          <p className="text-gray-500 text-sm mt-1">
            Design email templates with <code className="bg-gray-100 px-1 rounded text-xs">{"{{variable}}"}</code> placeholders
          </p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" /> New Template
        </Button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="bg-white rounded-xl border border-indigo-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-gray-800">{editing ? "Edit Template" : "New Template"}</h2>
            <button type="button" onClick={() => { setCreating(false); setEditing(null); }}>
              <X className="h-5 w-5 text-gray-400 hover:text-gray-600" />
            </button>
          </div>

          {/* Name + Subject + Font */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Template Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full"
                placeholder="e.g. Welcome Email" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Subject Line *</label>
              <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full"
                placeholder="e.g. Welcome, {{firstName}}!" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Font</label>
              <select value={font} onChange={(e) => handleFontChange(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full bg-white"
                style={{ fontFamily: font }}>
                {FONTS.map((f) => (
                  <option key={f.value} value={f.value} style={{ fontFamily: f.value }}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* HTML editor with live preview toggle */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div>
                <label className="text-xs font-medium text-gray-600">HTML Body *</label>
                <p className="text-xs text-gray-400 mt-0.5">
                  Variables: <code>{"{{firstName}}"}</code> <code>{"{{lastName}}"}</code> <code>{"{{email}}"}</code>{" "}
                  <code>{"{{unsubscribeUrl}}"}</code> <code>{"{{{trackingPixel}}}"}</code>
                </p>
              </div>
              {/* Code / Preview tabs */}
              <div className="flex rounded-lg border border-gray-200 overflow-hidden text-xs">
                <button
                  type="button"
                  onClick={() => setEditorTab("code")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 transition-colors ${
                    editorTab === "code" ? "bg-indigo-50 text-indigo-700 font-medium" : "text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  <Code className="h-3.5 w-3.5" /> Code
                </button>
                <button
                  type="button"
                  onClick={() => setEditorTab("preview")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 border-l border-gray-200 transition-colors ${
                    editorTab === "preview" ? "bg-indigo-50 text-indigo-700 font-medium" : "text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" /> Preview
                </button>
              </div>
            </div>

            {editorTab === "code" ? (
              <textarea
                required
                rows={18}
                value={form.bodyHtml}
                onChange={(e) => setForm({ ...form, bodyHtml: e.target.value })}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full font-mono resize-y"
              />
            ) : (
              <div className="border border-gray-300 rounded-lg overflow-hidden bg-gray-50">
                <div className="bg-gray-100 border-b border-gray-200 px-3 py-1.5 flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-red-400" />
                    <span className="w-3 h-3 rounded-full bg-yellow-400" />
                    <span className="w-3 h-3 rounded-full bg-green-400" />
                  </div>
                  <span className="text-xs text-gray-400 ml-1">Email Preview — variables shown as [name]</span>
                </div>
                <iframe
                  srcDoc={livePreview}
                  className="w-full"
                  style={{ height: "520px" }}
                  sandbox="allow-same-origin"
                />
              </div>
            )}
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Plain-text Fallback</label>
            <textarea rows={4} value={form.bodyText}
              onChange={(e) => setForm({ ...form, bodyText: e.target.value })}
              placeholder="Plain text version (recommended for deliverability)"
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full font-mono resize-y" />
          </div>

          <div className="flex gap-2 justify-end">
            <Button type="button" variant="secondary" size="sm" onClick={() => { setCreating(false); setEditing(null); }}>
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={saving}>
              {editing ? "Save Changes" : "Create Template"}
            </Button>
          </div>
        </form>
      )}

      {/* Saved-template preview modal */}
      {preview && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b flex items-center justify-between">
              <div>
                <h3 className="font-semibold">{preview.name}</h3>
                <p className="text-xs text-gray-500 mt-0.5">Subject: {preview.subject}</p>
              </div>
              <button onClick={() => setPreview(null)}><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 overflow-auto">
              <iframe
                srcDoc={previewHtml(preview.bodyHtml)}
                className="w-full h-full"
                style={{ minHeight: "520px" }}
                sandbox="allow-same-origin"
              />
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-4">
        {templates.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-400">
            No templates yet. Create one to get started.
          </div>
        ) : (
          templates.map((t) => (
            <div key={t.id} className="bg-white rounded-xl border border-gray-200 p-5 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-semibold text-gray-800">{t.name}</p>
                <p className="text-sm text-gray-500 mt-0.5 truncate">{t.subject}</p>
                <div className="flex gap-1.5 mt-2 flex-wrap">
                  {t.variables.map((v) => (
                    <code key={v} className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">{`{{${v}}}`}</code>
                  ))}
                </div>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <Button variant="ghost" size="sm" onClick={() => setPreview(t)} title="Preview">
                  <Eye className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => openEdit(t)} title="Edit">
                  <Edit2 className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => handleDelete(t.id, t.name)} title="Delete">
                  <Trash2 className="h-4 w-4 text-red-400 hover:text-red-600" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
