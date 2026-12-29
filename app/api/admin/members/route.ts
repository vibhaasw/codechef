import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/api-auth";
import { isAdminEmail } from "@/lib/admin";
import { errorResponse, mapDatabaseError } from "@/lib/errors";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const MemberSchema = z.object({
  chapter_id: z.string().uuid(),
  user_id: z.string().uuid(),
});

export async function POST(request: Request) {
  const { user, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;
  if (!isAdminEmail(user.email)) return errorResponse("FORBIDDEN", "Admin access required.");

  const body = await request.json().catch(() => null);
  const parsed = MemberSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message);
  }

  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("chapter_members")
    .upsert(parsed.data, { onConflict: "chapter_id,user_id" });

  if (error) return mapDatabaseError(error);
  return NextResponse.json({ added: true }, { status: 201 });
}

export async function DELETE(request: Request) {
  const { user, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;
  if (!isAdminEmail(user.email)) return errorResponse("FORBIDDEN", "Admin access required.");

  const body = await request.json().catch(() => null);
  const parsed = MemberSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message);
  }

  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("chapter_members")
    .delete()
    .eq("chapter_id", parsed.data.chapter_id)
    .eq("user_id", parsed.data.user_id);

  if (error) return mapDatabaseError(error);
  return NextResponse.json({ removed: true });
}
