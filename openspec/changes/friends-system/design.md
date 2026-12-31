# Design

## Context

See [proposal.md](./proposal.md) for motivation and capability deltas. TripBud runs Next.js 15 App Router + Drizzle PostgreSQL (`pg` / `PGlite`) + Better Auth (`AuthSessionPort`) with hexagonal layering (`contracts` -> `domain` -> `application` -> `infrastructure` -> `app`).

Currently `createTripUseCase` queries `userRepo.findManyByUsernames` globally and returns `404 User <name> not found`, which leaks registered usernames and forces manual typing.

## Goals / Non-Goals

**Goals:**
- Privacy-by-design friend connections via opaque, revocable per-user invite links (`/invite/[code]`) with explicit two-sided consent (invitee confirms sending request; inviter explicitly approves).
- Seamless pre-signup / pre-login invite preservation so inviting someone who does not yet have a TripBud account still surfaces the confirmation modal immediately after they register or sign in.
- Zero username enumeration on trip creation: `POST /api/trips` validates additional participants exclusively against accepted friendships, returning identical generic HTTP 400 errors for both unregistered users and non-friends.
- Clean friend-only autofill UX on `/trip/create` (tag/chip selector backed by `GET /api/friends`).

**Non-Goals:**
- Public user directory or global username search.
- Email/SMS delivery of invite links (users copy and share the URL via their preferred messaging app).
- Blocking/reporting abuse systems beyond link regeneration and declining requests.

## Decisions

### 1. Relational Persistence Schema (`src/infrastructure/db/schema.ts`)

Add three UUID-keyed tables referencing `users.id` (`onDelete: "cascade"`):
- **`friend_invites`**:
  - `user_id` (uuid PK, FK -> `users.id`): one active opaque code per user.
  - `code` (varchar(64) unique not null): 128-bit cryptographically random URL-safe token (`crypto.randomBytes(16).toString("base64url")`).
  - `created_at`, `updated_at` timestamps.
  - Regenerating simply updates `code` and `updated_at` in place, instantly invalidating the old link.
- **`friend_requests`**:
  - `id` (uuid PK)
  - `requester_id` (uuid FK -> `users.id`)
  - `recipient_id` (uuid FK -> `users.id`)
  - `status` (varchar(16) not null: `"pending" | "approved" | "declined"`)
  - `created_at`, `updated_at` timestamps
  - Partial unique index (or unique constraint on `(requester_id, recipient_id)` while pending, plus application-level bidirectional check so A->B and B->A cannot coexist as duplicate pending requests!).
- **`friendships`**:
  - Canonical ordered pair `(user_a_id, user_b_id)` where `user_a_id < user_b_id` (lexicographic UUID invariant enforced in domain + DB `CHECK (user_a_id < user_b_id)`), composite PK `(user_a_id, user_b_id)`, `created_at` timestamp, plus indexes on `user_a_id` and `user_b_id`.
  - **Rationale**: Canonical pair guarantees symmetry and prevents duplicate `(A,B)` / `(B,A)` rows with a single atomic row insert/delete!
  - **Alternative considered**: Two directed rows per friendship (`(A,B)` and `(B,A)`). Rejected because keeping two rows synchronized requires extra writes and risks partial asymmetry.

### 2. Pre-Signup / Pre-Login Invite Handoff Flow

```text
  Unauthenticated Visitor clicks /invite/<code>
        |
        v
  /invite/[code] Server Component resolves invite preview (inviterUsername)
        |  (if invalid -> renders "Invite link invalid or expired")
        v
  Client saves pending code in cookie `tripbud_pending_invite=<code>`
  (SameSite=Lax, path=/, maxAge=1800 [30 min]) + links to /signup & /login
        |
        v
  Visitor completes /signup or /login -> redirected to /dashboard
        |
        v
  Dashboard (Server Component) reads `tripbud_pending_invite` cookie
        |  - Resolves invite preview via FriendRepository
        |  - If valid & not self & not already friends -> passes initialPendingInvite
        |    to <FriendInviteModal /> on /dashboard
        |  - User clicks "Send Friend Request" -> POST /api/friends/requests -> clears cookie
        |  - User clicks "Dismiss" -> clears cookie
```

- **Rationale**: Using a short-lived `SameSite=Lax` cookie (`tripbud_pending_invite`, 30-min TTL) works across full-page navigations, server-side renders of `/dashboard`, and page reloads without losing state on `/signup` -> `/dashboard` redirects, AND never exposes raw user IDs (stores only the opaque invite code, re-validated server-side on resume!).
- **Alternative considered**: `sessionStorage` only (rejected because SSR `/dashboard` cannot read it, causing a layout flash) or URL query params threaded through `/signup` and `/login` (fragile if user switches between `/signup` and `/login`). Combining the cookie with client clearing on confirm/dismiss is resilient and simple.

### 3. Privacy-Preserving Trip Participant Enforcement

- `createTripUseCase` accepts `friendRepo: FriendRepository` alongside `tripRepo` and `userRepo`:
  - Loads creator's accepted friends (`friendRepo.listFriends(currentUser.id)`).
  - Resolves every extra participant username **exclusively** against that accepted-friends map (case-insensitive match, ignoring creator's own username if included).
  - If any username is not in the accepted friends list (whether unregistered, pending request, or non-friend registered user), throws `ValidationError("All additional trip participants must be your accepted friends.")` (HTTP 400) — **zero distinction between unknown and non-friend usernames**, completely eliminating username enumeration!
- **UI Autofill (`CreateTripForm`)**:
  - Loads the user's accepted friends (passed from `src/app/trip/create/page.tsx` Server Component and/or filterable client-side + via `GET /api/friends?q=...`).
  - Renders selected friend chips + accessible autocomplete dropdown showing only matching accepted friends not yet added, while still keeping a clean keyboard-friendly input flow.

### 4. API Surface (`src/app/api/friends/`)

- `GET /api/friends` (optional `?q=` filter) -> `200 { friends: FriendDto[], incomingRequests: FriendRequestDto[], outgoingRequests: FriendRequestDto[] }` (or `GET /api/friends?q=...` returning `{ friends }` + `GET /api/friends/requests` for requests — keeping `GET /api/friends` returning `FriendDto[]` with optional `?q=` and `GET /api/friends/requests` returning `{ incoming, outgoing }` is super clean and RESTful!).
- `GET /api/friends/invite-link` -> `200 { code, invitePath }`
- `POST /api/friends/invite-link/regenerate` -> `200 { code, invitePath }`
- `GET /api/friends/invite/[code]` (public read-only preview!) -> `200 { code, inviterUsername }` or `404`
- `POST /api/friends/requests` (`{ inviteCode }`) -> `201 FriendRequestDto` (`400` self-invite, `404` invalid code, `409` already friends or pending)
- `POST /api/friends/requests/[requestId]/approve` -> `200 { friendship, request }` (`403` non-recipient, `404` missing, `409` not pending)
- `POST /api/friends/requests/[requestId]/decline` -> `200 { request }` (`403` non-recipient, `404` missing, `409` not pending)
- `DELETE /api/friends/[friendUserId]` -> `200 { ok: true }` (`404` if not friends)
- `DELETE /api/friends/pending-invite` -> clears `tripbud_pending_invite` cookie (`200 { ok: true }`)

## Risks / Trade-offs

- **[Risk] Existing trip creation tests (`tests/unit`, `tests/integration`, `tests/e2e`) add non-friend participants today** -> **Mitigation**: Update existing trip unit/integration/E2E fixtures to establish a friendship before creating a multi-participant trip, and add explicit negative tests proving non-friends and unregistered usernames return the identical HTTP 400 non-enumerating error.
- **[Risk] Inviter regenerates invite link while an invitee has it stored pre-signup** -> **Mitigation**: Re-validate `tripbud_pending_invite` server-side after login/signup; if the code is no longer valid, silently clear the cookie (or show a brief non-blocking notice) without blocking dashboard access.
- **[Risk] Race condition if two users open each other's links and send requests simultaneously** -> **Mitigation**: Check bidirectional pending requests inside `sendFriendRequestUseCase` and enforce uniqueness in PostgreSQL (`friend_requests` + `friendships` composite PK).
