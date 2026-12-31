# Spec Delta

## MODIFIED Requirements

### Requirement: Create a trip
The system SHALL allow an authenticated user to create a trip with a title, start date, end date, total budget, and optional list of additional participant usernames drawn exclusively from the creator's accepted friends, automatically including the creator as a deduplicated participant.

#### Scenario: Successful trip creation with additional participants
- **WHEN** an authenticated user submits `POST /api/trips` with a valid title, `startDate <= endDate`, a valid non-negative finite `totalBudget`, and usernames of accepted friends (e.g., `["bob", "carol"]`)
- **THEN** the system creates the trip with the creator and all specified friends deduplicated, and responds with HTTP 201 and the created trip object including `id`, `title`, `startDate`, `endDate`, `totalBudget`, and `participants`

#### Scenario: Successful solo trip creation with empty participants
- **WHEN** an authenticated user submits `POST /api/trips` with an empty participant list or blank participants string
- **THEN** the system creates the trip with only the authenticated creator as a participant and responds with HTTP 201

#### Scenario: Duplicate creator or repeated participant names are deduplicated
- **WHEN** an authenticated user submits `POST /api/trips` including their own username or repeating a friend's username
- **THEN** the system stores each unique user as a participant only once

#### Scenario: End date earlier than start date rejected
- **WHEN** an authenticated user submits `POST /api/trips` where `endDate` is before `startDate`
- **THEN** the system rejects the request with HTTP 400 and a validation error

#### Scenario: Unknown participant username rejected
- **WHEN** an authenticated user submits `POST /api/trips` referencing a username that is not in their accepted friends list (including unregistered usernames)
- **THEN** the system does not create the trip and responds with HTTP 400 with a generic message indicating participants must be accepted friends without disclosing whether the username exists

#### Scenario: Registered non-friend participant username rejected identically to unknown username
- **WHEN** an authenticated user submits `POST /api/trips` referencing a registered user who is not an accepted friend (including someone with only a pending friend request)
- **THEN** the system does not create the trip and responds with the exact same HTTP 400 non-enumerating error as for an unregistered username

#### Scenario: Invalid budget or title rejected
- **WHEN** an authenticated user submits `POST /api/trips` with a blank/invalid title or non-numeric/negative `totalBudget`
- **THEN** the system rejects the request with HTTP 400 and a validation error
