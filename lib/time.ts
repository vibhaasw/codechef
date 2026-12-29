export const IST_TZ = "Asia/Kolkata";

export function formatIstDateTime(iso: string | null | undefined): string {
  if (!iso) return "TBD";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TZ,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function formatIstDateParts(iso: string | null | undefined): {
  month: string;
  day: string;
  weekday: string;
  time: string;
} {
  if (!iso) {
    return { month: "TBD", day: "--", weekday: "", time: "TBD" };
  }
  const d = new Date(iso);
  const month = new Intl.DateTimeFormat("en-IN", { timeZone: IST_TZ, month: "short" })
    .format(d)
    .toUpperCase();
  const day = new Intl.DateTimeFormat("en-IN", { timeZone: IST_TZ, day: "2-digit" }).format(d);
  const weekday = new Intl.DateTimeFormat("en-IN", { timeZone: IST_TZ, weekday: "short" })
    .format(d)
    .toUpperCase();
  const time = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TZ,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return { month, day, weekday, time };
}

function istDayKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export type DayGroup = "Today" | "Tomorrow" | "This week" | "Later";

export function getIstDayGroup(iso: string, now = new Date()): DayGroup {
  const target = new Date(iso);
  const todayKey = istDayKey(now);
  const tomorrowDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowKey = istDayKey(tomorrowDate);
  const targetKey = istDayKey(target);

  if (targetKey === todayKey) return "Today";
  if (targetKey === tomorrowKey) return "Tomorrow";

  const weekEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  if (targetKey <= istDayKey(weekEnd)) return "This week";
  return "Later";
}

export interface TimeRange {
  starts_at: string;
  ends_at: string;
}

/**
 * Returns true when two half-open intervals [starts_at, ends_at) overlap.
 */
export function eventsOverlap(a: TimeRange, b: TimeRange): boolean {
  const aStart = new Date(a.starts_at).getTime();
  const aEnd = new Date(a.ends_at).getTime();
  const bStart = new Date(b.starts_at).getTime();
  const bEnd = new Date(b.ends_at).getTime();
  return aStart < bEnd && bStart < aEnd;
}
