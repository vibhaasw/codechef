import { describe, it, expect } from "vitest";
import { escapeCsvCell, toCsv } from "@/lib/csv";
import { generateIcs } from "@/lib/ics";
import { eventsOverlap, getIstDayGroup } from "@/lib/time";
import {
  CreateDraftEventSchema,
  UpdateProfileSchema,
  RegisterInputSchema,
} from "@/lib/schemas";

describe("O6: CSV escaping", () => {
  it("escapes cells starting with =, +, -, @ to prevent formula injection", () => {
    expect(escapeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(escapeCsvCell("+1234")).toBe("'+1234");
    expect(escapeCsvCell("-1+1")).toBe("'-1+1");
    expect(escapeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
  });

  it("quotes cells with commas or quotes", () => {
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(toCsv(["Name", "Note"], [["Harshil", "=1+1"]])).toBe("Name,Note\r\nHarshil,'=1+1");
  });
});

describe("S9: .ics calendar generation", () => {
  it("generates valid VCALENDAR with UTC timestamps", () => {
    const ics = generateIcs({
      id: "11111111-1111-1111-1111-111111111111",
      title: "AI Workshop",
      description: "Bring your laptop\nInstall Python",
      venue: "TT 414",
      starts_at: "2026-12-30T10:30:00Z",
      ends_at: "2026-12-30T12:30:00Z",
      chapterName: "ACM VIT",
    });

    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("UID:11111111-1111-1111-1111-111111111111@campusflow.vit");
    expect(ics).toContain("DTSTART:20261230T103000Z");
    expect(ics).toContain("DTEND:20261230T123000Z");
    expect(ics).toContain("SUMMARY:AI Workshop (ACM VIT)");
    expect(ics).toContain("LOCATION:TT 414");
    expect(ics).toContain("DESCRIPTION:Bring your laptop\\nInstall Python");
    expect(ics).toContain("END:VCALENDAR");
  });
});

describe("S10: Clash detection & IST grouping", () => {
  it("detects overlapping time intervals and ignores back-to-back events", () => {
    const a = { starts_at: "2026-12-30T10:00:00Z", ends_at: "2026-12-30T12:00:00Z" };
    const overlap = { starts_at: "2026-12-30T11:00:00Z", ends_at: "2026-12-30T13:00:00Z" };
    const backToBack = { starts_at: "2026-12-30T12:00:00Z", ends_at: "2026-12-30T14:00:00Z" };

    expect(eventsOverlap(a, overlap)).toBe(true);
    expect(eventsOverlap(a, backToBack)).toBe(false);
  });

  it("groups events by IST day", () => {
    const now = new Date("2026-12-29T08:00:00Z"); // 13:30 IST on Dec 29
    expect(getIstDayGroup("2026-12-29T15:00:00Z", now)).toBe("Today");
    expect(getIstDayGroup("2026-12-30T10:00:00Z", now)).toBe("Tomorrow");
    expect(getIstDayGroup("2027-01-02T10:00:00Z", now)).toBe("This week");
    expect(getIstDayGroup("2027-01-15T10:00:00Z", now)).toBe("Later");
  });
});

describe("Zod schemas", () => {
  it("validates draft event with title only", () => {
    const res = CreateDraftEventSchema.safeParse({
      chapter_id: "11111111-1111-4111-8111-111111111111",
      title: "Intro to Rust",
    });
    expect(res.success).toBe(true);
  });

  it("validates VIT registration number format", () => {
    expect(UpdateProfileSchema.safeParse({ reg_no: "24bce1234" }).success).toBe(true);
    expect(UpdateProfileSchema.safeParse({ reg_no: "invalid" }).success).toBe(false);
  });

  it("defaults registration answers to empty object", () => {
    const res = RegisterInputSchema.parse({});
    expect(res.answers).toEqual({});
  });
});
