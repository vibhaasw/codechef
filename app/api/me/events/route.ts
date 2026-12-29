import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { mapDatabaseError } from "@/lib/errors";

export async function GET(request: Request) {
  const { supabase, user, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const [{ data: registrations, error: regErr }, { data: saved, error: savedErr }] =
    await Promise.all([
      supabase
        .from("registrations")
        .select(
          "*, event:events(*, chapter:chapters(id, name, slug), seats_taken)"
        )
        .eq("user_id", user.id)
        .order("queued_at", { ascending: false }),
      supabase
        .from("saved_events")
        .select(
          "created_at, event:events(*, chapter:chapters(id, name, slug), seats_taken)"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

  if (regErr) return mapDatabaseError(regErr);
  if (savedErr) return mapDatabaseError(savedErr);

  const enrichedRegs = await Promise.all(
    (registrations ?? []).map(async (reg) => {
      let waitlist_position = 0;
      if (reg.status === "waitlisted") {
        const { data: pos } = await supabase.rpc("my_waitlist_position", {
          p_event: reg.event_id,
        });
        waitlist_position = typeof pos === "number" ? pos : 0;
      }
      return { ...reg, waitlist_position };
    })
  );

  return NextResponse.json({
    registrations: enrichedRegs,
    saved_events: (saved ?? []).map((s) => s.event).filter(Boolean),
  });
}
