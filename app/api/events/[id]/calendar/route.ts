import { NextResponse } from "next/server";
import { createApiSupabaseClient } from "@/lib/supabase/server";
import { errorResponse, mapDatabaseError } from "@/lib/errors";
import { generateIcs } from "@/lib/ics";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  const supabase = await createApiSupabaseClient(request);

  const { data: event, error } = await supabase
    .from("events")
    .select("id, title, description, venue, starts_at, ends_at, status, chapter:chapters(name)")
    .eq("id", id)
    .maybeSingle();

  if (error) return mapDatabaseError(error);
  if (!event || !event.starts_at || !event.ends_at) {
    return errorResponse("EVENT_NOT_FOUND");
  }

  const chapterName = (event.chapter as { name?: string } | null)?.name ?? null;
  const ics = generateIcs({
    id: event.id,
    title: event.title,
    description: event.description,
    venue: event.venue,
    starts_at: event.starts_at,
    ends_at: event.ends_at,
    chapterName,
  });

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="campusflow-${event.id}.ics"`,
    },
  });
}
