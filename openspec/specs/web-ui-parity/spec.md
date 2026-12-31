# web-ui-parity Specification

## Purpose

Defines the exact page routes, interactive user workflows, navigation guards, and visual theme parity required so the migrated Next.js frontend matches the legacy TripBud experience 1:1.

## Requirements

### Requirement: Landing page at `/`
The system SHALL serve the TripBud landing page at `/` displaying the title `TripBud`, subtitle `budget trip buddy`, and session-aware navigation actions, without any development-only simulated login buttons or `/welcome` route.

#### Scenario: Unauthenticated visitor lands on `/`
- **WHEN** an unauthenticated visitor navigates to `/`
- **THEN** the page displays `TripBud`, `budget trip buddy`, a `Log In` action linking to `/login`, and a `Sign Up` action linking to `/signup`

#### Scenario: Authenticated user lands on `/`
- **WHEN** an authenticated user navigates to `/`
- **THEN** the page displays `Hi <username>!`, a `Dashboard` action linking to `/dashboard`, and a `Log out` action that terminates the session and returns to the logged-out landing state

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

### Requirement: User Dashboard at `/dashboard`
The system SHALL protect `/dashboard` for authenticated users and display the user greeting, `Create a Trip` link (`/trip/create`), `Log out` button, a **Trips** panel, and a **Budget** panel matching legacy interaction semantics.

#### Scenario: Unauthenticated access to `/dashboard` redirects to `/login`
- **WHEN** an unauthenticated visitor navigates to `/dashboard`
- **THEN** the application redirects to `/login`

#### Scenario: Selecting a trip card highlights it and loads its budget
- **WHEN** an authenticated user clicks a trip card in the **Trips** panel
- **THEN** the selected card switches to the highlighted active style and reveals a `Go To Trip` link to `/trip/:tripId`
- **AND** the **Budget** panel shows a loading indicator while fetching `/api/trips/:tripId/budget` and then displays `Trip To`, `Trip Budget`, and `Your Expected Contribution`

#### Scenario: Initial dashboard state before trip selection
- **WHEN** an authenticated user loads `/dashboard` with no trip selected
- **THEN** the **Budget** panel displays `Select a trip to begin!`

#### Scenario: Logout from dashboard
- **WHEN** an authenticated user clicks `Log out` on `/dashboard`
- **THEN** the app clears the server session and navigates to `/`

### Requirement: Create Trip page at `/trip/create`
The system SHALL provide an auth-protected form at `/trip/create` for creating a trip with client and server validation, date cross-constraints (no hardcoded `2025-12` upper bound), and redirect to event creation upon success.

#### Scenario: Date pickers cross-constrain start and end dates
- **WHEN** a user opens `/trip/create`
- **THEN** the start date input has `min` set to today's date, selecting a start date sets the end date `min` to that start date, selecting an end date sets the start date `max` to that end date, and no hardcoded `2025-12` maximum is present

#### Scenario: Creating a trip redirects to create event for that trip
- **WHEN** an authenticated user submits valid trip details on `/trip/create`
- **THEN** the app creates the trip via `POST /api/trips` and navigates to `/trip/:newTripId/event/create`

#### Scenario: Server validation error renders inline
- **WHEN** an authenticated user submits an unknown participant username on `/trip/create`
- **THEN** the page stays on `/trip/create` and displays the validation error message inline

### Requirement: Trip Dashboard page at `/trip/[tripId]`
The system SHALL provide an auth- and participant-protected trip detail view displaying `Trip to <title>`, a `Create New Event` link (`/trip/:tripId/event/create`), a **Trip Info** section (`Total Budget $`, formatted date range, comma-separated participant usernames), and an **Events** section showing all trip events (or an empty state if none exist).

#### Scenario: Rendering trip details and events cleanly without date serialization crashes
- **WHEN** an authenticated participant opens `/trip/:tripId`
- **THEN** the page renders the trip title, total budget, formatted start and end dates, participant usernames, and event cards showing title, `Estimated Cost $`, `Location:`, and formatted event date

### Requirement: Create Event page at `/trip/[tripId]/event/create`
The system SHALL provide an auth- and participant-protected event creation form displaying the current trip's real title in the header, bounding the event date input to `[trip.startDate, trip.endDate]`, submitting to `POST /api/trips/:tripId/events`, and redirecting to `/trip/:tripId` on success.

#### Scenario: Event date input is bounded by the parent trip's dates
- **WHEN** an authenticated participant opens `/trip/:tripId/event/create`
- **THEN** the header shows the fetched trip title (`Current trip: <title>`) and the date input sets `min` to the trip's start date and `max` to the trip's end date

#### Scenario: Submitting a valid event persists it and returns to trip dashboard
- **WHEN** an authenticated participant submits valid event details on `/trip/:tripId/event/create`
- **THEN** the app posts to `POST /api/trips/:tripId/events` and navigates to `/trip/:tripId`, where the new event appears

### Requirement: Visual identity parity
The system SHALL preserve the legacy TripBud color palette (`--main-color: #92ba92`, `--second-color: #525E75`, `--third-color: #78938A`, `--shadow-color: #92ba9233`, `--beige-color: #F1DDBF`), `Montserrat` typography, and TripBud favicon across all pages.

#### Scenario: Consistent palette and typography rendered
- **WHEN** any TripBud page renders
- **THEN** it uses the `Montserrat` font family, the preserved TripBud CSS custom properties for primary/secondary/tertiary/highlight colors, and the TripBud favicon
