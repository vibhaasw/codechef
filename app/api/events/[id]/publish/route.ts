import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { errorResponse, mapDatabaseError } from "@/lib/errors";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  const { supabase, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const { data, error } = await supabase
    .from("events")
    .update({ status: "published" })
    .eq("id", id)
    .select("*, chapter:chapters(id, name, slug), seats_taken")
    .maybeSingle();

  if (error) return mapDatabaseError(error);
  if (!data) {
    const { data: visible } = await supabase.from("events").select("id").eq("id", id).maybeSingle();
    return errorResponse(visible ? "FORBIDDEN" : "EVENT_NOT_FOUND");
  }

  return NextResponse.json({ event: data });
}
