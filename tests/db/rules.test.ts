import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { describe, it, expect, beforeAll } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const PUB_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY ?? "";

const hasSupabase =
  Boolean(SUPABASE_URL && PUB_KEY && SECRET_KEY) &&
  (await fetch(`${SUPABASE_URL}/rest/v1/`, { headers: { apikey: PUB_KEY } })
    .then((r) => r.status < 500)
    .catch(() => false));

function adminClient() {
  return createClient(SUPABASE_URL, SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function createAuthedStudent(
  admin: SupabaseClient,
  email: string,
  password = "TestPassword@123"
) {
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
  const { error: signInErr } = await client.auth.signInWithPassword({ email, password });
  if (signInErr) throw signInErr;
  return { client, userId: user.id };
}

describe.skipIf(!hasSupabase)("Database business rules & race condition", () => {
  let admin: SupabaseClient;
  let chapterId: string;
  let organizerClient: SupabaseClient;

  beforeAll(async () => {
    admin = adminClient();
    const org = await createAuthedStudent(admin, "db.organizer@vitstudent.ac.in");
    organizerClient = org.client;

    const { data: chapter, error: chErr } = await admin
      .from("chapters")
      .upsert(
        { name: "DB Test Chapter", slug: "db-test-chapter", description: "For automated tests" },
        { onConflict: "slug" }
      )
      .select("*")
      .single();
    if (chErr) throw chErr;
    chapterId = chapter.id;

    await admin
      .from("chapter_members")
      .upsert({ chapter_id: chapterId, user_id: org.userId }, { onConflict: "chapter_id,user_id" });
  });

  it("S1: rejects non-VIT email sign-ups via before_user_created hook", async () => {
    const anon = createClient(SUPABASE_URL, PUB_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await anon.auth.signUp({
      email: `outsider.${Date.now()}@gmail.com`,
      password: "TestPassword@123",
    });
    expect(error).not.toBeNull();
  });

  it("S5: 20 simultaneous students racing for 5 seats gives exactly 5 confirmed and 15 waitlisted", async () => {
    const futureStart = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
    const futureEnd = new Date(Date.now() + 50 * 3600 * 1000).toISOString();
    const futureClose = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

    const { data: ev, error: evErr } = await organizerClient
      .from("events")
      .insert({
        chapter_id: chapterId,
        title: "Seat Race Test",
        venue: "TT 101",
        starts_at: futureStart,
        ends_at: futureEnd,
        registration_closes_at: futureClose,
        capacity: 5,
        status: "draft",
      })
      .select("*")
      .single();
    expect(evErr).toBeNull();

    await organizerClient.from("events").update({ status: "published" }).eq("id", ev.id);

    const students = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        createAuthedStudent(admin, `race.student.${i}.${Date.now()}@vitstudent.ac.in`)
      )
    );

    const results = await Promise.all(
      students.map((s) =>
        s.client.rpc("register_for_event", { p_event: ev.id, p_answers: {} })
      )
    );

    const confirmed = results.filter((r) => r.data?.status === "confirmed");
    const waitlisted = results.filter((r) => r.data?.status === "waitlisted");

    expect(confirmed.length).toBe(5);
    expect(waitlisted.length).toBe(15);
  });

  it("S5/S6/O4/O7: retry idempotency, waitlist promotion, organizer guards, and check-in", async () => {
    const futureStart = new Date(Date.now() + 72 * 3600 * 1000).toISOString();
    const futureEnd = new Date(Date.now() + 74 * 3600 * 1000).toISOString();
    const futureClose = new Date(Date.now() + 48 * 3600 * 1000).toISOString();

    const { data: draft } = await organizerClient
      .from("events")
      .insert({
        chapter_id: chapterId,
        title: "Lifecycle Test Event",
        venue: "SJT 201",
        starts_at: futureStart,
        ends_at: futureEnd,
        registration_closes_at: futureClose,
        capacity: 1,
        questions: [{ id: "q1", label: "Laptop?", type: "checkbox", required: true }],
        status: "draft",
      })
      .select("*")
      .single();

    const s1 = await createAuthedStudent(admin, `life.s1.${Date.now()}@vitstudent.ac.in`);
    const s2 = await createAuthedStudent(admin, `life.s2.${Date.now()}@vitstudent.ac.in`);

    // O1: draft is invisible to students
    const { data: hiddenDraft } = await s1.client
      .from("events")
      .select("id")
      .eq("id", draft.id)
      .maybeSingle();
    expect(hiddenDraft).toBeNull();

    // Publish
    await organizerClient.from("events").update({ status: "published" }).eq("id", draft.id);

    // Security: direct insert into registrations is blocked
    const { error: directInsertErr } = await s1.client
      .from("registrations")
      .insert({ event_id: draft.id, user_id: s1.userId, status: "confirmed" });
    expect(directInsertErr).not.toBeNull();

    // S5: missing required answer rejected
    const { error: missingAnsErr } = await s1.client.rpc("register_for_event", {
      p_event: draft.id,
      p_answers: {},
    });
    expect(missingAnsErr?.message).toContain("MISSING_ANSWERS");

    // S5: register s1 (confirmed) and retry idempotency
    const { data: r1 } = await s1.client.rpc("register_for_event", {
      p_event: draft.id,
      p_answers: { q1: "true" },
    });
    expect(r1.status).toBe("confirmed");

    const { data: r1Retry } = await s1.client.rpc("register_for_event", {
      p_event: draft.id,
      p_answers: { q1: "true" },
    });
    expect(r1Retry.id).toBe(r1.id);

    // s2 gets waitlisted
    const { data: r2 } = await s2.client.rpc("register_for_event", {
      p_event: draft.id,
      p_answers: { q1: "true" },
    });
    expect(r2.status).toBe("waitlisted");

    // O4: questions locked after sign-ups
    const { error: qLockErr } = await organizerClient
      .from("events")
      .update({ questions: [] })
      .eq("id", draft.id);
    expect(qLockErr?.message).toContain("QUESTIONS_LOCKED");

    // S6: s1 cancels -> s2 promoted
    await s1.client.rpc("cancel_registration", { p_event: draft.id });
    const { data: r2After } = await s2.client
      .from("registrations")
      .select("*")
      .eq("id", r2.id)
      .single();
    expect(r2After.status).toBe("confirmed");

    // S8: s2 received promoted notification
    const { data: notifs } = await s2.client
      .from("notifications")
      .select("*")
      .eq("event_id", draft.id);
    expect(notifs?.some((n) => n.kind === "promoted")).toBe(true);

    // O7: check-in works once and rejects duplicate
    const { data: checked } = await organizerClient.rpc("check_in", {
      p_event: draft.id,
      p_ticket: r2.ticket_code,
    });
    expect(checked.checked_in_at).not.toBeNull();

    const { error: dupCheckErr } = await organizerClient.rpc("check_in", {
      p_event: draft.id,
      p_ticket: r2.ticket_code,
    });
    expect(dupCheckErr?.message).toContain("ALREADY_CHECKED_IN");

    // O4: cannot revert published to draft
    const { error: statusErr } = await organizerClient
      .from("events")
      .update({ status: "draft" })
      .eq("id", draft.id);
    expect(statusErr?.message).toContain("INVALID_STATUS_CHANGE");
  });
});
