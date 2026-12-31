# Spec Delta

## Purpose

Enables TripBud users to connect via opaque, revocable invite links with mutual friend-request approval, pre-signup invite handoff, friend list management, and privacy-preserving friend-only autofill.

## ADDED Requirements

### Requirement: Shareable opaque friend invite link
The system SHALL assign each authenticated user a unique, opaque, cryptographically random invite code (never exposing raw user IDs) for sharing `/invite/:code` links, and SHALL allow the user to regenerate their code at any time, immediately invalidating the previous code.

#### Scenario: Retrieve personal invite link
- **WHEN** an authenticated user calls `GET /api/friends/invite-link`
- **THEN** the system returns HTTP 200 with their active opaque `code` and shareable path `/invite/:code` (generating one automatically on first request)

#### Scenario: Regenerate invite link invalidates prior code
- **WHEN** an authenticated user calls `POST /api/friends/invite-link/regenerate`
- **THEN** the system generates a new unique opaque `code`, replaces the previous code, and subsequent lookups of the old code return HTTP 404

### Requirement: Invite code preview and pre-authentication handoff
The system SHALL resolve valid invite codes to display the inviter's public display username for confirmation, and SHALL temporarily store the pending invite code for unauthenticated visitors across sign-up or sign-in so the confirmation popup appears automatically once authenticated.

#### Scenario: Valid invite code resolves inviter display username
- **WHEN** a visitor opens `/invite/:code` or calls `GET /api/friends/invite/:code` with an active invite code
- **THEN** the system responds with HTTP 200 and `{ inviterUsername }` without exposing the inviter's email or internal user ID

#### Scenario: Invalid or revoked invite code rejected
- **WHEN** a visitor opens `/invite/:code` or calls `GET /api/friends/invite/:code` with an unknown or regenerated code
- **THEN** the system responds with HTTP 404 and displays an invalid-link state without exposing user data

#### Scenario: Unauthenticated visitor signs up and sees pending friend request popup
- **WHEN** an unauthenticated visitor opens `/invite/:code`, completes registration on `/signup` (or signs in on `/login`), and lands on `/dashboard`
- **THEN** the application retains the pending invite code across authentication, automatically displays a confirmation popup naming the inviter, and clears the stored invite once the user confirms or dismisses

### Requirement: Friend request submission with mutual approval
The system SHALL require the invitee to explicitly confirm sending a friend request via an active invite code, and SHALL NOT establish a friendship until the inviter explicitly approves the incoming request.

#### Scenario: Invitee confirms and sends a friend request
- **WHEN** an authenticated user submits `POST /api/friends/requests` with a valid `inviteCode` belonging to another user
- **THEN** the system creates a pending friend request (`requester -> recipient`) and responds with HTTP 201 without yet adding either user to the other's accepted friends list

#### Scenario: Self-invite rejected
- **WHEN** an authenticated user attempts to send a friend request using their own invite code
- **THEN** the system rejects the request with HTTP 400

#### Scenario: Duplicate pending request or existing friendship handled cleanly
- **WHEN** an authenticated user submits a friend request to someone who is already a friend or already has a pending request between them
- **THEN** the system responds with HTTP 409 without creating duplicate records

### Requirement: Incoming request approval and decline
The system SHALL allow only the recipient of a pending friend request to approve or decline it, establishing a symmetric mutual friendship upon approval and removing or rejecting the pending request upon decline.

#### Scenario: Inviter approves incoming friend request
- **WHEN** the recipient calls `POST /api/friends/requests/:requestId/approve`
- **THEN** the system marks the request approved, creates a symmetric friendship between both users, and responds with HTTP 200

#### Scenario: Inviter declines incoming friend request
- **WHEN** the recipient calls `POST /api/friends/requests/:requestId/decline`
- **THEN** the system marks the request declined, creates no friendship, and responds with HTTP 200

#### Scenario: Non-recipient cannot approve or decline a request
- **WHEN** a user other than the request's recipient (including the requester) calls approve or decline on `:requestId`
- **THEN** the system responds with HTTP 403

### Requirement: Accepted friends listing, search autofill, and removal
The system SHALL allow authenticated users to list their accepted friends, filter accepted friends by case-insensitive substring query for participant autofill, and remove an accepted friend symmetrically.

#### Scenario: Friend search returns only matching accepted friends
- **WHEN** an authenticated user calls `GET /api/friends?q=ali`
- **THEN** the system responds with HTTP 200 containing only accepted friends whose username matches `ali` (case-insensitively), never returning non-friends or pending requests

#### Scenario: Removing a friend revokes friendship for both users
- **WHEN** an authenticated user calls `DELETE /api/friends/:friendUserId`
- **THEN** the system removes the friendship record so neither user appears in the other's friends list or autofill results and responds with HTTP 200
