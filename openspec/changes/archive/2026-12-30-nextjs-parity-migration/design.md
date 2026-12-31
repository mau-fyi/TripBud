# Design

## Context

See [proposal.md](./proposal.md) for motivation and capability scope.

Currently on the `migration` branch:
- `gcp-tripbud/main/` holds an exact copy of the legacy Java 11 / Google App Engine / Cloud Datastore app (7 HTML/JS/CSS pages, 9 Servlets) and remains untouched during migration as a local read-only parity reference.
- `next-tripbud/` contains a Next.js `15.3.8` / React `19` / Tailwind v4 / TypeScript `5` skeleton with uninstalled dependencies (`node_modules` absent), broken type/runtime code (`next-auth` import without package, Next 14 sync `params`, `.toDateString()` called on JSON strings), in-memory `placeholder-data.ts`, wrong budget math (`totalBudget / participants.length`), and swapped `/` vs `/welcome` routes.
- Local tooling has Node `v24.7.0`, `npm 11.5.1`, and `podman` (no `docker`, `psql`, or `sqlite3`), and autonomous agents may execute inside network/daemon-restricted sandboxes.

## Goals / Non-Goals

**Goals:**
- Clean hexagonal/layered architecture inside `next-tripbud/src/` with strict dependency direction (`app` -> `application` -> `domain` <- `infrastructure`, with shared `contracts`).
- Single source of truth for validation and wire types via Zod schemas (`src/contracts/`).
- Zero vendor lock-in: standard PostgreSQL 16 + Drizzle ORM, standard `httpOnly` signed cookie sessions via Web Crypto / `jose`, portable `Dockerfile` (Next.js `standalone`) + `compose.yaml`, standard GitHub Actions CI.
- Fully automated TDD verification loop that works both daemonless (in-process PGlite) and against PostgreSQL 16 (Podman Compose / GitHub Actions CI).
- Explicit clean seams (`AuthSessionPort`, repository interfaces) so `auth-upgrade` can swap authentication without modifying trip, event, or budget logic.

**Non-Goals:**
- Migrating data from Google Cloud Datastore (clean-slate DB).
- Implementing password hashing, OAuth, or email verification in this change (deferred to `auth-upgrade`).
- Adding UI for assigning users to individual events (backend endpoint only, matching legacy `main`).
- Deleting `gcp-tripbud/` or moving `next-tripbud/` to repository root (intentionally kept side-by-side during migration for low-friction parity reference; promotion to root is a separate post-parity cleanup).

## Decisions

### 1. Layered Module Architecture (`next-tripbud/src/`)

```text
  +-------------------------------------------------------------------+
  |  src/app/             Next.js App Router pages, UI components,    |
  |                       thin Route Handlers (HTTP <-> DTO mapping)  |
  +--------------------------------+----------------------------------+
                                   | imports contracts + use-cases
                                   v
  +--------------------------------+----------------------------------+
  |  src/application/     Use-cases + Port interfaces:                |
  |                       UserRepository, TripRepository,             |
  |                       EventRepository, AuthSessionPort            |
  +--------------------------------+----------------------------------+
                                   | imports pure domain + contracts
                                   v
  +--------------------------------+----------------------------------+
  |  src/domain/          Pure entities, budget calculator,           |
  |                       date/username invariants, DomainError types |
  +--------------------------------^----------------------------------+
                                   | implements ports
  +--------------------------------+----------------------------------+
  |  src/infrastructure/  Drizzle Postgres/PGlite client & repos,     |
  |                       signed cookie AuthSessionPort adapter,      |
  |                       composition root (container.ts)             |
  +-------------------------------------------------------------------+
```

- **Rationale**: Keeps Next.js framework concerns (`cookies()`, `NextRequest`, `NextResponse`, React state) strictly at the edges. Pure domain and use-case logic runs in milliseconds under Vitest with zero framework mocking.
- **Alternative considered**: Putting Drizzle queries directly inside Next.js Route Handlers and Server Components. Rejected because it couples persistence, auth, and HTTP transport, making `auth-upgrade` and unit testing brittle.

### 2. Persistence: PostgreSQL 16 + Drizzle ORM + PGlite Dual Driver

- **Schema** (`src/infrastructure/db/schema.ts`):
  - `users`: `id` (uuid PK), `username` (varchar(64) unique not null), `created_at` (timestamptz default now)
  - `trips`: `id` (uuid PK), `title` (text not null), `start_date` (date string `YYYY-MM-DD` not null), `end_date` (date string `YYYY-MM-DD` not null), `total_budget` (doublePrecision / numeric not null), `created_by` (uuid FK -> `users.id`), `created_at` (timestamptz)
  - `trip_participants`: composite PK `(trip_id, user_id)` with FK cascades to `trips.id` and `users.id`
  - `events`: `id` (uuid PK), `trip_id` (uuid FK -> `trips.id` cascade), `title` (text not null), `location` (text not null), `event_date` (date string `YYYY-MM-DD` not null), `estimated_cost` (doublePrecision / numeric not null), `created_at` (timestamptz)
  - `event_participants`: composite PK `(event_id, user_id)` with FK cascades to `events.id` and `users.id`
- **Date representation**: Store trip start/end dates and event dates as calendar date strings (`YYYY-MM-DD`, Postgres `date` type) rather than UTC timestamps.
  - **Rationale**: Eliminates timezone off-by-one bugs (legacy `new Date("2025-08-15")` parsed in UTC vs local time shifted dates by a day across timezones!) and prevents JSON serialization `.toDateString()` crashes. UI formats `YYYY-MM-DD` consistently into human-readable dates via a shared pure formatter.
- **Dual driver selection (`src/infrastructure/db/client.ts`)**:
  - When `DATABASE_URL` is set (production, Podman/Docker Compose, GitHub Actions PG16 service): uses `drizzle-orm/node-postgres` + `pg.Pool`.
  - When `DATABASE_URL` starts with `pglite://` or is omitted in test/local sandbox mode (`DB_DRIVER=pglite`): uses `drizzle-orm/pglite` + `@electric-sql/pglite` (in-memory for tests, optional local directory path for daemonless local dev/E2E).
  - Both drivers run the exact same SQL migrations generated in `next-tripbud/drizzle/` via `drizzle-kit`.
- **Alternative considered**: Prisma ORM. Rejected due to native engine/codegen overhead on Node 24 and heavier setup for daemonless in-process Postgres testing. SQLite rejected to preserve direct Postgres parity for portable deployment.

### 3. Authentication Seam & Session Cookie Design

- **Port interface** (`src/application/ports/auth-session.ts`):
  - `createSession(user: SessionUser): Promise<void>`
  - `getCurrentSession(): Promise<SessionUser | null>`
  - `clearSession(): Promise<void>`
- **Parity adapter** (`src/infrastructure/auth/cookie-session.ts`):
  - Signs a compact JWT (`HS256` via `jose`) containing `{ sub: user.id, username: user.username }` using `SESSION_SECRET` (with a safe dev/test fallback only when `NODE_ENV !== 'production'`, and hard throw in production if unset).
  - Sets cookie `tripbud_session` with `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `secure: process.env.NODE_ENV === "production"`.
  - Route handlers and server layouts verify the cookie AND confirm the user still exists (or treat missing user as invalid session).
- **Rationale**: Eliminates legacy `sessionStorage` impersonation and client-spoofed `userID` headers while keeping zero vendor lock-in and making `auth-upgrade` a clean replacement of the auth adapter + `/login` & `/signup` handlers.
- **Alternative considered**: Clerk (rejected: vendor lock-in, requires external account/network), Auth.js / NextAuth v5 (overkill for username-only parity; remains an option inside `auth-upgrade`).

### 4. API & Error Contract (`src/contracts/`)

- All API routes use consistent JSON responses:
  - Success: resource JSON with semantic status (`200`, `201`).
  - Error: `{ error: { code: string, message: string, details?: Record<string, string[]> } }` with semantic status (`400`, `401`, `403`, `404`, `409`, `500`).
- Routes:
  - `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
  - `GET /api/trips`, `POST /api/trips`
  - `GET /api/trips/[tripId]`
  - `GET /api/trips/[tripId]/events`, `POST /api/trips/[tripId]/events`
  - `GET /api/trips/[tripId]/budget`, `GET /api/budget`
  - `POST /api/events/[eventId]/participants`
- Next.js 15 dynamic route params MUST be typed as `context: { params: Promise<{ tripId: string }> }` and `await`ed.

### 5. Frontend Architecture & Visual Parity

- Move Next.js app directory cleanly under `next-tripbud/src/app/` (updating `tsconfig.json` `@/*` alias to `./src/*`), replacing the existing unorganized root `app/` and `lib/` stubs.
- Load `Montserrat` via `next/font/google` in `src/app/layout.tsx` and copy legacy `gcp-tripbud/main/webapp/images/favicon.ico` to `next-tripbud/src/app/favicon.ico`.
- Extract shared UI primitives under `src/app/_components/` (e.g., `PageHeader`, `StatusMessage`) while keeping pages focused and visually faithful to `gcp-tripbud/main/webapp/styles/`.
- Server-side auth guards in Server Component layouts/pages (checking `AuthSessionPort.getCurrentSession()` and calling `redirect('/login')`) prevent unauthenticated flashes on `/dashboard`, `/trip/create`, `/trip/[tripId]`, and `/trip/[tripId]/event/create`.

### 6. Testing, CI/CD & Portability

- **Vitest** (`vitest.config.ts`):
  - `npm run test:unit`: `tests/unit/**/*.test.ts` (pure domain budget math, validation rules, use-cases with in-memory fake repos).
  - `npm run test:integration`: `tests/integration/**/*.test.ts` (Drizzle repositories + API route handlers against migrated PGlite locally, or real Postgres 16 when `DATABASE_URL` is provided).
- **Playwright** (`playwright.config.ts`):
  - `npm run test:e2e`: builds/starts Next.js with PGlite (or Postgres in CI) and runs Chromium E2E tests covering every scenario in `web-ui-parity`.
- **GitHub Actions** (`.github/workflows/ci.yml`):
  - Runs on `push` (`main`, `migration`) and `pull_request` with `defaults.run.working-directory: next-tripbud` and a `postgres:16-alpine` service container.
  - Steps: `npm ci` -> `npm run typecheck` -> `npm run lint` -> `npm run test:unit` -> `npm run db:migrate` -> `npm run test:integration` -> `npm run build` -> install Playwright Chromium -> `npm run test:e2e`.
- **Containers**:
  - `next-tripbud/next.config.ts` sets `output: "standalone"`.
  - `next-tripbud/Dockerfile`: 3-stage Node 24 Alpine build (`deps` -> `builder` -> `runner` non-root user).
  - `next-tripbud/compose.yaml`: `db` (`postgres:16-alpine` with healthcheck) + `web` (built from `Dockerfile`, runs migrations on startup or via dedicated command).

## Risks / Trade-offs

- **[Risk] Username-only auth allows impersonation if deployed publicly** -> **Mitigation**: Documented explicitly as temporary 1:1 parity scope; `AuthSessionPort` isolates auth so `auth-upgrade` replaces only the auth module before public launch.
- **[Risk] PGlite vs PostgreSQL 16 subtle behavioral drift** -> **Mitigation**: CI runs `db:migrate` and `test:integration` against real `postgres:16-alpine`, catching any dialect or constraint divergence automatically.
- **[Risk] Date formatting timezone drift between server and browser** -> **Mitigation**: Store and transfer calendar dates strictly as `YYYY-MM-DD` strings and parse/format deterministically without UTC-to-local shift (`T00:00:00` local or explicit `UTC` formatter).
- **[Risk] Playwright browser binaries inside restricted agent sandboxes** -> **Mitigation**: Keep `test:unit`, `test:integration`, `typecheck`, `lint`, and `build` 100% offline-runnable; run Playwright locally when browsers are installed and always enforce it in GitHub Actions CI.
- **[Risk] Moving from `next-tripbud/app/` to `next-tripbud/src/app/` could leave stale files** -> **Mitigation**: Explicitly remove legacy prototype directories (`next-tripbud/app/`, `next-tripbud/lib/`) in the scaffolding task and verify via `tsc --noEmit` and `next build`.
