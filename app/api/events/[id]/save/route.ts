import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { errorResponse, mapDatabaseError } from "@/lib/errors";

type Context = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: Context) {
  const { id } = await context.params;
  const { supabase, user, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const { data: event } = await supabase.from("events").select("id").eq("id", id).maybeSingle();
  if (!event) return errorResponse("EVENT_NOT_FOUND");

  const { error } = await supabase
    .from("saved_events")
    .upsert({ user_id: user.id, event_id: id }, { onConflict: "user_id,event_id" });

  if (error) return mapDatabaseError(error);

  return NextResponse.json({ saved: true });
}

export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  const { supabase, user, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const { error } = await supabase
    .from("saved_events")
    .delete()
    .eq("user_id", user.id)
    .eq("event_id", id);

  if (error) return mapDatabaseError(error);

  return NextResponse.json({ saved: false });
}
