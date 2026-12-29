import Link from "next/link";
import { formatIstDateParts } from "@/lib/time";

export interface TicketStubEvent {
  id: string;
  title: string;
  category: string;
  venue: string | null;
  starts_at: string | null;
  capacity: number | null;
  status: string;
  seats_taken?: number;
  chapter?: { id: string; name: string; slug: string } | null;
}

export function TicketStubCard({
  event,
  badgeText,
}: {
  event: TicketStubEvent;
  badgeText?: string;
}) {
  const parts = formatIstDateParts(event.starts_at);
  const taken = event.seats_taken ?? 0;
  const seatsLeft = event.capacity !== null ? Math.max(0, event.capacity - taken) : null;

  return (
    <Link
      href={`/events/${event.id}`}
      className="group flex overflow-hidden rounded-xl border border-[#1B2340]/15 bg-white shadow-xs transition hover:border-[#2447D6] focus:outline-none focus:ring-2 focus:ring-[#2447D6]"
    >
      {/* Tear-off yellow stub */}
      <div className="flex w-20 shrink-0 flex-col items-center justify-center border-r-2 border-dashed border-[#1B2340]/25 bg-[#FFD447] px-2 py-3 text-center text-[#1B2340]">
        <span className="text-[11px] font-bold tracking-wider uppercase">{parts.month}</span>
        <span className="font-display text-2xl font-extrabold leading-none">{parts.day}</span>
        <span className="mt-1 text-[10px] font-semibold">{parts.weekday}</span>
      </div>

      {/* Main ticket body */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-semibold text-[#2447D6]">
              {event.chapter?.name ?? "VIT Chapter"}
            </span>
            <span className="text-[#1B2340]/40">•</span>
            <span className="capitalize text-[#1B2340]/70">{event.category}</span>
          </div>
          <h3 className="font-display mt-1 text-base font-bold text-[#1B2340] group-hover:text-[#2447D6] line-clamp-2">
            {event.title}
          </h3>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#1B2340]/75">
          <span>
            {parts.time} • {event.venue ?? "Venue TBD"}
          </span>
          {badgeText ? (
            <span className="rounded-full bg-[#1B2340]/10 px-2 py-0.5 font-semibold text-[#1B2340]">
              {badgeText}
            </span>
          ) : event.status === "cancelled" ? (
            <span className="rounded-full bg-[#B93A32]/10 px-2 py-0.5 font-semibold text-[#B93A32]">
              Cancelled
            </span>
          ) : seatsLeft === 0 ? (
            <span className="rounded-full bg-[#FFD447]/60 px-2 py-0.5 font-semibold text-[#1B2340]">
              Waitlist open
            </span>
          ) : seatsLeft !== null ? (
            <span className="rounded-full bg-[#17795A]/10 px-2 py-0.5 font-semibold text-[#17795A]">
              {seatsLeft} seats left
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
