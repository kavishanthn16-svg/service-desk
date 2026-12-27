# ServiceDesk

## Customer and Service Request Management System

ServiceDesk is a field-service workspace for registering customers, managing customer-owned service locations, intake and assignment of service requests, monitoring SLA deadlines, recording technician resolution, and closing work with an auditable event history. It is an individual SE-03 internship assessment project for Neirah Tech Solution.

[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/) [![NestJS](https://img.shields.io/badge/NestJS-11-e0234e?logo=nestjs&logoColor=white)](https://nestjs.com/) [![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/) [![Prisma](https://img.shields.io/badge/Prisma-6-2d3748?logo=prisma&logoColor=white)](https://www.prisma.io/) [![Docker](https://img.shields.io/badge/Docker-Compose-2496ed?logo=docker&logoColor=white)](https://docs.docker.com/compose/)

## Application preview

![ServiceDesk service request queue with seeded fictional data](docs/screenshots/service-queue.png)

The screenshots in [docs/screenshots](docs/screenshots/) are local evidence captured from the implemented application using fictional seed data.

## Key capabilities

| Area        | Implemented behavior                                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Customers   | Registration, normalized contacts, duplicate warnings with explicit confirmation, deactivation, and multiple service locations              |
| Requests    | Database-generated references, idempotent intake, triage, assignment, reassignment, technician progress, resolution and coordinator closure |
| Operations  | Search, filters, pagination, status counts, role-scoped queues, SLA monitoring and a coordinator-only local deadline demonstration          |
| Reliability | PostgreSQL constraints, transaction boundaries, optimistic version checks, ownership checks and chronological immutable request events      |
| Security    | HTTP-only signed session cookie, revocable server-side sessions, CSRF protection, validation, trusted-origin checks and role authorization  |

## Technology stack

| Layer             | Technology                                           | Version / purpose                                  |
| ----------------- | ---------------------------------------------------- | -------------------------------------------------- |
| Frontend          | React, TypeScript, Vite                              | React 19; browser UI, routing and query state      |
| Styling           | Tailwind CSS, Lucide, shadcn-style components        | Responsive interface and accessible controls       |
| Backend           | NestJS, TypeScript                                   | NestJS 11 modular REST API                         |
| Validation        | class-validator / class-transformer                  | DTO validation and unknown-field rejection         |
| Database          | PostgreSQL                                           | PostgreSQL 18 in Docker Compose                    |
| ORM               | Prisma                                               | Prisma 6 schema, migrations and queries            |
| Authentication    | Signed JWT transport + PostgreSQL sessions           | HTTP-only cookie, CSRF and revocation              |
| API documentation | Swagger / OpenAPI                                    | `/docs` interactive API documentation              |
| Testing           | Jest, Supertest, Vitest, Testing Library, Playwright | Unit, API, database, acceptance and browser checks |
| Infrastructure    | Docker Compose                                       | Separate development and test PostgreSQL services  |

The tested development environment uses Node.js 22, npm 10 and Docker Desktop with Compose. The repository does not claim compatibility with untested versions.

## Architecture

ServiceDesk is a modular monolith: one NestJS process owns the domain modules and one React application consumes its REST API. This keeps transactions and authorization close to the business rules while retaining clear module boundaries for an assessment-sized system.

```mermaid
flowchart LR
  Browser[Browser user] --> Web[React + TypeScript]
  Web -->|JSON, cookies, CSRF header| API[NestJS REST API]
  API --> Auth[Authentication and authorization]
  API --> Customer[Customer and location modules]
  API --> Request[Request lifecycle module]
  Request --> SLA[SLA service and injected clock]
  Auth --> Prisma[Prisma]
  Customer --> Prisma
  Request --> Prisma
  Prisma --> DB[(PostgreSQL)]
```

See [architecture](docs/architecture.md), [database design](docs/database.md) and the [ER diagram](docs/erd.md) for the detailed model.

## Request lifecycle

```mermaid
stateDiagram-v2
  [*] --> NEW: Intake creates request
  NEW --> NEW: Intake correction before assignment
  NEW --> TRIAGED: Coordinator triage
  TRIAGED --> ASSIGNED: Coordinator assigns technician
  ASSIGNED --> ASSIGNED: Coordinator reassigns / technician records progress
  ASSIGNED --> RESOLVED: Assigned technician adds resolution notes
  RESOLVED --> CLOSED: Coordinator closes request
  CLOSED --> [*]
```

Corrections before assignment preserve the original `createdAt` and recalculate the deadline from that instant. Resolution notes are mandatory, and only a coordinator can close a resolved request. See [request lifecycle](docs/request-lifecycle.md).

## Roles and permissions

| Action                                     | Intake | Coordinator | Technician         |
| ------------------------------------------ | ------ | ----------- | ------------------ |
| Manage customers and locations             | Yes    | Read only   | No                 |
| Create and correct pre-assignment requests | Yes    | No          | No                 |
| View office queue                          | Yes    | Yes         | Assigned work only |
| Triage                                     | Yes    | Yes         | No                 |
| Assign / reassign technician               | No     | Yes         | No                 |
| Record progress                            | No     | No          | Own assigned work  |
| Resolve                                    | No     | No          | Own assigned work  |
| Close                                      | No     | Yes         | No                 |
| Demonstration clock controls               | No     | Yes         | No                 |

Ownership is enforced by service-level queries as well as route guards; a technician cannot read or mutate another technician's work. See the full [permission matrix](docs/permissions.md).

## Quick start (PowerShell)

Prerequisites: Git, Node.js 22, npm 10, Docker Desktop or a compatible Docker Engine, and Docker Compose.

```powershell
git clone https://github.com/kavishanthn16-svg/service-desk.git
Set-Location service-desk
npm ci
Copy-Item .env.example .env

# Choose a local-only password; do not commit .env.
$env:DEMO_SEED_PASSWORD = Read-Host 'Local demo password'
$env:JWT_SECRET = "$(New-Guid)-$(New-Guid)"

npm.cmd run db:up
npm.cmd run db:generate
npm.cmd run db:migrate:deploy
npm.cmd run db:seed
npm.cmd run dev
```

The seed command requires the non-empty `DEMO_SEED_PASSWORD` environment variable. Set it in the current PowerShell session before every fresh shell that runs `db:seed` or integration tests. The password is bcrypt-hashed and is not stored as plaintext. `JWT_SECRET` must also be set in `.env` to a unique local value of at least 32 characters; it is never committed.

The two Compose services use host ports 5434 (development) and 5435 (test) by default. Override them with `POSTGRES_PORT` and `POSTGRES_TEST_PORT` in `.env` when necessary. Do not point reset commands at an unrelated database.

## Local URLs

| URL                                | Purpose            |
| ---------------------------------- | ------------------ |
| http://localhost:5173              | React application  |
| http://localhost:3000              | NestJS API         |
| http://localhost:3000/docs         | Swagger/OpenAPI    |
| http://localhost:3000/health       | Process liveness   |
| http://localhost:3000/health/ready | Database readiness |

## Demonstration accounts

All accounts are fictional seed fixtures. Use the same local password supplied as `DEMO_SEED_PASSWORD` before `npm.cmd run db:seed`.

| Role                | Email                     | Use                                      |
| ------------------- | ------------------------- | ---------------------------------------- |
| Intake              | `intake@example.com`      | Customer and request intake              |
| Coordinator         | `coordinator@example.com` | Triage, assignment, closure and SLA demo |
| Technician A        | `technician1@example.com` | Assigned work, progress and resolution   |
| Technician B        | `technician2@example.com` | Reassignment and ownership checks        |
| Inactive technician | `inactive@example.com`    | Intentionally rejected-login test        |

## Database and seed data

The schema includes users and sessions, customers, normalized contacts, customer-owned service locations, service requests and request events. The idempotent seed creates 5 users, 3 customers, 6 contacts, 4 locations, 5 requests and 16 events. References use database sequences (`CU-000001`, `SR-000001`, ...), and composite foreign keys preserve customer/location ownership.

```powershell
npm.cmd run db:status
npm.cmd run db:validate
npm.cmd run db:migrate:deploy
npm.cmd run db:seed                 # safe to repeat; requires DEMO_SEED_PASSWORD
npm.cmd run db:test:setup           # isolated TEST_DATABASE_URL
npm.cmd run db:down                  # stops project containers; keeps volume
npm.cmd run demo:reset               # guarded disposable service_desk_demo only
```

`demo:reset` is destructive only for a database explicitly named `service_desk_demo`; it is not a general reset command. See [database](docs/database.md) and [ERD](docs/erd.md).

## SLA policy

| Priority | Elapsed deadline |
| -------- | ---------------: |
| URGENT   |          4 hours |
| NORMAL   |         24 hours |
| LOW      |         72 hours |

Deadlines start at creation, use UTC and are based on elapsed time. Assignment and reassignment do not restart the SLA. Exactly at the deadline is due; after the deadline is overdue for open work. Resolved and closed requests are never overdue. The coordinator-only local demonstration uses `DEMO_MODE=true` and `DEMO_CLOCK_ENABLED=true`; it changes evaluation time only, not persisted data. See [SLA policy](docs/sla-policy.md) and the [demo guide](docs/demo-guide.md).

## API overview

| Method | Endpoint                             | Role            | Purpose                                    |
| ------ | ------------------------------------ | --------------- | ------------------------------------------ |
| POST   | `/customers`                         | Intake          | Register a customer and primary contact    |
| POST   | `/customers/{id}/locations`          | Intake          | Add an owned service location              |
| POST   | `/requests`                          | Intake          | Create or replay an idempotent request     |
| PATCH  | `/requests/{id}/status`              | Role-specific   | Triage, assign, progress, resolve or close |
| GET    | `/requests?priority=&overdue=&page=` | Authenticated   | Scoped queue with counts and SLA state     |
| GET    | `/requests/{id}/events`              | Authorized user | Read chronological activity                |

State-changing cookie-authenticated requests require the `X-CSRF-Token` header matching the `servicedesk_csrf` cookie and a trusted `Origin`. Swagger is available at `/docs`. See the complete [API guide](docs/api.md).

## Testing and verification

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run format:check
npm.cmd test
npm.cmd run test:integration
npm.cmd run test:acceptance
npm.cmd run test:browser
npm.cmd run build
```

Integration and acceptance tests require the Docker test database and `DEMO_SEED_PASSWORD`; browser tests require an installed Playwright Chromium browser. The latest documented evidence is in [test results](docs/test-results.md). The local browser run passed UI01–UI24; UI25–UI30 remain explicitly not run because they require controlled fault, demo-clock and multi-context fixtures.

## Documentation index

- [Architecture](docs/architecture.md)
- [Database](docs/database.md) · [ER diagram](docs/erd.md)
- [API](docs/api.md) · [Permissions](docs/permissions.md)
- [Request lifecycle](docs/request-lifecycle.md) · [SLA policy](docs/sla-policy.md)
- [Acceptance tests](docs/acceptance-tests.md) · [Test results](docs/test-results.md)
- [Requirements traceability](docs/requirements-traceability.md)
- [Security and concurrency](docs/security-concurrency.md)
- [Demonstration guide](docs/demo-guide.md)
- [Application screenshots](docs/screenshots.md)
- [AI assistance disclosure](docs/ai-disclosure.md)

## Assumptions and limitations

This repository is a local assessment implementation and has no public deployment or public account registration. Seed data is fictional. Contact normalization expects an international phone number and lowercases email addresses; possible duplicates require explicit confirmation. Customer deactivation preserves historical work. The local login limiter is process memory and would need a shared store before horizontal scaling. UTC is the authoritative time basis. Six controlled browser scenarios remain not run, repository-wide formatting reports existing warnings, and transitive npm audit findings remain documented rather than force-upgraded.

## Author

**Kavishanth Navaratnarajah** · [GitHub](https://github.com/kavishanthn16-svg)

This project used AI assistance for requirements analysis, architecture and implementation support, test generation, debugging, UI refinement and documentation. The implementation was checked with source inspection, automated unit/API/database/acceptance tests, builds, linting and the executed local browser workflows. See [AI assistance disclosure](docs/ai-disclosure.md).
