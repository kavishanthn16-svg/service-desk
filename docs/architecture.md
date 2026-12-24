# ServiceDesk architecture

## Current boundary

ServiceDesk is a modular monolith delivered as two npm workspaces. `apps/web` owns presentation, routing, API query state and accessible interaction states. `apps/api` owns HTTP configuration, validation, safe errors and future business modules. The API currently exposes only `GET /health`; no database or business data is claimed by the health response.

```mermaid
flowchart LR
  Browser[React web app] -->|HTTP JSON + credentials| API[NestJS API]
  API --> Health[Health module]
  API -. planned .-> Auth[Auth and RBAC modules]
  API -. planned .-> Domain[Customers and requests modules]
  Domain -. planned .-> Prisma[Prisma ORM]
  Prisma -. planned .-> PostgreSQL[(PostgreSQL)]
```

## Planned modules

- `config`: validated environment configuration and safe defaults.
- `health`: availability only; it deliberately does not report database connectivity yet.
- `auth`: planned HTTP-only cookie sessions, role guards and current staff identity.
- `customers`: planned customer, contact and service-location ownership rules.
- `requests`: planned intake, idempotent client request IDs and lifecycle transitions.
- `queue`: planned filtered, paginated request views and controllable-clock SLA labels.

## Business design carried forward

The planned persistence model includes Customer, Contact, ServiceLocation, Staff, Request and RequestEvent. Requests will store immutable references, client request IDs, version numbers, UTC creation/due timestamps, resolution data and chronological events. Request writes and events will be committed atomically through Prisma transactions. The SLA policy is urgent 4 hours, normal 24 hours and low 72 hours from creation; open work becomes overdue only after the due instant.

Authentication will use HTTP-only cookies. NestJS guards will enforce the permission matrix server-side: intake staff create and triage, coordinators assign and close, and assigned technicians record progress and resolve. UI visibility will follow those permissions but will never replace API enforcement.

## Technology decisions

React and Vite provide a small, fast browser application suited to a local assessment. NestJS supplies modular structure, dependency injection, guards, pipes and Swagger integration for a maintainable API. TypeScript strict mode catches missing and unsafe assumptions early across both workspaces. PostgreSQL and Prisma are planned for relational integrity, transactions and explicit migrations. npm workspaces keep one lockfile and one reproducible install while preserving deployable application boundaries.
