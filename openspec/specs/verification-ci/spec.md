# verification-ci Specification

## Purpose

Establishes automated testing, static analysis, continuous integration, and vendor-neutral containerization so 1:1 parity and clean architecture are continuously verified with zero cloud vendor lock-in.

## Requirements

### Requirement: Automated unit and database integration test suite
The system SHALL provide automated Vitest unit tests for pure domain logic and use-cases, and automated Vitest integration tests exercising repositories and API route handlers against a real PostgreSQL engine (PGlite locally/in sandboxes and PostgreSQL 16 in CI).

#### Scenario: Running unit and integration tests without an external daemon
- **WHEN** a developer or autonomous agent runs `npm run test:unit` and `npm run test:integration` inside `next-tripbud/` without a running external database server
- **THEN** all unit tests and real-SQL PGlite integration tests execute and pass with zero cloud credentials or external services

#### Scenario: Running integration tests against PostgreSQL 16
- **WHEN** `DATABASE_URL` points to a PostgreSQL 16 instance and migrations are applied
- **THEN** `npm run test:integration` executes the exact same schema, migrations, and repository/API tests against PostgreSQL 16 and passes

### Requirement: Automated end-to-end parity verification
The system SHALL provide a Playwright end-to-end test suite verifying every legacy TripBud user journey against a running Next.js server.

#### Scenario: Full user journey E2E suite passes
- **WHEN** `npm run test:e2e` executes against the built Next.js application
- **THEN** Playwright verifies landing page states, sign-up (including duplicate username error), sign-in (including unknown username error), dashboard auth guard, trip creation (solo and multi-participant, invalid participant rejection, date bounds, redirect to event creation), event creation (date bounds, redirect to trip dashboard), trip detail display, event-based budget contribution display on dashboard, and sign-out

### Requirement: Automated CI quality gate
The repository SHALL include a GitHub Actions workflow at `.github/workflows/ci.yml` that runs automatically on pull requests and pushes to `main` and `migration`.

#### Scenario: CI workflow validates every layer
- **WHEN** a pull request or push triggers `.github/workflows/ci.yml`
- **THEN** the workflow installs dependencies in `next-tripbud/`, runs TypeScript type-checking (`npm run typecheck`), ESLint (`npm run lint`), unit tests (`npm run test:unit`), database migrations and integration tests against a PostgreSQL 16 service container (`npm run test:integration`), production build (`npm run build`), and Playwright E2E tests (`npm run test:e2e`)

### Requirement: Vendor-neutral containerization and local orchestration
The system SHALL provide a portable multi-stage `Dockerfile` (using Next.js standalone output) and a `compose.yaml` (compatible with both Podman Compose and Docker Compose) under `next-tripbud/` with a documented `.env.example` and zero GCP or proprietary hosting dependencies.

#### Scenario: Portable build and startup configuration
- **WHEN** an operator builds the container image from `next-tripbud/Dockerfile` or starts the stack via `compose.yaml` with standard environment variables (`DATABASE_URL`, `SESSION_SECRET`)
- **THEN** the Next.js server runs against PostgreSQL with no proprietary cloud SDKs or platform-specific runtime requirements
