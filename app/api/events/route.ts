import { NextResponse } from "next/server";
import { createApiSupabaseClient } from "@/lib/supabase/server";
import { requireApiUser } from "@/lib/api-auth";
import { errorResponse, mapDatabaseError } from "@/lib/errors";
import { CreateDraftEventSchema } from "@/lib/schemas";

const PAGE_SIZE = 20;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const chapter = searchParams.get("chapter")?.trim();
  const category = searchParams.get("category")?.trim();
  const includePast = searchParams.get("include_past") === "true";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createApiSupabaseClient(request);

  let query = supabase
    .from("events")
    .select("*, chapter:chapters!inner(id, name, slug), seats_taken", { count: "exact" })
    .eq("status", "published")
    .order("starts_at", { ascending: true })
    .range(from, to);

  if (!includePast) {
    query = query.gte("ends_at", new Date().toISOString());
  }
  if (q) {
    query = query.ilike("title", `%${q}%`);
  }
  if (category) {
    query = query.eq("category", category);
  }
  if (chapter) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(chapter);
    query = isUuid ? query.eq("chapter_id", chapter) : query.eq("chapter.slug", chapter);
  }

  const { data, error, count } = await query;
  if (error) return mapDatabaseError(error);

  return NextResponse.json({
    events: data ?? [],
    page,
    page_size: PAGE_SIZE,
    total: count ?? 0,
  });
}

export async function POST(request: Request) {
  const { supabase, user, unauthorized } = await requireApiUser(request);
  if (unauthorized) return unauthorized;

  const body = await request.json().catch(() => null);
  const parsed = CreateDraftEventSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message);
  }

  const { data, error } = await supabase
    .from("events")
    .insert({
      ...parsed.data,
      created_by: user.id,
      status: "draft",
    })
    .select("*, chapter:chapters(id, name, slug), seats_taken")
    .single();

  if (error) return mapDatabaseError(error);

  return NextResponse.json({ event: data }, { status: 201 });
}
