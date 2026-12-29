import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { errorResponse, mapDatabaseError } from "@/lib/errors";
import { UpdateProfileSchema } from "@/lib/schemas";

export async function GET(request: Request) {
  const { supabase, user, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const [{ data: profile, error: profErr }, { data: memberships, error: memErr }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase
        .from("chapter_members")
        .select("chapter:chapters(id, name, slug, description)")
        .eq("user_id", user.id),
    ]);

  if (profErr) return mapDatabaseError(profErr);
  if (memErr) return mapDatabaseError(memErr);

  const chapters = (memberships ?? [])
    .map((m) => m.chapter)
    .filter(Boolean);

  return NextResponse.json({ profile, chapters });
}

export async function PATCH(request: Request) {
  const { supabase, user, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const body = await request.json().catch(() => null);
  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message);
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(parsed.data)
    .eq("id", user.id)
    .select("*")
    .single();

  if (error) return mapDatabaseError(error);

  return NextResponse.json({ profile: data });
}
