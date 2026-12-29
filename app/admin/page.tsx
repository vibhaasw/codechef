import { AppHeader } from "@/components/AppHeader";
import { AuthPanel } from "@/components/AuthPanel";
import { getHeaderContext } from "@/lib/session";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { AdminConsole } from "./AdminConsole";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const ctx = await getHeaderContext();

  if (!ctx.user) {
    return (
      <div className="min-h-screen bg-[#FAFBFD]">
        <AppHeader />
        <main className="mx-auto max-w-2xl px-4 py-8">
          <h1 className="font-display mb-4 text-2xl font-extrabold text-[#1B2340]">
            Platform Admin
          </h1>
          <AuthPanel />
        </main>
      </div>
    );
  }

  if (!ctx.isAdmin) {
    return (
      <div className="min-h-screen bg-[#FAFBFD]">
        <AppHeader
          userEmail={ctx.user.email}
          regNo={ctx.profile?.reg_no}
          isOrganizer={ctx.isOrganizer}
          isAdmin={false}
          unreadNotifications={ctx.unreadNotifications}
        />
        <main className="mx-auto max-w-2xl px-4 py-8">
          <div className="rounded-xl border border-[#1B2340]/15 bg-white p-6 text-center">
            <h1 className="font-display text-xl font-bold text-[#1B2340]">
              Admin access required
            </h1>
            <p className="mt-2 text-sm text-[#1B2340]/70">
              Sign in as Demo Organizer (or an email listed in <code>ADMIN_EMAILS</code>) to use
              the Admin Console.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const admin = createAdminSupabaseClient();
  const [{ data: chapters }, { data: profiles }, { data: members }, { data: events }] =
    await Promise.all([
      admin.from("chapters").select("*").order("name"),
      admin.from("profiles").select("*").order("created_at", { ascending: false }),
      admin.from("chapter_members").select("*"),
      admin
        .from("events")
        .select("id, title, status, venue, capacity, chapter:chapters(name)")
        .order("created_at", { ascending: false }),
    ]);

  return (
    <div className="min-h-screen bg-[#FAFBFD]">
      <AppHeader
        userEmail={ctx.user.email}
        regNo={ctx.profile?.reg_no}
        isOrganizer={ctx.isOrganizer}
        isAdmin={true}
        unreadNotifications={ctx.unreadNotifications}
      />

      <main className="mx-auto max-w-2xl px-4 py-6">
        <div className="mb-5">
          <h1 className="font-display text-2xl font-extrabold text-[#1B2340]">
            Platform Admin
          </h1>
          <p className="mt-1 text-xs text-[#1B2340]/70">
            Verify chapters, assign organizers, and oversee all events.
          </p>
        </div>

        <AdminConsole
          initialChapters={chapters ?? []}
          initialProfiles={profiles ?? []}
          initialMembers={members ?? []}
          initialEvents={(events ?? []) as never[]}
        />
      </main>
    </div>
  );
}
