import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/admin";

export async function getHeaderContext() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      supabase,
      user: null,
      profile: null,
      chapters: [] as { id: string; name: string; slug: string }[],
      isOrganizer: false,
      isAdmin: false,
      unreadNotifications: 0,
    };
  }

  const [{ data: profile }, { data: memberships }, { count: unreadCount }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("chapter_members")
      .select("chapter:chapters(id, name, slug)")
      .eq("user_id", user.id),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("read_at", null),
  ]);

  const chapters = (memberships ?? [])
    .map((m) => m.chapter as unknown as { id: string; name: string; slug: string } | null)
    .filter((c): c is { id: string; name: string; slug: string } => Boolean(c));

  return {
    supabase,
    user,
    profile,
    chapters,
    isOrganizer: chapters.length > 0,
    isAdmin: isAdminEmail(user.email),
    unreadNotifications: unreadCount ?? 0,
  };
}
