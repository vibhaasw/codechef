"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { EventCategory, EventQuestion, EventRecord, QuestionType } from "@/lib/supabase/types";

function toLocalDatetimeInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  // Format in Asia/Kolkata (+05:30) for datetime-local input
  const ist = new Date(d.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 16);
}

function fromIstInputToIso(val: string): string | null {
  if (!val) return null;
  // Interpret input as IST (+05:30)
  return new Date(`${val}:00+05:30`).toISOString();
}

interface EventFormProps {
  chapters: { id: string; name: string }[];
  initialEvent?: EventRecord;
}

export function EventForm({ chapters, initialEvent }: EventFormProps) {
  const router = useRouter();
  const isEdit = Boolean(initialEvent);

  const [chapterId, setChapterId] = useState(initialEvent?.chapter_id ?? chapters[0]?.id ?? "");
  const [title, setTitle] = useState(initialEvent?.title ?? "");
  const [description, setDescription] = useState(initialEvent?.description ?? "");
  const [category, setCategory] = useState<EventCategory>(initialEvent?.category ?? "workshop");
  const [venue, setVenue] = useState(initialEvent?.venue ?? "");
  const [startsAt, setStartsAt] = useState(toLocalDatetimeInput(initialEvent?.starts_at));
  const [endsAt, setEndsAt] = useState(toLocalDatetimeInput(initialEvent?.ends_at));
  const [closesAt, setClosesAt] = useState(
    toLocalDatetimeInput(initialEvent?.registration_closes_at)
  );
  const [capacity, setCapacity] = useState(initialEvent?.capacity?.toString() ?? "");
  const [questions, setQuestions] = useState<EventQuestion[]>(initialEvent?.questions ?? []);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addQuestion() {
    setQuestions((prev) => [
      ...prev,
      {
        id: `q${Date.now()}`,
        label: "",
        type: "short_text",
        required: false,
      },
    ]);
  }

  function updateQuestion(idx: number, patch: Partial<EventQuestion>) {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  }

  function removeQuestion(idx: number) {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  }

  function buildPayload() {
    return {
      ...(isEdit ? {} : { chapter_id: chapterId }),
      title,
      description,
      category,
      venue: venue.trim() ? venue.trim() : null,
      starts_at: fromIstInputToIso(startsAt),
      ends_at: fromIstInputToIso(endsAt),
      registration_closes_at: fromIstInputToIso(closesAt),
      capacity: capacity ? Number.parseInt(capacity, 10) : null,
      questions: questions.filter((q) => q.label.trim().length > 0),
    };
  }

  async function saveEvent(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const url = isEdit ? `/api/events/${initialEvent!.id}` : "/api/events";
    const method = isEdit ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildPayload()),
    });
    const json = await res.json().catch(() => null);
    setBusy(false);

    if (!res.ok) {
      setError(json?.error?.message ?? "Failed to save event");
      return;
    }

    router.push(`/organizer/events/${json.event.id}`);
    router.refresh();
  }

  async function publishEvent() {
    if (!initialEvent) return;
    setBusy(true);
    setError(null);

    // Save latest edits first, then publish
    const patchRes = await fetch(`/api/events/${initialEvent.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildPayload()),
    });
    if (!patchRes.ok) {
      const json = await patchRes.json().catch(() => null);
      setBusy(false);
      setError(json?.error?.message ?? "Failed to save changes before publishing");
      return;
    }

    const pubRes = await fetch(`/api/events/${initialEvent.id}/publish`, {
      method: "POST",
    });
    const pubJson = await pubRes.json().catch(() => null);
    setBusy(false);

    if (!pubRes.ok) {
      setError(pubJson?.error?.message ?? "Could not publish event");
      return;
    }

    router.refresh();
  }

  async function cancelEvent() {
    if (!initialEvent) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/events/${initialEvent.id}/cancel`, { method: "POST" });
    const json = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setError(json?.error?.message ?? "Could not cancel event");
      return;
    }
    router.refresh();
  }

  async function deleteDraft() {
    if (!initialEvent || initialEvent.status !== "draft") return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/events/${initialEvent.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setError(json?.error?.message ?? "Could not delete draft");
      return;
    }
    router.push("/organizer");
    router.refresh();
  }

  return (
    <form onSubmit={saveEvent} className="space-y-4 rounded-xl border border-[#1B2340]/15 bg-white p-4">
      {error && (
        <div role="alert" className="rounded-lg bg-[#B93A32]/10 p-3 text-xs font-medium text-[#B93A32]">
          {error}
        </div>
      )}

      {!isEdit && (
        <div>
          <label htmlFor="ev-chapter" className="block text-xs font-semibold text-[#1B2340]">
            Chapter
          </label>
          <select
            id="ev-chapter"
            value={chapterId}
            onChange={(e) => setChapterId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#1B2340]/20 bg-white px-3 py-2 text-sm"
          >
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label htmlFor="ev-title" className="block text-xs font-semibold text-[#1B2340]">
          Title <span className="text-[#B93A32]">*</span>
        </label>
        <input
          id="ev-title"
          type="text"
          required
          minLength={3}
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Intro to Docker Workshop"
          className="mt-1 w-full rounded-lg border border-[#1B2340]/20 px-3 py-2 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="ev-category" className="block text-xs font-semibold text-[#1B2340]">
            Category
          </label>
          <select
            id="ev-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as EventCategory)}
            className="mt-1 w-full rounded-lg border border-[#1B2340]/20 bg-white px-3 py-2 text-sm"
          >
            <option value="workshop">Workshop</option>
            <option value="talk">Talk</option>
            <option value="hackathon">Hackathon</option>
            <option value="competition">Competition</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div>
          <label htmlFor="ev-venue" className="block text-xs font-semibold text-[#1B2340]">
            Venue
          </label>
          <input
            id="ev-venue"
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="e.g. TT 414"
            className="mt-1 w-full rounded-lg border border-[#1B2340]/20 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label htmlFor="ev-desc" className="block text-xs font-semibold text-[#1B2340]">
          Description
        </label>
        <textarea
          id="ev-desc"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="mt-1 w-full rounded-lg border border-[#1B2340]/20 px-3 py-2 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="ev-starts" className="block text-xs font-semibold text-[#1B2340]">
            Starts at (IST)
          </label>
          <input
            id="ev-starts"
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#1B2340]/20 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="ev-ends" className="block text-xs font-semibold text-[#1B2340]">
            Ends at (IST)
          </label>
          <input
            id="ev-ends"
            type="datetime-local"
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#1B2340]/20 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="ev-closes" className="block text-xs font-semibold text-[#1B2340]">
            Registration closes (IST)
          </label>
          <input
            id="ev-closes"
            type="datetime-local"
            value={closesAt}
            onChange={(e) => setClosesAt(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#1B2340]/20 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="ev-capacity" className="block text-xs font-semibold text-[#1B2340]">
            Seat capacity
          </label>
          <input
            id="ev-capacity"
            type="number"
            min={1}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            placeholder="e.g. 60"
            className="mt-1 w-full rounded-lg border border-[#1B2340]/20 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Custom Questions */}
      <div className="space-y-3 border-t border-[#1B2340]/10 pt-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-[#1B2340]">
            Registration questions
          </h2>
          <button
            type="button"
            onClick={addQuestion}
            className="rounded-md border border-[#1B2340]/20 px-2.5 py-1 text-xs font-semibold text-[#2447D6] hover:border-[#2447D6]"
          >
            + Add question
          </button>
        </div>

        {questions.map((q, idx) => (
          <div key={q.id} className="space-y-2 rounded-lg border border-[#1B2340]/15 bg-[#FAFBFD] p-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Question prompt"
                value={q.label}
                onChange={(e) => updateQuestion(idx, { label: e.target.value })}
                className="flex-1 rounded-md border border-[#1B2340]/20 bg-white px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => removeQuestion(idx)}
                className="text-xs font-semibold text-[#B93A32] hover:underline"
              >
                Remove
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <select
                value={q.type}
                onChange={(e) => updateQuestion(idx, { type: e.target.value as QuestionType })}
                className="rounded-md border border-[#1B2340]/20 bg-white px-2 py-1"
              >
                <option value="short_text">Short text</option>
                <option value="long_text">Long text</option>
                <option value="single_choice">Single choice</option>
                <option value="checkbox">Checkbox</option>
              </select>

              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={q.required}
                  onChange={(e) => updateQuestion(idx, { required: e.target.checked })}
                />
                <span>Required</span>
              </label>
            </div>

            {q.type === "single_choice" && (
              <input
                type="text"
                placeholder="Comma-separated options (e.g. Beginner, Intermediate)"
                value={(q.options ?? []).join(", ")}
                onChange={(e) =>
                  updateQuestion(idx, {
                    options: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full rounded-md border border-[#1B2340]/20 bg-white px-2.5 py-1.5 text-xs"
              />
            )}
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2 pt-2">
        <button
          type="submit"
          disabled={busy || initialEvent?.status === "cancelled"}
          className="rounded-lg bg-[#1B2340] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B2340]/90 disabled:opacity-50"
        >
          {busy ? "Saving…" : isEdit ? "Save changes" : "Save draft"}
        </button>

        {initialEvent?.status === "draft" && (
          <>
            <button
              type="button"
              onClick={publishEvent}
              disabled={busy}
              className="rounded-lg bg-[#2447D6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d3ab3] disabled:opacity-50"
            >
              Publish event
            </button>
            <button
              type="button"
              onClick={deleteDraft}
              disabled={busy}
              className="rounded-lg border border-[#B93A32] px-4 py-2 text-xs font-semibold text-[#B93A32] hover:bg-[#B93A32]/10 disabled:opacity-50"
            >
              Delete draft
            </button>
          </>
        )}

        {initialEvent?.status === "published" && (
          <button
            type="button"
            onClick={cancelEvent}
            disabled={busy}
            className="rounded-lg border border-[#B93A32] px-4 py-2 text-xs font-semibold text-[#B93A32] hover:bg-[#B93A32]/10 disabled:opacity-50"
          >
            Cancel event
          </button>
        )}
      </div>
    </form>
  );
}
