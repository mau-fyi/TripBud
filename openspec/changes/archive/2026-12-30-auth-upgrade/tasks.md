# Tasks

## 1. Better Auth Dependency, Environment, and Drizzle Schema

- [x] 1.1 Install `better-auth` and remove unused `jose` from `package.json`, update `src/infrastructure/config/env.ts` and `.env.example` for `BETTER_AUTH_SECRET` (with `SESSION_SECRET` fallback), `BETTER_AUTH_URL`, and optional `AUTH_RATE_LIMIT_MAX`, and verify via `npm run typecheck` and `tests/unit/env.test.ts`
- [x] 1.2 Extend `src/infrastructure/db/schema.ts` with Better Auth columns on `users` (`name`, `email`, `email_verified`, `image`, `display_username`, `updated_at`) and UUID-keyed `sessions`, `accounts`, and `verifications` tables, generate Drizzle SQL migration in `drizzle/`, and verify migrations apply cleanly on a fresh database via `npm run test:integration`

## 2. Better Auth Server Instance, Session Adapter, and API Route

- [x] 2.1 Implement `src/infrastructure/auth/better-auth.ts` configuring `drizzleAdapter` (`provider: "pg"`), `emailAndPassword` (12–128 chars), `username` plugin (`^[a-zA-Z0-9_]{1,64}$`), UUID ID generation, and built-in rate limiting, plus `BetterAuthSessionAdapter` implementing `AuthSessionPort` (`src/infrastructure/auth/better-auth-session.ts`)
- [x] 2.2 Replace legacy `/api/auth/{signup,login,logout,me}` routes and `cookie-session.ts` with `src/app/api/auth/[...all]/route.ts` (`toNextJsHandler`), update `src/app/api/_lib/http.ts`, `src/infrastructure/container.ts`, and `DrizzleUserRepository` (case-insensitive username lookup + displayUsername), and verify `npm run typecheck` and `npm run lint` pass

## 3. Contracts, Use-Cases, and Backend Integration Tests

- [x] 3.1 Update `src/contracts/auth.ts` with Zod schemas for credential sign-up (`username`, `email`, `password` 12–128 chars) and sign-in (`identifier` username/email + `password`), prune superseded username-only auth use-cases while keeping `getCurrentUserUseCase` / `getOptionalCurrentUserUseCase`, and verify via `npm run test:unit`
- [x] 3.2 Replace/expand integration tests in `tests/integration/` covering Better Auth sign-up (valid, weak password, duplicate username/email), sign-in (by username, by email, generic 401 on wrong password or unknown account), revocable server-side sessions (replay after sign-out rejected with 401), rate limiting (429), and unchanged trips/events/budget authorization via `npm run test:integration`

## 4. Client SDK, UI Pages, and End-to-End Parity Verification

- [x] 4.1 Implement Better Auth React client (`src/infrastructure/auth/auth-client.ts` with `usernameClient()`), update `/signup`, `/login`, and `LogoutButton` for credential forms and Better Auth sign-out, and verify `npm run typecheck` and `npm run lint` pass
- [x] 4.2 Update `compose.yaml`, `.github/workflows/ci.yml`, and `README.md` for Better Auth environment variables (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`) and update Playwright E2E specs (`tests/e2e/`) to cover credential signup/login (username & email), weak/wrong password errors, post-logout session revocation, and full dashboard/trip/event parity
- [x] 4.3 Run full verification gate (`npm run typecheck && npm run lint && npm run test:unit && npm run test:integration && npm run build && npm run test:e2e && openspec validate --all --strict`) and confirm zero regressions

## Workflow follow-up

- Archive `auth-upgrade` via `openspec-archive-change` once verified and reviewed, syncing updated `user-auth` and `web-ui-parity` specs into `openspec/specs/`.
