import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { errorResponse, mapDatabaseError } from "@/lib/errors";
import { CheckInInputSchema } from "@/lib/schemas";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  const { supabase, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const body = await request.json().catch(() => null);
  const parsed = CheckInInputSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message);
  }

  const { data, error } = await supabase.rpc("check_in", {
    p_event: id,
    p_ticket: parsed.data.ticket_code,
  });

  if (error) return mapDatabaseError(error);

  return NextResponse.json({ registration: data });
}
