# Tasks

## 1. Schema and Session Persistence

- [ ] 1.1 Add Drizzle schema migration adding nullable `password_hash` (and optional `email`) to `users` and creating the `sessions` table (`id`, `user_id`, `expires_at`, `created_at`), and verify migrations apply cleanly on both PGlite and PostgreSQL 16
- [ ] 1.2 Implement password hashing utility (`crypto.scrypt` or Argon2id with per-user salt and constant-time comparison) and verify hashing, verification, and wrong-password rejection via Vitest unit tests
- [ ] 1.3 Implement `db-session.ts` implementing `AuthSessionPort` using hashed opaque tokens in `sessions`, wire it into `src/infrastructure/container.ts`, and verify creation, expiration, and immediate revocation on logout via `npm run test:integration`

## 2. Auth Contracts, Use-Cases, and Rate Limiting

- [ ] 2.1 Update `src/contracts/auth.ts` to require password (`12..128` chars) on signup and login, update auth use-cases to verify passwords without leaking username existence on login failures, and verify via `npm run test:unit`
- [ ] 2.2 Implement `RateLimiterPort` and apply brute-force throttling to `POST /api/auth/login` and `POST /api/auth/signup`, returning HTTP 429 on threshold breach, and verify via `npm run test:integration`

## 3. UI Flows and End-to-End Verification

- [ ] 3.1 Update `/signup` and `/login` pages to collect and validate username + password with generic login failure messaging, verify all trip/event/budget endpoints remain untouched, and update Playwright auth fixtures and E2E specs to pass (`npm run test:e2e`)
- [ ] 3.2 Run full quality gate (`npm run typecheck && npm run lint && npm run test:unit && npm run test:integration && npm run build && npm run test:e2e`) and confirm zero regressions

## Workflow follow-up

- Execute only after `nextjs-parity-migration` is archived into `openspec/specs/`.
- Update `openspec/specs/user-auth/spec.md` (via `MODIFIED Requirements`) before archiving `auth-upgrade` so main specs reflect credential-verified authentication.
