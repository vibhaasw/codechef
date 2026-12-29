"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, CalendarPlus, AlertTriangle, Share2 } from "lucide-react";
import { AuthPanel } from "@/components/AuthPanel";
import { QrTicket } from "@/components/QrTicket";
import type { EventQuestion, RegistrationRecord } from "@/lib/supabase/types";

interface EventActionsProps {
  eventId: string;
  eventTitle: string;
  eventStatus: string;
  registrationClosesAt: string | null;
  startsAt: string | null;
  questions: EventQuestion[];
  isSignedIn: boolean;
  initialSaved: boolean;
  initialRegistration: RegistrationRecord | null;
  initialWaitlistPos: number;
  overlappingEvents: { id: string; title: string }[];
}

export function EventActions({
  eventId,
  eventTitle,
  eventStatus,
  registrationClosesAt,
  startsAt,
  questions,
  isSignedIn,
  initialSaved,
  initialRegistration,
  initialWaitlistPos,
  overlappingEvents,
}: EventActionsProps) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
  const [reg, setReg] = useState<RegistrationRecord | null>(initialRegistration);
  const [waitlistPos, setWaitlistPos] = useState(initialWaitlistPos);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in some contexts
    }
  }

  const now = Date.now();
  const regClosed = registrationClosesAt ? now >= new Date(registrationClosesAt).getTime() : false;
  const eventStarted = startsAt ? now >= new Date(startsAt).getTime() : false;
  const activeReg = reg && reg.status !== "cancelled" ? reg : null;

  async function toggleSave() {
    if (!isSignedIn) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/events/${eventId}/save`, {
      method: saved ? "DELETE" : "PUT",
    });
    setBusy(false);
    if (res.ok) {
      setSaved(!saved);
      router.refresh();
    } else {
      const json = await res.json().catch(() => null);
      setError(json?.error?.message ?? "Could not update bookmark");
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const res = await fetch(`/api/events/${eventId}/registration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers }),
    });
    const json = await res.json().catch(() => null);
    setBusy(false);

    if (!res.ok) {
      setError(json?.error?.message ?? "Registration failed");
      return;
    }

    setReg(json.registration);
    setWaitlistPos(json.waitlist_position ?? 0);
    router.refresh();
  }

  async function handleCancel() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/events/${eventId}/registration`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setError(json?.error?.message ?? "Could not cancel registration");
      return;
    }
    setReg(null);
    setWaitlistPos(0);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {/* Utility bar: Save + Add to Calendar */}
      <div className="flex flex-wrap gap-2">
        {isSignedIn && (
          <button
            type="button"
            onClick={toggleSave}
            disabled={busy}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
              saved
                ? "border-[#1B2340] bg-[#FFD447] text-[#1B2340]"
                : "border-[#1B2340]/20 bg-white text-[#1B2340] hover:border-[#2447D6]"
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            {saved ? "Saved" : "Save event"}
          </button>
        )}

        {eventStatus !== "draft" && (
          <a
            href={`/api/events/${eventId}/calendar`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B2340]/20 bg-white px-3 py-2 text-xs font-semibold text-[#1B2340] hover:border-[#2447D6]"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Add to calendar (.ics)
          </a>
        )}

        <button
          type="button"
          onClick={copyShareLink}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B2340]/20 bg-white px-3 py-2 text-xs font-semibold text-[#1B2340] hover:border-[#2447D6]"
        >
          <Share2 className="h-3.5 w-3.5" />
          {copied ? "Link copied!" : "Share link"}
        </button>
      </div>

      {/* Clash warning (S10) */}
      {overlappingEvents.length > 0 && !activeReg && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-[#FFD447] bg-[#FFD447]/25 p-3 text-xs text-[#1B2340]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B93A32]" />
          <div>
            <p className="font-semibold">Schedule overlap warning</p>
            <p className="mt-0.5 text-[#1B2340]/80">
              This overlaps with:{" "}
              {overlappingEvents.map((o) => o.title).join(", ")}.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl bg-[#B93A32]/10 p-3 text-xs font-medium text-[#B93A32]">
          {error}
        </div>
      )}

      {/* Main registration state */}
      {!isSignedIn ? (
        <AuthPanel />
      ) : eventStatus === "cancelled" ? (
        <div className="rounded-xl border border-[#B93A32]/30 bg-[#B93A32]/10 p-4 text-sm font-semibold text-[#B93A32]">
          This event has been cancelled.
        </div>
      ) : activeReg ? (
        <div className="space-y-3">
          {activeReg.status === "confirmed" ? (
            <QrTicket
              ticketCode={activeReg.ticket_code}
              eventTitle={eventTitle}
              status={activeReg.status}
              checkedInAt={activeReg.checked_in_at}
            />
          ) : (
            <div className="rounded-xl border border-[#1B2340]/20 bg-[#FFD447]/30 p-4 text-center">
              <p className="font-display text-base font-bold text-[#1B2340]">
                Waitlisted {waitlistPos > 0 ? `(Position #${waitlistPos})` : ""}
              </p>
              <p className="mt-1 text-xs text-[#1B2340]/75">
                You will be automatically promoted and alerted if a seat opens up.
              </p>
            </div>
          )}

          {!eventStarted && (
            <button
              type="button"
              onClick={handleCancel}
              disabled={busy}
              className="w-full rounded-lg border border-[#B93A32] bg-white px-4 py-2.5 text-sm font-semibold text-[#B93A32] hover:bg-[#B93A32]/10 disabled:opacity-50"
            >
              {busy ? "Cancelling…" : "Cancel registration"}
            </button>
          )}
        </div>
      ) : regClosed ? (
        <div className="rounded-xl border border-[#1B2340]/15 bg-white p-4 text-sm font-semibold text-[#1B2340]/70">
          Registration is closed for this event.
        </div>
      ) : (
        <form onSubmit={handleRegister} className="space-y-4 rounded-xl border border-[#1B2340]/15 bg-white p-4">
          <h2 className="font-display text-base font-bold text-[#1B2340]">
            Register for this event
          </h2>

          {questions.map((q) => (
            <div key={q.id} className="space-y-1">
              <label htmlFor={`q-${q.id}`} className="block text-xs font-semibold text-[#1B2340]">
                {q.label} {q.required && <span className="text-[#B93A32]">*</span>}
              </label>

              {q.type === "short_text" && (
                <input
                  id={`q-${q.id}`}
                  type="text"
                  required={q.required}
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                  className="w-full rounded-lg border border-[#1B2340]/20 px-3 py-2 text-sm"
                />
              )}

              {q.type === "long_text" && (
                <textarea
                  id={`q-${q.id}`}
                  rows={3}
                  required={q.required}
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                  className="w-full rounded-lg border border-[#1B2340]/20 px-3 py-2 text-sm"
                />
              )}

              {q.type === "single_choice" && (
                <select
                  id={`q-${q.id}`}
                  required={q.required}
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                  className="w-full rounded-lg border border-[#1B2340]/20 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select an option</option>
                  {(q.options ?? []).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              )}

              {q.type === "checkbox" && (
                <label className="flex items-center gap-2 text-sm text-[#1B2340]">
                  <input
                    id={`q-${q.id}`}
                    type="checkbox"
                    required={q.required}
                    checked={answers[q.id] === "true"}
                    onChange={(e) =>
                      setAnswers((a) => ({ ...a, [q.id]: e.target.checked ? "true" : "false" }))
                    }
                    className="h-4 w-4 rounded border-[#1B2340]/30"
                  />
                  <span>Yes</span>
                </label>
              )}
            </div>
          ))}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#2447D6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d3ab3] disabled:opacity-50"
          >
            {busy ? "Submitting…" : "Register now"}
          </button>
        </form>
      )}
    </div>
  );
}
