import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { errorResponse, mapDatabaseError } from "@/lib/errors";
import { MarkNotificationsReadSchema } from "@/lib/schemas";

export async function GET(request: Request) {
  const { supabase, user, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return mapDatabaseError(error);

  return NextResponse.json({ notifications: data ?? [] });
}

export async function PATCH(request: Request) {
  const { supabase, user, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const body = await request.json().catch(() => null);
  const parsed = MarkNotificationsReadSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message);
  }

  const now = new Date().toISOString();
  let query = supabase
    .from("notifications")
    .update({ read_at: now })
    .eq("user_id", user.id)
    .is("read_at", null);

  if (!parsed.data.all) {
    if (!parsed.data.ids || parsed.data.ids.length === 0) {
      return errorResponse("VALIDATION_ERROR", "Provide ids or all: true");
    }
    query = query.in("id", parsed.data.ids);
  }

  const { data, error } = await query.select("id");
  if (error) return mapDatabaseError(error);

  return NextResponse.json({ updated: (data ?? []).length });
}
