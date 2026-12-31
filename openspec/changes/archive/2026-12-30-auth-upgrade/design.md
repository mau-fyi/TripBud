# Design

## Context

See [proposal.md](./proposal.md) for motivation and capability changes. `nextjs-parity-migration` is archived and merged to `main`, with all session resolution isolated behind `src/application/ports/auth-session.ts` (`AuthSessionPort`) and all persistence in Drizzle PostgreSQL (`pg` in prod/CI, `PGlite` in local/sandbox tests).

## Goals / Non-Goals

**Goals:**
- Integrate self-hosted **Better Auth** (`better-auth`) with Drizzle PostgreSQL (`provider: "pg"`) so both PostgreSQL 16 and in-process PGlite run the exact same schema and migrations with zero vendor lock-in.
- Keep `users.id` as a native PostgreSQL `uuid` (`advanced.database.generateId: "uuid"`) so `trips.created_by`, `trip_participants.user_id`, and `event_participants.user_id` require zero foreign-key type changes.
- Preserve `AuthSessionPort` cleanly by replacing `CookieAuthSessionAdapter` with `BetterAuthSessionAdapter`, keeping trip, event, and budget domain/application/API code unchanged.
- Enable Better Auth's built-in scrypt password hashing (12–128 chars), revocable database `sessions`, `username` plugin (`^[a-zA-Z0-9_]{1,64}$`), and built-in rate limiting.
- Keep the `accounts` and `verifications` tables ready for future OAuth social providers without requiring OAuth credentials now.

**Non-Goals:**
- Enabling GitHub/Google OAuth buttons or email delivery (SMTP/password-reset emails) in this pass.
- Modifying trip, event, or budget business logic or API contracts.
- Introducing any hosted authentication SaaS.

## Decisions

### 1. Better Auth Core Configuration (`src/infrastructure/auth/better-auth.ts`)
- Factory `createBetterAuth(db, env)` constructs a Better Auth instance bound to the given Drizzle `db` (works seamlessly with both singleton runtime `getDb()` and isolated per-test PGlite/Postgres handles!).
- **Adapter**: `drizzleAdapter(db, { provider: "pg", schema: { user: users, session: sessions, account: accounts, verification: verifications } })`.
- **UUID generation**: `advanced: { database: { generateId: "uuid" }, useSecureCookies: env.sessionCookieSecure }` so generated `users.id`, `sessions.id`, `accounts.id`, and `verifications.id` are valid PostgreSQL UUIDs matching existing foreign keys.
- **Credentials & Username plugin**:
  - `emailAndPassword: { enabled: true, minPasswordLength: 12, maxPasswordLength: 128, autoSignIn: true }`
  - `plugins: [username({ minUsernameLength: 1, maxUsernameLength: 64, usernameValidator: (u) => /^[a-zA-Z0-9_]+$/.test(u) }), nextCookies()]`
- **Secret & Base URL**:
  - `secret`: reads `BETTER_AUTH_SECRET` (falling back to `SESSION_SECRET` for backwards compatibility with existing `.env` / `compose.yaml` / CI configs, failing fast in production if missing or `< 32` chars).
  - `baseURL`: reads `BETTER_AUTH_URL` when set (otherwise Better Auth infers from request origin in dev/E2E) + `trustedOrigins` allowing configured base URL and localhost origins in non-prod/test.
- **Rate limiting**:
  - `rateLimit: { enabled: true, window: 60, max: 100, customRules: { "/sign-in/*": { window: 60, max: 10 }, "/sign-up/*": { window: 60, max: 10 } } }` (configurable override via env in tests/E2E if needed so normal E2E tests never collide while dedicated rate-limit integration tests assert HTTP 429 deterministically!).
- **Alternative considered**: Hand-rolled `crypto.scrypt` + custom `sessions` table + custom rate limiter. Rejected because Better Auth provides battle-tested, vendor-neutral, self-hosted equivalents plus clean upgrade paths for OAuth, passkeys, MFA, and email verification.

### 2. Drizzle Schema Evolution (`src/infrastructure/db/schema.ts`)
- Extend `users` table (keeping table name `users` and `id: uuid().primaryKey()`):
  - `name: text("name").notNull()`
  - `email: text("email").notNull().unique()`
  - `emailVerified: boolean("email_verified").default(false).notNull()`
  - `image: text("image")`
  - `username: varchar("username", { length: 64 }).notNull().unique()`
  - `displayUsername: varchar("display_username", { length: 64 })`
  - `createdAt`, `updatedAt` timestamps
- Add Better Auth tables (all UUID primary/foreign keys with `onDelete: "cascade"`):
  - `sessions` (`id`, `expires_at`, `token` unique, `created_at`, `updated_at`, `ip_address`, `user_agent`, `user_id` FK -> `users.id`)
  - `accounts` (`id`, `account_id`, `provider_id`, `user_id` FK -> `users.id`, `access_token`, `refresh_token`, `id_token`, `access_token_expires_at`, `refresh_token_expires_at`, `scope`, `password`, `created_at`, `updated_at`)
  - `verifications` (`id`, `identifier`, `value`, `expires_at`, `created_at`, `updated_at`)
- Generate additive Drizzle SQL migration (`drizzle/0001_*.sql`) via `npm run db:generate` and verify clean application from scratch on both PGlite and PostgreSQL 16.
- Update `DrizzleUserRepository.findByUsername` / `findManyByUsernames` to match normalized lowercase `username` (or case-insensitive lookup) cleanly, since Better Auth's `username` plugin normalizes `username` to lowercase while preserving `displayUsername`.

### 3. Preserving `AuthSessionPort` & Thin Boundary
- Replace `CookieAuthSessionAdapter` with `BetterAuthSessionAdapter` implementing `AuthSessionPort`:
  - `getCurrentSession()` calls `auth.api.getSession({ headers })` and maps `{ id: session.user.id, username: session.user.displayUsername ?? session.user.username }` (or returns `null`).
  - `createSession` / `clearSession`: Better Auth's `/api/auth/[...all]` handles cookie lifecycle directly; `clearSession` delegates to `auth.api.signOut({ headers })`.
- Replace `/api/auth/{signup,login,logout,me}/route.ts` with a single Better Auth Next.js handler at `src/app/api/auth/[...all]/route.ts` (`toNextJsHandler(auth)`), plus keep `GET /api/auth/me`? Better Auth already provides `GET /api/auth/get-session`; removing the redundant legacy `/api/auth/{signup,login,logout,me}` routes avoids duplicate auth surfaces!
- In `src/app/api/_lib/http.ts`, `createRouteContext(request)` passes `request.headers` to `BetterAuthSessionAdapter(auth, request.headers)` — every trip, event, and budget route handler stays 100% unchanged!

### 4. Client SDK & UI (`/login`, `/signup`, `LogoutButton`)
- Create `src/infrastructure/auth/auth-client.ts` using `createAuthClient({ plugins: [usernameClient()] })` from `better-auth/react` and `better-auth/client/plugins`.
- `/signup`: collects `username`, `email`, and `password`, validates with shared Zod schema (`signupCredentialsSchema` in `src/contracts/auth.ts`), calls `authClient.signUp.email({ username, email, password, name: username })`, renders inline errors, and navigates to `/dashboard` on success.
- `/login`: collects `identifier` (username or email) and `password`, detects email (`identifier.includes("@")`) vs username and calls `authClient.signIn.email` or `authClient.signIn.username`, always rendering a generic invalid-credentials error on failure, and navigates to `/dashboard` on success.
- `LogoutButton`: calls `authClient.signOut()` and navigates/refreshes to `/`.

## Risks / Trade-offs

- **[Risk] Better Auth `username` plugin lowercases `username` for uniqueness while storing original casing in `displayUsername`** -> **Mitigation**: Query `users` by lowercased username in `DrizzleUserRepository` (and display `displayUsername ?? username`) so inviting participants by username works regardless of casing.
- **[Risk] Better Auth rate limiting during automated E2E runs from `127.0.0.1`** -> **Mitigation**: Configure `AUTH_RATE_LIMIT_MAX` env override (defaulting to `10/min` on sign-in/sign-up in production, raised in Playwright config unless testing rate limits) while verifying real HTTP 429 enforcement in dedicated Vitest integration tests.
- **[Risk] Next.js `headers()` vs raw `Request.headers` in Route Handlers vs Server Components** -> **Mitigation**: `createNextRequestContainer()` passes `await headers()` from `next/headers`; `createRouteContext(request)` passes `request.headers`, keeping both Server Components and direct Route Handler integration tests working cleanly with zero mocks.
- **[Risk] `users` table migration when upgrading an existing non-empty local dev DB** -> **Mitigation**: Document in `README.md` that existing parity-phase passwordless local dev DBs should be recreated (`rm -rf .pglite*` or `compose down -v`) since legacy accounts have no email or password.
