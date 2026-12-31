
## Tools Used
- **AI Coding Assistant**: **Claude** (used for initial planning and documenting prd,trd,arch and the database migration schema),**Antigravity**(used for scaffolding Next.js routes, UI components, Zod/OpenAPI wiring, test suites, and documentation).
- **Local & Cloud Tooling**: Supabase CLI, Docker Desktop, Vitest, Playwright, GitHub Actions.

## How AI Was Used
| Area | What AI Assisted With | Manual Review & Verification |
| :--- | :--- | :--- |
| **Architecture & Planning** | Reviewed `CampusFlow PRD, TRD and architecture.docx` and structured a phased build & improvement plan. | Verified all requirements (`S1–S10`, `O1–O7`) against the PRD/TRD. |
| **Database & Security** | Configured `supabase/config.jsonc` (ports, auth rate limits, `before_user_created` hook) and wrote `scripts/seed.ts`. | `supabase/migrations/20261229000000_init.sql` was provided and verified against local Supabase Postgres 17. |
| **Backend & API** | Implemented `app/api/*` route handlers, `lib/errors.ts`, `lib/schemas/index.ts`, `lib/openapi.ts`, `lib/csv.ts`, and `lib/ics.ts`. | Tested via Vitest (`tests/unit/`, `tests/api/`, `tests/db/`) and Swagger UI (`/api/docs`). |
| **Frontend UI** | Built mobile-first (360px) student, organizer, and admin screens using the ticket-stub design system. | Verified with Playwright E2E journeys (`tests/e2e/journeys.spec.ts`) and manual browser testing. |
| **Documentation** | Drafted `README.md`, `DESIGN.md`, `USER_MANUAL.md`. | Reviewed for accuracy against actual repo files and commands. |

