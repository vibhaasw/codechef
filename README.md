# CampusFlow

CampusFlow is the single place for VIT event details, registrations, waitlists, and QR ticket check-ins.

## Local Setup (Under 10 Minutes)

### Prerequisites
- Node.js 22+
- Docker Desktop (running)

### Steps
```bash
npm install
npx supabase start          # starts local Postgres + Auth and applies migrations
cp .env.example .env.local  # paste API_URL, PUBLISHABLE_KEY, and SECRET_KEY printed above
npm run seed                # creates demo student/organizer accounts, chapters, and events
npm run dev                 # http://localhost:3000
```

### Demo Accounts (Seeded)
- **Student**: `demo.student@vitstudent.ac.in` (`DemoStudent@123`)
- **Organizer**: `demo.organizer@vitstudent.ac.in` (`DemoOrganizer@123`)

## API Documentation
- Swagger UI: `http://localhost:3000/api/docs`
- OpenAPI JSON: `http://localhost:3000/api/openapi.json`

## Testing
```bash
npm run test:unit   # Vitest unit tests (CSV escaping, .ics, clash detection, schemas)
npm run test:db     # Vitest DB tests on local Supabase (rules, RLS, 20-user seat race)
npm run test:api    # Vitest API contract tests
npm run test:e2e    # Playwright mobile-viewport (360px) journeys
```

## Deployment
1. Create a Supabase project in **Mumbai** (`ap-south-1`).
2. Link and push migrations:
   ```bash
   npx supabase link
   npx supabase db push --remote
   ```
3. Enable the `Before User Created` auth hook in Supabase Dashboard -> Authentication -> Hooks pointing to `public.hook_vit_email_only`.
4. Deploy to Vercel with function region set to **Mumbai (`bom1`)** and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, and `NEXT_PUBLIC_SITE_URL`.
