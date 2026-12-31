import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { describe, it, expect, beforeAll } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getOpenApiSpec } from "@/lib/openapi";

import { GET as listEvents, POST as createEvent } from "@/app/api/events/route";
import { GET as getEvent, PATCH as patchEvent, DELETE as deleteEvent } from "@/app/api/events/[id]/route";
import { POST as publishEvent } from "@/app/api/events/[id]/publish/route";
import { POST as registerEvent, DELETE as cancelReg } from "@/app/api/events/[id]/registration/route";
import { GET as listRegistrations } from "@/app/api/events/[id]/registrations/route";
import { POST as checkInTicket } from "@/app/api/events/[id]/check-in/route";
import { GET as getCalendar } from "@/app/api/events/[id]/calendar/route";
import { PATCH as patchMe } from "@/app/api/me/route";
import { GET as adminOverview } from "@/app/api/admin/overview/route";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const PUB_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY ?? "";

const supabaseReachable =
  Boolean(SUPABASE_URL && PUB_KEY && SECRET_KEY) &&
  (await fetch(`${SUPABASE_URL}/rest/v1/`, { headers: { apikey: PUB_KEY } })
    .then((r) => r.status < 500)
    .catch(() => false));

async function getBearerToken(admin: SupabaseClient, email: string, password = "ApiTestPassword@123") {
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 200 });
  let user = list.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: email.split("@")[0] },
    });
    if (error) throw error;
    user = data.user;
  }
  const client = createClient(SUPABASE_URL, PUB_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: sessionData, error: signInErr } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (signInErr) throw signInErr;
  return { userId: user.id, token: sessionData.session!.access_token };
}

function bearerReq(url: string, method: string, token?: string, body?: unknown) {
  const headers: Record<string, string> = {};
  if (token) headers["authorization"] = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("OpenAPI & API contract", () => {
  it("documents every required API path in /api/openapi.json", () => {
    const spec = getOpenApiSpec();
    const paths = Object.keys(spec.paths ?? {});

    const required = [
      "/api/events",
      "/api/events/{id}",
      "/api/events/{id}/publish",
      "/api/events/{id}/cancel",
      "/api/events/{id}/save",
      "/api/events/{id}/registration",
      "/api/events/{id}/registrations",
      "/api/events/{id}/check-in",
      "/api/events/{id}/calendar",
      "/api/me",
      "/api/me/events",
      "/api/me/notifications",
      "/api/admin/overview",
      "/api/admin/chapters",
      "/api/admin/members",
    ];

    for (const p of required) {
      expect(paths).toContain(p);
    }
  });
});

describe.skipIf(!supabaseReachable)("API Route Handlers (status & error codes)", () => {
  let admin: SupabaseClient;
  let chapterId: string;
  let orgToken: string;
  let studentToken: string;

  beforeAll(async () => {
    admin = createClient(SUPABASE_URL, SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const org = await getBearerToken(admin, "api.organizer@vitstudent.ac.in");
    const stu = await getBearerToken(admin, "api.student@vitstudent.ac.in");
    orgToken = org.token;
    studentToken = stu.token;

    const { data: chapter } = await admin
      .from("chapters")
      .upsert(
        { name: "API Test Chapter", slug: "api-test-chapter", description: "API tests" },
        { onConflict: "slug" }
      )
      .select("*")
      .single();
    chapterId = chapter!.id;

    await admin
      .from("chapter_members")
      .upsert({ chapter_id: chapterId, user_id: org.userId }, { onConflict: "chapter_id,user_id" });
  });

  it("returns 401 NOT_SIGNED_IN on protected routes without auth", async () => {
    const res = await createEvent(
      bearerReq("http://localhost/api/events", "POST", undefined, {
        chapter_id: chapterId,
        title: "Unauth Event",
      })
    );
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error.code).toBe("NOT_SIGNED_IN");
  });

  it("returns 403 FORBIDDEN when a student attempts organizer or admin actions", async () => {
    const orgRes = await createEvent(
      bearerReq("http://localhost/api/events", "POST", studentToken, {
        chapter_id: chapterId,
        title: "Student Draft Attempt",
      })
    );
    expect(orgRes.status).toBe(403);
    expect((await orgRes.json()).error.code).toBe("FORBIDDEN");

    const admRes = await adminOverview(
      bearerReq("http://localhost/api/admin/overview", "GET", studentToken)
    );
    expect(admRes.status).toBe(403);
    expect((await admRes.json()).error.code).toBe("FORBIDDEN");
  });

  it("returns 404 EVENT_NOT_FOUND for unknown event id", async () => {
    const missingId = "00000000-0000-4000-8000-000000000000";
    const res = await getEvent(bearerReq(`http://localhost/api/events/${missingId}`, "GET"), {
      params: Promise.resolve({ id: missingId }),
    });
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("EVENT_NOT_FOUND");
  });

  it("returns 422 VALIDATION_ERROR on invalid payloads", async () => {
    const badEvent = await createEvent(
      bearerReq("http://localhost/api/events", "POST", orgToken, {
        chapter_id: chapterId,
        title: "Hi", // min length 3
      })
    );
    expect(badEvent.status).toBe(422);
    expect((await badEvent.json()).error.code).toBe("VALIDATION_ERROR");

    const badRegNo = await patchMe(
      bearerReq("http://localhost/api/me", "PATCH", studentToken, { reg_no: "BAD" })
    );
    expect(badRegNo.status).toBe(422);
    expect((await badRegNo.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("handles full organizer + student lifecycle, 409 guards, CSV, and .ics", async () => {
    // Create draft
    const createRes = await createEvent(
      bearerReq("http://localhost/api/events", "POST", orgToken, {
        chapter_id: chapterId,
        title: "API Lifecycle Event",
        venue: "TT 202",
        starts_at: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
        ends_at: new Date(Date.now() + 50 * 3600 * 1000).toISOString(),
        registration_closes_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
        capacity: 1,
        questions: [{ id: "q1", label: "Note", type: "short_text", required: false }],
      })
    );
    expect(createRes.status).toBe(201);
    const { event } = await createRes.json();

    // Publish
    const pubRes = await publishEvent(
      bearerReq(`http://localhost/api/events/${event.id}/publish`, "POST", orgToken),
      { params: Promise.resolve({ id: event.id }) }
    );
    expect(pubRes.status).toBe(200);

    // Public list includes published event
    const listRes = await listEvents(bearerReq("http://localhost/api/events?q=API%20Lifecycle", "GET"));
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.events.some((e: { id: string }) => e.id === event.id)).toBe(true);

    // Register student with formula-like answer to verify CSV escaping
    const regRes = await registerEvent(
      bearerReq(`http://localhost/api/events/${event.id}/registration`, "POST", studentToken, {
        answers: { q1: "=CMD()" },
      }),
      { params: Promise.resolve({ id: event.id }) }
    );
    expect(regRes.status).toBe(200);
    const { registration } = await regRes.json();
    expect(registration.status).toBe("confirmed");

    // 409 QUESTIONS_LOCKED when editing questions after registration
    const qPatch = await patchEvent(
      bearerReq(`http://localhost/api/events/${event.id}`, "PATCH", orgToken, { questions: [] }),
      { params: Promise.resolve({ id: event.id }) }
    );
    expect(qPatch.status).toBe(409);
    expect((await qPatch.json()).error.code).toBe("QUESTIONS_LOCKED");

    // 409 INVALID_STATUS_CHANGE when reverting published to draft (or deleting non-draft)
    const delRes = await deleteEvent(
      bearerReq(`http://localhost/api/events/${event.id}`, "DELETE", orgToken),
      { params: Promise.resolve({ id: event.id }) }
    );
    expect(delRes.status).toBe(409);
    expect((await delRes.json()).error.code).toBe("INVALID_STATUS_CHANGE");

    // CSV export escapes formula
    const csvRes = await listRegistrations(
      bearerReq(`http://localhost/api/events/${event.id}/registrations?format=csv`, "GET", orgToken),
      { params: Promise.resolve({ id: event.id }) }
    );
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toContain("text/csv");
    const csvText = await csvRes.text();
    expect(csvText).toContain("'=CMD()");

    // Check-in once -> 200, second time -> 409 ALREADY_CHECKED_IN
    const ci1 = await checkInTicket(
      bearerReq(`http://localhost/api/events/${event.id}/check-in`, "POST", orgToken, {
        ticket_code: registration.ticket_code,
      }),
      { params: Promise.resolve({ id: event.id }) }
    );
    expect(ci1.status).toBe(200);

    const ci2 = await checkInTicket(
      bearerReq(`http://localhost/api/events/${event.id}/check-in`, "POST", orgToken, {
        ticket_code: registration.ticket_code,
      }),
      { params: Promise.resolve({ id: event.id }) }
    );
    expect(ci2.status).toBe(409);
    expect((await ci2.json()).error.code).toBe("ALREADY_CHECKED_IN");

    // Calendar .ics download
    const icsRes = await getCalendar(
      bearerReq(`http://localhost/api/events/${event.id}/calendar`, "GET"),
      { params: Promise.resolve({ id: event.id }) }
    );
    expect(icsRes.status).toBe(200);
    expect(icsRes.headers.get("content-type")).toContain("text/calendar");
    expect(await icsRes.text()).toContain("BEGIN:VCALENDAR");

    // Cancel student registration cleanup
    const cancelRes = await cancelReg(
      bearerReq(`http://localhost/api/events/${event.id}/registration`, "DELETE", studentToken),
      { params: Promise.resolve({ id: event.id }) }
    );
    expect(cancelRes.status).toBe(200);
  });
});
