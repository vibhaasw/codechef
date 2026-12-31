# CampusFlow

**CampusFlow** is a mobile-first (360px+) campus event discovery, registration, waitlist, and QR check-in platform built for **VIT (`@vitstudent.ac.in`)**. It replaces scattered WhatsApp announcements, Google Forms, and manual spreadsheets with a single source of truth for event details, atomic seat counts, and attendance.

---

## Key Features

- **Students**:
  - Browse upcoming events grouped by day (**Today**, **Tomorrow**, **This week**, **Later**) in **IST**, with search and chapter/category filters.
  - Public event pages (`/events/[id]`) with OpenGraph tags for clean WhatsApp link previews—no login wall to view details.
  - One-click save/bookmark, `.ics` calendar export, and automatic schedule overlap warnings.
  - Atomic registration with instant **Confirmed** QR ticket or **Waitlisted** queue position, plus one-click cancellation that automatically promotes the next waitlisted student.
  - In-app alerts (`/me`) for venue/time updates, cancellations, and waitlist promotions.
- **Chapter Organizers (`/organizer`)**:
  - Save title-only drafts invisible to students, add custom questions (`short_text`, `long_text`, `single_choice`, `checkbox`), and publish once venue, times, deadline, and capacity are set.
  - Searchable registrant list with live counts, status filters, formula-safe CSV export, and **live camera QR scanner** or tap-to-check-in.
- **Platform Admin (`/admin`)**:
  - Create verified chapters, assign or remove chapter organizers, and oversee all events.

---

## Chosen Tech Stack

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **App & API** | **Next.js 16 (App Router) + TypeScript** | Single codebase for Server Components, OpenGraph link previews, and `/api/*` route handlers (`proxy.ts` for session refresh). |
| **Database & Auth** | **Supabase (Postgres 17 + GoTrue + RLS)** | Relational constraints, row-level security (RLS), triggers, and `SELECT ... FOR UPDATE` row locking prevent overbooking and duplicates at the database layer. |
| **Styling** | **Tailwind CSS 4** | Mobile-first (360px) ticket-stub UI (`#1B2340` ink, `#FAFBFD` page, `#FFD447` stub, `#2447D6` action, `#17795A` open, `#B93A32` cancel) with Bricolage Grotesque & Public Sans. |
| **Validation & Docs** | **Zod 4 + `@asteasolutions/zod-to-openapi` + Swagger UI** | Shared validation schemas generate `/api/openapi.json` and interactive docs at `/api/docs`. |
| **QR & Exports** | **`qrcode` + `html5-qrcode` + RFC 5545 `.ics`** | Client-side QR ticket rendering, camera QR scanning at the door, `.ics` calendar invites, and formula-escaped CSV exports. |
| **Testing & CI** | **Vitest + Playwright + GitHub Actions** | Unit, live Postgres concurrency/rule tests, API route tests, and 360px mobile browser E2E journeys on every push. |
| **Hosting** | **Vercel (`bom1`) + Supabase (Mumbai `ap-south-1`)** | Low-latency Indian region deployment for VIT users. |

---

## Local Setup (Under 10 Minutes)

### Prerequisites
- **Node.js 22+**
- **Docker Desktop** (running)

### Steps
1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Start local Supabase** (starts Postgres, Auth, Studio, and applies `supabase/migrations/20261229000000_init.sql`):
   ```bash
   npx supabase start
   ```
3. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Paste the `API_URL`, `PUBLISHABLE_KEY`, and `SECRET_KEY` printed by `npx supabase start` into `.env.local`.
4. **Seed demo accounts, chapters, and sample events**:
   ```bash
   npm run seed
   ```
5. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

### Seeded Demo Accounts
| Role | Email | Password |
| :--- | :--- | :--- |
| **Student** | `demo.student@vitstudent.ac.in` | `DemoStudent@123` |
| **Organizer & Admin** | `demo.organizer@vitstudent.ac.in` | `DemoOrganizer@123` |

---

## Environment Variables

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase API URL (e.g. `http://127.0.0.1:55321` locally or `https://<ref>.supabase.co` in production) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Supabase publishable key (`sb_publishable_...`) |
| `SUPABASE_SECRET_KEY` | Server-only | Supabase secret key (`sb_secret_...`), used only in `scripts/seed.ts` and `/api/admin/*` — never exposed to the browser |
| `NEXT_PUBLIC_SITE_URL` | Public | Base URL of the app (e.g. `http://localhost:3000` or `https://<app>.vercel.app`) |
| `ADMIN_EMAILS` | Server-only | Optional comma-separated list of emails allowed to access `/admin` (defaults to `demo.organizer@vitstudent.ac.in` locally) |

---

## Testing & API Docs

- **Swagger UI**: `/api/docs`
- **OpenAPI Spec**: `/api/openapi.json`

```bash
npm run test:unit   # Unit tests: CSV formula escaping, .ics, overlap detection, Zod schemas
npm run test:db     # Live Postgres tests: RLS, triggers, waitlist promotion, 20-user seat race
npm run test:api    # API route handler tests: 401/403/404/409/422 error codes & OpenAPI coverage
npm run test:e2e    # Playwright mobile-viewport (360x800) end-to-end journeys
```

---

## Production Deployment (Vercel + Supabase)

1. Create a Supabase project in **Mumbai (`ap-south-1`)**.
2. Link and push migrations:
   ```bash
   npx supabase link --project-ref <PROJECT_REF>
   npx supabase db push --remote
   ```
3. In **Supabase Dashboard → Authentication → Hooks**, enable **Before User Created** pointing to `public.hook_vit_email_only`.
4. Deploy to **Vercel** (region `bom1` configured in `vercel.json`) with all 5 environment variables set, then add `<SITE_URL>/auth/callback` to **Supabase → Authentication → URL Configuration**.
