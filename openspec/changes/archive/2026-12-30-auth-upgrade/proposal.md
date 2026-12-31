# Proposal

## Why

During the initial `nextjs-parity-migration`, TripBud retained the legacy username-only sign-in model (anyone knowing a username could sign in without a password) for strict 1:1 parity. Before exposing TripBud to real multi-user traffic, authentication must be upgraded to verify credentials securely with revocable database-backed sessions while staying completely vendor-neutral and preserving TripBud's clean architecture.

## What Changes

- **BREAKING**: Replace custom username-only JWT cookie authentication and `/api/auth/{signup,login,logout,me}` routes with self-hosted **Better Auth** (`better-auth`) using its Drizzle PostgreSQL adapter (`pg` / `PGlite`), `emailAndPassword` authentication, `username` plugin, built-in rate limiting, and catch-all Next.js handler at `/api/auth/[...all]`.
- Extend the Drizzle PostgreSQL schema with Better Auth tables (`sessions`, `accounts`, `verifications`) and required `users` columns (`name`, `email`, `email_verified`, `image`, `display_username`, `updated_at`) while keeping `users.id` as a native PostgreSQL `uuid` so existing trip and event foreign keys remain intact and the schema is OAuth-ready for future social providers.
- Replace `CookieAuthSessionAdapter` with a `BetterAuthSessionAdapter` implementing the existing `AuthSessionPort` interface so trip, event, and budget domain logic and APIs remain untouched.
- **BREAKING**: Update `/signup` to collect `username`, `email`, and `password` (12–128 chars), and update `/login` to accept `username` or `email` plus `password` with generic invalid-credentials messaging, wired via Better Auth's client SDK (`better-auth/react` + `usernameClient()`).
- Remove unused `jose` dependency and obsolete manual auth routes/adapters.

## Capabilities

### New Capabilities

<!-- None: upgrades existing user-auth and web-ui-parity capabilities. -->

### Modified Capabilities

- `user-auth`: Replaces username-only registration/sign-in and stateless JWT cookies with Better Auth email/username + password authentication, revocable database-backed sessions, and built-in login brute-force rate limiting while preserving `AuthSessionPort` and unique username lookup.
- `web-ui-parity`: Updates `/signup` and `/login` forms to collect credentials (`username` + `email` + `password` on sign-up; `username` or `email` + `password` on sign-in) with generic authentication error feedback.

## Impact

- **Affected layer**: `src/infrastructure/auth/`, `src/infrastructure/db/schema.ts`, `drizzle/` migrations, `src/infrastructure/config/env.ts`, `src/contracts/auth.ts`, `src/app/api/auth/[...all]/route.ts`, `src/app/_components/`, `src/app/login/`, `src/app/signup/`, and auth/E2E test suites.
- **Unchanged boundaries**: `src/domain/budget.ts`, `trip-management`, `event-management`, `budget-calculation`, and all trip/event pages and API routes continue consuming `AuthSessionPort.getCurrentSession()` without behavioral changes.
- **Dependencies**: Add `better-auth`; remove `jose`.
