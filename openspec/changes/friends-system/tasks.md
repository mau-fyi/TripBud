# Tasks

## 1. Contracts, Domain Rules, and Repository Port

- [ ] 1.1 Create `src/contracts/friends.ts` (re-exported from `src/contracts/index.ts`) defining Zod schemas and DTO types for `FriendDto`, `FriendInviteLinkDto`, `FriendInvitePreviewDto`, `FriendRequestDto`, `SendFriendRequestInput`, and `FriendSearchQuery`, and verify `npm run typecheck` passes
- [ ] 1.2 Create `src/domain/friends.ts` (re-exported from `src/domain/index.ts`) with pure helpers for canonical ordered friend pairs (`canonicalFriendPair(a, b)` throwing on self-pair) and cryptographically random URL-safe opaque invite code generation (`generateInviteCode()`), and add `tests/unit/domain-friends.test.ts` verifying ordering symmetry, self-pair rejection, and entropy/URL-safety via `npm run test:unit`
- [ ] 1.3 Define `FriendRepository` in `src/application/ports/friend-repository.ts` (re-exported from `src/application/ports/index.ts`) covering invite code lookup/creation/regeneration, friend request creation/lookup/listing/status updates, and symmetric friendship creation/listing/search/deletion, and verify `npm run typecheck` passes

## 2. Database Schema, Migration, and Drizzle Friend Repository

- [ ] 2.1 Add `friend_invites`, `friend_requests`, and `friendships` (with `CHECK (user_a_id < user_b_id)` and cascade FKs to `users.id`) to `src/infrastructure/db/schema.ts`, generate the Drizzle SQL migration (`drizzle/0002_*.sql`), and verify `drizzle-kit` generation and PGlite schema migration succeed cleanly
- [ ] 2.2 Implement `DrizzleFriendRepository` in `src/infrastructure/repositories/friend-repository.ts` (re-exported from `src/infrastructure/repositories/index.ts`) and wire it into `src/infrastructure/container.ts`, adding `tests/integration/friend-repository.test.ts` against PGlite to verify invite creation/regeneration invalidation, request lifecycle, canonical friendship uniqueness, case-insensitive search filtering, and symmetric deletion via `npm run test:integration`

## 3. Application Use-Cases and Privacy-Preserving Trip Enforcement

- [ ] 3.1 Implement friend use-cases in `src/application/use-cases/friends.ts` (`getOrCreateInviteLinkUseCase`, `regenerateInviteLinkUseCase`, `previewInviteCodeUseCase`, `sendFriendRequestUseCase`, `approveFriendRequestUseCase`, `declineFriendRequestUseCase`, `listFriendsUseCase`, `listFriendRequestsUseCase`, `removeFriendUseCase`) and add `tests/unit/friends-use-cases.test.ts` covering self-invite `400`, invalid/regenerated code `404`, duplicate/existing-friend `409`, non-recipient `403`, and symmetric approval/removal via `npm run test:unit`
- [ ] 3.2 Update `createTripUseCase` in `src/application/use-cases/trips.ts` to validate additional participant usernames exclusively against the creator's accepted friends via `FriendRepository`, returning an identical generic `ValidationError` (`HTTP 400`) for both unregistered users and non-friends (including pending requests), and update/expand `tests/unit/trips-use-cases.test.ts` to verify accepted-friend success, solo creation, deduplication, and identical non-enumerating errors via `npm run test:unit`

## 4. Friends HTTP API Routes and Trip API Integration Tests

- [ ] 4.1 Add Next.js Route Handlers under `src/app/api/friends/` (`route.ts` for `GET /api/friends?q=`, `invite-link/route.ts`, `invite-link/regenerate/route.ts`, `invite/[code]/route.ts`, `requests/route.ts`, `requests/[requestId]/approve/route.ts`, `requests/[requestId]/decline/route.ts`, `[friendUserId]/route.ts`, and `pending-invite/route.ts` to clear `tripbud_pending_invite` cookie) and verify `npm run typecheck` passes
- [ ] 4.2 Add `tests/integration/friends-api.test.ts` verifying all `/api/friends/*` endpoints (auth guards, public preview without leaking email/user ID, link regeneration invalidation, request approval/decline authorization, friend search autofill filtering, and removal) and update `tests/integration/trips-api.test.ts` (establishing friendships in multi-participant fixtures and asserting identical HTTP 400 non-enumerating rejection for both non-friends and unknown usernames) via `npm run test:integration`

## 5. Invite Handoff, Friends Management UI, and Friend-Only Trip Autofill

- [ ] 5.1 Implement `/invite/[code]` (`src/app/invite/[code]/page.tsx` and client cookie/modal helper) so unauthenticated visitors see the inviter's username (or invalid-link state), persist the opaque code in `tripbud_pending_invite` cookie (`SameSite=Lax`, `path=/`, 30-min TTL) across `/signup` and `/login`, and authenticated visitors immediately see the confirmation modal (`Send Friend Request` / `Dismiss`)
- [ ] 5.2 Add `<FriendInviteModal />` and server-side `tripbud_pending_invite` cookie resolution in `src/app/dashboard/page.tsx` so users landing on `/dashboard` after `/signup` or `/login` automatically receive the confirmation popup (re-validated server-side and cleared on confirm, dismiss, or invalid/self/already-friends code), and add a `Friends` navigation link to the Dashboard header
- [ ] 5.3 Build `/friends` (`src/app/friends/page.tsx` and client components) allowing authenticated users to copy or regenerate their invite link, approve or decline incoming requests, view pending outgoing requests, and view/remove accepted friends styled in the TripBud theme
- [ ] 5.4 Update `src/app/trip/create/page.tsx` and `src/app/trip/create/_components/CreateTripForm.tsx` to load accepted friends and provide an accessible friend-only participant autofill dropdown with selected friend chips (while never displaying non-friends) and update/add Playwright E2E tests (`tests/e2e/friends.spec.ts`, updating multi-participant fixtures in `tests/e2e/trips-events.spec.ts` / `tests/e2e/dashboard.spec.ts`) covering pre-signup invite handoff, mutual approval/decline, link regeneration, friend-only autofill, and backend privacy rejection via `npm run test:e2e`

## 6. End-to-End Verification

- [ ] 6.1 Run the full offline validation suite (`npm run typecheck && npm run lint && npm run test:unit && npm run test:integration && npm run build && npm run test:e2e && openspec validate --all --strict`) and verify every check passes cleanly

## Workflow follow-up

- Archive the `friends-system` change via `openspec-archive-change` once implementation and review are complete.
- Sync the finalized `friends`, `trip-management`, and `web-ui-parity` specs and verify `openspec validate --all --strict` passes.
