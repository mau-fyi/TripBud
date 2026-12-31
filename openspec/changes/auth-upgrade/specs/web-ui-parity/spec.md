# Spec Delta

## MODIFIED Requirements

### Requirement: Sign-in (`/login`) and Sign-up (`/signup`) pages
The system SHALL provide credential forms at `/signup` (username, email, and password) and `/login` (username or email, and password) styled in the TripBud theme, with client and server validation, generic invalid-credentials feedback on sign-in, cross-links between `/login` and `/signup`, and redirect to `/dashboard` on success.

#### Scenario: Sign-up flow succeeds and redirects to dashboard
- **WHEN** a visitor enters a valid unused username, unused email, and 12+ character password on `/signup` and submits
- **THEN** the app establishes a Better Auth session and navigates to `/dashboard`

#### Scenario: Taken username on `/signup` displays inline link to `/login`
- **WHEN** a visitor enters an already-registered username or email on `/signup` and submits
- **THEN** the page displays an inline error with a link to `/login`

#### Scenario: Weak password on `/signup` shows inline error
- **WHEN** a visitor submits a password shorter than 12 characters on `/signup`
- **THEN** the page stays on `/signup` and displays an inline password-length validation error

#### Scenario: Sign-in with username or email succeeds and redirects to dashboard
- **WHEN** a registered user enters either their username or email along with their password on `/login` and submits
- **THEN** the app establishes a Better Auth session and navigates to `/dashboard`

#### Scenario: Unknown username on `/login` displays inline link to `/signup`
- **WHEN** a visitor submits an unregistered username/email or a wrong password on `/login`
- **THEN** the page stays on `/login`, displays a generic invalid-credentials error without disclosing account existence, and provides a link to `/signup`
