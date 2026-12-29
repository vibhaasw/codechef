"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface ChapterRow {
  id: string;
  name: string;
  slug: string;
  description: string;
}

interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  reg_no: string | null;
}

interface MemberRow {
  chapter_id: string;
  user_id: string;
}

interface AdminEventRow {
  id: string;
  title: string;
  status: string;
  venue: string | null;
  capacity: number | null;
  chapter: { name?: string } | null;
}

interface AdminConsoleProps {
  initialChapters: ChapterRow[];
  initialProfiles: ProfileRow[];
  initialMembers: MemberRow[];
  initialEvents: AdminEventRow[];
}

export function AdminConsole({
  initialChapters,
  initialProfiles,
  initialMembers,
  initialEvents,
}: AdminConsoleProps) {
  const router = useRouter();
  const [chapters, setChapters] = useState(initialChapters);
  const [members, setMembers] = useState(initialMembers);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");

  const [selectedChapterId, setSelectedChapterId] = useState(initialChapters[0]?.id ?? "");
  const [selectedUserId, setSelectedUserId] = useState(initialProfiles[0]?.id ?? "");

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  function handleNameChange(val: string) {
    setName(val);
    setSlug(
      val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    );
  }

  async function createChapter(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/admin/chapters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, slug, description }),
    });
    const json = await res.json().catch(() => null);
    setBusy(false);

    if (!res.ok) {
      setMessage({ kind: "err", text: json?.error?.message ?? "Failed to create chapter" });
      return;
    }

    setChapters((prev) => [...prev, json.chapter]);
    setSelectedChapterId(json.chapter.id);
    setName("");
    setSlug("");
    setDescription("");
    setMessage({ kind: "ok", text: `Created chapter "${json.chapter.name}".` });
    router.refresh();
  }

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedChapterId || !selectedUserId) return;
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/admin/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapter_id: selectedChapterId, user_id: selectedUserId }),
    });
    const json = await res.json().catch(() => null);
    setBusy(false);

    if (!res.ok) {
      setMessage({ kind: "err", text: json?.error?.message ?? "Failed to assign organizer" });
      return;
    }

    setMembers((prev) => {
      const exists = prev.some(
        (m) => m.chapter_id === selectedChapterId && m.user_id === selectedUserId
      );
      return exists ? prev : [...prev, { chapter_id: selectedChapterId, user_id: selectedUserId }];
    });
    setMessage({ kind: "ok", text: "Organizer assigned to chapter." });
    router.refresh();
  }

  async function removeMember(chapterId: string, userId: string) {
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/admin/members", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapter_id: chapterId, user_id: userId }),
    });
    setBusy(false);

    if (!res.ok) {
      setMessage({ kind: "err", text: "Failed to remove organizer" });
      return;
    }

    setMembers((prev) =>
      prev.filter((m) => !(m.chapter_id === chapterId && m.user_id === userId))
    );
    setMessage({ kind: "ok", text: "Organizer removed." });
    router.refresh();
  }

  const profileMap = new Map(initialProfiles.map((p) => [p.id, p]));
  const chapterMap = new Map(chapters.map((c) => [c.id, c]));

  return (
    <div className="space-y-6">
      {message && (
        <div
          role="status"
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold ${
            message.kind === "ok"
              ? "bg-[#17795A]/10 text-[#17795A]"
              : "bg-[#B93A32]/10 text-[#B93A32]"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-[#1B2340]/15 bg-white p-3">
          <p className="font-display text-xl font-extrabold text-[#1B2340]">{chapters.length}</p>
          <p className="text-[11px] font-semibold text-[#1B2340]/65">Chapters</p>
        </div>
        <div className="rounded-xl border border-[#1B2340]/15 bg-white p-3">
          <p className="font-display text-xl font-extrabold text-[#2447D6]">
            {initialProfiles.length}
          </p>
          <p className="text-[11px] font-semibold text-[#1B2340]/65">Users</p>
        </div>
        <div className="rounded-xl border border-[#1B2340]/15 bg-white p-3">
          <p className="font-display text-xl font-extrabold text-[#17795A]">
            {initialEvents.length}
          </p>
          <p className="text-[11px] font-semibold text-[#1B2340]/65">Events</p>
        </div>
      </div>

      {/* Create Chapter */}
      <form
        onSubmit={createChapter}
        className="space-y-3 rounded-xl border border-[#1B2340]/15 bg-white p-4"
      >
        <h2 className="font-display text-base font-bold text-[#1B2340]">Create Chapter</h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            type="text"
            required
            placeholder="Chapter name (e.g. CSI VIT)"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            className="rounded-lg border border-[#1B2340]/20 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="slug (e.g. csi-vit)"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="rounded-lg border border-[#1B2340]/20 px-3 py-2 text-sm font-mono"
          />
        </div>
        <input
          type="text"
          placeholder="Short description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-lg border border-[#1B2340]/20 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-[#2447D6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d3ab3] disabled:opacity-50"
        >
          Add chapter
        </button>
      </form>

      {/* Assign Organizer */}
      <form
        onSubmit={addMember}
        className="space-y-3 rounded-xl border border-[#1B2340]/15 bg-white p-4"
      >
        <h2 className="font-display text-base font-bold text-[#1B2340]">
          Assign Chapter Organizer
        </h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            className="rounded-lg border border-[#1B2340]/20 bg-white px-3 py-2 text-xs"
          >
            {initialProfiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name} ({p.email})
              </option>
            ))}
          </select>
          <select
            value={selectedChapterId}
            onChange={(e) => setSelectedChapterId(e.target.value)}
            className="rounded-lg border border-[#1B2340]/20 bg-white px-3 py-2 text-xs"
          >
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-[#1B2340] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B2340]/90 disabled:opacity-50"
        >
          Grant organizer access
        </button>

        <div className="border-t border-[#1B2340]/10 pt-3">
          <p className="mb-2 text-xs font-semibold text-[#1B2340]/65">Current Organizers</p>
          <ul className="space-y-1.5 text-xs">
            {members.map((m) => {
              const p = profileMap.get(m.user_id);
              const c = chapterMap.get(m.chapter_id);
              return (
                <li
                  key={`${m.chapter_id}-${m.user_id}`}
                  className="flex items-center justify-between rounded-lg bg-[#FAFBFD] px-3 py-2"
                >
                  <span>
                    <strong>{p?.full_name ?? m.user_id}</strong> ({p?.email}) →{" "}
                    <span className="font-semibold text-[#2447D6]">{c?.name ?? m.chapter_id}</span>
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => removeMember(m.chapter_id, m.user_id)}
                    className="font-semibold text-[#B93A32] hover:underline"
                  >
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </form>

      {/* All Events Overview */}
      <section className="space-y-2.5 rounded-xl border border-[#1B2340]/15 bg-white p-4">
        <h2 className="font-display text-base font-bold text-[#1B2340]">
          All Platform Events
        </h2>
        <div className="space-y-2">
          {initialEvents.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1B2340]/10 bg-[#FAFBFD] px-3 py-2 text-xs"
            >
              <div>
                <p className="font-bold text-[#1B2340]">{ev.title}</p>
                <p className="text-[#1B2340]/65">
                  {ev.chapter?.name ?? "Chapter"} • {ev.venue ?? "No venue"} •{" "}
                  {ev.capacity ? `${ev.capacity} seats` : "No capacity"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    ev.status === "published"
                      ? "bg-[#17795A]/15 text-[#17795A]"
                      : ev.status === "cancelled"
                        ? "bg-[#B93A32]/15 text-[#B93A32]"
                        : "bg-[#FFD447]/60 text-[#1B2340]"
                  }`}
                >
                  {ev.status}
                </span>
                <Link
                  href={`/organizer/events/${ev.id}`}
                  className="font-semibold text-[#2447D6] hover:underline"
                >
                  Manage
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
