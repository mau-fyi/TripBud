# Spec Delta

## MODIFIED Requirements

### Requirement: Create Trip page at `/trip/create`
The system SHALL provide an auth-protected form at `/trip/create` with client and server validation, restricted start/end date pickers (end date disabled until start date is chosen, same-day allowed, stale end date auto-cleared), friend-only participant autofill, and redirect to event creation upon success.

#### Scenario: Date pickers cross-constrain start and end dates
- **WHEN** a user opens `/trip/create`
- **THEN** the start date input has `min` set to today's date with no hardcoded `2025-12` maximum, the end date input is disabled until a start date is chosen, selecting a start date enables end date with `min` equal to start date, and moving start date past a chosen end date automatically clears end date

#### Scenario: Participant input autofills exclusively from accepted friends
- **WHEN** an authenticated user types into the participants input on `/trip/create`
- **THEN** the form suggests only matching accepted friends not already selected, allows picking friends as participant chips/entries, and never displays non-friends

#### Scenario: Creating a trip redirects to create event for that trip
- **WHEN** an authenticated user submits valid trip details on `/trip/create`
- **THEN** the app creates the trip via `POST /api/trips` and navigates to `/trip/:newTripId/event/create`

#### Scenario: Server validation error renders inline
- **WHEN** an authenticated user submits an invalid or non-friend participant username on `/trip/create`
- **THEN** the page stays on `/trip/create` and displays the validation error message inline

## ADDED Requirements

### Requirement: Friends management page at `/friends` and invite popup
The system SHALL provide an auth-protected `/friends` page linked from the Dashboard header for copying/regenerating the personal invite link, approving or declining incoming requests, viewing outgoing requests, and managing accepted friends, alongside a confirmation popup whenever a user visits `/invite/:code` or completes authentication with a pending invite.

#### Scenario: Dashboard links to Friends page with pending request visibility
- **WHEN** an authenticated user opens `/dashboard`
- **THEN** the header includes a `Friends` navigation link to `/friends`

#### Scenario: Opening `/invite/:code` while signed in shows friend request popup
- **WHEN** an authenticated user visits `/invite/:code` for another user's valid invite code
- **THEN** the application displays a modal asking whether to send a friend request to that user with `Send Friend Request` and `Dismiss` actions

#### Scenario: Managing invite link and incoming requests on `/friends`
- **WHEN** an authenticated user opens `/friends`
- **THEN** they can copy or regenerate their invite link, approve or decline incoming friend requests, inspect pending outgoing requests, and remove accepted friends
