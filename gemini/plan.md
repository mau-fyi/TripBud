# Migration Plan: TripBud from GCP/Java to Next.js

This document outlines a high-level plan for migrating the TripBud application from its current Java-based implementation on Google App Engine to a modern, full-stack Next.js application.

## 1. High-Level Summary

The goal is to create a new application using Next.js that replicates the functionality and user interface of the existing TripBud application. This will involve:

- **Frontend:** Rebuilding the user interface with React and Next.js pages.
- **Backend:** Replacing the Java servlets with Next.js API routes.
- **Database:** Migrating from Google Cloud Datastore to a relational database like PostgreSQL, managed with the Prisma ORM.
- **Authentication:** Implementing a secure authentication system using NextAuth.js.

This migration will result in a more maintainable, scalable, and performant application that leverages the benefits of the Next.js ecosystem.

## 2. Frontend Migration (Next.js App Router)

The existing HTML files will be mapped to Next.js routes using the App Router. The UI will be rebuilt using React Server Components where possible, and the existing CSS will be migrated to Tailwind CSS and `globals.css` where applicable.

### Route Mapping:

| Old File                   | New Next.js Route                         | Notes                                                                  |
| -------------------------- | ----------------------------------------- | ---------------------------------------------------------------------- |
| `index.html`               | `app/page.txs`                            | The main landing page.                                                 |
| `pages/dashboard.html`     | `app/dashboard/page.txs`                  | The user's main dashboard, showing their trips and budget information. |
| `pages/tripDashboard.html` | `app/trip/[tripId]/page.txs`              | The dashboard for a specific trip, showing events and trip details.    |
| `trip/creatTrip.html`      | `app/trip/create/page.txs`                | The form for creating a new trip.                                      |
| `trip/createEvent.html`    | `app/trip/[tripId]/event/create/page.txs` | The form for creating a new event within a trip.                       |
| `pages/userSignin.html`    | `app/login/page.txs`                      | The user login page.                                                   |
| `pages/userSignup.html`    | `app/signup/page.txs`                     | The user signup page.                                                  |

### State Management:

The current reliance on `sessionStorage` for managing user and trip state should be replaced with a more robust solution. React's Context API is a good starting point, and for more complex state, a library like Zustand or Redux can be considered.

## 3. Backend Migration (Next.js Route Handlers)

The Java servlets will be re-implemented as Next.js Route Handlers within the `app` directory. This will provide a clean, modern, and scalable backend for the application.

### Route Handler Mapping:

| Old Servlet       | New Route Handler                 | HTTP Method | Description                                |
| ----------------- | --------------------------------- | ----------- | ------------------------------------------ |
| `GetTrips`        | `app/api/trips/route.ts`          | `GET`       | Get all trips for a user.                  |
| `GetTripByID`     | `app/api/trips/[tripId]/route.ts` | `GET`       | Get a single trip by its ID.               |
| `NewTripServlet`  | `app/api/trips/route.ts`          | `POST`      | Create a new trip.                         |
| `GetEvents`       | `app/api/events/route.ts`         | `GET`       | Get all events for a trip.                 |
| `NewEventServlet` | `app/api/events/route.ts`         | `POST`      | Create a new event.                        |
| `AddUsersToEvent` | `app/api/events/addUser/route.ts` | `POST`      | Add users to an event.                     |
| `LogIn`           | `app/api/auth/login/route.ts`     | `POST`      | Log in a user.                             |
| `SignUp`          | `app/api/auth/signup/route.ts`    | `POST`      | Sign up a new user.                        |
| `getBudget`       | `app/api/budget/route.ts`         | `GET`       | Get budget information for a user's trips. |

## 4. Data Model and Database

We will migrate from Google Cloud Datastore to a PostgreSQL database, using Prisma as the ORM. This will provide a strongly-typed, relational data model that is easy to work with.

### Prisma Schema:

```prisma
// schema.prisma

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model User {
  id        String   @id @default(cuid())
  username  String   @unique
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  trips     Trip[]   @relation("UserTrips")
}

model Trip {
  id          String   @id @default(cuid())
  title       String
  startDate   DateTime
  endDate     DateTime
  totalBudget Float
  participants User[]   @relation("UserTrips")
  events      Event[]
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model Event {
  id            String   @id @default(cuid())
  title         String
  location      String
  date          DateTime
  estimatedCost Float
  trip          Trip     @relation(fields: [tripId], references: [id])
  tripId        String
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}
```

## 5. Key Challenges and Considerations

- **Database Migration:** A script will need to be written to migrate data from Google Cloud Datastore to the new PostgreSQL database. This is the most critical part of the migration.
- **Authentication:** The current authentication system is very basic. Migrating to NextAuth.js will provide a much more secure and feature-rich solution, but it will require careful implementation.
- **Dependencies:** The project uses jQuery, which should be replaced with modern React equivalents for DOM manipulation and event handling.

## 6. Development Velocity and Best Practices

To ensure a smooth and efficient migration, the following best practices are recommended:

- **Incremental Migration:** Migrate the application one feature at a time to minimize risk and allow for continuous delivery.
- **TypeScript:** Use TypeScript for the entire project to improve code quality, catch errors early, and provide better editor support.
- **Component-Based Architecture:** Break down the UI into small, reusable React components to improve maintainability and development speed.
- **Testing:** Implement a comprehensive testing strategy, including unit tests for individual components and API routes, and integration tests for end-to-end user flows.
- **CI/CD:** Set up a continuous integration and deployment pipeline to automate the build, test, and deployment process.
