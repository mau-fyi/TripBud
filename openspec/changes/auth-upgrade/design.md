# Design

## Context

See [proposal.md](./proposal.md) for motivation. This change runs **after** `nextjs-parity-migration` is completed and archived. Because `nextjs-parity-migration` isolates all session concerns behind `src/application/ports/auth-session.ts` (`AuthSessionPort`), upgrading from username-only signed cookies to secure credential verification + revocable database sessions requires zero changes to trip, event, or budget domain modules.

## Goals / Non-Goals

**Goals:**
- Replace username-only sign-in with secure password hashing (Argon2id or Node built-in `crypto.scrypt`) and database-backed revocable sessions while remaining 100% vendor-neutral (no Clerk, Auth0, or proprietary SaaS).
- Keep the upgrade localized to the auth contracts, auth use-cases, Drizzle schema (additive migration), `infrastructure/auth/`, and `/login` + `/signup` UI pages.
- Support future OAuth (e.g., GitHub/Google via standard OIDC) cleanly through an optional `oauth_accounts` table without requiring it in the first pass.

**Non-Goals:**
- Modifying trip, event, or budget domain logic or API contracts.
- Introducing third-party hosted authentication SaaS.

## Decisions

### 1. Password Hashing & Verification
- Use Argon2id (e.g. `@node-rs/argon2` or `argon2`) or Node's built-in `crypto.scrypt` with per-user random salt and `crypto.timingSafeEqual`.
- **Rationale**: Zero external service dependencies, strong resistance to GPU cracking, works offline in local dev and CI.
- **Alternative considered**: Plain bcrypt (viable, weaker memory-hardness than Argon2id/scrypt) or hosted Better Auth/Clerk (Clerk rejected for lock-in; self-hosted Better Auth remains a valid alternative if OAuth/MFA/passkeys are desired in the same pass).

### 2. Revocable Session Storage
- Add a `sessions` table (`id` hashed token PK, `user_id` FK -> `users.id` cascade, `expires_at`, `created_at`) and `password_hash` (nullable for OAuth-only accounts) + optional `email` column on `users`.
- Store only a cryptographically random opaque session token in the `HttpOnly` cookie and persist its SHA-256 digest in `sessions`.
- Swap `src/infrastructure/auth/cookie-session.ts` for `src/infrastructure/auth/db-session.ts` implementing the exact same `AuthSessionPort` interface.

### 3. Rate Limiting
- Implement a lightweight `RateLimiterPort` (in-memory sliding window for single-instance/tests, swappable to Postgres/Redis for multi-instance deployments) applied to `POST /api/auth/login` and `POST /api/auth/signup`.

### 4. Migration of Existing Dev/Test Accounts
- Additive Drizzle migration adds nullable `password_hash` on `users` and creates `sessions`. Any legacy accounts without `password_hash` cannot log in via password until a password is set or the database is reseeded.

## Risks / Trade-offs

- **[Risk] Session lookup adds one DB read per authenticated request** -> **Mitigation**: Indexed primary-key lookup on `sessions.id` is sub-millisecond and enables immediate revocation on logout or compromise.
- **[Risk] Changing `/login` and `/signup` breaks parity-phase E2E tests** -> **Mitigation**: Update auth E2E fixtures/tests in the same change to submit username + password and add negative tests for wrong password, weak password, session replay after logout, and rate limiting.

## Open Questions

- Whether to add self-hosted OAuth (e.g., GitHub/Google OIDC via Better Auth or Arctic) in the same change or keep `auth-upgrade` strictly username + password first. Can be decided right before running `openspec-apply-change` on `auth-upgrade`.
