# Proposal

## Why

The legacy TripBud application on `main` (preserved under `gcp-tripbud/`) runs on Java 11 Servlets, Google App Engine, and Google Cloud Datastore with client-only `sessionStorage` authentication, zero tests, and no CI/CD. Migrating to a clean, vendor-neutral Next.js application inside `next-tripbud/` with 1:1 user-visible parity removes GCP lock-in and establishes typed contracts, layered architecture, automated tests, and CI/CD so future feature work can proceed safely and autonomously.

## What Changes

- Replace the stubbed in-memory routes and mismatched UI shells in `next-tripbud/` with a complete, cleanly architected Next.js 15 App Router implementation matching the legacy TripBud feature set 1:1.
- Introduce vendor-neutral persistence using PostgreSQL 16 + Drizzle ORM (with in-process PGlite for daemonless local and sandbox testing) and clean-slate relational tables (`users`, `trips`, `trip_participants`, `events`, `event_participants`). No legacy GCP Datastore data migration is required.
- Preserve the simple legacy username-only sign-up/sign-in UX backed by a server-side signed `httpOnly` session cookie behind a swappable `AuthSessionPort` boundary (replacing `sessionStorage` spoofing, removing the uninstalled `next-auth` stub, and avoiding vendor-locked auth SaaS).
- Restore true 1:1 route and workflow parity: `/` as landing page, `/dashboard` as user dashboard (removing `/welcome` and dev-only simulated login), `/login`, `/signup`, `/trip/create` (redirecting to event creation on success), `/trip/[tripId]`, and `/trip/[tripId]/event/create`.
- Implement accurate event-based budget contribution calculations (`SUM(event.estimatedCost / splitBy)`) and a clean backend endpoint for assigning users to events, fixing accidental legacy bugs (hardcoded `max="2025-12"`, blank-participant crash, client/server username regex mismatch, empty-event errors, and buggy `AddUsersToEvent` / `getBudget` lookups).
- Establish shared Zod contracts, pure domain logic, dependency-injected use-cases and repository ports, Vitest unit and database integration tests, Playwright E2E parity tests, a GitHub Actions CI workflow, and portable `Dockerfile` + `compose.yaml` (Podman/Docker compatible).
- Keep `gcp-tripbud/` untouched alongside `next-tripbud/` throughout migration as a local read-only reference for autonomous parity verification.

## Capabilities

### New Capabilities

- `user-auth`: Username-only registration, sign-in, sign-out, current-user lookup, and server-side signed `httpOnly` session cookies behind a swappable `AuthSessionPort` boundary.
- `trip-management`: Trip creation with participant lookup and creator auto-inclusion, date-range validation, participant-scoped trip listing, and authorized trip detail retrieval.
- `event-management`: Trip-scoped event creation constrained to trip dates, event listing (including empty states), and assigning registered users as event participants.
- `budget-calculation`: Per-trip expected user contribution calculation derived from event estimated costs and event/trip participant split rules.
- `web-ui-parity`: Next.js App Router pages, route guards, navigation redirects, visual palette/typography, and interactive behaviors matching legacy TripBud 1:1.
- `verification-ci`: Shared contract validation, Vitest unit and database integration testing, Playwright E2E parity testing, GitHub Actions CI pipeline, and vendor-neutral containerization.

### Modified Capabilities

<!-- None: initial OpenSpec baseline for TripBud. -->

## Impact

- **Affected workspace**: All application implementation lives under `next-tripbud/`; CI workflow lives under `.github/workflows/ci.yml`; `gcp-tripbud/` remains unchanged as read-only legacy reference.
- **Removed prototype artifacts in `next-tripbud/`**: `lib/placeholder-data.ts`, `app/welcome/`, broken `app/api/auth/[...nextauth]/route.ts`, and ad-hoc untyped route/page stubs.
- **Dependencies added (`next-tripbud/package.json`)**: `zod`, `drizzle-orm`, `pg`, `jose` (or Node Web Crypto HMAC), `drizzle-kit`, `@electric-sql/pglite`, `vitest`, `@playwright/test`, and `@types/pg`.
- **Follow-up**: Upgrading authentication from username-only to passwords/OAuth is explicitly deferred to the companion `auth-upgrade` change.
