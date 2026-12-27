# Architecture

ServiceDesk is a modular monolith in an npm workspace. The frontend and API are separate applications in the repository, while the backend keeps authentication, customers, locations and request lifecycle rules in one transaction-aware NestJS process.

## Repository structure

```text
apps/
  api/       NestJS modules, Prisma schema, migrations and seed
  web/       React routes, auth provider and responsive screens
scripts/     Prisma wrappers, test setup and guarded demo reset
tests/e2e/   Playwright browser workflows
docs/        technical and assessment evidence
```

## Runtime architecture

```mermaid
flowchart LR
  Browser[Browser] --> Web[React + TypeScript + Vite]
  Web -->|JSON, cookie credentials, CSRF| API[NestJS REST API]
  API --> Auth[Auth module]
  API --> Customers[Customers module]
  API --> Locations[Locations module]
  API --> Requests[Requests module]
  Requests --> SLA[SlaService + DemoClock]
  Auth --> Prisma[PrismaService]
  Customers --> Prisma
  Locations --> Prisma
  Requests --> Prisma
  Prisma --> DB[(PostgreSQL 18)]
```

The browser sends credentials with API requests. The API validates DTOs, trusted origin and CSRF headers, resolves the current session and applies role and ownership checks before a service performs a mutation. Prisma transactions group related writes such as request creation plus its `CREATED` event, or a lifecycle transition plus its event.

## Design decisions

- React and TypeScript provide typed browser state, accessible components and a small surface for the assessment UI.
- NestJS keeps controllers, guards, DTOs and domain services explicit and testable in one modular process.
- PostgreSQL supplies durable constraints, sequences, foreign keys and transaction isolation rather than relying only on HTTP validation.
- Prisma provides typed access to the migration-backed schema and a controlled lifecycle for the database client.
- A modular monolith keeps cross-entity lifecycle changes atomic without the operational overhead of separate services.
- Optimistic version checks prevent stale lifecycle mutations from overwriting newer state.
- `SlaService` receives an injected clock. The local-only `DemoClock` can evaluate before, exactly at or after a stored deadline without changing persisted timestamps.
- Overdue state is calculated dynamically from `dueAt` and one authoritative evaluation instant rather than stored as a mutable flag.

## Authentication and authorization

`GET /auth/csrf` issues the non-HttpOnly CSRF cookie and token. Login creates a signed JWT transport cookie and a hashed `AuthSession` row. Every authenticated request checks the JWT, session expiry/revocation and current user activity. The global role guard handles route roles; domain services additionally scope technicians to assigned requests and verify customer/location ownership. Logout revokes the server-side session.

## Request mutation flow

1. The controller applies authentication, role metadata and DTO validation.
2. The service loads the current row and checks ownership, lifecycle state and optimistic `version`.
3. Prisma performs the state change and event insert in one transaction.
4. A zero-row versioned update becomes a conflict rather than a partial write.
5. Reads return the request with chronological events and server-calculated SLA state.

## Test isolation

The development service uses `localhost:5434`; the test service uses `localhost:5435` and `TEST_DATABASE_URL`. Integration and acceptance setup resets only the explicitly named `service_desk_test` database before applying migrations and seeding it. No test command falls back to the development URL unless the caller explicitly overrides the environment.
