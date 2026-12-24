# ServiceDesk

ServiceDesk is a customer and service request management system for a field service team. This repository is being developed as the Neirah Tech Solution SE-03 internship assessment.

## Stage 02 status

The Stage 01 application foundation is implemented, and Stage 02 adds the PostgreSQL/Prisma persistence foundation: a six-entity relational schema, explicit SQL migration, database readiness endpoint, deterministic demo fixtures, ownership/lifecycle constraints and database integration tests. Authentication and business HTTP workflows remain later stages.

## Technology and architecture

- React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui conventions, React Router and TanStack Query
- NestJS 11, TypeScript, class-validator, Helmet and Swagger/OpenAPI
- PostgreSQL 18 with Prisma 6, HTTP-only cookie sessions and role-based NestJS guards (auth is planned)
- Modular monolith in an npm workspace with separate `apps/web` and `apps/api` applications

See [docs/architecture.md](docs/architecture.md) for the planned boundaries and request lifecycle.

## Prerequisites

- Node.js 22 or newer
- npm 10 or newer
- Docker Desktop is recommended for the database stage; it is not required by Stage 01

## Installation and configuration

```powershell
npm ci
Copy-Item .env.example .env
```

The backend reads `PORT`, `FRONTEND_URL`, `NODE_ENV` and `DATABASE_URL`. The frontend reads `VITE_API_BASE_URL`; Vite variables are public configuration only and must never contain secrets.

## Database development

Docker Desktop is the supported local database path. It creates an application database on host port 5434 and an isolated test database on host port 5435 by default (both can be changed through environment variables):

```powershell
npm run db:up
npm run db:generate
npm run db:migrate
npm run db:seed
npm run db:status
```

Useful database commands are `npm run db:validate`, `npm run db:migrate:deploy`, `npm run db:test:setup`, `npm run test:integration`, `npm run db:studio` and `npm run db:down`. `db:down` stops the containers but preserves the named development volume. The test integration suite requires `TEST_DATABASE_URL`; it never falls back to the development URL unless explicitly supplied by the caller.

The readiness probe is `GET http://localhost:3000/health/ready`. It returns HTTP 200 only when the API can execute `SELECT 1`; otherwise it returns a safe `DATABASE_UNAVAILABLE` response. The basic `/health` endpoint remains a process liveness check.

## Development commands

```powershell
npm run dev
npm run dev:api
npm run dev:web
npm run build
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run format:check
```

Useful URLs: frontend `http://localhost:5173`, backend `http://localhost:3000`, health `http://localhost:3000/health`, Swagger `http://localhost:3000/docs`.

## Repository structure

```text
apps/
  api/       NestJS backend, health module and API tests
  web/       React/Vite frontend shell and UI tests
docs/        Architecture and AI disclosure
.env.example
package.json
package-lock.json
```

## Known limitations and upcoming stages

The current stage does not expose authenticated customer or request CRUD endpoints. The schema and constraints are ready for those modules; subsequent stages add authentication, customer/location management, request intake, triage, assignment, resolution, history, queue filtering, SLA monitoring and acceptance/security tests. Private assessment PDFs under `assessment/` remain local and ignored. See [docs/database.md](docs/database.md) for the runtime validation boundary and [docs/test-results.md](docs/test-results.md) for the exact checks run.

See [docs/ai-disclosure.md](docs/ai-disclosure.md) for the assistance disclosure.
