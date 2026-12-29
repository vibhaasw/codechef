import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { errorResponse, mapDatabaseError } from "@/lib/errors";
import { RegisterInputSchema } from "@/lib/schemas";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  const { supabase, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const body = await request.json().catch(() => ({}));
  const parsed = RegisterInputSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message);
  }

  const { data: registration, error } = await supabase.rpc("register_for_event", {
    p_event: id,
    p_answers: parsed.data.answers,
  });

  if (error) return mapDatabaseError(error);

  let waitlistPosition = 0;
  if (registration?.status === "waitlisted") {
    const { data: pos } = await supabase.rpc("my_waitlist_position", { p_event: id });
    waitlistPosition = typeof pos === "number" ? pos : 0;
  }

  return NextResponse.json({
    registration,
    waitlist_position: waitlistPosition,
  });
}

export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  const { supabase, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const { error } = await supabase.rpc("cancel_registration", { p_event: id });
  if (error) return mapDatabaseError(error);

  return NextResponse.json({ cancelled: true });
}
