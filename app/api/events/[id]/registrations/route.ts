import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { errorResponse, mapDatabaseError } from "@/lib/errors";
import { toCsv } from "@/lib/csv";
import type { EventQuestion } from "@/lib/supabase/types";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  const { supabase, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") ?? "json";
  const q = searchParams.get("q")?.trim().toLowerCase();

  const { data: event, error: eventErr } = await supabase
    .from("events")
    .select("id, title, chapter_id, questions")
    .eq("id", id)
    .maybeSingle();

  if (eventErr) return mapDatabaseError(eventErr);
  if (!event) return errorResponse("EVENT_NOT_FOUND");

  const { data: isOrg, error: orgErr } = await supabase.rpc("is_organizer", {
    p_chapter: event.chapter_id,
  });
  if (orgErr) return mapDatabaseError(orgErr);
  if (!isOrg) return errorResponse("FORBIDDEN");

  const { data: regs, error: regErr } = await supabase
    .from("registrations")
    .select("*, profile:profiles(id, full_name, email, reg_no)")
    .eq("event_id", id)
    .order("queued_at", { ascending: true });

  if (regErr) return mapDatabaseError(regErr);

  const list = (regs ?? []).filter((r) => {
    if (!q) return true;
    const p = r.profile as { full_name?: string; email?: string; reg_no?: string | null } | null;
    return (
      p?.full_name?.toLowerCase().includes(q) ||
      p?.email?.toLowerCase().includes(q) ||
      (p?.reg_no?.toLowerCase().includes(q) ?? false)
    );
  });

  if (format === "csv") {
    const questions = (event.questions ?? []) as EventQuestion[];
    const headers = [
      "Name",
      "Reg No",
      "Email",
      "Status",
      "Checked In At",
      "Queued At",
      ...questions.map((qn) => qn.label),
    ];
    const rows = list.map((r) => {
      const p = r.profile as { full_name?: string; email?: string; reg_no?: string | null } | null;
      const answers = (r.answers ?? {}) as Record<string, string>;
      return [
        p?.full_name ?? "",
        p?.reg_no ?? "",
        p?.email ?? "",
        r.status,
        r.checked_in_at ?? "",
        r.queued_at,
        ...questions.map((qn) => answers[qn.id] ?? ""),
      ];
    });

    const csv = toCsv(headers, rows);
    const safeSlug = event.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "event";
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeSlug}-registrations.csv"`,
      },
    });
  }

  const counts = {
    confirmed: list.filter((r) => r.status === "confirmed").length,
    waitlisted: list.filter((r) => r.status === "waitlisted").length,
    cancelled: list.filter((r) => r.status === "cancelled").length,
    checked_in: list.filter((r) => r.checked_in_at !== null).length,
  };

  return NextResponse.json({
    registrations: list,
    counts,
    questions: event.questions ?? [],
  });
}
