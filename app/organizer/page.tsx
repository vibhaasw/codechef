import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { AuthPanel } from "@/components/AuthPanel";
import { getHeaderContext } from "@/lib/session";
import { formatIstDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function OrganizerDashboardPage() {
  const ctx = await getHeaderContext();

  if (!ctx.user) {
    return (
      <div className="min-h-screen bg-[#FAFBFD]">
        <AppHeader />
        <main className="mx-auto max-w-2xl px-4 py-8">
          <h1 className="font-display mb-4 text-2xl font-extrabold text-[#1B2340]">
            Organizer Dashboard
          </h1>
          <AuthPanel />
        </main>
      </div>
    );
  }

  if (!ctx.isOrganizer) {
    return (
      <div className="min-h-screen bg-[#FAFBFD]">
        <AppHeader
          userEmail={ctx.user.email}
          regNo={ctx.profile?.reg_no}
          isOrganizer={false}
          unreadNotifications={ctx.unreadNotifications}
        />
        <main className="mx-auto max-w-2xl px-4 py-8">
          <div className="rounded-xl border border-[#1B2340]/15 bg-white p-6 text-center">
            <h1 className="font-display text-xl font-bold text-[#1B2340]">
              Organizer access required
            </h1>
            <p className="mt-2 text-sm text-[#1B2340]/70">
              Your account is not a member of any verified VIT chapter yet.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const chapterIds = ctx.chapters.map((c) => c.id);
  const { data: events } = await ctx.supabase
    .from("events")
    .select("*, chapter:chapters(id, name, slug), seats_taken")
    .in("chapter_id", chapterIds)
    .order("created_at", { ascending: false });

  const list = events ?? [];

  return (
    <div className="min-h-screen bg-[#FAFBFD]">
      <AppHeader
        userEmail={ctx.user.email}
        regNo={ctx.profile?.reg_no}
        isOrganizer={true}
        isAdmin={ctx.isAdmin}
        unreadNotifications={ctx.unreadNotifications}
      />

      <main className="mx-auto max-w-2xl px-4 py-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#1B2340]">
              Organizer
            </h1>
            <p className="text-xs text-[#1B2340]/70">
              {ctx.chapters.map((c) => c.name).join(", ")}
            </p>
          </div>
          <Link
            href="/organizer/events/new"
            className="rounded-lg bg-[#2447D6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d3ab3]"
          >
            + New event
          </Link>
        </div>

        {list.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#1B2340]/20 bg-white p-8 text-center">
            <p className="font-display text-base font-bold text-[#1B2340]">No events yet</p>
            <p className="mt-1 text-sm text-[#1B2340]/65">
              Create a draft with just a title to get started.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {list.map((ev) => {
              const ch = ev.chapter as unknown as { name?: string } | null;
              const taken = (ev as unknown as { seats_taken?: number }).seats_taken ?? 0;
              return (
                <div
                  key={ev.id}
                  className="rounded-xl border border-[#1B2340]/15 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-semibold text-[#2447D6]">
                        {ch?.name ?? "Chapter"}
                      </span>
                      <h2 className="font-display text-base font-bold text-[#1B2340]">
                        {ev.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#1B2340]/70">
                        {formatIstDateTime(ev.starts_at)} • {ev.venue ?? "No venue"} •{" "}
                        {ev.capacity ? `${taken}/${ev.capacity} seats` : "No capacity set"}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        ev.status === "published"
                          ? "bg-[#17795A]/15 text-[#17795A]"
                          : ev.status === "cancelled"
                            ? "bg-[#B93A32]/15 text-[#B93A32]"
                            : "bg-[#FFD447]/60 text-[#1B2340]"
                      }`}
                    >
                      {ev.status}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                    <Link
                      href={`/organizer/events/${ev.id}`}
                      className="rounded-md border border-[#1B2340]/20 px-3 py-1.5 text-[#1B2340] hover:border-[#2447D6]"
                    >
                      Edit
                    </Link>
                    <Link
                      href={`/organizer/events/${ev.id}/registrants`}
                      className="rounded-md border border-[#1B2340]/20 px-3 py-1.5 text-[#1B2340] hover:border-[#2447D6]"
                    >
                      Registrants & Check-in
                    </Link>
                    {ev.status !== "draft" && (
                      <Link
                        href={`/events/${ev.id}`}
                        className="rounded-md px-2 py-1.5 text-[#2447D6] hover:underline"
                      >
                        Public link →
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
