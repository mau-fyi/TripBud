# TripBud

Vendor-neutral Next.js 15 App Router trip & budget planner migrated with 1:1 parity from the legacy GCP/Java MVP (preserved in git history under tag `MVP`).

## Architecture

```text
src/
  contracts/       # Shared Zod validation schemas & wire DTOs
  domain/          # Pure business logic (event-based budget math, date bounds, errors)
  application/     # Port interfaces (repos, AuthSessionPort) & use-cases
  infrastructure/  # Drizzle PostgreSQL/PGlite client, repositories, HttpOnly cookie session
  app/             # Next.js App Router pages, shared UI components, thin Route Handlers
drizzle/           # Versioned PostgreSQL SQL migrations
tests/
  unit/            # Vitest pure domain & use-case unit tests
  integration/     # Vitest Drizzle & API route tests (PGlite locally, Postgres 16 in CI)
  e2e/             # Playwright full browser parity tests
```

## Quick Start (Zero-Daemon Local Dev with PGlite)

```bash
npm install
npm run dev
```

When `DATABASE_URL` is omitted, TripBud automatically runs against in-process PGlite and applies Drizzle migrations on startup.

## Local PostgreSQL 16 + Standalone Container (Podman or Docker)

Copy `.env.example` if you want to customize secrets, then run:

```bash
# Podman
podman compose up --build

# Or Docker
docker compose up --build
```

This starts PostgreSQL 16, applies SQL migrations (`npm run db:migrate`), and runs the multi-stage standalone Next.js container at `http://localhost:3000`.

## Environment Variables

See `.env.example`:
- `DB_DRIVER`: `pg` (default when `DATABASE_URL` is set) or `pglite`
- `DATABASE_URL`: PostgreSQL connection string (required when `DB_DRIVER=pg`)
- `PGLITE_DATA_DIR`: optional directory for persistent local PGlite data
- `SESSION_SECRET`: signing secret for `HttpOnly` session cookies (**required in production**, minimum 32 chars)
- `SESSION_COOKIE_SECURE`: optional `true`/`false` override (defaults to `true` in production)

## Verification & Testing

```bash
npm run typecheck         # TypeScript strict check
npm run lint              # ESLint (Next.js core-web-vitals + TypeScript)
npm run test:unit         # Vitest unit tests (contracts, domain, use-cases)
npm run test:integration  # Vitest DB + API route integration tests (PGlite or DATABASE_URL)
npm run build             # Production Next.js standalone build
npm run test:e2e          # Playwright end-to-end browser parity suite
```

## Database Migrations

```bash
npm run db:generate       # Generate Drizzle SQL migrations from src/infrastructure/db/schema.ts
npm run db:migrate        # Apply SQL migrations to the configured database
```
