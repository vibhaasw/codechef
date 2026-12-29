import { NextResponse } from "next/server";
import { createApiSupabaseClient } from "@/lib/supabase/server";
import { requireApiUser } from "@/lib/api-auth";
import { errorResponse, mapDatabaseError } from "@/lib/errors";
import { UpdateEventSchema } from "@/lib/schemas";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  const supabase = await createApiSupabaseClient(request);

  const { data: event, error } = await supabase
    .from("events")
    .select("*, chapter:chapters(id, name, slug), seats_taken")
    .eq("id", id)
    .maybeSingle();

  if (error) return mapDatabaseError(error);
  if (!event) return errorResponse("EVENT_NOT_FOUND");

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let myRegistration = null;
  let waitlistPosition = 0;
  let isSaved = false;

  if (user) {
    const [{ data: reg }, { data: saved }] = await Promise.all([
      supabase
        .from("registrations")
        .select("*")
        .eq("event_id", id)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("saved_events")
        .select("event_id")
        .eq("event_id", id)
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    myRegistration = reg ?? null;
    isSaved = Boolean(saved);

    if (myRegistration?.status === "waitlisted") {
      const { data: pos } = await supabase.rpc("my_waitlist_position", { p_event: id });
      waitlistPosition = typeof pos === "number" ? pos : 0;
    }
  }

  return NextResponse.json({
    event,
    registration: myRegistration,
    waitlist_position: waitlistPosition,
    is_saved: isSaved,
  });
}

export async function PATCH(request: Request, context: Context) {
  const { id } = await context.params;
  const { supabase, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const body = await request.json().catch(() => null);
  const parsed = UpdateEventSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message);
  }

  const { data, error } = await supabase
    .from("events")
    .update(parsed.data)
    .eq("id", id)
    .select("*, chapter:chapters(id, name, slug), seats_taken")
    .maybeSingle();

  if (error) return mapDatabaseError(error);
  if (!data) {
    // RLS blocked the update or event does not exist
    const { data: visible } = await supabase.from("events").select("id").eq("id", id).maybeSingle();
    return errorResponse(visible ? "FORBIDDEN" : "EVENT_NOT_FOUND");
  }

  return NextResponse.json({ event: data });
}

export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  const { supabase, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const { data, error } = await supabase
    .from("events")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) return mapDatabaseError(error);
  if (!data) {
    const { data: visible } = await supabase.from("events").select("id, status").eq("id", id).maybeSingle();
    if (!visible) return errorResponse("EVENT_NOT_FOUND");
    if (visible.status !== "draft") return errorResponse("INVALID_STATUS_CHANGE", "Only draft events can be deleted.");
    return errorResponse("FORBIDDEN");
  }

  return NextResponse.json({ deleted: true });
}
