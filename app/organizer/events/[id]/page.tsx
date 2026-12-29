import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { getHeaderContext } from "@/lib/session";
import type { EventRecord } from "@/lib/supabase/types";
import { EventForm } from "@/app/organizer/EventForm";

export const dynamic = "force-dynamic";

export default async function EditEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await getHeaderContext();
  if (!ctx.user || !ctx.isOrganizer) {
    redirect("/organizer");
  }

  const { data: event } = await ctx.supabase
    .from("events")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!event) notFound();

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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/organizer" className="text-xs font-semibold text-[#2447D6] hover:underline">
            ← Organizer dashboard
          </Link>
          <div className="flex gap-3 text-xs font-semibold">
            <Link
              href={`/organizer/events/${id}/registrants`}
              className="text-[#2447D6] hover:underline"
            >
              Registrants & Check-in
            </Link>
            {event.status !== "draft" && (
              <Link href={`/events/${id}`} className="text-[#17795A] hover:underline">
                Public page →
              </Link>
            )}
          </div>
        </div>

        <div className="mt-2 mb-4 flex items-center justify-between">
          <h1 className="font-display text-2xl font-extrabold text-[#1B2340]">
            Edit Event
          </h1>
          <span className="rounded-full bg-[#FFD447] px-2.5 py-0.5 text-xs font-bold uppercase text-[#1B2340]">
            {event.status}
          </span>
        </div>

        <EventForm chapters={ctx.chapters} initialEvent={event as EventRecord} />
      </main>
    </div>
  );
}
