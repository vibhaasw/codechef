import { AppHeader } from "@/components/AppHeader";
import { AuthPanel } from "@/components/AuthPanel";
import { TicketStubCard, type TicketStubEvent } from "@/components/TicketStubCard";
import { getHeaderContext } from "@/lib/session";
import type { NotificationRecord } from "@/lib/supabase/types";
import { NotificationsPanel } from "./NotificationsPanel";

export const dynamic = "force-dynamic";

export default async function MyEventsPage() {
  const ctx = await getHeaderContext();

  if (!ctx.user) {
    return (
      <div className="min-h-screen bg-[#FAFBFD]">
        <AppHeader />
        <main className="mx-auto max-w-2xl px-4 py-8">
          <h1 className="font-display mb-4 text-2xl font-extrabold text-[#1B2340]">
            My Events
          </h1>
          <AuthPanel />
        </main>
      </div>
    );
  }

  const [{ data: regs }, { data: saved }, { data: notifications }] = await Promise.all([
    ctx.supabase
      .from("registrations")
      .select("*, event:events(*, chapter:chapters(id, name, slug), seats_taken)")
      .eq("user_id", ctx.user.id)
      .order("queued_at", { ascending: false }),
    ctx.supabase
      .from("saved_events")
      .select("event:events(*, chapter:chapters(id, name, slug), seats_taken)")
      .eq("user_id", ctx.user.id)
      .order("created_at", { ascending: false }),
    ctx.supabase
      .from("notifications")
      .select("*")
      .eq("user_id", ctx.user.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const regList = regs ?? [];
  const savedList = (saved ?? [])
    .map((s) => s.event as unknown as TicketStubEvent | null)
    .filter((e): e is TicketStubEvent => Boolean(e));

  return (
    <div className="min-h-screen bg-[#FAFBFD]">
      <AppHeader
        userEmail={ctx.user.email}
        regNo={ctx.profile?.reg_no}
        isOrganizer={ctx.isOrganizer}
        isAdmin={ctx.isAdmin}
        unreadNotifications={ctx.unreadNotifications}
      />

      <main className="mx-auto max-w-2xl space-y-6 px-4 py-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#1B2340]">
            My Events
          </h1>
          <p className="mt-1 text-xs text-[#1B2340]/70">
            {ctx.profile?.full_name} • {ctx.profile?.reg_no ?? "Reg. No. not set"}
          </p>
        </div>

        <NotificationsPanel
          initialNotifications={(notifications ?? []) as NotificationRecord[]}
        />

        <section className="space-y-3">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#1B2340]/60">
            Registrations
          </h2>
          {regList.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#1B2340]/20 bg-white p-5 text-sm text-[#1B2340]/65">
              You haven&apos;t registered for any events yet.
            </p>
          ) : (
            regList.map((r) => {
              const ev = r.event as unknown as TicketStubEvent | null;
              if (!ev) return null;
              const badge =
                r.checked_in_at
                  ? "Checked in"
                  : r.status === "confirmed"
                    ? "Confirmed"
                    : r.status === "waitlisted"
                      ? "Waitlisted"
                      : "Cancelled";
              return <TicketStubCard key={r.id} event={ev} badgeText={badge} />;
            })
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#1B2340]/60">
            Saved Events
          </h2>
          {savedList.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#1B2340]/20 bg-white p-5 text-sm text-[#1B2340]/65">
              Bookmark events to keep track of them here.
            </p>
          ) : (
            savedList.map((ev) => <TicketStubCard key={ev.id} event={ev} />)
          )}
        </section>
      </main>
    </div>
  );
}
