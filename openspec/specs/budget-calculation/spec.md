# budget-calculation Specification

## Purpose

Calculates each authenticated user's expected monetary contribution for their trips from event estimated costs and event or trip participant split rules, preserving exact intended legacy TripBud budget semantics.

## Requirements

### Requirement: Event-based expected contribution calculation
The system SHALL compute a user's expected trip contribution by summing their share of each event's `estimatedCost`. Unassigned events divide equally across all trip participants; events with assigned participants divide equally only among those participants (`0` if the user is excluded); trips with no events yield `0`.

#### Scenario: Trip with no events yields zero contribution
- **WHEN** a trip has total budget `2000`, 2 participants, and 0 events
- **THEN** the calculated `contribution` for either participant is `0` and `tripBudget` is `2000`

#### Scenario: Event with no explicit participants splits across all trip participants
- **WHEN** a trip has 4 participants and two events with `estimatedCost` `200` and `100` (neither with explicit event participants)
- **THEN** each trip participant's expected `contribution` is `(200 / 4) + (100 / 4) = 75`

#### Scenario: Event with explicit participants splits only among assigned users
- **WHEN** a trip has 4 participants (`alice`, `bob`, `carol`, `dave`) and an event costing `120` has explicit participants `["alice", "bob"]`
- **THEN** `alice` and `bob` each get a share of `60` for that event, while `carol` and `dave` each get `0`

#### Scenario: Mixed shared and targeted events sum accurately
- **WHEN** a trip has 2 participants (`alice`, `bob`), Event A costs `100` (no explicit participants), and Event B costs `90` (explicitly `["alice"]` only)
- **THEN** `alice`'s expected contribution is `50 + 90 = 140` and `bob`'s expected contribution is `50 + 0 = 50`

### Requirement: Budget API endpoints
The system SHALL expose authenticated endpoints to retrieve budget summaries for a single trip or all trips of the authenticated user.

#### Scenario: Retrieve budget for a single trip
- **WHEN** an authenticated trip participant calls `GET /api/trips/:tripId/budget`
- **THEN** the system responds with HTTP 200 and `{ tripId, title, tripBudget, contribution }`

#### Scenario: Retrieve budgets for all of the user's trips
- **WHEN** an authenticated user calls `GET /api/budget`
- **THEN** the system responds with HTTP 200 and an array of `{ tripId, title, tripBudget, contribution }` entries for every trip where the user is a participant

#### Scenario: Unauthorized budget access rejected
- **WHEN** an unauthenticated user calls `GET /api/budget` or `GET /api/trips/:tripId/budget`, or a non-participant calls `GET /api/trips/:tripId/budget`
- **THEN** the system responds with HTTP 401 (unauthenticated) or HTTP 403 (non-participant)
