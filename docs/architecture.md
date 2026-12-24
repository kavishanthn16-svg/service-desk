# ServiceDesk architecture

## Current boundary

ServiceDesk is a modular monolith delivered as two npm workspaces. `apps/web` owns presentation, routing, API query state and accessible interaction states. `apps/api` owns HTTP configuration, validation, safe errors, database access and future business modules. The API currently exposes process liveness at `GET /health` and database readiness at `GET /health/ready`; it does not yet expose authenticated business CRUD.

```mermaid
flowchart LR
  Browser[React web app] -->|HTTP JSON + credentials| API[NestJS API]
  API --> Health[Health module]
  Health --> Ready[Prisma readiness query]
  Ready --> PostgreSQL[(PostgreSQL)]
  API -. planned .-> Auth[Auth and RBAC modules]
  API -. planned .-> Domain[Customers and requests modules]
  Domain -. planned .-> Prisma[Prisma ORM]
```

## Planned modules

- `config`: validated environment configuration and safe defaults.
- `health`: separate liveness and database readiness checks; readiness executes a minimal `SELECT 1` through Prisma.
- `database`: global Prisma client lifecycle and the migration-backed relational model.
- `auth`: planned HTTP-only cookie sessions, role guards and current staff identity.
- `customers`: planned customer, contact and service-location ownership rules.
- `requests`: planned intake, idempotent client request IDs and lifecycle transitions.
- `queue`: planned filtered, paginated request views and controllable-clock SLA labels.

## Business design carried forward

The persistence model includes Customer, Contact, ServiceLocation, User, ServiceRequest and RequestEvent. Requests store immutable references, client request IDs, payload fingerprints, version numbers, UTC creation/due timestamps, resolution data and chronological events. Ownership is enforced with composite foreign keys; request state invariants, non-blank values, due-time ordering and one-primary-contact-per-customer are enforced in PostgreSQL. Request writes and events will be committed atomically through Prisma transactions. The SLA policy is urgent 4 hours, normal 24 hours and low 72 hours from creation; open work becomes overdue only after the due instant.

Authentication will use HTTP-only cookies. NestJS guards will enforce the permission matrix server-side: intake staff create and triage, coordinators assign and close, and assigned technicians record progress and resolve. UI visibility will follow those permissions but will never replace API enforcement.

## Technology decisions

React and Vite provide a small, fast browser application suited to a local assessment. NestJS supplies modular structure, dependency injection, guards, pipes and Swagger integration for a maintainable API. TypeScript strict mode catches missing and unsafe assumptions early across both workspaces. PostgreSQL and Prisma provide relational integrity, transactions and explicit migrations. npm workspaces keep one lockfile and one reproducible install while preserving deployable application boundaries.
