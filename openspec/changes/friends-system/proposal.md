# Proposal

## Why

Adding trip participants by raw username currently requires memorizing exact usernames and exposes whether arbitrary usernames exist in the system (username enumeration). Introducing a link-based friends system with mutual approval and friend-only participant autofill makes inviting travel companions effortless while protecting user privacy—including for invitees who have not signed up yet.

## What Changes

- Introduce a **Friends** system built around per-user opaque, revocable invite links (`/invite/[code]`) with a **Regenerate Link** action so raw user IDs are never exposed and leaked links can be invalidated.
- Support pre-authentication invite capture: when an unauthenticated visitor opens `/invite/[code]`, temporarily store the invite code in a cookie/client state across `/signup` or `/login` and automatically present a confirmation popup ("Send a friend request to `<inviter>`?") once authenticated.
- Require explicit mutual approval for all friendships: opening an invite link never auto-friends anyone (preventing link spoofing); the invitee confirms sending a friend request, and the inviter must explicitly approve (or decline) the incoming request before the mutual friendship becomes active.
- Add a Friends management UI (`/friends`, linked from Dashboard) where users can copy/regenerate their invite link, view and approve/decline incoming requests, view outgoing requests, and view/remove accepted friends.
- **BREAKING**: Restrict trip participant addition to accepted friends of the creator on both the UI (friend-only autofill autocomplete on `/trip/create`) and backend (`POST /api/trips`), returning a non-enumerating validation error for any username that is not an accepted friend.

## Capabilities

### New Capabilities

- `friends`: Opaque revocable friend invite links, pre-signup/pre-login invite persistence, confirmation popup workflow, incoming/outgoing friend request approval/decline lifecycle, mutual friend management, and privacy-preserving friend autofill API.

### Modified Capabilities

- `trip-management`: Restricts `Create a trip` additional participants to accepted friends of the creator without disclosing whether non-friend usernames exist.
- `web-ui-parity`: Updates `/trip/create` to provide friend-only participant autofill (and disabled/auto-cleared end date behavior) and adds navigation to `/friends` plus the post-auth friend-request invite popup.

## Impact

- **Database (`src/infrastructure/db/schema.ts`, `drizzle/`)**: Add `friend_invite_codes` (or `invite_code` column/table keyed per user) and `friend_requests` / `friendships` relational tables with Drizzle SQL migration.
- **Application & Contracts**: New `src/contracts/friends.ts`, `src/application/ports/friend-repository.ts`, and `src/application/use-cases/friends.ts`; update `createTripUseCase` to verify friendship membership via `FriendRepository`.
- **API Routes**: Add `/api/friends`, `/api/friends/invite-link`, `/api/friends/invite/[code]`, `/api/friends/requests`, `/api/friends/requests/[requestId]/{approve,decline}`, and `/api/friends/[friendId]`.
- **UI**: Add `/invite/[code]`, `/friends`, global/dashboard post-auth `FriendInviteModal`, friend-only participant autocomplete in `CreateTripForm`, and preserve pending invite across `/signup` and `/login`.
- **Tests**: Add unit, PGlite/PostgreSQL 16 integration, and Playwright E2E tests covering pre-signup invite handoff, approval/decline, link regeneration, friend-only autofill, and backend privacy enforcement.
