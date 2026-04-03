"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";
import { Upload, UserPlus, Search, Trash2, ChevronLeft, ChevronRight } from "lucide-react";

interface Contact {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  unsubscribed: boolean;
  createdAt: Date;
}

interface Props {
  contacts: Contact[];
  total: number;
  unsubscribed: number;
  page: number;
  limit: number;
  search: string;
}

export function ContactsClient({ contacts, total, unsubscribed, page, limit, search }: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [searchVal, setSearchVal] = useState(search);
  const [adding, setAdding] = useState(false);
  const [newContact, setNewContact] = useState({ email: "", firstName: "", lastName: "" });

  const totalPages = Math.ceil(total / limit);

  async function handleCsvUpload(file: File) {
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/contacts", { method: "POST", body: fd });
    const data = await res.json();
    setUploading(false);
    alert(`Imported: ${data.created} new, ${data.skipped} skipped`);
    router.refresh();
  }

  async function handleAddContact(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newContact),
    });
    if (res.ok) {
      setAdding(false);
      setNewContact({ email: "", firstName: "", lastName: "" });
      router.refresh();
    } else {
      const err = await res.json();
      alert(JSON.stringify(err.error));
    }
  }

  async function handleDelete(id: string, email: string) {
    if (!confirm(`Delete ${email}?`)) return;
    await fetch(`/api/contacts/${id}`, { method: "DELETE" });
    router.refresh();
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/contacts?search=${encodeURIComponent(searchVal)}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Contacts</h1>
          <p className="text-gray-500 text-sm mt-1">
            {formatNumber(total - unsubscribed)} active &bull; {formatNumber(unsubscribed)} unsubscribed
          </p>
        </div>
        <div className="flex gap-2">
          <input ref={fileRef} type="file" accept=".csv" className="hidden"
            onChange={(e) => e.target.files?.[0] && handleCsvUpload(e.target.files[0])} />
          <Button variant="secondary" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
            <Upload className="h-4 w-4" /> Import CSV
          </Button>
          <Button size="sm" onClick={() => setAdding(true)}>
            <UserPlus className="h-4 w-4" /> Add Contact
          </Button>
        </div>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            value={searchVal}
            onChange={(e) => setSearchVal(e.target.value)}
            placeholder="Search by email or name…"
            className="pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg w-full focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <Button type="submit" variant="secondary" size="sm">Search</Button>
      </form>

      {/* Add form */}
      {adding && (
        <form onSubmit={handleAddContact} className="bg-white border border-indigo-200 rounded-xl p-4 flex gap-3 flex-wrap items-end">
          <div>
            <label className="text-xs text-gray-500 block mb-1">Email *</label>
            <input required type="email" value={newContact.email}
              onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm w-52" />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">First Name</label>
            <input type="text" value={newContact.firstName}
              onChange={(e) => setNewContact({ ...newContact, firstName: e.target.value })}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm w-36" />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">Last Name</label>
            <input type="text" value={newContact.lastName}
              onChange={(e) => setNewContact({ ...newContact, lastName: e.target.value })}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm w-36" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm">Save</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(false)}>Cancel</Button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-left text-xs text-gray-500 uppercase tracking-wide bg-gray-50">
              <th className="px-5 py-3">Email</th>
              <th className="px-5 py-3">Name</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Added</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {contacts.length === 0 ? (
              <tr><td colSpan={5} className="px-5 py-10 text-center text-gray-400">No contacts found</td></tr>
            ) : (
              contacts.map((c) => (
                <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-5 py-3 font-mono text-sm">{c.email}</td>
                  <td className="px-5 py-3">{[c.firstName, c.lastName].filter(Boolean).join(" ") || "—"}</td>
                  <td className="px-5 py-3">
                    <span className={`text-xs font-medium ${c.unsubscribed ? "text-red-500" : "text-green-600"}`}>
                      {c.unsubscribed ? "Unsubscribed" : "Active"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-gray-400">{new Date(c.createdAt).toLocaleDateString()}</td>
                  <td className="px-5 py-3">
                    <button onClick={() => handleDelete(c.id, c.email)}
                      className="text-gray-400 hover:text-red-500 transition-colors">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>Page {page} of {totalPages} ({formatNumber(total)} contacts)</span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1}
              onClick={() => router.push(`/contacts?page=${page - 1}&search=${search}`)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="secondary" size="sm" disabled={page >= totalPages}
              onClick={() => router.push(`/contacts?page=${page + 1}&search=${search}`)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
