import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!url || !secretKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY");
  process.exit(1);
}

const admin = createClient(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function ensureUser(email: string, password: string, fullName: string, regNo: string) {
  const { data: listData, error: listErr } = await admin.auth.admin.listUsers({ perPage: 200 });
  if (listErr) throw listErr;

  let user = listData.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error) throw error;
    user = data.user;
  }

  await admin.from("profiles").update({ full_name: fullName, reg_no: regNo }).eq("id", user.id);
  return user;
}

async function main() {
  console.log("Seeding CampusFlow...");

  const student = await ensureUser(
    "demo.student@vitstudent.ac.in",
    "DemoStudent@123",
    "Harshil Sharma",
    "24BCE1001"
  );
  const organizer = await ensureUser(
    "demo.organizer@vitstudent.ac.in",
    "DemoOrganizer@123",
    "Aiden Mathew",
    "23BCE0420"
  );

  const chaptersInput = [
    { name: "ACM VIT", slug: "acm-vit", description: "Computing workshops, hackathons, and talks." },
    { name: "IEEE Computer Society", slug: "ieee-cs", description: "Systems, AI, and engineering events." },
    { name: "GDSC VIT", slug: "gdsc-vit", description: "Google Developer Student Club at VIT Vellore." },
  ];

  const { data: chapters, error: chErr } = await admin
    .from("chapters")
    .upsert(chaptersInput, { onConflict: "slug" })
    .select("*");
  if (chErr) throw chErr;

  const acm = chapters.find((c) => c.slug === "acm-vit")!;
  const ieee = chapters.find((c) => c.slug === "ieee-cs")!;
  const gdsc = chapters.find((c) => c.slug === "gdsc-vit")!;

  await admin
    .from("chapter_members")
    .upsert(
      [
        { chapter_id: acm.id, user_id: organizer.id },
        { chapter_id: gdsc.id, user_id: organizer.id },
      ],
      { onConflict: "chapter_id,user_id" }
    );

  const { data: existingEvents } = await admin.from("events").select("id, title");
  const existingTitles = new Set((existingEvents ?? []).map((e) => e.title));

  const now = Date.now();
  const hours = (h: number) => new Date(now + h * 3600 * 1000).toISOString();

  const sampleEvents = [
    {
      chapter_id: acm.id,
      created_by: organizer.id,
      title: "Build Your First AI Agent",
      description:
        "Hands-on workshop covering tool calling, structured outputs, and deploying an agent on Vercel. Bring your laptop!",
      category: "workshop",
      venue: "TT 414",
      starts_at: hours(4),
      ends_at: hours(6),
      registration_closes_at: hours(3),
      capacity: 60,
      questions: [
        { id: "q1", label: "Bringing a laptop?", type: "checkbox", required: true },
        {
          id: "q2",
          label: "Experience level",
          type: "single_choice",
          required: true,
          options: ["Beginner", "Intermediate", "Advanced"],
        },
      ],
      status: "published",
    },
    {
      chapter_id: gdsc.id,
      created_by: organizer.id,
      title: "Next.js 16 & Postgres Deep Dive",
      description:
        "Learn how row-level security and database locks eliminate race conditions in real-world web apps.",
      category: "talk",
      venue: "SJT 302",
      starts_at: hours(28),
      ends_at: hours(30),
      registration_closes_at: hours(26),
      capacity: 120,
      questions: [{ id: "q1", label: "What do you want to learn?", type: "short_text", required: false }],
      status: "published",
    },
    {
      chapter_id: ieee.id,
      created_by: organizer.id,
      title: "CodeSprint 24h Mini-Hackathon",
      description: "Build a campus utility in 24 hours. Free stickers and mentorship.",
      category: "hackathon",
      venue: "Anna Auditorium",
      starts_at: hours(72),
      ends_at: hours(96),
      registration_closes_at: hours(68),
      capacity: 200,
      questions: [],
      status: "published",
    },
    {
      chapter_id: acm.id,
      created_by: organizer.id,
      title: "Rust Systems Lab (Draft)",
      description: "Draft event for organizer testing.",
      category: "workshop",
      venue: null,
      starts_at: null,
      ends_at: null,
      registration_closes_at: null,
      capacity: null,
      questions: [],
      status: "draft",
    },
  ];

  const toInsert = sampleEvents.filter((e) => !existingTitles.has(e.title));
  if (toInsert.length > 0) {
    const { error: evErr } = await admin.from("events").insert(toInsert);
    if (evErr) throw evErr;
  }

  console.log("Seeded demo accounts:", {
    student: student.email,
    organizer: organizer.email,
    chapters: chapters.length,
    insertedEvents: toInsert.length,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
