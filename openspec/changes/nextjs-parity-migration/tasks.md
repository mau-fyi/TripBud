# Tasks

## 1. Workspace, Dependencies, and Toolchain Setup

- [x] 1.1 Update `next-tripbud/package.json` with required runtime and dev dependencies (`zod`, `drizzle-orm`, `pg`, `jose`, `drizzle-kit`, `@electric-sql/pglite`, `vitest`, `@playwright/test`, `@types/pg`) and scripts (`typecheck`, `lint`, `test:unit`, `test:integration`, `test:e2e`, `db:generate`, `db:migrate`, `build`), run `npm install`, and verify `npm run typecheck` and `npm run lint` run cleanly
- [x] 1.2 Reorganize `next-tripbud/` to `src/` layout (`tsconfig.json` `@/*` -> `./src/*`, `next.config.ts` with `output: "standalone"`, `vitest.config.ts`, `playwright.config.ts`, `drizzle.config.ts`), copy legacy `gcp-tripbud/main/webapp/images/favicon.ico` to `next-tripbud/src/app/favicon.ico`, remove stale prototype files (`next-tripbud/app/`, `next-tripbud/lib/`), and verify `npm run typecheck` passes
- [x] 1.3 Add `next-tripbud/.env.example` documenting `DATABASE_URL`, `DB_DRIVER`, and `SESSION_SECRET`, and verify environment config parsing fails fast in production when `SESSION_SECRET` is missing via a unit test

## 2. Shared Contracts and Pure Domain Layer

- [x] 2.1 Implement Zod contracts and wire DTOs in `next-tripbud/src/contracts/` (`auth.ts`, `trips.ts`, `events.ts`, `budget.ts`, `errors.ts`) covering username regex `^[a-zA-Z0-9_]{1,64}$`, `YYYY-MM-DD` calendar dates, finite non-negative budgets/costs, and consistent error envelopes; verify with Vitest unit tests covering valid and invalid boundary payloads
- [x] 2.2 Implement pure domain logic in `next-tripbud/src/domain/` (`errors.ts`, `validation.ts`, `budget.ts`, `date.ts`) including trip date ordering, event-within-trip date bounds, participant parsing/deduplication, deterministic date display formatting, and event-based expected contribution calculation (`0` for 0 events, split across trip participants when unassigned, split across event participants when assigned, `0` when excluded); verify 100% branch coverage via `npm run test:unit`

## 3. Application Ports and Use-Cases

- [x] 3.1 Define port interfaces in `next-tripbud/src/application/ports/` (`user-repository.ts`, `trip-repository.ts`, `event-repository.ts`, `auth-session.ts`) with zero Next.js or database imports and verify `npm run typecheck` passes
- [x] 3.2 Implement auth use-cases (`signup`, `login`, `logout`, `getCurrentUser`) and trip use-cases (`createTrip`, `listUserTrips`, `getTripById`) in `next-tripbud/src/application/use-cases/`; verify all positive and negative paths (taken username, unknown user, solo trip, unknown participant, non-participant 403, deduplication) with Vitest unit tests using in-memory port fakes
- [x] 3.3 Implement event and budget use-cases (`createEvent`, `listTripEvents`, `addEventParticipants`, `getTripBudget`, `listUserBudgets`) in `next-tripbud/src/application/use-cases/`; verify date-bound rejection, empty event list `[]`, partial-success participant addition, unauthorized access, and event-based budget totals via `npm run test:unit`

## 4. Infrastructure: Drizzle PostgreSQL/PGlite Persistence and Signed Session Adapter

- [x] 4.1 Implement Drizzle schema (`next-tripbud/src/infrastructure/db/schema.ts`) for `users`, `trips`, `trip_participants`, `events`, and `event_participants`, generate initial SQL migrations into `next-tripbud/drizzle/`, implement dual client (`node-postgres` / `PGlite`) and migration runner (`src/infrastructure/db/client.ts`, `migrate.ts`), and verify migrations apply cleanly on a fresh PGlite instance
- [x] 4.2 Implement Drizzle repositories (`src/infrastructure/repositories/`) and signed `httpOnly` cookie `AuthSessionPort` adapter (`src/infrastructure/auth/cookie-session.ts`) plus composition root (`src/infrastructure/container.ts`); verify repository CRUD, uniqueness constraints, foreign keys, participant scoping, and session sign/verify/tamper rejection via `npm run test:integration`

## 5. Next.js API Route Handlers

- [ ] 5.1 Implement thin auth API routes (`POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`) and HTTP error mapper (`src/app/api/_lib/http.ts`); verify status codes (`201`, `200`, `400`, `401`, `404`, `409`), `Set-Cookie` flags (`HttpOnly`, `SameSite=Lax`), and session verification via `npm run test:integration`
- [ ] 5.2 Implement trip API routes (`GET/POST /api/trips`, `GET /api/trips/[tripId]`) with awaited Next.js 15 `params`; verify auth enforcement, participant authorization (`403`), unknown participant rejection, and solo trip creation via `npm run test:integration`
- [ ] 5.3 Implement event and budget API routes (`GET/POST /api/trips/[tripId]/events`, `POST /api/events/[eventId]/participants`, `GET /api/trips/[tripId]/budget`, `GET /api/budget`); verify date-range enforcement, empty events `[]`, partial-success participant assignment, and exact event-based contribution math via `npm run test:integration`

## 6. Frontend 1:1 UI Parity (App Router Pages & Theme)

- [ ] 6.1 Implement root layout (`src/app/layout.tsx`) with `Montserrat` via `next/font/google`, global theme tokens (`src/app/globals.css`) matching legacy CSS variables (`#92ba92`, `#525E75`, `#78938A`, `#92ba9233`, `#F1DDBF`), and shared UI components (`src/app/_components/PageHeader.tsx`, `StatusMessage.tsx`); verify `npm run typecheck` and `npm run lint` pass
- [ ] 6.2 Implement Landing (`/`), Sign In (`/login`), and Sign Up (`/signup`) pages matching legacy copy, Enter-key submission, inline validation/server errors with cross-links between `/login` and `/signup`, and session-aware landing actions (no `/welcome` or simulated login); verify flows via Playwright specs for auth and landing
- [ ] 6.3 Implement auth-guarded User Dashboard (`/dashboard`) with Trips list, active green/beige card highlight revealing `Go To Trip` (`/trip/[tripId]`), Budget panel (`Select a trip to begin!` -> loading indicator -> `Trip To`, `Trip Budget`, `Your Expected Contribution` fetched from `/api/trips/[tripId]/budget`), and working `Log out` action; verify via Playwright dashboard specs
- [ ] 6.4 Implement auth-guarded Create Trip (`/trip/create`), Trip Dashboard (`/trip/[tripId]`), and Create Event (`/trip/[tripId]/event/create`) pages with dynamic date cross-constraints (no `2025-12` cap, event date bounded to trip start/end), real trip title header, safe calendar date rendering, and legacy redirects (Create Trip -> Create Event -> Trip Dashboard); verify via Playwright trip and event specs

## 7. Containerization, CI/CD, and End-to-End Parity Verification

- [ ] 7.1 Add portable multi-stage `next-tripbud/Dockerfile`, `next-tripbud/compose.yaml` (PostgreSQL 16 + web app), and update `next-tripbud/README.md` with local dev, Podman/Docker Compose, and test commands; verify `npm run build` produces standalone output
- [ ] 7.2 Add GitHub Actions CI workflow (`.github/workflows/ci.yml`) running `npm ci`, `typecheck`, `lint`, `test:unit`, `db:migrate`, `test:integration` (against `postgres:16-alpine`), `build`, and Playwright `test:e2e` in `next-tripbud/`; validate YAML syntax and command parity
- [ ] 7.3 Run full local verification gate inside `next-tripbud/` (`npm run typecheck && npm run lint && npm run test:unit && npm run test:integration && npm run build && npm run test:e2e`) and confirm every parity requirement across all 6 specs passes with zero regressions

## Workflow follow-up

- Archive `nextjs-parity-migration` once all verification gates and review checks pass, promoting its specs into `openspec/specs/`.
- Plan post-parity repository root cleanup (promoting `next-tripbud/` to root and retiring `gcp-tripbud/` + `gemini/`) and execute `auth-upgrade` before public production deployment.
