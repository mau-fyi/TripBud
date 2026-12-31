# trip-management Specification

## Purpose

Manages creation, validation, listing, and authorized retrieval of trips and their participants for authenticated TripBud users.

## Requirements

### Requirement: Create a trip
The system SHALL allow an authenticated user to create a trip with a title, start date, end date, total budget, and optional list of additional participant usernames, automatically including the creator as a deduplicated participant.

#### Scenario: Successful trip creation with additional participants
- **WHEN** an authenticated user submits `POST /api/trips` with a valid title, `startDate <= endDate`, a valid non-negative finite `totalBudget`, and registered participant usernames (e.g., `["bob", "carol"]`)
- **THEN** the system creates the trip with the creator and all specified participants deduplicated, and responds with HTTP 201 and the created trip object including `id`, `title`, `startDate`, `endDate`, `totalBudget`, and `participants`

#### Scenario: Successful solo trip creation with empty participants
- **WHEN** an authenticated user submits `POST /api/trips` with an empty participant list or blank participants string
- **THEN** the system creates the trip with only the authenticated creator as a participant and responds with HTTP 201

#### Scenario: Duplicate creator or repeated participant names are deduplicated
- **WHEN** an authenticated user submits `POST /api/trips` including their own username or repeating another username
- **THEN** the system stores each unique user as a participant only once

#### Scenario: End date earlier than start date rejected
- **WHEN** an authenticated user submits `POST /api/trips` where `endDate` is before `startDate`
- **THEN** the system rejects the request with HTTP 400 and a validation error

#### Scenario: Unknown participant username rejected
- **WHEN** an authenticated user submits `POST /api/trips` referencing a username that does not exist
- **THEN** the system does not create the trip and responds with HTTP 404 (or 400) naming the missing username

#### Scenario: Invalid budget or title rejected
- **WHEN** an authenticated user submits `POST /api/trips` with a blank/invalid title or non-numeric/negative `totalBudget`
- **THEN** the system rejects the request with HTTP 400 and a validation error

### Requirement: List authenticated user's trips
The system SHALL return all trips in which the currently authenticated user is a participant.

#### Scenario: User with trips lists their trips
- **WHEN** an authenticated user calls `GET /api/trips`
- **THEN** the system responds with HTTP 200 and an array containing only trips where the authenticated user is a participant

#### Scenario: User with no trips receives empty list
- **WHEN** an authenticated user who belongs to no trips calls `GET /api/trips`
- **THEN** the system responds with HTTP 200 and an empty array `[]`

#### Scenario: Unauthenticated trip listing rejected
- **WHEN** an unauthenticated client calls `GET /api/trips` or `POST /api/trips`
- **THEN** the system responds with HTTP 401

### Requirement: Retrieve trip details by ID
The system SHALL allow a trip participant to retrieve full details of a trip by ID and deny access to non-participants.

#### Scenario: Participant retrieves trip details
- **WHEN** an authenticated participant calls `GET /api/trips/:tripId`
- **THEN** the system responds with HTTP 200 and the trip details including `id`, `title`, `startDate`, `endDate`, `totalBudget`, and `participants` (`id`, `username`)

#### Scenario: Non-participant denied access
- **WHEN** an authenticated user who is not a participant of the trip calls `GET /api/trips/:tripId`
- **THEN** the system responds with HTTP 403

#### Scenario: Non-existent trip returns not found
- **WHEN** an authenticated user calls `GET /api/trips/:tripId` for a trip ID that does not exist
- **THEN** the system responds with HTTP 404
