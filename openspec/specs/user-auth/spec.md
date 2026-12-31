# user-auth Specification

## Purpose

Provides username-based user registration, sign-in, sign-out, and tamper-resistant server-managed user sessions for TripBud while preserving 1:1 parity with the legacy user experience.

## Requirements

### Requirement: Username validation
The system SHALL validate usernames across both registration and sign-in so that trimmed usernames consist solely of ASCII letters, digits, and underscores (`^[a-zA-Z0-9_]{1,64}$`) and are between 1 and 64 characters long.

#### Scenario: Empty or whitespace-only username rejected
- **WHEN** a user submits an empty or whitespace-only username for sign-up or sign-in
- **THEN** the system rejects the request with HTTP 400 and a validation error indicating the username length is invalid

#### Scenario: Username with invalid characters rejected
- **WHEN** a user submits a username containing spaces or symbols outside `[a-zA-Z0-9_]` (such as `"alice!"` or `"alice smith"`)
- **THEN** the system rejects the request with HTTP 400 and a validation error indicating improper characters

#### Scenario: Username exceeding 64 characters rejected
- **WHEN** a user submits a username longer than 64 characters
- **THEN** the system rejects the request with HTTP 400 and a validation error indicating the username length is invalid

### Requirement: User registration (Sign Up)
The system SHALL register a new user with a unique username, assign a unique identifier, establish an authenticated server-side session cookie, and return the created user profile.

#### Scenario: Successful registration with available username
- **WHEN** a client submits `POST /api/auth/signup` with a valid, unused username
- **THEN** the system persists the new user, sets an `HttpOnly`, `SameSite=Lax` signed session cookie, and responds with HTTP 201 and `{ user: { id, username } }`

#### Scenario: Registration with already-taken username
- **WHEN** a client submits `POST /api/auth/signup` with a username that already exists
- **THEN** the system does not create a duplicate user, does not set a session cookie, and responds with HTTP 409 and an error code indicating the username is taken

### Requirement: User sign-in (Log In)
The system SHALL authenticate an existing registered user by username, establish a signed server-side session cookie, and return the user profile.

#### Scenario: Successful sign-in for existing user
- **WHEN** a client submits `POST /api/auth/login` with a valid registered username
- **THEN** the system sets an `HttpOnly`, `SameSite=Lax` signed session cookie and responds with HTTP 200 and `{ user: { id, username } }`

#### Scenario: Sign-in for non-existent user
- **WHEN** a client submits `POST /api/auth/login` with a valid username that is not registered
- **THEN** the system does not set a session cookie and responds with HTTP 404 with an error code indicating the user was not found

### Requirement: Session inspection and sign-out
The system SHALL derive the authenticated user strictly from the verified server-side session cookie rather than client-supplied headers or storage, and SHALL allow users to clear their session on sign-out.

#### Scenario: Inspecting active session
- **WHEN** a client with a valid signed session cookie calls `GET /api/auth/me`
- **THEN** the system responds with HTTP 200 and `{ user: { id, username } }`

#### Scenario: Inspecting missing or tampered session
- **WHEN** a client with no session cookie or a tampered/invalid signature calls `GET /api/auth/me` or any protected API endpoint
- **THEN** the system rejects the request with HTTP 401

#### Scenario: Signing out clears session
- **WHEN** a client calls `POST /api/auth/logout`
- **THEN** the system clears/expires the session cookie and responds with HTTP 200
- **AND** subsequent requests using the cleared cookie receive HTTP 401 on protected endpoints
