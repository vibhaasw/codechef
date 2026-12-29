# CampusFlow — User Manual & Tech Stack Guide

Welcome to **CampusFlow**, the all-in-one campus event discovery, registration, waitlist, and QR ticket check-in platform for VIT (`@vitstudent.ac.in`).

---

## 1. Quick Start (Running Locally)

### Prerequisites
- **Node.js 22+**
- **Docker Desktop** (running)

### Start the App
1. **Start local Supabase** (Postgres + Auth + Studio):
   ```powershell
   npx supabase start
   ```
2. **Seed demo data** (student & organizer accounts, 3 chapters, 4 sample events):
   ```powershell
   npm run seed
   ```
3. **Start the Next.js dev server**:
   ```powershell
   npm run dev
   ```
4. Open **http://localhost:3000** in your browser (resize to ~360px width or use mobile view for the intended phone-first layout).

### Demo Accounts (Seeded)
| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Student** | `demo.student@vitstudent.ac.in` | `DemoStudent@123` | Browse, save, register, QR tickets, `.ics` calendar, alerts |
| **Organizer & Admin** | `demo.organizer@vitstudent.ac.in` | `DemoOrganizer@123` | Everything a student can do **plus** Organizer Dashboard (`/organizer`) & Platform Admin (`/admin`) |

> **Tip for Testing**: Once signed in with either demo account, a yellow **`→ Admin/Org`** or **`→ Student`** button appears in the top header so you can switch roles in one click without signing out.

---

## 2. How to Use CampusFlow

### A. As a Student (`/events`, `/events/[id]`, `/me`)
1. **Browse Events (`/events`)**:
   - Upcoming published events are grouped by **Today**, **Tomorrow**, **This week**, and **Later** in **IST** (even though times are stored in UTC).
   - Use the search bar and **Chapter** / **Type** dropdowns to filter events.
2. **View an Event (`/events/[id]`)**:
   - Accessible **without signing in** (and includes OpenGraph tags so WhatsApp link previews show the title and chapter).
   - Shows start/end times in IST, venue, registration deadline, and live seats remaining.
   - Click **Share link** to copy the event URL or **Add to calendar (.ics)** to download a calendar invite.
3. **Sign In & Set Registration Number**:
   - Click **Sign in** in the header and choose **Demo Student** (or **Continue with VIT Google** in production).
   - If your profile has no registration number yet, a yellow banner prompts you to enter it once (e.g., `24BCE1234`).
4. **Save, Register & Get Your QR Ticket**:
   - Click **Save event** to bookmark an event.
   - If the event overlaps with another event you are registered for, a **Schedule overlap warning** appears.
   - Answer any organizer questions and click **Register now**.
   - You immediately receive either a **Confirmed ticket** (with a scannable QR code + UUID) or a **Waitlisted** position (`#1`, `#2`, ...).
   - Click **Cancel registration** before the event starts to release your seat—the next waitlisted student is automatically promoted and alerted.
5. **My Events & Alerts (`/me`)**:
   - View all your **Registrations** (with status badges), **Saved Events**, and **Alerts** (venue/time updates, cancellations, or waitlist promotions).

---

### B. As a Chapter Organizer (`/organizer`)
1. **Open the Organizer Dashboard (`/organizer`)**:
   - Click **Organizer** in the top navigation bar (or switch to `Demo Organizer`).
2. **Create & Publish an Event (`/organizer/events/new`)**:
   - Save a **draft** with just a **Title** (students never see drafts).
   - Add custom registration questions: **Short text**, **Long text**, **Single choice**, or **Checkbox** (optionally required).
   - Fill in **Venue**, **Starts at**, **Ends at**, **Registration closes**, and **Seat capacity**, then click **Publish event**.
   - *(Note: Once students register, questions are locked and capacity cannot be lowered below the confirmed count. Raising capacity automatically promotes waitlisted students.)*
3. **Edit or Cancel Published Events (`/organizer/events/[id]`)**:
   - Updating time or venue automatically sends an in-app alert to all registered students.
   - Cancelling a published event is final and alerts all registrants.
   - Drafts can be deleted with **Delete draft**.
4. **Manage Registrants, Export CSV & Check In (`/organizer/events/[id]/registrants`)**:
   - View live counts (**Confirmed**, **Waitlisted**, **Checked in**).
   - Search registrants by name, registration number, or email.
   - Click **Export CSV** to download a formula-safe spreadsheet (cells starting with `=`, `+`, `-`, `@` are escaped).
   - **Check in attendees**: either paste/scan a student's QR ticket UUID or click **Tap to check in** next to their name. Duplicate check-ins are rejected.

---

### C. As a Platform Admin (`/admin`)
1. **Open the Admin Console (`/admin`)**:
   - Sign in as `demo.organizer@vitstudent.ac.in` (or any email configured in the `ADMIN_EMAILS` environment variable) and click **Admin** in the header.
2. **Create Chapters**:
   - Add verified campus chapters (Name, URL slug, Description).
3. **Assign or Remove Organizers**:
   - Grant any registered user organizer rights for a specific chapter, or remove their membership.
4. **Platform Oversight**:
   - View all events across all chapters (draft, published, cancelled) and jump straight to their management pages.

---

## 3. Tech Stack Explained (What We Used & Why)

| Layer | Technology | Why We Chose It |
| :--- | :--- | :--- |
| **App & API** | **Next.js 16 (App Router) + TypeScript** | Single codebase for both UI and `/api/*` route handlers; Server Components render public event pages with OpenGraph link previews for WhatsApp without extra backend infrastructure. *(Note: Next.js 16 uses `proxy.ts` instead of `middleware.ts` for session refresh.)* |
| **Database & Auth** | **Supabase (Postgres 17 + GoTrue Auth + RLS)** | Relational constraints, row-level security (RLS) on every table, and PL/pgSQL functions (`register_for_event`, `cancel_registration`, `check_in`) guarantee **zero overbooking** under concurrent sign-ups (`SELECT ... FOR UPDATE`). Rejected Firebase because relational joins and transactional seat-locking are awkward in NoSQL. |
| **Auth Restriction** | **Supabase `before_user_created` Hook** | Enforces `@vitstudent.ac.in` email-only sign-ups at the database/auth layer (`hook_vit_email_only`), so non-VIT accounts are rejected before a user record is even created. |
| **Styling** | **Tailwind CSS 4** | Fast, utility-first mobile-first styling (`360px` viewport target) with custom theme tokens (`#1B2340` ink, `#FAFBFD` page, `#FFD447` ticket stub, `#2447D6` action, `#17795A` open, `#B93A32` cancel) and Google Fonts (`Bricolage Grotesque` + `Public Sans`). |
| **Validation & API Docs** | **Zod 4 + `@asteasolutions/zod-to-openapi` + Swagger UI** | One source of truth: Zod schemas validate API request bodies and automatically generate `/api/openapi.json` and interactive docs at `/api/docs`. |
| **QR & Calendar** | **`qrcode` + Custom `.ics` & CSV helpers** | Client-side QR ticket generation from `ticket_code` UUIDs, RFC-compliant `.ics` calendar downloads, and Excel-safe CSV exports. |
| **Testing** | **Vitest + Playwright** | **Vitest** runs unit tests, API contract checks, and live Postgres tests (including a 20-students-racing-for-5-seats concurrency test). **Playwright** tests full student & organizer journeys on a `360x800` phone viewport. |
| **CI / Hosting** | **GitHub Actions + Vercel (`bom1`) + Supabase (Mumbai)** | Every push spins up Supabase from scratch, seeds, runs Vitest + Playwright, and builds Next.js. Mumbai regions minimize latency for VIT users. |

---

## 4. API & Developer Endpoints
- **Swagger UI**: `http://localhost:3000/api/docs`
- **OpenAPI Spec**: `http://localhost:3000/api/openapi.json`
- **Supabase Studio** (local DB viewer): `http://127.0.0.1:55323`
- **Mailpit** (local email inbox): `http://127.0.0.1:55324`

### Running Tests
```powershell
npm run test:unit   # CSV escaping, .ics, overlap detection, Zod schemas
npm run test:db     # Live Postgres rules, RLS, waitlist promotion, 20-user seat race
npm run test:api    # OpenAPI contract check
npm run test:e2e    # Playwright mobile-viewport end-to-end journeys
```
