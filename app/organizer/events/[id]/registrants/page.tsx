import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { getHeaderContext } from "@/lib/session";
import type { EventQuestion } from "@/lib/supabase/types";
import { RegistrantsClient } from "./RegistrantsClient";

export const dynamic = "force-dynamic";

export default async function EventRegistrantsPage({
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
    .select("id, title, questions")
    .eq("id", id)
    .maybeSingle();

  if (!event) notFound();

  const { data: regs } = await ctx.supabase
    .from("registrations")
    .select("*, profile:profiles(id, full_name, email, reg_no)")
    .eq("event_id", id)
    .order("queued_at", { ascending: true });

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
        <Link
          href={`/organizer/events/${id}`}
          className="text-xs font-semibold text-[#2447D6] hover:underline"
        >
          ← Back to event editor
        </Link>
        <h1 className="font-display mt-2 mb-4 text-2xl font-extrabold text-[#1B2340]">
          {event.title} — Registrants
        </h1>

        <RegistrantsClient
          eventId={id}
          questions={(event.questions ?? []) as EventQuestion[]}
          initialRegistrations={(regs ?? []) as never[]}
        />
      </main>
    </div>
  );
}
