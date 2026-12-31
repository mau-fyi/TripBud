# user-auth Specification

## Purpose

Provides username-based user registration, sign-in, sign-out, and tamper-resistant server-managed user sessions for TripBud while preserving 1:1 parity with the legacy user experience.

## Requirements

### Requirement: Username validation
The system SHALL validate usernames during registration and sign-in so that trimmed usernames consist solely of ASCII letters, digits, and underscores (`^[a-zA-Z0-9_]{1,64}$`) and are between 1 and 64 characters long, stored uniquely with case-insensitive uniqueness while preserving display casing.

#### Scenario: Empty or whitespace-only username rejected
- **WHEN** a user submits an empty or whitespace-only username for sign-up
- **THEN** the system rejects the request with HTTP 400 and a validation error indicating the username length is invalid

#### Scenario: Username with invalid characters rejected
- **WHEN** a user submits a username containing spaces or symbols outside `[a-zA-Z0-9_]` (such as `"alice!"` or `"alice smith"`)
- **THEN** the system rejects the request with HTTP 400 and a validation error indicating improper characters

#### Scenario: Username exceeding 64 characters rejected
- **WHEN** a user submits a username longer than 64 characters
- **THEN** the system rejects the request with HTTP 400 and a validation error indicating the username length is invalid

### Requirement: User registration (Sign Up)
The system SHALL require a valid unique username, a valid unique email address, and a strong password (12 to 128 characters) during registration, store only a salted cryptographic password hash, create a revocable database-backed session, set an `HttpOnly`, `SameSite=Lax` session cookie, and return the created user profile.

#### Scenario: Successful registration with available username
- **WHEN** a client submits a valid unused username, unused email, and password of 12 to 128 characters to the Better Auth sign-up endpoint
- **THEN** the system persists the user with a salted password hash (never plaintext), creates a database session record, sets an `HttpOnly`, `SameSite=Lax` session cookie, and responds with HTTP 200 and the created user profile

#### Scenario: Registration with already-taken username
- **WHEN** a client submits sign-up with a username that is already registered
- **THEN** the system does not create a duplicate user, does not set a session cookie, and responds with HTTP 400 or 422 indicating the username is already taken

#### Scenario: Registration with already-taken email rejected
- **WHEN** a client submits sign-up with an email address that is already registered
- **THEN** the system does not create a duplicate user, does not set a session cookie, and responds with HTTP 400 or 422 indicating the account already exists

#### Scenario: Weak password rejected on sign-up
- **WHEN** a client submits a password shorter than 12 characters or longer than 128 characters during sign-up
- **THEN** the system does not create the user and responds with HTTP 400 and a validation error describing password length requirements

### Requirement: User sign-in (Log In)
The system SHALL authenticate an existing registered user via username or email paired with their password, verify the password in constant time against the stored hash, create a revocable database-backed session, and return a generic authentication failure without disclosing whether the account exists.

#### Scenario: Successful sign-in for existing user
- **WHEN** a registered user submits their username and matching password to the Better Auth username sign-in endpoint
- **THEN** the system creates a database session record, sets an `HttpOnly`, `SameSite=Lax` session cookie, and responds with HTTP 200 and the authenticated user

#### Scenario: Successful sign-in using email and password
- **WHEN** a registered user submits their email address and matching password to the Better Auth email sign-in endpoint
- **THEN** the system creates a database session record, sets an `HttpOnly`, `SameSite=Lax` session cookie, and responds with HTTP 200 and the authenticated user

#### Scenario: Sign-in for non-existent user
- **WHEN** a client submits a non-existent username or email with any password for sign-in
- **THEN** the system does not set a session cookie and responds with HTTP 401 and a generic invalid-credentials error without disclosing whether the account exists

#### Scenario: Sign-in with wrong password returns generic error
- **WHEN** a client submits a registered username or email with an incorrect password
- **THEN** the system does not set a session cookie and responds with HTTP 401 and the same generic invalid-credentials error

### Requirement: Session inspection and sign-out
The system SHALL derive the authenticated user strictly from a valid, non-expired database-backed Better Auth session cookie via `AuthSessionPort`, and SHALL immediately revoke the server-side session record on sign-out so replayed cookies are rejected.

#### Scenario: Inspecting active session
- **WHEN** a client with a valid active session cookie requests the current session or any protected TripBud API
- **THEN** the system resolves `{ id, username }` via `AuthSessionPort` and authorizes the request

#### Scenario: Inspecting missing or tampered session
- **WHEN** a client with no session cookie or a tampered/invalid cookie calls a protected API endpoint
- **THEN** the system rejects the request with HTTP 401

#### Scenario: Expired session rejected
- **WHEN** a client presents a session cookie whose database session record has expired
- **THEN** the system rejects the request with HTTP 401

#### Scenario: Signing out clears session
- **WHEN** an authenticated user calls the Better Auth sign-out endpoint
- **THEN** the system deletes the database session record, clears the session cookie, and rejects any subsequent replay of the previous cookie value with HTTP 401

### Requirement: Login brute-force protection
The system SHALL enforce rate limiting on authentication endpoints to throttle repeated sign-in and sign-up attempts and mitigate brute-force attacks.

#### Scenario: Excessive authentication attempts are rate-limited
- **WHEN** a client exceeds the configured authentication request threshold within the rate-limit window
- **THEN** the system responds with HTTP 429 and a retry hint without authenticating the caller

### Requirement: Preserved domain and participant compatibility
The system SHALL preserve the `AuthSessionPort` session contract (`{ id, username }`) and unique username lookup on `users` so trip, event, and budget features continue functioning without modification.

#### Scenario: Authenticated user interacts with trips, events, and budgets identically
- **WHEN** a user authenticated via Better Auth accesses `/dashboard`, `/trip/create`, `/trip/:tripId`, or trip/event/budget APIs
- **THEN** all trip, event, and budget operations behave identically to the migrated baseline
