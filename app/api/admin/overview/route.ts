import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { isAdminEmail } from "@/lib/admin";
import { errorResponse, mapDatabaseError } from "@/lib/errors";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { user, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;
  if (!isAdminEmail(user.email)) return errorResponse("FORBIDDEN", "Admin access required.");

  const admin = createAdminSupabaseClient();

  const [
    { data: chapters, error: chErr },
    { data: profiles, error: prErr },
    { data: members, error: memErr },
    { data: events, error: evErr },
  ] = await Promise.all([
    admin.from("chapters").select("*").order("name"),
    admin.from("profiles").select("*").order("created_at", { ascending: false }),
    admin.from("chapter_members").select("*"),
    admin
      .from("events")
      .select("id, title, status, starts_at, venue, capacity, chapter_id, chapter:chapters(name)")
      .order("created_at", { ascending: false }),
  ]);

  if (chErr) return mapDatabaseError(chErr);
  if (prErr) return mapDatabaseError(prErr);
  if (memErr) return mapDatabaseError(memErr);
  if (evErr) return mapDatabaseError(evErr);

  return NextResponse.json({
    chapters: chapters ?? [],
    profiles: profiles ?? [],
    members: members ?? [],
    events: events ?? [],
  });
}
