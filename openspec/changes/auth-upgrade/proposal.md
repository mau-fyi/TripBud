# Proposal

## Why

To preserve strict 1:1 parity during the initial `nextjs-parity-migration`, TripBud retains the legacy username-only sign-in model (anyone knowing a username can sign in without a password). Before exposing TripBud to real multi-user production traffic, authentication must be upgraded to verify user identity securely while staying completely vendor-neutral and preserving the clean architecture established in the migration.

## What Changes

- **BREAKING**: Replace username-only sign-in and sign-up with password-based credentials (and optional self-hosted OAuth providers) using a vendor-neutral authentication mechanism (e.g., Argon2id/scrypt password hashing + database-backed revocable sessions, or self-hosted Better Auth / Auth.js) behind the existing `AuthSessionPort` interface.
- Extend the `users` persistence schema with credential/identity fields (e.g., `password_hash`, optional `email`, `auth_provider` / `oauth_accounts`, and revocable `sessions` table) without changing trip, event, or budget domain logic.
- Update `/login` and `/signup` UI flows to collect and validate credentials securely, add password strength and login rate-limiting/lockout safeguards, and provide session revocation on logout.
- Preserve username-based participant lookup for trip/event invitations so trip, event, and budget capabilities remain unchanged.

## Capabilities

### New Capabilities

- `credential-auth`: Secure password and optional OAuth credential verification, password hashing, revocable server-side session storage, and hardened `/login` and `/signup` flows implementing the `AuthSessionPort` contract.

### Modified Capabilities

<!-- Note: Once `nextjs-parity-migration` is archived and `user-auth` exists in `openspec/specs/`, this change will supersede/modify `user-auth` requirements to require credential verification instead of username-only sign-in. -->

## Impact

- **Affected layer**: Localized primarily to `next-tripbud/src/infrastructure/auth/`, `next-tripbud/src/infrastructure/db/schema.ts` (additive migrations), `next-tripbud/src/contracts/auth.ts`, `next-tripbud/src/application/use-cases/` (auth use-cases only), and `next-tripbud/src/app/(login|signup|api/auth)/`.
- **Unchanged boundaries**: `domain/budget.ts`, `trip-management`, `event-management`, `budget-calculation`, and all trip/event UI routes continue consuming `AuthSessionPort.getCurrentSession()` with zero changes.
- **Sequencing**: Blocked on completion and archival of `nextjs-parity-migration`.
