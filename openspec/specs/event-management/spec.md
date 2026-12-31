# event-management Specification

## Purpose

Manages creation, date-bounded validation, listing, and participant assignment of events belonging to a trip.

## Requirements

### Requirement: Create an event within a trip
The system SHALL allow an authenticated participant of a trip to create an event with a title, date, location, and estimated cost, enforcing that the event date falls within the trip's inclusive date range.

#### Scenario: Successful event creation
- **WHEN** an authenticated trip participant submits `POST /api/trips/:tripId/events` with a valid title, a date within `[trip.startDate, trip.endDate]`, a non-empty location, and a valid non-negative finite `estimatedCost`
- **THEN** the system persists the event with no explicit participant subset initially (meaning shared across all trip participants by default) and responds with HTTP 201 and the created event object

#### Scenario: Event date outside trip date range rejected
- **WHEN** an authenticated trip participant submits `POST /api/trips/:tripId/events` with a date earlier than `trip.startDate` or later than `trip.endDate`
- **THEN** the system rejects the request with HTTP 400 and a validation error stating the event date must be within the trip dates

#### Scenario: Non-participant cannot create events on a trip
- **WHEN** an authenticated user who is not a participant of `:tripId` calls `POST /api/trips/:tripId/events`
- **THEN** the system responds with HTTP 403

#### Scenario: Invalid event fields rejected
- **WHEN** an authenticated trip participant submits an empty/invalid title, invalid date, or non-numeric/negative `estimatedCost`
- **THEN** the system rejects the request with HTTP 400 and a validation error

### Requirement: List events for a trip
The system SHALL return all events belonging to a trip for any authenticated participant of that trip, returning an empty list when the trip has no events.

#### Scenario: Listing events for a trip with events
- **WHEN** an authenticated trip participant calls `GET /api/trips/:tripId/events`
- **THEN** the system responds with HTTP 200 and an array of events belonging to `:tripId`, each containing `id`, `tripId`, `title`, `location`, `date`, `estimatedCost`, and `participants`

#### Scenario: Listing events for a trip with zero events
- **WHEN** an authenticated trip participant calls `GET /api/trips/:tripId/events` for a trip that has no events
- **THEN** the system responds with HTTP 200 and an empty array `[]`

#### Scenario: Non-participant denied event listing
- **WHEN** an authenticated user who is not a participant of `:tripId` calls `GET /api/trips/:tripId/events`
- **THEN** the system responds with HTTP 403

### Requirement: Add participants to an event
The system SHALL allow an authenticated trip participant to assign one or more registered usernames to an event, persisting valid additions without duplicates and reporting per-username failures cleanly.

#### Scenario: Adding valid registered users to an event
- **WHEN** an authenticated trip participant submits `POST /api/events/:eventId/participants` with `{ usernames: ["alice", "bob"] }`
- **THEN** the system associates both users with the event and responds with HTTP 200 containing `{ associatedUsernames, associatedUserIds, failedToAdd: [] }`

#### Scenario: Partial success when some usernames are invalid, unknown, or already assigned
- **WHEN** an authenticated trip participant submits a mix of a valid new username, an already-assigned username, and a non-existent username
- **THEN** the system persists the valid new username, leaves existing associations intact, and responds with HTTP 200 listing the updated `associatedUsernames`, `associatedUserIds`, and descriptive messages in `failedToAdd` for each skipped entry

#### Scenario: Non-existent event or unauthorized caller rejected
- **WHEN** a caller requests `POST /api/events/:eventId/participants` for an unknown event or a trip they do not participate in
- **THEN** the system responds with HTTP 404 (unknown event) or HTTP 403 (not a trip participant)
