"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { QrCode } from "lucide-react";
import { QrScanner } from "@/components/QrScanner";
import type { EventQuestion } from "@/lib/supabase/types";

interface RegistrantRow {
  id: string;
  status: string;
  answers: Record<string, string>;
  ticket_code: string;
  queued_at: string;
  checked_in_at: string | null;
  profile: {
    id: string;
    full_name: string;
    email: string;
    reg_no: string | null;
  } | null;
}

interface RegistrantsClientProps {
  eventId: string;
  questions: EventQuestion[];
  initialRegistrations: RegistrantRow[];
}

export function RegistrantsClient({
  eventId,
  questions,
  initialRegistrations,
}: RegistrantsClientProps) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRegistrations);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "confirmed" | "waitlisted" | "checked_in" | "cancelled"
  >("all");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [ticketInput, setTicketInput] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const filtered = rows.filter((r) => {
    if (statusFilter === "checked_in" && r.checked_in_at === null) return false;
    if (
      statusFilter !== "all" &&
      statusFilter !== "checked_in" &&
      r.status !== statusFilter
    ) {
      return false;
    }

    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.profile?.full_name.toLowerCase().includes(q) ||
      r.profile?.email.toLowerCase().includes(q) ||
      (r.profile?.reg_no?.toLowerCase().includes(q) ?? false)
    );
  });

  const confirmedCount = rows.filter((r) => r.status === "confirmed").length;
  const waitlistCount = rows.filter((r) => r.status === "waitlisted").length;
  const checkedInCount = rows.filter((r) => r.checked_in_at !== null).length;

  const checkInTicket = useCallback(async (ticketCode: string, rowId?: string) => {
    setBusyId(rowId ?? "manual");
    setMessage(null);
    const res = await fetch(`/api/events/${eventId}/check-in`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket_code: ticketCode.trim() }),
    });
    const json = await res.json().catch(() => null);
    setBusyId(null);

    if (!res.ok) {
      setMessage({ kind: "err", text: json?.error?.message ?? "Check-in failed" });
      return;
    }

    const updated = json.registration;
    setRows((prev) =>
      prev.map((r) =>
        r.ticket_code === updated.ticket_code
          ? { ...r, checked_in_at: updated.checked_in_at }
          : r
      )
    );
    setTicketInput("");
    setScannerOpen(false);
    setMessage({ kind: "ok", text: "Checked in successfully." });
    router.refresh();
  }, [eventId, router]);

  return (
    <div className="space-y-4">
      {/* Counts */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-[#1B2340]/15 bg-white p-3">
          <p className="font-display text-xl font-extrabold text-[#17795A]">{confirmedCount}</p>
          <p className="text-[11px] font-semibold text-[#1B2340]/65">Confirmed</p>
        </div>
        <div className="rounded-xl border border-[#1B2340]/15 bg-white p-3">
          <p className="font-display text-xl font-extrabold text-[#1B2340]">{waitlistCount}</p>
          <p className="text-[11px] font-semibold text-[#1B2340]/65">Waitlisted</p>
        </div>
        <div className="rounded-xl border border-[#1B2340]/15 bg-white p-3">
          <p className="font-display text-xl font-extrabold text-[#2447D6]">{checkedInCount}</p>
          <p className="text-[11px] font-semibold text-[#1B2340]/65">Checked in</p>
        </div>
      </div>

      {/* Ticket Code & Camera QR Check-in (O7) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ticketInput.trim()) checkInTicket(ticketInput);
        }}
        className="flex flex-wrap gap-2 rounded-xl border border-[#1B2340]/15 bg-white p-3"
      >
        <label htmlFor="ticket-code-input" className="sr-only">
          Ticket code
        </label>
        <input
          id="ticket-code-input"
          type="text"
          value={ticketInput}
          onChange={(e) => setTicketInput(e.target.value)}
          placeholder="Paste QR ticket UUID to check in…"
          className="min-w-0 flex-1 rounded-lg border border-[#1B2340]/20 px-3 py-2 text-xs font-mono"
        />
        <button
          type="submit"
          disabled={busyId !== null}
          className="rounded-lg bg-[#17795A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#126148] disabled:opacity-50"
        >
          Check in
        </button>
        <button
          type="button"
          onClick={() => setScannerOpen((s) => !s)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#1B2340]/20 bg-[#FAFBFD] px-3 py-2 text-xs font-semibold text-[#1B2340] hover:border-[#2447D6]"
        >
          <QrCode className="h-3.5 w-3.5" />
          {scannerOpen ? "Hide QR" : "Scan QR"}
        </button>
      </form>

      {scannerOpen && (
        <QrScanner
          onScan={(code) => checkInTicket(code)}
          onError={(err) => setMessage({ kind: "err", text: err })}
          onClose={() => setScannerOpen(false)}
        />
      )}

      {message && (
        <p
          role="status"
          className={`rounded-lg px-3 py-2 text-xs font-semibold ${
            message.kind === "ok"
              ? "bg-[#17795A]/10 text-[#17795A]"
              : "bg-[#B93A32]/10 text-[#B93A32]"
          }`}
        >
          {message.text}
        </p>
      )}

      {/* Search + CSV Export */}
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="search-registrants" className="sr-only">
          Search registrants
        </label>
        <input
          id="search-registrants"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, reg no, or email…"
          className="flex-1 rounded-lg border border-[#1B2340]/20 bg-white px-3 py-2 text-sm"
        />
        <a
          href={`/api/events/${eventId}/registrations?format=csv`}
          className="rounded-lg border border-[#1B2340]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#1B2340] hover:border-[#2447D6]"
        >
          Export CSV
        </a>
      </div>

      {/* Status Filter Chips (O5) */}
      <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
        {(
          [
            ["all", "All"],
            ["confirmed", "Confirmed"],
            ["waitlisted", "Waitlisted"],
            ["checked_in", "Checked in"],
            ["cancelled", "Cancelled"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatusFilter(key)}
            className={`rounded-full px-3 py-1 transition ${
              statusFilter === key
                ? "bg-[#1B2340] text-white"
                : "border border-[#1B2340]/15 bg-white text-[#1B2340]/75 hover:border-[#2447D6]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Registrant cards */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#1B2340]/20 bg-white p-6 text-center text-sm text-[#1B2340]/65">
          No registrants match your search.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-[#1B2340]/15 bg-white p-3.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold text-[#1B2340]">
                    {r.profile?.full_name ?? "Student"}
                  </p>
                  <p className="text-[#1B2340]/70">
                    {r.profile?.reg_no ?? "No Reg No"} • {r.profile?.email}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold capitalize ${
                    r.checked_in_at
                      ? "bg-[#2447D6]/10 text-[#2447D6]"
                      : r.status === "confirmed"
                        ? "bg-[#17795A]/10 text-[#17795A]"
                        : r.status === "waitlisted"
                          ? "bg-[#FFD447]/60 text-[#1B2340]"
                          : "bg-[#B93A32]/10 text-[#B93A32]"
                  }`}
                >
                  {r.checked_in_at ? "Checked in" : r.status}
                </span>
              </div>

              {questions.length > 0 && (
                <dl className="mt-2 space-y-1 border-t border-[#1B2340]/10 pt-2">
                  {questions.map((q) => (
                    <div key={q.id} className="flex gap-1.5">
                      <dt className="font-semibold text-[#1B2340]/70">{q.label}:</dt>
                      <dd className="text-[#1B2340]">{r.answers?.[q.id] || "—"}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {r.status === "confirmed" && !r.checked_in_at && (
                <div className="mt-2.5">
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => checkInTicket(r.ticket_code, r.id)}
                    className="rounded-md bg-[#17795A] px-3 py-1.5 font-semibold text-white hover:bg-[#126148] disabled:opacity-50"
                  >
                    {busyId === r.id ? "Checking in…" : "Tap to check in"}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
