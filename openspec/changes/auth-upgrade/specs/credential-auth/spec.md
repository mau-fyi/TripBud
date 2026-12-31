# Spec Delta

## Purpose

Upgrades TripBud authentication from legacy username-only sign-in to secure, vendor-neutral password (and optional OAuth) credential verification with revocable server-side sessions behind the existing `AuthSessionPort` boundary.

## ADDED Requirements

### Requirement: Password-protected registration
The system SHALL require a valid username and a strong password (minimum 12 characters, maximum 128 characters) during registration, store only a salted cryptographic password hash, and reject weak or duplicate registrations.

#### Scenario: Successful password-based sign-up
- **WHEN** a user submits `POST /api/auth/signup` with a valid unused username and a password of at least 12 characters
- **THEN** the system stores a salted password hash (never plaintext), creates a revocable server-side session, sets an `HttpOnly`, `SameSite=Lax` session cookie, and responds with HTTP 201 and `{ user: { id, username } }`

#### Scenario: Weak password rejected on sign-up
- **WHEN** a user submits `POST /api/auth/signup` with a password shorter than 12 characters
- **THEN** the system rejects the request with HTTP 400 and a validation error describing password requirements

### Requirement: Credential-verified sign-in
The system SHALL require both username and password on sign-in, verify the password in constant time against the stored hash, and return a generic authentication failure message without disclosing whether the username exists.

#### Scenario: Valid credentials establish a session
- **WHEN** a registered user submits `POST /api/auth/login` with matching username and password
- **THEN** the system creates a new revocable server-side session, sets the `HttpOnly` session cookie, and responds with HTTP 200 and `{ user: { id, username } }`

#### Scenario: Invalid password or unknown username returns generic error
- **WHEN** a client submits `POST /api/auth/login` with a wrong password or non-existent username
- **THEN** the system responds with HTTP 401 and a generic invalid-credentials message without setting a session cookie

### Requirement: Revocable server-side sessions
The system SHALL store active session records server-side with an expiration timestamp so logout and credential changes immediately revoke prior sessions even if a client replays an old cookie.

#### Scenario: Logout immediately invalidates server-side session
- **WHEN** an authenticated user calls `POST /api/auth/logout`
- **THEN** the system deletes or revokes the server-side session record, clears the session cookie, and rejects any subsequent replay of that cookie with HTTP 401

#### Scenario: Expired session rejected
- **WHEN** a client presents a session cookie whose server-side record has expired
- **THEN** the system rejects the request with HTTP 401

### Requirement: Login brute-force protection
The system SHALL throttle repeated failed sign-in attempts per username and client IP to mitigate credential stuffing and brute-force attacks.

#### Scenario: Excessive failed login attempts rate-limited
- **WHEN** a client exceeds the configured failed sign-in threshold within the rate-limit window
- **THEN** the system responds with HTTP 429 and a retry hint without performing password verification

### Requirement: Preserved domain and participant compatibility
The system SHALL preserve the `AuthSessionPort` session user contract (`{ id, username }`) and unique username lookup so trip, event, and budget features continue functioning without modification.

#### Scenario: Authenticated user interacts with trips and budgets identically
- **WHEN** a user authenticated with password credentials accesses `/dashboard`, `/trip/create`, `/trip/:tripId`, or budget APIs
- **THEN** all trip, event, and budget operations behave identically to the parity baseline
