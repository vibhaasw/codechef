function formatIcsUtc(isoDate: string): string {
  const d = new Date(isoDate);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export interface CalendarEventInput {
  id: string;
  title: string;
  description?: string | null;
  venue?: string | null;
  starts_at: string;
  ends_at: string;
  chapterName?: string | null;
}

export function generateIcs(event: CalendarEventInput): string {
  const now = formatIcsUtc(new Date().toISOString());
  const start = formatIcsUtc(event.starts_at);
  const end = formatIcsUtc(event.ends_at);
  const summary = escapeIcsText(
    event.chapterName ? `${event.title} (${event.chapterName})` : event.title
  );
  const description = escapeIcsText(event.description ?? "");
  const location = escapeIcsText(event.venue ?? "VIT Campus");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CampusFlow//VIT Events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.id}@campusflow.vit`,
    `DTSTAMP:${now}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${location}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
