import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { getHeaderContext } from "@/lib/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { eventsOverlap, formatIstDateTime } from "@/lib/time";
import type { EventQuestion, RegistrationRecord } from "@/lib/supabase/types";
import { EventActions } from "./EventActions";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();
  const { data: event } = await supabase
    .from("events")
    .select("title, status, chapter:chapters(name)")
    .eq("id", id)
    .maybeSingle();

  if (!event || event.status === "draft") {
    return { title: "CampusFlow Event" };
  }

  const chapterName = (event.chapter as unknown as { name?: string } | null)?.name ?? "VIT Chapter";
  return {
    title: `${event.title} — ${chapterName}`,
    description: `Hosted by ${chapterName} on CampusFlow`,
    openGraph: {
      title: event.title,
      description: `Hosted by ${chapterName}`,
    },
  };
}

export default async function EventDetailPage({ params }: Props) {
  const { id } = await params;
  const ctx = await getHeaderContext();

  const { data: event } = await ctx.supabase
    .from("events")
    .select("*, chapter:chapters(id, name, slug), seats_taken")
    .eq("id", id)
    .maybeSingle();

  if (!event) {
    notFound();
  }

  let registration: RegistrationRecord | null = null;
  let waitlistPos = 0;
  let isSaved = false;
  let overlappingEvents: { id: string; title: string }[] = [];

  if (ctx.user) {
    const [{ data: reg }, { data: saved }, { data: myRegs }] = await Promise.all([
      ctx.supabase
        .from("registrations")
        .select("*")
        .eq("event_id", id)
        .eq("user_id", ctx.user.id)
        .maybeSingle(),
      ctx.supabase
        .from("saved_events")
        .select("event_id")
        .eq("event_id", id)
        .eq("user_id", ctx.user.id)
        .maybeSingle(),
      ctx.supabase
        .from("registrations")
        .select("event_id, status, event:events(id, title, starts_at, ends_at)")
        .eq("user_id", ctx.user.id)
        .in("status", ["confirmed", "waitlisted"]),
    ]);

    registration = (reg as RegistrationRecord | null) ?? null;
    isSaved = Boolean(saved);

    if (registration?.status === "waitlisted") {
      const { data: pos } = await ctx.supabase.rpc("my_waitlist_position", { p_event: id });
      waitlistPos = typeof pos === "number" ? pos : 0;
    }

    if (event.starts_at && event.ends_at) {
      overlappingEvents = (myRegs ?? [])
        .map((r) => r.event as unknown as { id: string; title: string; starts_at: string | null; ends_at: string | null } | null)
        .filter((other): other is { id: string; title: string; starts_at: string; ends_at: string } => {
          if (!other || other.id === event.id || !other.starts_at || !other.ends_at) return false;
          return eventsOverlap(
            { starts_at: event.starts_at!, ends_at: event.ends_at! },
            { starts_at: other.starts_at, ends_at: other.ends_at }
          );
        })
        .map((o) => ({ id: o.id, title: o.title }));
    }
  }

  const chapter = event.chapter as unknown as { id: string; name: string; slug: string } | null;
  const taken = (event as unknown as { seats_taken?: number }).seats_taken ?? 0;
  const seatsLeft = event.capacity !== null ? Math.max(0, event.capacity - taken) : null;

  return (
    <div className="min-h-screen bg-[#FAFBFD]">
      <AppHeader
        userEmail={ctx.user?.email}
        regNo={ctx.profile?.reg_no}
        isOrganizer={ctx.isOrganizer}
        isAdmin={ctx.isAdmin}
        unreadNotifications={ctx.unreadNotifications}
      />

      <main className="mx-auto max-w-2xl px-4 py-6">
        <Link href="/events" className="text-xs font-semibold text-[#2447D6] hover:underline">
          ← All events
        </Link>

        {/* Ticket Header */}
        <div className="mt-3 overflow-hidden rounded-2xl border border-[#1B2340]/15 bg-white shadow-xs">
          <div className="border-b-2 border-dashed border-[#1B2340]/20 bg-[#FFD447] px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#1B2340]">
              <span>{chapter?.name ?? "VIT Chapter"}</span>
              <span className="rounded-full bg-[#1B2340] px-2.5 py-0.5 uppercase text-white">
                {event.status}
              </span>
            </div>
            <h1 className="font-display mt-2 text-2xl font-extrabold text-[#1B2340]">
              {event.title}
            </h1>
          </div>

          <div className="grid grid-cols-1 gap-3 p-5 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase text-[#1B2340]/55">Starts (IST)</p>
              <p className="font-medium text-[#1B2340]">{formatIstDateTime(event.starts_at)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-[#1B2340]/55">Ends (IST)</p>
              <p className="font-medium text-[#1B2340]">{formatIstDateTime(event.ends_at)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-[#1B2340]/55">Venue</p>
              <p className="font-medium text-[#1B2340]">{event.venue ?? "TBD"}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-[#1B2340]/55">Seats</p>
              <p className="font-medium text-[#1B2340]">
                {seatsLeft !== null
                  ? `${seatsLeft} left of ${event.capacity}`
                  : "Capacity TBD"}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase text-[#1B2340]/55">
                Registration closes (IST)
              </p>
              <p className="font-medium text-[#1B2340]">
                {formatIstDateTime(event.registration_closes_at)}
              </p>
            </div>
          </div>

          {event.description && (
            <div className="border-t border-[#1B2340]/10 px-5 py-4">
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#1B2340]/85">
                {event.description}
              </p>
            </div>
          )}
        </div>

        <div className="mt-5">
          <EventActions
            eventId={event.id}
            eventTitle={event.title}
            eventStatus={event.status}
            registrationClosesAt={event.registration_closes_at}
            startsAt={event.starts_at}
            questions={(event.questions ?? []) as EventQuestion[]}
            isSignedIn={Boolean(ctx.user)}
            initialSaved={isSaved}
            initialRegistration={registration}
            initialWaitlistPos={waitlistPos}
            overlappingEvents={overlappingEvents}
          />
        </div>
      </main>
    </div>
  );
}
