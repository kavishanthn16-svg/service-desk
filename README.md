# ServiceDesk

ServiceDesk is a customer and service request management system for a field service team. This repository is being developed as the Neirah Tech Solution SE-03 internship assessment.

## Stage 03 status

Stage 02 persistence is merged. Stage 03 adds staff authentication: signed JWTs in an HttpOnly cookie, server-side revocable sessions, CSRF protection, login throttling, role metadata/guards, protected frontend routing and session-aware UI. Customer and service-request workflows remain Stage 04.

## Technology and architecture

- React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui conventions, React Router and TanStack Query
- NestJS 11, TypeScript, class-validator, Helmet and Swagger/OpenAPI
- PostgreSQL 18 with Prisma 6, HTTP-only JWT cookies, server-side sessions and role-based NestJS guards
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

The backend reads `PORT`, `FRONTEND_URL`, `NODE_ENV`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN` and login-rate-limit settings. Generate a unique local `JWT_SECRET` of at least 32 characters; never commit `.env`. The frontend reads `VITE_API_BASE_URL`; Vite variables are public configuration only and must never contain secrets.

The optional local SLA demonstration uses process-only `DEMO_MODE=true` and `DEMO_CLOCK_ENABLED=true`; both default to false and are rejected in production. See [docs/demo-guide.md](docs/demo-guide.md) and [docs/sla-policy.md](docs/sla-policy.md).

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
npm run test:acceptance
npm run test:browser
npm run format:check
```

`test:acceptance` reseeds and runs the mandatory AC01–AC04 API scenarios against `TEST_DATABASE_URL`. `test:browser` runs local Playwright tests against `PLAYWRIGHT_BASE_URL` (default `http://localhost:5173`) and requires a locally installed compatible browser.

Useful URLs: frontend `http://localhost:5173/login`, backend `http://localhost:3000`, health `http://localhost:3000/health`, Swagger `http://localhost:3000/docs`. Seeded staff email addresses are documented in [docs/authentication.md](docs/authentication.md); the password is supplied only through the local `DEMO_SEED_PASSWORD` configuration.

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

The current stage does not expose customer/location or request CRUD endpoints, registration, password reset, OAuth or 2FA. The schema and auth foundation are ready for Stage 04 business modules. Private assessment PDFs under `assessment/` remain local and ignored. See [docs/authentication.md](docs/authentication.md), [docs/database.md](docs/database.md) and [docs/test-results.md](docs/test-results.md).

See [docs/ai-disclosure.md](docs/ai-disclosure.md) for the assistance disclosure.
