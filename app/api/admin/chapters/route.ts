import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/api-auth";
import { isAdminEmail } from "@/lib/admin";
import { errorResponse, mapDatabaseError } from "@/lib/errors";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const CreateChapterSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug must use lowercase letters, numbers, and hyphens"),
  description: z.string().trim().max(300).default(""),
});

export async function POST(request: Request) {
  const { user, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;
  if (!isAdminEmail(user.email)) return errorResponse("FORBIDDEN", "Admin access required.");

  const body = await request.json().catch(() => null);
  const parsed = CreateChapterSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message);
  }

  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("chapters")
    .insert(parsed.data)
    .select("*")
    .single();

  if (error) return mapDatabaseError(error);
  return NextResponse.json({ chapter: data }, { status: 201 });
}
